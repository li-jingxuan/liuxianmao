import type {
  AudioAnalysis,
  AudioBinding,
  AudioIssue,
  AudioResult
} from './audio-contract'
import {
  CURRENT_SCHEMA_VERSION,
  LXM_KEY_SIGNATURES,
  LXM_RHYTHM_BASES,
  SCORE_DOCUMENT_SCHEMA,
  STANDARD_GUITAR_TUNING
} from './core/constants'
import { createTuningPreset, parsePitchMidi } from './core/document/tuning'
import { copyChordPreset } from './core/chords/chord-presets'
import {
  CHORD_QUALITIES,
  type ChordQuality,
  inspectCatalogVoicing
} from './core/chords/chord-catalog'
import { createPlaybackPlan } from './core/playback/plan'
import type { ILXMDocument, ILXMMeasure, ILXMTrack } from './core/types'
import { decodeScoreFile, serializeScoreFile } from './score-file'

export interface AudioSettings {
  key: '智能推荐' | 'C' | 'D' | 'G'
  keep: boolean
  level: '初级' | '中级' | '高级'
  capo: '自动' | number
  numbers: boolean
  chords: boolean
  chart: boolean
  segments: boolean
  lyrics: boolean
  tech: boolean
}

export const defaultAudioSettings = (): AudioSettings => ({
  key: '智能推荐',
  keep: true,
  level: '初级',
  capo: '自动',
  numbers: true,
  chords: true,
  chart: true,
  segments: true,
  lyrics: true,
  tech: true
})

const pc = (n: number) => ((n % 12) + 12) % 12
const nameOf = (n: number) => LXM_KEY_SIGNATURES[pc(n)]!
const pitch = (name: string) =>
  parsePitchMidi(`${name.replace('♯', '#').replace('♭', 'b')}4`)

/** 只枚举真实可弹的整曲方案。优先保音高；指定夹位和指法同时存在时才可能需要移调。 */
function resolveShape(one: number, pitches: number[], settings: AudioSettings) {
  const choices = []
  const lowest = Math.min(...pitches)
  const highest = Math.max(...pitches)
  for (let capo = 0; capo <= 12; capo++) {
    if (settings.capo !== '自动' && settings.capo !== capo) continue
    for (let delta = -6; delta <= 6; delta++) {
      if (settings.keep && delta !== 0) continue
      const shape = nameOf(one + delta - capo)
      if (settings.key !== '智能推荐' && settings.key !== shape) continue
      if (lowest + delta < 40 + capo || highest + delta > 88) continue
      const rank =
        Math.abs(delta) * 100 + capo + (['C', 'G'].includes(shape) ? 0 : 3)
      choices.push({ shape, key: nameOf(one + delta), capo, delta, rank })
    }
  }
  const choice = choices.sort((a, b) => a.rank - b.rank)[0]
  if (!choice)
    throw new Error('当前指法、音高与夹位无法同时满足，请更换指法或夹位。')
  return choice
}

/** 由音高直接求相对品。难度只调整换把、低把位和换弦的代价，不允许折八度或删除音。 */
function finger(
  midi: number,
  capo: number,
  level: AudioSettings['level'],
  prev?: { string: number; fret: number }
) {
  const positions = STANDARD_GUITAR_TUNING.flatMap(({ index, midi: open }) => {
    const fret = midi - open - capo
    if (fret < 0 || fret + capo > 24) return []
    const move = prev ? Math.abs(prev.fret - fret) : 0
    const cross = prev ? Math.abs(prev.string - index) : 0
    const cost =
      level === '初级'
        ? fret * 3 + move + cross
        : level === '中级'
          ? fret + move * 2 + cross * 2
          : Math.abs(fret - 5) + move + cross * 3
    return [{ string: index, fret, cost }]
  })
  const best = positions.sort((a, b) => a.cost - b.cost)[0]
  if (!best) throw new Error('旋律超出吉他可弹音域。')
  return best
}

export function audioNumberedToken(midi: number, one: number) {
  const offset = midi - one
  const octave = Math.floor(offset / 12)
  return (
    ['1', '#1', '2', '#2', '3', '4', '#4', '5', '#5', '6', '#6', '7'][
      pc(offset)
    ]! + (octave < 0 ? '.' : "'").repeat(Math.abs(octave))
  )
}

/** 每节以真实起点定位，末端哨兵不另生成一节。只在相邻锚点间插值，拒绝用固定 BPM 外推。 */
export function audioBars(analysis: AudioAnalysis) {
  const { source, anchors } = analysis
  const starts = anchors.filter(
    (a) => a.tick === 0 && a.frame < source.endFrame
  )
  if (
    !starts.length ||
    starts.length > 1000 ||
    !Number.isSafeInteger(source.sampleRate) ||
    source.sampleRate <= 0 ||
    source.startFrame < 0 ||
    source.endFrame > source.validFrames ||
    anchors[0]?.quarter !== 0 ||
    starts[0]!.frame !== source.startFrame ||
    anchors.at(-1)?.frame !== source.endFrame ||
    anchors.some(
      (a, i) =>
        !Number.isSafeInteger(a.frame) ||
        !Number.isFinite(a.bpm) ||
        !Number.isFinite(a.quarter) ||
        a.bpm < 20 ||
        a.bpm > 300 ||
        (i > 0 &&
          (a.frame <= anchors[i - 1]!.frame ||
            a.quarter <= anchors[i - 1]!.quarter))
    )
  )
    throw new Error('原曲时间锚点不完整。')
  return starts.map((a, i) => {
    const end = starts[i + 1] ?? anchors.at(-1)!
    if (a.measure !== i + 1) throw new Error('小节编号不连续。')
    return {
      ...a,
      endFrame: end.frame,
      endQuarter: end.quarter,
      startMs: Math.floor((a.frame * 1000) / source.sampleRate),
      endMs: Math.ceil((end.frame * 1000) / source.sampleRate)
    }
  })
}

function tickAt(anchors: AudioAnalysis['anchors'], frame: number) {
  let left = 0,
    right = anchors.length - 1
  while (right - left > 1) {
    const mid = (left + right) >> 1
    if (anchors[mid]!.frame <= frame) left = mid
    else right = mid
  }
  const a = anchors[left]!,
    b = anchors[right]!
  if (!Number.isSafeInteger(frame) || frame < a.frame || frame > b.frame)
    throw new Error('音符超出选区。')
  return (
    Math.round(
      (a.quarter +
        ((frame - a.frame) / (b.frame - a.frame)) * (b.quarter - a.quarter)) *
        8
    ) * 120
  )
}

// 模型与历史成品可能使用常见缩写。大写 M 表示大调，不能先转成小写 m；
// 未知扩展音不降级成大三和弦，避免展示来源没有给出的性质。
const qualityAliases = new Map<string, ChordQuality>([
  ['maj', 'major'],
  ['min', 'm'],
  ['minor', 'm'],
  ['min7', 'm7'],
  ['minor7', 'm7'],
  ['major7', 'maj7'],
  ['min6', 'm6'],
  ['min9', 'm9'],
  ['min7b5', 'm7b5']
])
export function normalizeAudioChordQuality(
  value: string
): ChordQuality | undefined {
  const raw = value.trim()
  if (raw === 'M') return 'major'
  if (raw === 'M7') return 'maj7'
  if (/^M\d/.test(raw)) return
  const lower = raw.toLowerCase()
  return qualityAliases.get(lower) ?? CHORD_QUALITIES.find((q) => q === lower)
}

/** 旧版可把自由文本和弦标为完整，但谱中没有相应标记。取回时只修正本机分析副本，
 * 新单在发布前执行同一检查。重复落点不能覆盖已确认的性质，量化到尾端也不得假报完整。 */
export function normalizeAudioHarmony(
  analysis: AudioAnalysis,
  issues: AudioIssue[]
) {
  const occupied = new Set<number>()
  const chords: AudioAnalysis['chords'] = []
  const { source, anchors } = analysis
  const end = tickAt(anchors, source.endFrame)
  for (const chord of analysis.chords) {
    const quality = normalizeAudioChordQuality(chord.quality)
    if (
      !quality ||
      pitch(chord.root) === null ||
      pitch(chord.bass) === null ||
      chord.startFrame < source.startFrame ||
      chord.startFrame >= source.endFrame
    )
      continue
    const at = tickAt(anchors, chord.startFrame)
    if (at >= end || occupied.has(at)) continue
    occupied.add(at)
    chords.push({ ...chord, quality })
  }
  const status = !chords.length
    ? 'unavailable'
    : chords.length < analysis.chords.length
      ? 'partial'
      : analysis.layers.chords
  const normalized: AudioAnalysis = {
    ...analysis,
    chords,
    layers: { ...analysis.layers, chords: status }
  }
  if (
    status === 'available' ||
    issues.some((q) => q.kind === 'layer' && q.reason.includes('和弦'))
  )
    return { analysis: normalized, issues }
  const missing: AudioIssue = {
    id: 'audio-chords-missing',
    kind: 'layer',
    startFrame: source.startFrame,
    endFrame: source.endFrame,
    reason: '部分或全部和弦无法确认。'
  }
  return { analysis: normalized, issues: [...issues, missing] }
}

/** 和弦名和图都用指法音。可靠预设不足时仅保留名称，尤其不可把根音图冒充指定转位。 */
function chordOf(
  chord: AudioAnalysis['chords'][number],
  offset: number,
  chart: boolean
) {
  const root = pitch(chord.root),
    bass = pitch(chord.bass)
  const quality = normalizeAudioChordQuality(chord.quality)
  if (root === null || bass === null || !quality) return
  const rootPc = pc(root + offset),
    bassPc = pc(bass + offset)
  const name =
    nameOf(rootPc) +
    (quality === 'major' ? '' : quality) +
    (bassPc !== rootPc ? `/${nameOf(bassPc)}` : '')
  const preset = chart ? copyChordPreset(name) : null
  const diagram =
    preset &&
    inspectCatalogVoicing(
      { rootPc, quality },
      { ...preset, id: name, label: name, bassPc }
    ).valid
      ? preset.diagram
      : null
  return { name, diagram }
}

/** 服务端基础谱和浏览器每次预览都从同一份不可变分析重建。edits 为源音，绝不在已移调的谱上叠加。 */
export function arrangeAudioScore(
  analysis: AudioAnalysis,
  issues: AudioIssue[],
  settings: AudioSettings,
  edits: Record<string, number> = {}
) {
  const bars = audioBars(analysis)
  const one = analysis.keyRegions[0]?.oneMidi
  if (
    analysis.schemaVersion !== 1 ||
    one === undefined ||
    !Number.isInteger(one) ||
    one < 0 ||
    one > 127 ||
    analysis.melody.length > 20000
  )
    throw new Error('无法解析主旋律或调性。')
  const tick = (frame: number) => tickAt(analysis.anchors, frame)
  const notes = analysis.melody
    .filter((n) => settings.segments || n.voice !== 'instrumental')
    .map((n) => ({
      id: n.noteId,
      start: tick(n.startFrame),
      end: tick(n.endFrame),
      midi: Object.hasOwn(edits, n.noteId) ? edits[n.noteId]! : n.soundingMidi
    }))
    .sort((a, b) => a.start - b.start)
  if (!notes.length) throw new Error('没有可用主旋律，请保留器乐段。')
  if (
    new Set(notes.map((n) => n.id)).size !== notes.length ||
    notes.some(
      (n, i) =>
        !Number.isInteger(n.midi) ||
        n.end <= n.start ||
        (i > 0 && notes[i - 1]!.end > n.start)
    )
  )
    throw new Error('主旋律重叠或时值过短，无法忠实记谱。')
  const arrangement = resolveShape(
    one,
    notes.map((n) => n.midi),
    settings
  )
  const { capo, delta, key } = arrangement
  const track: ILXMTrack = {
    id: 'guitar',
    name: '吉他',
    instrument: 'guitar',
    capo,
    tuning: createTuningPreset('standard'),
    startBarline: 'none',
    techniques: [],
    numberedMarks: [],
    measures: []
  }
  const bindings: AudioBinding[] = []
  const chords = new Map<number, ReturnType<typeof chordOf>>()
  if (settings.chords)
    for (const chord of analysis.chords)
      chords.set(
        tick(chord.startFrame),
        chordOf(chord, delta - capo, settings.chart)
      )
  const gaps = issues
    .filter((q) => q.kind === 'gap')
    .map((q) => [tick(q.startFrame), tick(q.endFrame)] as const)
  // 每个分界只量化一次；和弦变化和小节线可拆开持续音，但前后片必须连线且保持弦品。
  const boundaries = [
    ...new Set([
      ...notes.flatMap((n) => [n.start, n.end]),
      ...chords.keys(),
      ...gaps.flat(),
      ...bars.map((b) => tick(b.endFrame))
    ])
  ].sort((a, b) => a - b)
  let cursor = 0,
    index = 0
  let position: ReturnType<typeof finger> | undefined
  for (const bar of bars) {
    const start = tick(bar.frame),
      end = tick(bar.endFrame)
    const [numerator, denominator] = bar.meter
    if (end <= start || end - start > (3840 * numerator) / denominator)
      throw new Error('小节时值与拍号不符。')
    const section = analysis.sections.find(
      (s) => s.startFrame >= bar.frame && s.startFrame < bar.endFrame
    )
    const measure: ILXMMeasure = {
      id: `m${bar.measure}`,
      timeSignature: { numerator, denominator },
      barline: 'single',
      chordSymbols: [],
      lyrics: [],
      beats: [],
      tuplets: [],
      numberedVoice: { events: [], tuplets: [] }
    }
    if (section) measure.sectionLabel = section.label
    if (end - start !== (3840 * numerator) / denominator)
      measure.actualDurationTicks = end - start
    track.measures.push(measure)
    for (let at = start; at < end;) {
      while (boundaries[cursor]! <= at) cursor++
      while (notes[index] && notes[index]!.end <= at) index++
      const note =
        notes[index] && notes[index]!.start <= at ? notes[index] : undefined
      const available = boundaries[cursor]! - at
      const power = LXM_RHYTHM_BASES.findIndex(
        (_, i) => 3840 / 2 ** i <= available
      )
      if (power < 0) throw new Error('无法表示的拍点间隔。')
      const rhythm = { base: LXM_RHYTHM_BASES[power]!, dots: 0 }
      const id = `${measure.id}b${measure.beats.length}`,
        local = at - start
      const chord = chords.get(at)
      if (chord)
        measure.chordSymbols.push({
          id: `${id}c`,
          beatId: id,
          display: chord.diagram ? 'nameAndDiagram' : 'name',
          chord
        })
      const event = { id: `${id}e`, tick: local, rhythm }
      if (note) {
        const previous = bindings.at(-1)
        const tied = previous?.noteId === note.id
        if (!tied)
          position = finger(note.midi + delta, capo, settings.level, position)
        const tabNoteId = `${id}n`,
          numberedItemId = `${id}i`
        measure.beats.push({
          id,
          tick: local,
          rhythm,
          kind: 'notes',
          notes: [
            { id: tabNoteId, string: position!.string, fret: position!.fret }
          ]
        })
        if (settings.numbers)
          measure.numberedVoice.events.push({
            ...event,
            kind: 'notes',
            items: [
              { id: numberedItemId, token: audioNumberedToken(note.midi, one) }
            ]
          })
        if (tied) {
          track.techniques.push({
            id: `${id}t`,
            type: 'tie',
            fromNoteId: previous.tabNoteId,
            toNoteId: tabNoteId
          })
          if (settings.numbers)
            track.numberedMarks.push({
              id: `${id}l`,
              type: 'tie',
              fromItemId: previous.numberedItemId!,
              toItemId: numberedItemId
            })
        }
        bindings.push({
          noteId: note.id,
          measure: bar.measure,
          tick: local,
          tabNoteId,
          ...(settings.numbers ? { numberedItemId } : {})
        })
      } else {
        measure.beats.push({ id, tick: local, rhythm, kind: 'rest', notes: [] })
        if (settings.numbers)
          measure.numberedVoice.events.push(
            gaps.some(([a, b]) => at >= a && at < b)
              ? { ...event, kind: 'gap', items: [] }
              : {
                  ...event,
                  kind: 'rest',
                  items: [{ id: `${id}i`, token: '0' }]
                }
          )
      }
      at += 3840 / 2 ** power
    }
  }
  const tempos = bars
    .map((b) => ({ bpm: b.bpm, weight: b.endQuarter - b.quarter }))
    .sort((a, b) => a.bpm - b.bpm)
  let weight = bars.at(-1)!.endQuarter / 2
  const tempoBpm = Math.round(
    tempos.find((t) => (weight -= t.weight) <= 0)!.bpm
  )
  const document: ILXMDocument = {
    schema: SCORE_DOCUMENT_SCHEMA,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    documentRevision: 1,
    score: {
      id: 'audio-score',
      title: '听歌扒谱',
      arranger: '六线猫 AI',
      keySignature: key,
      tempoBpm,
      meta: {},
      tracks: [track]
    }
  }
  const file = serializeScoreFile(document)
  if (!file.ok) throw new Error(file.errors.join('；'))
  const checked = decodeScoreFile(new TextEncoder().encode(file.text))
  if (!checked.ok) throw new Error(checked.errors.join('；'))
  // 引用合法仍可能有重复起音或二次移调。逐音比较实际播放计划，失败不发布或覆盖已应用版本。
  const plan = createPlaybackPlan(checked.document)
  if (
    plan.durationTicks !== tick(analysis.source.endFrame) ||
    plan.sounds.length !== notes.length ||
    plan.sounds.some(
      (sound, i) =>
        sound.midi !== notes[i]!.midi + delta ||
        sound.startTick !== notes[i]!.start ||
        sound.endTick !== notes[i]!.end
    )
  )
    throw new Error('播放计划与主旋律不一致。')
  return {
    document: checked.document,
    bindings,
    arrangement: { ...arrangement, conflict: '' },
    text: file.text
  }
}

export function compileAudioScore(
  analysis: AudioAnalysis,
  issues: AudioIssue[]
): AudioResult {
  const normalized = normalizeAudioHarmony(analysis, issues)
  const { text, bindings } = arrangeAudioScore(
    normalized.analysis,
    normalized.issues,
    defaultAudioSettings()
  )
  return { ...normalized, bindings, baseLxmText: text, compilerVersion: '1' }
}
