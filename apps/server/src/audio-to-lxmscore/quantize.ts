import type { AudioAnalysis } from '@liuxianmao/lxm-editor'

/** 一个单位是 120 tick，即当前编谱器支持的最短音符（三十二分音符）。 */
type Point = {
  frame: number
  onset?: boolean
  release?: boolean
  bar?: boolean
  chord?: boolean
}
type Path = {
  unit: number
  cost: number
  previous?: Path
  attack?: number
  release?: number
  chord?: number
}

// 编谱器在和弦、小节线和音符边界处切分，再按二进制时值拆音。优先普通时值和
// 较少的连音线，防止几个毫秒的估计误差把一串八分音符写成多组极短音与碎休止。
function fragments(units: number) {
  let count = 0
  for (let left = units; left > 0; left &= left - 1) count++
  return count
}

/**
 * 同一帧只决策一次。沿时间轴枚举附近的可记谱时刻，任何时刻都不能倒退；
 * 同时跟踪当前音的起点、最近收音和和弦位置，防止跨小节、跨和弦后吞音或吞休止。
 * 固定小节边界；起音最多偏 80 ms，收音与和弦最多偏 120 ms，且均不超过一个
 * 三十二分单位。没有可行解时拒绝交付，不能为缩谱删音或偷偷移调。
 */
export function quantize(analysis: AudioAnalysis) {
  const { source, anchors, melody } = analysis
  const events = new Map<number, Point>()
  function mark(frame: number, kind: Exclude<keyof Point, 'frame'>) {
    const point = events.get(frame) ?? { frame }
    point[kind] = true
    events.set(frame, point)
  }
  for (const bar of anchors) mark(bar.frame, 'bar')
  for (const n of melody) {
    mark(n.startFrame, 'onset')
    mark(n.endFrame, 'release')
  }
  for (const c of analysis.chords) mark(c.startFrame, 'chord')
  const points = [...events.values()].sort((a, b) => a.frame - b.frame)
  const unitFrames = (source.sampleRate * 60) / (anchors[0].bpm * 8)
  let paths: Path[] = [{ unit: 0, cost: 0 }]
  let lastEnd: number | undefined
  let lastStart = source.startFrame
  let bar = 0
  const positions: number[] = []
  for (const point of points) {
    while (anchors[bar + 1]?.frame < point.frame) bar++
    const a = anchors[bar],
      b = anchors[bar + 1]
    const pos =
      8 *
      (a.quarter +
        ((b.quarter - a.quarter) * (point.frame - a.frame)) /
          (b.frame - a.frame))
    positions.push(pos)
    // 首尾残节的四舍五入可能使插值位置与实际播放略有偏差。用原音绝对帧
    // 约束播放误差，插值位置仅用于排序和优选，避免首尾音额外累计半格偏移。
    const original = (point.frame - source.startFrame) / unitFrames
    const limit = (point.onset ? 0.08 : 0.12) * source.sampleRate
    const next = new Map<string, Path>()
    const min = point.bar ? Math.round(pos) : Math.ceil(pos - 1)
    const max = point.bar ? min : Math.floor(pos + 1)
    for (let unit = min; unit <= max; unit++) {
      if (
        (point.onset || point.release || point.chord) &&
        Math.abs(unit - original) * unitFrames > limit
      )
        continue
      for (const prev of paths) {
        const gap = unit - prev.unit
        if (
          gap < 0 ||
          (point.release &&
            (prev.attack === undefined ||
              unit <= prev.attack ||
              // 分别限制起止仍可能一早一晚、把短音拉长两格，故对净时值再设独立上限。
              Math.abs(
                (unit - prev.attack) * unitFrames - (point.frame - lastStart)
              ) >
                source.sampleRate * 0.12))
        )
          continue
        if (
          point.chord &&
          (unit === prev.chord || unit >= anchors.at(-1)!.quarter * 8)
        )
          continue
        // 相邻音之间的呼吸若已达到可记谱长度，至少保留一个休止单位。
        if (
          point.onset &&
          !point.release &&
          lastEnd !== undefined &&
          point.frame - lastEnd >= unitFrames &&
          unit === prev.release
        )
          continue
        const error = unit - pos
        const cost =
          prev.cost +
          error ** 2 * (point.onset ? 1.5 : 1) +
          (unit % 2 === 0 ? 0 : 0.22) +
          0.65 * fragments(gap)
        const path: Path = {
          unit,
          cost,
          previous: prev,
          attack: point.onset ? unit : point.release ? undefined : prev.attack,
          release: point.release ? unit : prev.release,
          chord: point.chord ? unit : prev.chord
        }
        const key = `${unit}/${path.attack}/${path.release}/${path.chord}`
        if (cost < (next.get(key)?.cost ?? Infinity)) next.set(key, path)
      }
    }
    if (!next.size) throw new Error('AUDIO_INCOMPLETE')
    paths = [...next.values()]
    if (point.release) lastEnd = point.frame
    if (point.onset) lastStart = point.frame
  }

  // 保留所有原音帧。小节内增加单调的时间锚点，供服务端与浏览器共用的编谱器插值。
  // 在目标格内保留 1/3 的原始偏移，使同格的收音/起音仍有严格先后，四舍五入到
  // 120 tick 时恰好落在同一格。小节起点 tick=0 不移动、不重复，末端哨兵不另成节。
  let best = paths.reduce((a, b) => (a.cost < b.cost ? a : b))
  const result: AudioAnalysis['anchors'] = []
  let index = anchors.length - 1
  for (let i = points.length - 1; i >= 0; i--) {
    const point = points[i]
    if (point.bar) result.push(anchors[index--])
    else {
      const start = anchors[index]
      const quarter = (best.unit + (positions[i] - best.unit) / 3) / 8
      // 与小节线只差几个采样帧时，直接四舍五入可能得到整节容量（例如 3840），
      // 甚至与相邻帧的 tick 重复。逆序给下一锚点预留 1 tick，并检查仍在原目标格。
      const next = result.at(-1)!
      const tick = Math.min(
        Math.round((next.quarter - start.quarter) * 960) - 1,
        Math.max(1, Math.round((quarter - start.quarter) * 960))
      )
      const aligned = start.quarter + tick / 960
      if (tick <= 0 || Math.round(aligned * 8) !== best.unit)
        throw new Error('AUDIO_INCOMPLETE')
      result.push({
        ...start,
        frame: point.frame,
        quarter: aligned,
        tick
      })
    }
    best = best.previous!
  }
  analysis.anchors = result.reverse()
}
