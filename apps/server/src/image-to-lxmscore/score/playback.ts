import {
  CHORD_PRESETS,
  STANDARD_GUITAR_TUNING,
  createPlaybackPlan,
  isPureTabContinuationBeat,
  parseChordCatalogName,
  usesChordVoicingForTraversal,
  type ILXMBeat,
  type ILXMChordSymbol,
  type ILXMDocument,
  type ILXMTechnique,
  type ILXMTrack,
  type PlaybackBeat,
  type PlaybackChordCatalog,
  type PlaybackSound
} from '@liuxianmao/lxm-editor'
import type { ScoreContext, SourceMeasure } from './context.ts'

type Arrow = Extract<ILXMTechnique, { minString: number }>
type Connection = Extract<ILXMTechnique, { toNoteId: string }>
type Chord = ILXMChordSymbol['chord']

// Core 只在标准调弦下读取传入的目录。纯名称的歧义由指法合谱提示，这里只用随 Core
// 发布的常用指法试奏，不读取官网目录，也不把试奏用的把位写回成品。
const presets: PlaybackChordCatalog = {
  tuningId: 'guitar-standard',
  items: CHORD_PRESETS.flatMap(({ name, diagram }) => {
    const identity = parseChordCatalogName(name)
    return identity
      ? [
          {
            ...identity,
            defaultVoicingId: name,
            voicings: [{ id: name, diagram }]
          }
        ]
      : []
  })
}

/** 指法按书写顺序继承，不能在反复跳回时把段末和弦带回段首。重复快照只覆盖本节前缀。 */
function writtenBeats(track: ILXMTrack) {
  const standard = STANDARD_GUITAR_TUNING.every(
    ({ index, midi }) => track.tuning.strings[index - 1].midi === midi
  )
  function frets(chord: Chord | null) {
    if (!chord) return
    if (chord.diagram) return chord.diagram.strings
    const identity = standard && parseChordCatalogName(chord.name)
    if (identity)
      return presets.items.find(
        (item) =>
          item.rootPc === identity.rootPc && item.quality === identity.quality
      )?.voicings[0].diagram.strings
  }
  const result = new Map<
    string,
    {
      beat: ILXMBeat
      beatNumber: number
      strings: ReturnType<typeof frets>
      origin?: { measureIndex: number; beat: number }
    }
  >()
  let inherited: ReturnType<typeof frets>
  let origin: { measureIndex: number; beat: number } | undefined
  for (const [measureIndex, measure] of track.measures.entries()) {
    const chords = new Map(
      measure.chordSymbols.map(({ beatId, chord }) => [beatId, chord])
    )
    const opening = measure.openingChordPlayback
    let strings = opening === undefined ? inherited : frets(opening)
    for (const [index, beat] of measure.beats.entries()) {
      const chord = chords.get(beat.id)
      if (chord) {
        strings = inherited = frets(chord)
        origin = { measureIndex, beat: index + 1 }
      }
      result.set(beat.id, { beat, beatNumber: index + 1, strings, origin })
    }
  }
  return result
}

function indexTechniques(track: ILXMTrack) {
  const arrows = new Map<string, Arrow>()
  const ties = new Map<string, string>()
  const incoming = new Map<string, Connection[]>()
  const harmonics = new Map<string, 'naturalHarmonic' | 'artificialHarmonic'>()
  for (const item of track.techniques) {
    if ('minString' in item) arrows.set(item.beatId, item)
    else if (item.type === 'traversalTie')
      ties.set(item.toBeatId, item.fromBeatId)
    else if ('toNoteId' in item) {
      // 击勾弦可与滑音共用端点。保留两者，不能因后写入击弦而误要求滑音终点重新起音。
      const links = incoming.get(item.toNoteId) ?? []
      links.push(item)
      incoming.set(item.toNoteId, links)
    } else if (
      item.type === 'naturalHarmonic' ||
      item.type === 'artificialHarmonic'
    )
      harmonics.set(item.fromNoteId, item.type)
  }
  return { arrows, ties, incoming, harmonics }
}

type Techniques = ReturnType<typeof indexTechniques>

interface Tone {
  time: PlaybackBeat
  noteId: string | null
  string: number
  midi: number
  traversed: boolean
}

interface Endpoint extends Tone {
  sound: PlaybackSound
}

/** 自然泛音的 5、7 品按实际泛音音程计算。其余 Core 已支持的泛音点（12、19、24）
 * 与品号相同，未精确支持的位置也按品号近似试听，不能一概当作漏音。 */
function pitchInterval(
  fret: number,
  effect?: 'naturalHarmonic' | 'artificialHarmonic'
) {
  if (effect === 'artificialHarmonic') return fret + 12
  if (effect === 'naturalHarmonic' && fret === 5) return 24
  if (effect === 'naturalHarmonic' && fret === 7) return 19
  return fret
}

/** 一条声音可以跨越多条连线。二分找本拍之前的最后一个音高点，避免拿后续滑音的
 * targetMidi 误判当前弦，长串滑音也无需每拍从曲线起点开始检查。 */
function pitchBoundary(sound: PlaybackSound, tick: number) {
  let low = 0
  let high = sound.pitch.length
  while (low < high) {
    const middle = Math.floor((low + high) / 2)
    if (sound.sourceStartTick + sound.pitch[middle].offsetTicks < tick)
      low = middle + 1
    else high = middle
  }
  // 琶音或扫弦的起音有偏移，滑音斜坡可能整段都落在目标拍内。此时第一个点是
  // 斜坡起点，紧跟的线性变化才是目标音高，不能把斜坡起点当作滑音终点。
  const first = sound.pitch[low]
  return {
    before: sound.midi + (sound.pitch[low - 1]?.semitones ?? 0),
    target: first?.interpolation === 'step' ? sound.pitch[low + 1] : first
  }
}

/** 逐弦连接可与扫弦共存。正常的击勾弦应有独立事件，滑音和延音线则要检查前音
 * 是否确实跨过本拍。没有相应端点（例如反复跳回）时，本拍仍要有自己的起音。 */
function connectedSound(
  { ties, incoming }: Techniques,
  prior: Endpoint,
  { time, noteId, string, midi, traversed }: Tone,
  attack: PlaybackSound | undefined,
  review: (message: string) => void
) {
  const arrowTie =
    traversed && prior.traversed && ties.get(time.beatId) === prior.time.beatId
  const links = noteId
    ? incoming.get(noteId)?.filter((link) => link.fromNoteId === prior.noteId)
    : undefined
  if (!arrowTie && !links?.length) return attack
  const tie = links?.some(({ type }) => type === 'tie')
  const slide = links?.some(
    ({ type }) => type === 'slideUp' || type === 'slideDown'
  )
  const { sound } = prior
  const { before, target } = pitchBoundary(sound, time.startTick)
  const same =
    prior.time.endTick === time.startTick &&
    prior.midi === midi &&
    before === midi
  // 箭头延音只合并参与两次扫弦或琶音的同音弦。换把变音、已推高的弦仍要起音，
  // 不能用同弦尚未结束的声音抵消。逐弦 tie 明确指定同音，变音则需要复核。
  if (tie || slide || (arrowTie && same)) {
    const reached =
      slide &&
      target?.interpolation === 'linear' &&
      sound.sourceStartTick + target.offsetTicks < time.endTick &&
      sound.midi + target.semitones === midi
    if (attack || sound.endTick < time.endTick || !(reached || same))
      review(`第 ${string} 弦试听时连线未按预期延续，请复核两端音高和连接。`)
    return attack ?? sound
  }
  if (links?.length && !links.every(({ type }) => attack?.attack === type))
    review(`第 ${string} 弦试听时击弦或勾弦未生效，请复核两端音高。`)
  return attack
}

function soundKey(
  { visitIndex, beatId }: PlaybackBeat | PlaybackSound,
  string: number
) {
  return `${visitIndex}/${beatId}/${string}`
}

/**
 * 只检查解码后的成品。计划里的起音按到访、拍和弦索引，前音只保留每弦最后一个端点。
 * 常规核对随谱面和展开后的事件数线性增长。反复中的每一遍都检查，同一位置同一问题只报一次。
 */
export function reviewPlayback(
  document: ILXMDocument,
  context: ScoreContext,
  missingSound?: (entry: SourceMeasure, beat: number) => void
): void {
  const track = document.score.tracks[0]
  const plan = createPlaybackPlan(document, { chordCatalog: presets })
  const written = writtenBeats(track)
  const techniques = indexTechniques(track)
  const sounds = new Map(
    plan.sounds.map((sound) => [soundKey(sound, sound.string), sound])
  )
  const reported = new Set<string>()
  const last = new Map<number, Endpoint>()
  let previous: PlaybackBeat | undefined

  for (const time of plan.beats) {
    const { beat, beatNumber, strings, origin } = written.get(time.beatId)!
    const entry = context.measures[time.measureIndex]
    const review = (message: string) => {
      const key = `${beat.id}/${message}`
      if (reported.has(key)) return
      reported.add(key)
      entry.review(message, beatNumber)
    }
    // jumped 是整次小节到访的属性，只有进入该小节的第一拍才断开前音。
    if (
      previous?.endTick !== time.startTick ||
      (time.jumped && previous.visitIndex !== time.visitIndex)
    )
      last.clear()
    previous = time

    const arrow = techniques.arrows.get(beat.id)
    const inRange = (string: number) =>
      !!arrow && arrow.minString <= string && string <= arrow.maxString
    // 纯箭头在 v8 里也编码为休止。只取弦区内非禁奏的指法，和弦发声没有 noteId。
    const pureArrow = arrow && usesChordVoicingForTraversal(beat)
    if (!pureArrow && beat.kind === 'rest') {
      last.clear()
      continue
    }
    const notes = pureArrow
      ? (strings ?? [])
          .filter(({ string, fret }) => inRange(string) && fret !== 'x')
          .map(({ string, fret }) => ({ id: null, string, fret }))
      : beat.notes
    // BUG-104 已提示缺起音的琶音及未知品位占位。原谱明确弹奏的 x 仍须逐弦核对，
    // 即使同拍另一根弦正常发声，也不能掩盖禁奏弦被 Core 静默略过的情况。
    const source = entry.source.beats[beatNumber - 1]?.notes
    const reviewedDashes =
      arrow?.type === 'arpeggio' &&
      beat.notes.filter(({ string, fret }) => inRange(string) && fret === '-')
        .length ===
        arrow.maxString - arrow.minString + 1
    // 弦区外另写的音符即使正常起音，也不能证明箭头奏响。区间被短横占满的琶音
    // 已由 completeArpeggio 提示。其余拍仍须检查混合拍中不在该区间的续音。
    if (
      arrow &&
      !reviewedDashes &&
      !notes.some(({ string, fret }) => inRange(string) && fret !== '-')
    ) {
      review('试听时箭头范围内没有起音，请复核弦区间和和弦指法。')
      if (pureArrow && origin)
        missingSound?.(context.measures[origin.measureIndex], origin.beat)
    }
    if (isPureTabContinuationBeat(beat)) {
      // 全拍短横的弦号只是排版位置。检查所有仍发声的弦，包括跨拍的 Let Ring。
      const active = [...last.values()].filter(
        ({ sound }) => sound.endTick >= time.startTick
      )
      if (
        !reviewedDashes &&
        (!active.length ||
          active.some(({ sound }) => sound.endTick < time.endTick))
      )
        review('试听时延音没有连续发声，请复核前音、休止或反复边界。')
      continue
    }

    for (const { id, string, fret } of notes) {
      const prior = last.get(string)
      if (fret === '-') {
        if (
          !(reviewedDashes && inRange(string)) &&
          (!prior || prior.sound.endTick < time.endTick)
        )
          review(`第 ${string} 弦试听时未能续音，请复核前音和延音标记。`)
        continue
      }
      const position =
        fret === 'x'
          ? strings?.find((point) => point.string === string)?.fret
          : fret
      if (typeof position !== 'number') {
        last.delete(string)
        const originals = source?.filter((note) => note.string === string)
        const placeholder = originals?.length
          ? !originals.some((note) => note.fret === 'x')
          : arrow?.type === 'arpeggio' && inRange(string)
        if (!placeholder) {
          review(`第 ${string} 弦试听时未发声，请复核和弦指法和禁奏标记。`)
          if (origin)
            missingSound?.(context.measures[origin.measureIndex], origin.beat)
        }
        continue
      }
      // 数字音独立于和弦。泛音按 Core 的实际起音音程核对，推弦、滑音则在起音后变调。
      const interval = pitchInterval(
        position,
        id ? techniques.harmonics.get(id) : undefined
      )
      const midi = track.tuning.strings[string - 1].midi + track.capo + interval
      const tone = {
        time,
        noteId: id,
        string,
        midi,
        traversed: inRange(string)
      }
      const attack = sounds.get(soundKey(time, string))
      const sound = prior
        ? connectedSound(techniques, prior, tone, attack, review)
        : attack
      if (
        !sound ||
        (attack &&
          (attack.midi !== midi ||
            attack.startTick < time.startTick ||
            attack.startTick >= time.endTick ||
            attack.endTick < time.endTick))
      ) {
        review(`第 ${string} 弦试听时起音缺失或音高不符，请复核品位和指法。`)
        last.delete(string)
      } else last.set(string, { ...tone, sound })
    }
    // 纯箭头会中断其余弦的前音。先处理箭头上的连线，再清理未参与本拍的弦。
    if (pureArrow)
      for (const [string, endpoint] of last)
        if (endpoint.time !== time) last.delete(string)
  }
}
