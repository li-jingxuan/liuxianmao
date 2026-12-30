// @env node
import {
  audioBars,
  LXM_RHYTHM_BASES,
  type AudioAnalysis,
  type ILXMRhythm
} from '@liuxianmao/lxm-editor'
import { measureEnvelope } from './pulse.ts'

/** 原音包络仅提供拍点旁证。只留局部上升峰，相隔不足 50 ms 的冲击保留较强者；
 * 去掉噪声底及增幅过小的峰，不把 PCM 或响度序列放进结果。 */
export function tabPulseFrames(analysis: AudioAnalysis, pcm: Buffer) {
  const { source } = analysis
  const { level, attack } = measureEnvelope(source, pcm)
  const floor = Math.max(16, level.reduce((max, x) => Math.max(max, x), 0) / 64)
  const frames: number[] = []
  let last = -10
  for (let i = 2; i < attack.length; i++) {
    if (
      level[i] < floor ||
      attack[i] < 0.08 ||
      attack[i] <= attack[i - 1] ||
      attack[i] < attack[i + 1]
    )
      continue
    if (i - last < 5) {
      if (attack[i] <= attack[last]) continue
      frames.pop()
    }
    frames.push(source.startFrame + Math.floor((i * source.sampleRate) / 100))
    last = i
  }
  return frames
}

// 每个四分音符 960 tick。附点用一次即可；双附点、附点三十二分不参与简化。
const values = LXM_RHYTHM_BASES.flatMap((base, i) =>
  (i === 5 ? [0] : [0, 1]).map((dots) => ({
    ticks: (3840 / 2 ** i) * (1 + dots / 2),
    rhythm: { base, dots }
  }))
).sort((a, b) => b.ticks - a.ticks)

/** 独立拼写一段固定时值，优先整段附点。拆分时让后半段尽量回到正拍，
 * 例如弱位延到下拍时先写短片；不改变起止点，也不跨小节借用下一节容量。 */
export function spell(at: number, end: number, compact = false) {
  const parts: { tick: number; rhythm: ILXMRhythm }[] = []
  while (at < end) {
    const available = end - at
    const limit =
      at % 960 && !values.some((v) => v.ticks === available)
        ? Math.min(available, 960 - (at % 960))
        : available
    // 七个三十二分等非标准长度优先拆成两段常用时值；避免贪心先取附点，
    // 最后剩一枚孤立的三十二分。所有拆分均固定在已有起止内。
    const regular =
      compact && !values.some((v) => v.ticks === available)
        ? values.find(
            (v) =>
              v.ticks >= 240 &&
              v.ticks <= limit &&
              values.some(
                (w) => w.ticks >= 240 && w.ticks === available - v.ticks
              )
          )
        : undefined
    const part = regular ?? values.find((v) => v.ticks <= limit)
    if (!part) throw new Error('分层谱存在不可表示的时值。')
    parts.push({ tick: at, rhythm: part.rhythm })
    at += part.ticks
  }
  return parts
}

type Note = AudioAnalysis['melody'][number]
export type TimedNote = Note & { start: number; end: number }
type Path = { cost: number; note: TimedNote; previous?: Path }

/** 和弦变化不再作为旋律的强制切分点。按起音、收音、净时值三项硬约束分别找
 * 有效格点，保留原起音与一格以上的换气。仅比较同一声部的上一处收音：
 * 固定收音后未来约束完全相同，所以每个收音只保留代价最低的前缀。 */
function timeNotes(
  notes: Note[],
  tick: (frame: number) => number,
  total: number,
  original: (frame: number) => number,
  perSecond: number,
  compact: boolean
) {
  let previous: (Path | undefined)[] = [undefined]
  function choices(frame: number, tolerance: number) {
    const center = tick(frame)
    return [center, center - 120, center + 120].filter(
      (t) =>
        t >= 0 &&
        t <= total &&
        Math.abs(t - original(frame)) <= tolerance * perSecond
    )
  }
  for (const n of notes) {
    const starts = choices(n.startFrame, 0.08)
    const ends = choices(n.endFrame, 0.12)
    const next = new Map<number, Path>()
    const duration = original(n.endFrame) - original(n.startFrame)
    for (const path of previous) {
      for (const start of starts) {
        const gap = start - (path?.note.end ?? 0)
        // 共享同一采样帧的收音/重起只能落在同一拍位。不能为了凑成两个
        // 普通时值，把上一音提前收掉、下一音延后，凭空插入换气。
        if (
          gap < 0 ||
          (path && n.startFrame < path.note.endFrame) ||
          (path && n.startFrame === path.note.endFrame && gap !== 0) ||
          (path &&
            !gap &&
            original(n.startFrame) - original(path.note.endFrame) >= 120)
        )
          continue
        for (const end of ends) {
          const length = end - start
          if (length <= 0 || Math.abs(length - duration) > 0.12 * perSecond)
            continue
          // 优先八分/十六分，不把高精度切分或真实重起强改成均分节奏。
          const cost =
            (path?.cost ?? 0) +
            ((start - original(n.startFrame)) / 120) ** 2 +
            ((end - original(n.endFrame)) / 120) ** 2 +
            (start % 240 ? 0.85 : start % 480 ? 0.1 : 0) +
            (end % 240 ? 0.75 : 0) +
            (compact && (start % 240 || end % 240) ? 1.4 : 0) +
            (values.some((v) => v.ticks === length) ? 0 : 0.5) +
            (gap === 120 ? 0.6 : 0)
          if (cost < (next.get(end)?.cost ?? Infinity))
            next.set(end, { cost, note: { ...n, start, end }, previous: path })
        }
      }
    }
    if (!next.size) throw new Error('旋律无法在原音误差范围内记谱。')
    previous = [...next.values()]
  }
  const result: TimedNote[] = []
  let path = previous.sort((a, b) => a!.cost - b!.cost)[0]
  while (path) {
    result.push(path.note)
    path = path.previous
  }
  return result.reverse()
}

/** 锚点是选区内的累计拍数，frame 是原曲绝对帧。为弱起、尾节单独取真实容量；
 * 播放器使用全曲单一 BPM，故最后的时差约束必须对照实际播放时钟。 */
export function tabGrid(analysis: AudioAnalysis, legacy = false) {
  const { source, anchors, melody } = analysis
  const bars = audioBars(analysis).map((b) => ({
    ...b,
    start: Math.round(b.quarter * 8) * 120,
    end: Math.round(b.endQuarter * 8) * 120
  }))
  const total = bars.at(-1)!.end
  let weight = total / 2
  const bpm = Math.round(
    [...bars]
      .sort((a, b) => a.bpm - b.bpm)
      .find((b) => (weight -= b.end - b.start) <= 0)!.bpm
  )
  const perSecond = bpm * 16
  const original = (frame: number) =>
    ((frame - source.startFrame) * perSecond) / source.sampleRate
  function tick(frame: number) {
    if (
      !Number.isSafeInteger(frame) ||
      frame < source.startFrame ||
      frame > source.endFrame
    )
      throw new Error('编配事件超出选区。')
    let l = 0,
      r = anchors.length - 1
    while (r - l > 1) {
      const mid = (l + r) >> 1
      if (anchors[mid].frame <= frame) l = mid
      else r = mid
    }
    const a = anchors[l],
      b = anchors[r]
    const quarter =
      a.quarter +
      ((frame - a.frame) * (b.quarter - a.quarter)) / (b.frame - a.frame)
    return Math.round(quarter * 8) * 120
  }
  if (
    !melody.length ||
    melody.length > 20000 ||
    new Set(melody.map((n) => n.noteId)).size !== melody.length ||
    melody.some(
      (n) =>
        !n.noteId ||
        n.endFrame <= n.startFrame ||
        !['lead', 'instrumental'].includes(n.voice) ||
        !Number.isInteger(n.soundingMidi) ||
        n.soundingMidi < 0 ||
        n.soundingMidi > 127
    )
  )
    throw new Error('分层谱源旋律无效。')
  const voice = (name: Note['voice']) =>
    timeNotes(
      melody
        .filter((n) => n.voice === name)
        .sort((a, b) => a.startFrame - b.startFrame),
      tick,
      total,
      original,
      perSecond,
      !legacy && name === 'instrumental'
    )
  return {
    bars,
    total,
    bpm,
    tick,
    original,
    perSecond,
    lead: voice('lead'),
    instruments: voice('instrumental')
  }
}
export type TabGrid = ReturnType<typeof tabGrid>
