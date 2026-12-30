// @env node
import type { Answer, Source, Window } from './analysis.ts'

/**
 * 解码器给出选区内单声道 16 位采样。每 10 ms 提取响度和一阶差分的能量，
 * 后者对拨弦、鼓点的高频起音更敏感。对数能量只取上升部分，并限制单次冲击权重，
 * 避免一声爆音决定全曲速度。只在内存中保留包络，不写检查点或返回给浏览器。
 */
export function measureEnvelope(source: Source, pcm: Buffer) {
  const frames = source.endFrame - source.startFrame
  if (pcm.length !== frames * 2 || source.sampleRate < 100)
    throw new Error('AUDIO_INCOMPLETE')
  const size = Math.ceil((frames * 100) / source.sampleRate)
  const level = new Float64Array(size)
  const attack = new Float64Array(size)
  const energy = new Float64Array(size)
  let previous = 0
  for (let i = 0; i < size; i++) {
    const start = Math.floor((i * source.sampleRate) / 100)
    const end = Math.min(
      frames,
      Math.floor(((i + 1) * source.sampleRate) / 100)
    )
    let sum = 0,
      diff = 0
    for (let j = start; j < end; j++) {
      const sample = pcm.readInt16LE(j * 2)
      sum += sample ** 2
      diff += (sample - previous) ** 2
      previous = sample
    }
    level[i] = Math.sqrt(sum / (end - start))
    energy[i] =
      Math.log1p(level[i]) + Math.log1p(Math.sqrt(diff / (end - start)))
    if (i >= 2)
      attack[i] = Math.max(0, Math.min(2, energy[i] - energy[i - 2])) ** 2
  }
  return { level, attack }
}
export type Envelope = ReturnType<typeof measureEnvelope>

/** 用八分音符相位累加起音权重。均匀分布时向量互相抵消；反复落在同一相位时趋近 1。
 * 低于全曲峰值约 36 dB 的底噪不投票。每个完整核心窗独立检查，防止只用一段强鼓点
 * 把另一段自由速度误锁到同一个节拍上。这里不从包络猜测音高或小节第一拍。 */
function coherence(
  env: Envelope,
  bpm: number,
  floor: number,
  start: number,
  end: number
) {
  let x = 0,
    y = 0,
    mass = 0
  const step = (4 * Math.PI * bpm) / 6000
  for (let i = start; i < end; i++) {
    const weight = env.attack[i]
    if (!weight || env.level[i] < floor) continue
    x += weight * Math.cos(i * step)
    y += weight * Math.sin(i * step)
    mass += weight
  }
  return {
    bpm,
    phase: Math.atan2(y, x),
    strength: mass >= 8 ? Math.hypot(x, y) / mass : 0
  }
}

/** 只校准有稳定脉冲的同拍号录音。缺少足够证据时返回空，让调用方沿用严格实测锚点。
 * 整数候选与当前谱面单一整数速度一致；限制在多窗中位数附近，避免倍速、半速歧义。 */
export function lockPulse(
  source: Source,
  plan: Window[],
  answers: Answer[],
  env: Envelope
) {
  const { startFrame, endFrame, sampleRate } = source
  const index = (frame: number) =>
    Math.floor(((frame - startFrame) * 100) / sampleRate)
  const tempos = answers
    .flatMap((a) => (a.bpm ? [a.bpm] : []))
    .sort((a, b) => a - b)
  const meter = answers[0].meter
  if (
    !meter ||
    tempos.length < 2 ||
    answers.some((a) => a.meter && a.meter !== meter)
  )
    return
  const center = tempos[Math.floor(tempos.length / 2)]
  const [n, d] = meter.split('/').map(Number)
  const capacity = (n * 4) / d
  const floor = Math.max(
    16,
    env.level.reduce((peak, v) => Math.max(peak, v), 0) / 64
  )
  const candidates = []
  for (
    let bpm = Math.max(20, Math.floor(center * 0.95));
    bpm <= Math.min(300, Math.ceil(center * 1.05));
    bpm++
  )
    candidates.push(coherence(env, bpm, floor, 0, env.level.length))
  candidates.sort((a, b) => b.strength - a.strength)
  const best = candidates[0]
  if (
    best.strength < 0.3 ||
    best.strength < candidates[1].strength * 1.5 ||
    tempos.some((bpm) => Math.abs(bpm / best.bpm - 1) > 0.12)
  )
    return
  const beat = (60 * sampleRate) / best.bpm
  const bar = beat * capacity
  // 第一窗给出小节相位，波形只佐证拍内分割，不把任意一个鼓点当成强拍。
  const first = Math.round((answers[0].downbeatsMs[0] * sampleRate) / 1000)
  if (
    !Number.isFinite(first) ||
    first > bar * 1.05 ||
    Math.cos((4 * Math.PI * first) / beat - best.phase) < 0.5
  )
    return
  for (const w of plan) {
    const a = answers[w.windowId]
    const localBar = (60 * sampleRate * capacity) / (a.bpm ?? best.bpm)
    const beats = a.downbeatsMs.map(
      (ms) => w.left + Math.round((ms * sampleRate) / 1000)
    )
    // 先校验每份原答自身的强拍间距及两端覆盖，再允许消除窗间相位差。
    // 缺一整小节、重复、倒序、无拍长窗都不能由固定速度外推补齐。
    if (
      beats.some(
        (p, i) =>
          i > 0 &&
          (p - beats[i - 1] < localBar * 0.65 ||
            p - beats[i - 1] > localBar * 1.35)
      )
    )
      return
    const core = beats.filter((p) => p >= w.start && p < w.end)
    if (
      w.end - w.start <= bar &&
      !core.length &&
      !a.notes.length &&
      a.sections.every((s) => s.role === 'rest' || s.role === 'silence')
    )
      continue
    if (
      !core.length ||
      core[0] - w.start > localBar * 1.1 ||
      w.end - core.at(-1)! > localBar * 1.1
    )
      return
    if (w.end - w.start >= bar * 2) {
      const local = coherence(
        env,
        best.bpm,
        floor,
        index(w.start),
        index(w.end)
      )
      if (local.strength < 0.2 || Math.cos(local.phase - best.phase) < 0.5)
        return
    }
  }
  // 从同一源帧起算每个小节，避免逐次取整积累误差；弱起和末尾不足一节按原长保留。
  const starts = [startFrame]
  for (let i = first === 0 ? 1 : 0; ; i++) {
    const pos = startFrame + Math.round(first + i * bar)
    if (pos >= endFrame) break
    starts.push(pos)
  }
  starts.push(endFrame)
  const peak = (from: number, to: number) =>
    env.level
      .subarray(Math.max(0, index(from)), index(to))
      .reduce((max, v) => Math.max(max, v), 0)
  return {
    bpm: best.bpm,
    beat,
    bar,
    starts,
    /** 只要求共同区间确有持续声音；混音的能量不能用来裁定哪一个 MIDI 更准。 */
    audible(from: number, to: number) {
      const levels = env.level.subarray(index(from), index(to))
      return levels.length > 0 && levels.every((v) => v >= floor)
    },
    /** 短尾窗须已显著衰减且末段继续趋静，响起的新音或持续大音量禁止截掉。 */
    quietTail(boundary: number) {
      const before = peak(boundary - 2 * sampleRate, boundary)
      return (
        endFrame - boundary <= bar &&
        before >= floor &&
        peak(boundary, endFrame) <= before / 4 &&
        peak((boundary + endFrame) / 2, endFrame) <= before / 10
      )
    }
  }
}
