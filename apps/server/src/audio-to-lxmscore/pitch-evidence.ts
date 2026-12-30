// @env node
/** 低层频谱只在本次调用期间存在。保存各候选的支持帧、相对胜出帧、邻接背景
 * 冲突帧和严格可采纳帧，均是有重叠的分析窗计数，不是独立样本或准确率。 */
type Score = {
  support: number
  wins: number
  background: number
  clean: number
}
export type PitchMeasurement = { frames: number; scores: Score[] }

// 对每个起音至多取两种窗长、每种首中尾各一帧；两侧背景各一次。
// 不按歌曲长度建立整曲频谱矩阵，避免在队列中长期占用整段浮点音频的内存。
const widths = [96, 144]

function positions(start: number, end: number, size: number, rate: number) {
  const space = end - start - size
  if (space < 0) return []
  const middle = start + Math.floor(space / 2)
  return space >= Math.round(rate * 0.08)
    ? [start, middle, end - size]
    : [middle]
}

/** 取件时不需要原音也可复算哪些位置在授权选区内。短于 96 ms 的音不借邻音
 * 分析，缺背景或长到首中尾采样间隔过大的长音只能用于对听，不能凭稀疏采样改音。 */
function comparable(start: number, end: number, length: number, rate: number) {
  const margin = Math.round((rate * widths[0]) / 1000)
  return start >= margin && end + margin <= length && end - start <= rate * 0.6
}

export function validPitchMeasurement(
  { frames, scores }: PitchMeasurement,
  start: number,
  end: number,
  length: number,
  rate: number
) {
  const expected = widths.reduce(
    (n, width) =>
      n + positions(start, end, Math.round((rate * width) / 1000), rate).length,
    0
  )
  const eligible = comparable(start, end, length, rate)
  return (
    frames === expected &&
    scores.reduce((sum, s) => sum + s.wins, 0) <= frames &&
    scores.every(
      ({ support, wins, background, clean }) =>
        [support, wins, background, clean].every(
          (n) => Number.isInteger(n) && n >= 0
        ) &&
        support <= frames &&
        wins <= support &&
        clean <= wins &&
        background + clean <= support &&
        (eligible || !clean)
    )
  )
}

function windowFor(rate: number, ms: number) {
  const size = Math.round((rate * ms) / 1000)
  const weights = Float64Array.from(
    { length: size },
    (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1))
  )
  const sum = weights.reduce((a, b) => a + b)
  const squares = weights.reduce((a, b) => a + b * b, 0)
  return { weights, size, scale: 2 / (sum * sum), squares }
}

/** 基二 FFT。每单复用位反转、旋转因子和两块工作区；窗外补零只加密读数，
 * 不能把补零后的格距当作实际分辨率。输入为选区 s16le，不读授权边界之外的帧。 */
function spectrumReader(rate: number, pcm: Buffer) {
  const windows = widths.map((ms) => windowFor(rate, ms))
  const size = 2 ** Math.ceil(Math.log2(windows[1].size))
  const real = new Float64Array(size)
  const imag = new Float64Array(size)
  const weighted = new Float64Array(windows[1].size)
  const reverse = new Uint16Array(size)
  const cos = new Float64Array(size / 2)
  const sin = new Float64Array(size / 2)
  for (let i = 0; i < size; i++) {
    reverse[i] = (reverse[i >> 1] >> 1) | (((i & 1) * size) / 2)
    if (i < size / 2) {
      cos[i] = Math.cos((-2 * Math.PI * i) / size)
      sin[i] = Math.sin((-2 * Math.PI * i) / size)
    }
  }
  function read(
    start: number,
    w: (typeof windows)[number],
    power: Float64Array
  ) {
    let energy = 0
    real.fill(0)
    imag.fill(0)
    for (let i = 0; i < w.size; i++) {
      const sample = (pcm.readInt16LE(2 * (start + i)) / 32768) * w.weights[i]
      weighted[i] = sample
      real[reverse[i]] = sample
      energy += sample * sample
    }
    for (let step = 2; step <= size; step *= 2) {
      const stride = size / step
      for (let base = 0; base < size; base += step) {
        let angle = 0
        for (let i = base; i < base + step / 2; i++, angle += stride) {
          const j = i + step / 2
          const x = cos[angle] * real[j] - sin[angle] * imag[j]
          const y = sin[angle] * real[j] + cos[angle] * imag[j]
          real[j] = real[i] - x
          imag[j] = imag[i] - y
          real[i] += x
          imag[i] += y
        }
      }
    }
    // Hann 窗相干增益用于单条谱线的均方功率。总能量单独从时域求取，
    // 不重复累加主瓣邻格，也不把最大峰直接认作基频。
    for (let i = 0; i < power.length; i++)
      power[i] = (real[i] ** 2 + imag[i] ** 2) * w.scale
    return energy / w.squares
  }
  return { windows, size, read, weighted }
}

type Spectrum = {
  power: Float64Array
  background: Float64Array
  energy: number
  binWidth: number
  flanks: boolean
  weighted: Float64Array
  windowSize: number
  scale: number
}

/** 峰恰落在两格之间时，单读 FFT 格点会低估纯音功率，甚至使同一信号随采样率
 * 改变判断。只在要核验自动采纳的能量占比时用三点估计峰位，再用 Goertzel
 * 递推在该位置直接测量一次；不放宽峰数、背景、胜差或总能量要求。 */
function linePower(spec: Spectrum, k: number) {
  const { power, weighted, windowSize, scale } = spec
  const a = power[k - 1],
    b = power[k],
    c = power[k + 1]
  const delta = 2 * b - a - c
  if (delta <= 0) return b
  const bin = k + (c - a) / (2 * delta)
  const factor = 2 * Math.cos((Math.PI * bin) / power.length)
  let prev = 0,
    last = 0
  for (let i = 0; i < windowSize; i++) {
    const value = weighted[i] + factor * last - prev
    prev = last
    last = value
  }
  return (prev * prev + last * last - factor * prev * last) * scale
}

/** 仅对可能采纳的强候选再检查全频段。较低的真实基频可能只剩一条很弱的峰，
 * 即使它不在候选表中，也足以否决按高八度纠偏。其他不属于该谐波列、功率占比
 * 达到 0.5% 的局部峰同样视为混音反证；不能把未入选的声部默认为不存在。 */
function competingPeak({ power, energy, binWidth }: Spectrum, root: number) {
  for (let i = 1; i < power.length - 1; i++) {
    if (
      power[i] < energy * 0.005 ||
      power[i] < power[i - 1] ||
      power[i] <= power[i + 1]
    )
      continue
    const multiple = Math.round(i / root)
    if (!multiple || Math.abs(i - multiple * root) > binWidth + i * 0.018)
      return true
  }
  return false
}

/** 在六条谐波上共用同一微调量，不能从不同音源各拿一个峰拼成候选。
 * 与其他候选重合的谐波只弱计权，至少两个可区分的峰、低阶峰和奇次峰
 * 同时成立才算支持。纯正弦、只有偶次分音、宽带鼓点均不构成改音证据。 */
function evaluate(spec: Spectrum, roots: number[], index: number) {
  const { power, energy, background, binWidth } = spec
  const flank = Math.ceil(2.5 * binWidth)
  let best = {
    score: 0,
    support: false,
    clean: false,
    background: false,
    root: 0
  }
  if (energy < 1e-6) return best
  const peaks: number[] = []
  for (let cents = -28; cents <= 28; cents += 7) {
    peaks.length = 0
    const root = roots[index] * 2 ** (cents / 1200)
    let odd = false,
      low = false,
      sustained = false
    let hits = 0,
      distinct = 0,
      score = 0,
      fundamental = 0
    for (let h = 1; h <= 6; h++) {
      const target = root * h
      let k = Math.round(target)
      if (k <= flank + 1 || k >= power.length - flank - 1) continue
      if (power[k - 1] > power[k]) k--
      else if (power[k + 1] > power[k]) k++
      const peak = power[k]
      const noise = (power[k - flank] + power[k + flank]) / 2
      if (
        peak < Math.max(1e-7, energy * 0.0002, noise * 4) ||
        peak < power[k - 1] ||
        peak < power[k + 1]
      )
        continue
      const shared = roots.some((other, j) => {
        if (index === j) return false
        const multiple = Math.round(k / other)
        return (
          multiple >= 1 &&
          multiple <= 6 &&
          Math.abs(k - multiple * other) < binWidth + k * 0.018
        )
      })
      // 邻接任一侧已存在相近强度的峰，可能来自持续低音、和声或前音延续。
      // 打分扣除背景，独立记录持续冲突；低阶冲突直接否决自动纠偏。
      const floor = Math.max(
        background[k - 1],
        background[k],
        background[k + 1]
      )
      if (h <= 3 && floor * 16 >= peak) sustained = true
      score +=
        Math.min(18, 10 * Math.log10(peak / Math.max(noise, 1e-12))) *
        (shared ? 0.4 : 1) *
        Math.max(0.25, 1 - floor / peak)
      if (!shared) distinct++
      if (h === 1) fundamental = peak
      if (h <= 2) low = true
      if (h % 2) odd = true
      peaks.push(k)
      hits++
    }
    const support = low && odd && hits >= 3 && distinct >= 2
    if (
      best.support
        ? !support || score <= best.score
        : !support && score <= best.score
    )
      continue
    // 自动区仅接纳近单声部、基频清晰且自带多条特征谐波的片段。
    // 高占比是必要条件，单一响亮泛音、弱声和选区边缘缺少背景时依然拒判。
    const clean =
      support &&
      spec.flanks &&
      !sustained &&
      energy >= 1e-4 &&
      hits >= 4 &&
      distinct >= 3 &&
      fundamental >= energy * 0.25 &&
      peaks.reduce((sum, k) => sum + linePower(spec, k), 0) >= energy * 0.9
    best = { score, support, clean, background: sustained, root }
  }
  if (best.clean && competingPeak(spec, best.root)) best.clean = false
  return best
}

/** 每种窗长仅在首中尾间距足够时取三次；过短时只读中点或直接留空，
 * 不跨入相邻音凑票。邻接背景同样只能来自本单已授权的 PCM。 */
export function pitchProbe(rate: number, pcm: Buffer) {
  const { windows, size, read, weighted } = spectrumReader(rate, pcm)
  const power = new Float64Array(size / 2)
  const background = new Float64Array(size / 2)
  return (
    start: number,
    end: number,
    candidates: number[]
  ): PitchMeasurement => {
    const roots = candidates.map(
      (n) => (440 * 2 ** ((n - 69) / 12) * size) / rate
    )
    const scores = candidates.map(() => ({
      support: 0,
      wins: 0,
      background: 0,
      clean: 0
    }))
    let frames = 0
    const outer = windows[0]
    if (end - start < outer.size) return { frames, scores }
    const flanks = comparable(start, end, pcm.length / 2, rate)
    background.fill(0)
    for (const at of [start - outer.size, end]) {
      if (at < 0 || at + outer.size > pcm.length / 2) continue
      read(at, outer, power)
      for (let i = 0; i < power.length; i++)
        background[i] = Math.max(background[i], power[i])
    }
    for (const w of windows) {
      for (const at of positions(start, end, w.size, rate)) {
        frames++
        const energy = read(at, w, power)
        const spec = {
          power,
          background,
          energy,
          binWidth: size / w.size,
          weighted,
          windowSize: w.size,
          scale: w.scale,
          flanks
        }
        const results = roots.map((_, i) => evaluate(spec, roots, i))
        for (const [i, result] of results.entries()) {
          if (!result.support) continue
          scores[i].support++
          if (result.background) scores[i].background++
          if (results.some((r, j) => j !== i && r.score + 9 > result.score))
            continue
          scores[i].wins++
          if (result.clean) scores[i].clean++
        }
      }
    }
    return { frames, scores }
  }
}
