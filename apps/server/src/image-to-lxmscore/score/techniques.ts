import {
  GUITAR_STRING_COUNT,
  createPlaybackPlan,
  validateTechnique,
  type ILXMBeat,
  type ILXMTechnique,
  type ILXMTrack,
  type PlaybackSound
} from '@liuxianmao/lxm-editor'
import type { ScoreContext } from './context.ts'
import { completeArpeggio } from './repair.ts'
import {
  hammerReview,
  indexTechniques,
  resolveConnections,
  resolveHammerOns,
  type Connection,
  type Position,
  type TechniqueMark
} from './technique-positions.ts'

type Arrow = Extract<ILXMTechnique, { minString: number }>

/** 每条候选都与已接受的技巧一起检查。冲突时保留先前结果并定位本次标记，不批量清理。 */
function append(
  track: ILXMTrack,
  mark: TechniqueMark,
  technique: ILXMTechnique
) {
  const result = validateTechnique(track, technique)
  if (!result.ok) {
    mark.review(
      `${result.error.message.replaceAll('Beat', '节拍')}，请核对演奏技巧。`
    )
    return false
  }
  track.techniques.push(technique)
  mark.results.push(technique)
  return true
}

/** 先固定每拍唯一的扫弦或琶音，方向与上下端点分别处理，避免按模型返回顺序反转箭头。 */
function applyArrows(
  { track, ids }: ScoreContext,
  marks: TechniqueMark[],
  connected: Set<ILXMBeat>
) {
  const arrows = new Map<ILXMBeat, Arrow>()
  for (const mark of marks) {
    const { id, at, source, review } = mark
    if (source.type !== 'arpeggio' && source.type !== 'strum') continue
    const { beat } = at
    const previous = arrows.get(beat)
    if (previous) {
      review(
        previous.type === 'arpeggio' && source.type === 'arpeggio'
          ? '同拍有重复的琶音标记，已保留第一个，请核对弦区间和方向。'
          : '同拍有多个扫弦或琶音标记，已保留第一个，请核对弦区间和方向。'
      )
      continue
    }
    const minString = Math.min(source.minString, source.maxString)
    const maxString = Math.max(source.minString, source.maxString)
    if (
      !Number.isInteger(minString) ||
      !Number.isInteger(maxString) ||
      minString < 1 ||
      maxString > GUITAR_STRING_COUNT ||
      minString === maxString
    ) {
      if (source.type === 'arpeggio')
        throw at.entry.invalid('的琶音弦区间无效。')
      review('扫弦弦区间无效，已保留原音符，请核对。')
      continue
    }
    if (minString !== source.minString)
      review(
        `${source.type === 'arpeggio' ? '琶音' : '扫弦'}弦区间已按弦号排序，请核对箭头方向。`
      )
    const target = { id, beatId: beat.id, minString, maxString }
    const arrow: Arrow =
      source.type === 'arpeggio'
        ? { ...target, type: source.type, direction: source.direction }
        : { ...target, type: source.type, stroke: source.stroke }
    if (!append(track, mark, arrow)) continue
    arrows.set(beat, arrow)
    // 有弧线时保留原图空拍，由当前和弦取音。仅无连接的琶音沿用 BUG-104 补音与提示。
    if (source.type === 'arpeggio' && !connected.has(beat)) {
      completeArpeggio(
        beat.notes,
        minString,
        maxString,
        ids.createNoteId,
        review
      )
      if (beat.notes.length) beat.kind = 'notes'
    }
  }
  return arrows
}

/** 数字和原图明确写出的 x 可作起音。缺品占位、补音以及延音短横都不能凭空提供技巧端点。 */
function onset({ beat, entry, beatNumber }: Position, string: number) {
  const note = beat.notes.find((item) => item.string === string)
  if (!note || note.fret === '-') return
  if (
    note.fret === 'x' &&
    !entry.source.beats[beatNumber - 1].notes.some(
      (item) => item.string === string && item.fret === 'x'
    )
  )
    return
  return note
}

/** 单音与单拍技巧先于连接落谱，使试听可以反映泛音带来的音高变化。 */
function applySingleTargets(track: ILXMTrack, marks: TechniqueMark[]) {
  const picks = new Set<ILXMBeat>()
  for (const mark of marks) {
    const { id, source, at, review } = mark
    const { beat } = at
    if (source.type === 'pickStroke') {
      // Core 检查单音数量，另排除唯一音为短横以及同拍方向互相矛盾的情况。
      if (
        beat.notes.length !== 1 ||
        !onset(at, beat.notes[0].string) ||
        picks.has(beat)
      ) {
        review('拨片方向只能标在单个起音上，同拍不能重复，请核对。')
        continue
      }
      if (
        append(track, mark, {
          id,
          type: source.type,
          beatId: beat.id,
          stroke: source.stroke
        })
      )
        picks.add(beat)
      continue
    }
    if (
      !('string' in source) ||
      'edge' in source ||
      'toMeasure' in source ||
      source.type === 'hammerOn'
    )
      continue
    const note = onset(at, source.string)
    if (!note) {
      review('该弦缺少可标注技巧的起音，已保留原音符，请核对。')
      continue
    }
    const fromNoteId = note.id
    if (source.type === 'bend') {
      const { semitones } = source
      if (semitones !== 1 && semitones !== 2) {
        review('推弦幅度应为一个或两个半音，请核对。')
        continue
      }
      append(track, mark, { id, type: source.type, fromNoteId, semitones })
    } else if (source.type === 'trill') {
      // Core 的领域规则会核对范围和主品位，文档结构还要求辅助品为整数。
      const { auxiliaryFret } = source
      if (!Number.isInteger(auxiliaryFret)) {
        review('颤音奏辅助品位应为整数，请核对。')
        continue
      }
      append(track, mark, { id, type: source.type, fromNoteId, auxiliaryFret })
    } else append(track, mark, { id, type: source.type, fromNoteId })
  }
}

/**
 * 此时还没有延音线或滑音，每个实际起音都能按拍和弦号独立定位。直接复用 Core 解析
 * 指法继承、禁奏弦和泛音。缺图时不用外部默认把位推断音高，避免换库后连到不同的音。
 * 反复段的同一拍只按书写位置寻址，不把跳回时相邻的两拍误作谱上的前后端点。
 */
function soundingPitches(track: ILXMTrack) {
  const pitches = new Map<string, Map<number, PlaybackSound>>()
  for (const sound of createPlaybackPlan(track).sounds) {
    const strings =
      pitches.get(sound.beatId) ?? new Map<number, PlaybackSound>()
    strings.set(sound.string, sound)
    pitches.set(sound.beatId, strings)
  }
  return (at: Position, string: number) => pitches.get(at.beat.id)?.get(string)
}

type Pitch = ReturnType<typeof soundingPitches>

/** 推弦或颤音结束时可能已离开起音音高。Core 只延续未变音的同音弦，其余弦重新起音。 */
function canSustain(start?: PlaybackSound, end?: PlaybackSound) {
  return (
    start &&
    end &&
    start.midi === end.midi &&
    (start.pitch.at(-1)?.semitones ?? 0) === 0
  )
}

/**
 * 箭头间一条弧线只计一次。至少一端为纯箭头时交给 Core 按重叠声部延音；
 * 若两端都有逐弦音，按实际发声的同弦同音逐个生成 tie，保留换音和弦区外的原音符。
 */
function applyTraversalTie(
  { track, ids }: ScoreContext,
  { mark, from, to }: Connection,
  arrows: Map<ILXMBeat, Arrow>,
  pitch: Pitch
) {
  const left = arrows.get(from.beat)
  const right = arrows.get(to.beat)
  if (!left || !right || from.order + 1 !== to.order) {
    mark.review('延音线两端应为相邻的扫弦或琶音，请核对连接位置。')
    return
  }
  const first = Math.max(left.minString, right.minString)
  const last = Math.min(left.maxString, right.maxString)
  const pure = !from.beat.notes.length || !to.beat.notes.length
  let matched = false
  for (let string = first; string <= last; string++) {
    const a = onset(from, string)
    const b = onset(to, string)
    if ((from.beat.notes.length && !a) || (to.beat.notes.length && !b)) continue
    if (!canSustain(pitch(from, string), pitch(to, string))) continue
    matched = true
    if (pure) {
      append(track, mark, {
        id: mark.id,
        type: 'traversalTie',
        fromBeatId: from.beat.id,
        toBeatId: to.beat.id
      })
      return
    }
    if (a && b)
      append(track, mark, {
        id: mark.results.length ? ids.createTechniqueId() : mark.id,
        type: 'tie',
        fromNoteId: a.id,
        toNoteId: b.id
      })
  }
  if (!matched)
    mark.review(
      '扫弦或琶音之间没有可确认的同弦同音，已保留原音符，请核对延音线和指法。'
    )
}

/** 先核对实际音高，再由 Core 检查前后顺序、同弦下一音、休止、相邻拍和技巧互斥关系。 */
function applyConnection(
  context: ScoreContext,
  link: Connection,
  arrows: Map<ILXMBeat, Arrow>,
  pitch: Pitch
) {
  const { mark, from, to } = link
  const { source, id, review } = mark
  const { type } = source
  if (type === 'traversalTie')
    return applyTraversalTie(context, link, arrows, pitch)
  if (type === 'palmMute' || type === 'letRing') {
    append(context.track, mark, {
      id,
      type,
      fromBeatId: from.beat.id,
      toBeatId: to.beat.id
    })
    return
  }
  if (
    source.type !== 'hammerOn' &&
    source.type !== 'pullOff' &&
    source.type !== 'slideUp' &&
    source.type !== 'slideDown' &&
    source.type !== 'tie'
  )
    return
  const { string } = source
  const a = onset(from, string)
  const b = onset(to, string)
  // BUG-104 击弦必须来自明确的数字品位，不能因本次补上了指法就接受原先不确定的 H。
  if (
    type === 'hammerOn' &&
    (typeof a?.fret !== 'number' ||
      typeof b?.fret !== 'number' ||
      a.fret >= b.fret)
  ) {
    review(hammerReview(string))
    return
  }
  const start = pitch(from, string)
  const end = pitch(to, string)
  if (
    !a ||
    !b ||
    start === undefined ||
    end === undefined ||
    (type === 'tie'
      ? !canSustain(start, end)
      : type === 'hammerOn' || type === 'slideUp'
        ? start.midi >= end.midi
        : start.midi <= end.midi)
  ) {
    review('缺少符合技巧方向或延音条件的同弦起音，已保留原音符，请核对连接。')
    return
  }
  append(context.track, mark, {
    id,
    type: source.type,
    fromNoteId: a.id,
    toNoteId: b.id
  })
}

/** 全谱音符、指法和补休止都已确定。分阶段校验依赖，最终按原拍序交付并按原图标记计数。 */
export function applyTechniques(context: ScoreContext): void {
  const index = indexTechniques(context)
  const { marks } = index
  if (!marks.length) return
  const { links, connected } = resolveConnections(index)
  const { track } = context
  const initial = track.techniques.length
  const arrows = applyArrows(context, marks, connected)
  applySingleTargets(track, marks)
  resolveHammerOns(index, links)
  if (links.size) {
    const pitch = soundingPitches(track)
    for (const mark of marks) {
      const link = links.get(mark)
      if (!link) continue
      applyConnection(context, link, arrows, pitch)
      // 跨页两侧各有一个可见端点，两页分别记覆盖数，轨道只写一次连接。
      if (mark.results.length) link.incoming?.at.entry.count('techniques')
      else
        link.incoming?.review(
          '跨页技巧与前页端点不兼容，已保留原音符，请核对连接。'
        )
    }
  }
  track.techniques.length = initial
  for (const mark of marks) {
    if (!mark.results.length) continue
    mark.at.entry.count('techniques')
    track.techniques.push(...mark.results)
  }
}
