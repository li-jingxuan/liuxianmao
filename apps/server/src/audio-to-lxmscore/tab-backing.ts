import {
  copyChordPreset,
  inspectCatalogVoicing,
  LXM_KEY_SIGNATURES,
  normalizeAudioChordQuality,
  parsePitchMidi,
  STANDARD_GUITAR_TUNING,
  type AudioAnalysis,
  type AudioIssue,
  type ILXMChordSymbol
} from '@liuxianmao/lxm-editor'
import type { LayerAnalysis, LayerEvidence } from './integration-contract.ts'
import type { TabGrid } from './tab-grid.ts'

type Chord = AudioAnalysis['chords'][number]
type Gesture = LayerEvidence['accompaniment'][number]
export type Shape = ILXMChordSymbol['chord']
const pc = (midi: number) => ((midi % 12) + 12) % 12

/** 指型图是 X 和空拍扫弦的本地音源。转位、和弦性质、最低音三项必须都符合；
 * 仅有名称时宁可留空，不能依赖浏览器额外加载的和弦库碰巧能发声。 */
function shapeOf(chord: Chord, capo: number): Shape {
  const pitch = (s: string) =>
    parsePitchMidi(`${s.replace('♯', '#').replace('♭', 'b')}4`)
  const root = pitch(chord.root),
    bass = pitch(chord.bass)
  const quality = normalizeAudioChordQuality(chord.quality)
  if (root === null || bass === null || !quality)
    throw new Error('和弦未规范化。')
  const rootPc = pc(root - capo),
    bassPc = pc(bass - capo)
  const name =
    LXM_KEY_SIGNATURES[rootPc] +
    (quality === 'major' ? '' : quality) +
    (rootPc === bassPc ? '' : `/${LXM_KEY_SIGNATURES[bassPc]}`)
  const preset = copyChordPreset(name)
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

export function finger(
  midi: number,
  capo: number,
  shape?: Shape,
  occupied: { string: number; fret: number }[] = []
) {
  const choices = STANDARD_GUITAR_TUNING.flatMap(({ index, midi: open }) => {
    const fret = midi - open - capo
    if (
      fret < 0 ||
      fret + capo > 24 ||
      occupied.some(
        (p) =>
          p.string === index || (fret && p.fret && Math.abs(p.fret - fret) > 3)
      )
    )
      return []
    const matches = shape?.diagram?.strings.some(
      (s) => s.string === index && s.fret === fret
    )
    return [{ string: index, fret, cost: fret + (matches ? -4 : 0) }]
  })
  const position = choices.sort((a, b) => a.cost - b.cost)[0]
  if (!position) throw new Error('器乐实音超出当前夹位可弹音域。')
  return position
}

/** 吉他只承载器乐，不能因为人声过低而改变夹位。优先满足所有器乐实音，
 * 再最大化可响指型覆盖，最后比较开放调指法和夹位成本。实音始终不移动。 */
export function chooseCapo(
  analysis: LayerAnalysis,
  grid: TabGrid,
  one: number
) {
  const pitches = grid.instruments.map((n) => n.soundingMidi)
  for (const g of analysis.performance.accompaniment)
    if (g.midi !== undefined) pitches.push(g.midi)
  const choices = []
  for (let capo = 0; capo <= 12; capo++) {
    if (pitches.some((p) => p < 40 + capo || p > 88)) continue
    const key = LXM_KEY_SIGNATURES[pc(one - capo)]
    const missing = analysis.chords.filter(
      (c) => !shapeOf(c, capo).diagram
    ).length
    choices.push({
      capo,
      key,
      cost: missing * 20 + capo + (['C', 'G'].includes(key) ? 0 : 3)
    })
  }
  const best = choices.sort((a, b) => a.cost - b.cost)[0]
  if (!best) throw new Error('无法保持全部吉他实音。')
  return best
}

/** 和声独立吸附到最接近的常用拍位。跨窗漂移不能靠强行挪到半小节来掩盖；
 * 仅允许 120 ms 内的调整，遇到前后和弦挤占同一位置时保留原锚点。 */
function harmonies(analysis: LayerAnalysis, grid: TabGrid, capo: number) {
  const chords = [...analysis.chords].sort(
    (a, b) => a.startFrame - b.startFrame
  )
  const timed = chords.map((c, i) => {
    if (c.endFrame <= c.startFrame) throw new Error('无效和声区间。')
    const raw = grid.original(c.startFrame)
    const anchor = grid.tick(c.startFrame)
    const prev = i ? grid.tick(chords[i - 1].startFrame) : -1
    const next = chords[i + 1]
      ? grid.tick(chords[i + 1].startFrame)
      : grid.total
    const start =
      [480, 240]
        .map((step) => Math.round(raw / step) * step)
        .find(
          (t) =>
            Math.abs(t - raw) <= grid.perSecond * 0.12 &&
            t > prev + (i ? 120 : 0) &&
            t < next - (i + 1 < chords.length ? 120 : 0) &&
            t < grid.tick(c.endFrame)
        ) ?? anchor
    if (Math.abs(start - raw) > grid.perSecond * 0.12)
      throw new Error('和声与播放时间不一致。')
    return { start, end: grid.tick(c.endFrame), shape: shapeOf(c, capo) }
  })
  return timed.flatMap((c, i) => {
    const next = timed[i + 1]
    const end =
      next && chords[i].endFrame >= chords[i + 1].startFrame
        ? next.start
        : c.end
    return end > c.start ? [{ ...c, end }] : []
  })
}

type Attack = {
  shape?: Shape
  direction?: 'up' | 'down'
  string?: number
  end: number
  direct?: Gesture
}

/** 听到的单次弹奏必须有可追溯的去向。未能在一把吉他上同时保留的证据只标待校，
 * 不覆盖原实音，不把某个模板弱拍的省略当成漏识。复算时按原时间与原因去重。 */
export function guitarIssue(issues: AudioIssue[], g: Gesture, reason: string) {
  const id = `tab-${g.kind}-${g.startFrame}-${g.endFrame}`
  if (!issues.some((q) => q.id === id))
    issues.push({
      id,
      kind: 'layer',
      startFrame: g.startFrame,
      endFrame: g.endFrame,
      reason
    })
}

/** 区分“实录起音”和“可选伴奏”。有实音的器乐填花只落一次；有范围的分解/扫弦
 * 按八分脉动编配，十六分须有邻近瞬态。没有演奏分段时，仅在一小节内有稳定的
 * 多个实际脉冲、活动和声及可用指型时，才按段落选择通用伴奏。方向属于改编，
 * 除显式证据外不写回识别层。没有和声覆盖、原音静音或只有孤立峰时均不续弹。 */
export function backing(
  analysis: LayerAnalysis,
  grid: TabGrid,
  capo: number,
  sparse: boolean,
  legacy: boolean,
  issues: AudioIssue[]
) {
  const chords = harmonies(analysis, grid, capo)
  const { pulseFrames = [], accompaniment } = analysis.performance
  const gestures = accompaniment
    .map((g) => {
      if (
        !['pluck', 'strum'].includes(g.kind) ||
        g.endFrame <= g.startFrame ||
        (g.direction !== undefined &&
          (g.kind !== 'strum' || !['up', 'down'].includes(g.direction))) ||
        (g.midi !== undefined &&
          (g.kind !== 'pluck' || !Number.isInteger(g.midi)))
      )
        throw new Error('无效伴奏证据。')
      return {
        ...g,
        start: grid.tick(g.startFrame),
        end: grid.tick(g.endFrame)
      }
    })
    .sort((a, b) => a.start - b.start)
  const pulses = new Set<number>()
  for (const frame of pulseFrames) {
    grid.tick(frame)
    const raw = grid.original(frame)
    const at = Math.round(raw / 240) * 240
    if (Math.abs(raw - at) <= Math.min(90, grid.perSecond * 0.065))
      pulses.add(at)
  }
  const attacks = new Map<number, Attack>()
  // 有明确实音的是独立事件，不能与节型的候选拍混在一起；换和声或跨小节时
  // 仍须能找到它原来的弦品，并续到证据给出的收音位置。
  const plucks = gestures.flatMap((g) => {
    if (g.midi === undefined) return []
    if (g.end <= g.start) throw new Error('孤立拨弦时值过短。')
    return [{ ...g, midi: g.midi }]
  })
  // 两次扫弦挤到同一格时单轨只能承载一次。不同方向无法择优；同向也不能
  // 假装保存了两个起点。过短区间不能向后借用另一拍的时值。
  const strokes = new Map<number, (typeof gestures)[number]>()
  if (!legacy)
    for (const g of gestures) {
      if (!g.direction) continue
      if (g.start >= g.end)
        guitarIssue(issues, g, '实录扫弦短于可写时值，请核对起止。')
      else if (strokes.has(g.start))
        guitarIssue(issues, g, '多次实录扫弦落在同一拍位，单轨只保留首次扫向。')
      else strokes.set(g.start, g)
    }
  const symbols = new Map<number, Shape>()
  for (const [i, c] of chords.entries()) {
    const previous = chords[i - 1]
    // 重复报告同一个指型不强制断奏、重画图；真正留空后的重新进入仍须恢复图。
    if (previous?.shape.name !== c.shape.name || previous.end !== c.start)
      symbols.set(c.start, c.shape)
  }
  const sections = analysis.sections.map((s) => ({
    ...s,
    start: grid.tick(s.startFrame),
    end: grid.tick(s.endFrame)
  }))
  for (const bar of grid.bars) {
    const nearby = gestures.filter(
      (g) => g.start < bar.end && g.end > bar.start
    )
    const local = chords.filter((c) => c.start < bar.end && c.end > bar.start)
    const points = new Set<number>([
      ...nearby.map((g) => g.start),
      ...local.filter((c) => symbols.has(c.start)).map((c) => c.start)
    ])
    let strong = 0
    for (let t = bar.start; t < bar.end; t += 240) {
      const eighth = (t - bar.start) % 480 === 0
      if (eighth && pulses.has(t)) strong++
      if (eighth || pulses.has(t)) points.add(t)
    }
    const stable =
      strong >= Math.max(3, Math.ceil((bar.end - bar.start) / 1200))
    for (const t of [...points].sort((a, b) => a - b)) {
      if (t < bar.start || t >= bar.end) continue
      const section = sections.find((s) => s.start <= t && t < s.end)
      const direct = strokes.get(t)
      const g = direct ?? nearby.findLast((v) => v.start <= t && t < v.end)
      if (section?.role === 'silence') {
        if (direct)
          guitarIssue(issues, direct, '扫弦与静音证据冲突，请对听确认。')
        continue
      }
      const chord = local.find((c) => c.start <= t && t < c.end)
      const shape = chord?.shape
      if (g?.midi !== undefined || (g?.direction && t !== g.start)) continue
      if (!chord || !shape?.diagram) {
        if (!legacy && g)
          guitarIssue(
            issues,
            g,
            `${g.kind === 'strum' ? '扫弦' : '分解拨弦'}区间缺少可用的和弦指型，未补造弦位。`
          )
        continue
      }
      // 分层听写已有明确的区间时，空白不能用混音脉冲补齐。无分层区间的旧数据
      // 仅供离线编配验证，集成层另行要求真实的奏法分段才能发布。
      if (!g && gestures.length) continue
      // 伴奏模板不是一次新的听音证据。不要为了加一颗叉头，把本来完整的
      // 填花拆成多条延音，或在它之前仅余一格时硬挤一次拨弦。实际换和弦的
      // 标记另行存放，孤立扫弦和有来源的拨弦也不会被这里省略。
      if (
        !legacy &&
        !direct &&
        grid.instruments.some(
          (n) => (n.start < t && t < n.end) || n.start === t + 120
        )
      )
        continue
      if (
        !g &&
        (!stable ||
          !section ||
          ['unknown', 'percussion'].includes(section.role) ||
          (section.role === 'rest' && !pulses.has(t)))
      )
        continue
      const beat = t - bar.start
      const kind: Gesture['kind'] =
        g?.kind ?? (section?.role === 'chorus' ? 'strum' : 'pluck')
      const explicit = g?.start === t
      const change = symbols.has(t)
      // 通用扫弦在强拍下扫，第二、四拍择一弱位回扫；原音支持时把回扫推迟至
      // 最后一个十六分，形成附点。切分换和弦和明确奏法的起点优先于模板。
      const quarter = Math.floor(beat / 960)
      const offbeat = beat % 960
      const lift = pulses.has(t - offbeat + 720) ? 720 : 480
      const skip =
        kind === 'pluck'
          ? beat % 480 !== 0
          : offbeat !== 0 &&
            (offbeat !== lift ||
              (quarter % 2 === 0 && (sparse || !pulses.has(t))))
      if (
        !explicit &&
        !change &&
        (skip || symbols.has(t + 120) || symbols.has(t - 120))
      )
        continue
      const playable = shape.diagram.strings.filter(
        (s) => typeof s.fret === 'number'
      )
      const end = Math.min(chord.end, g?.end ?? chord.end, bar.end)
      if (kind === 'strum' && playable.length >= 2) {
        const direction =
          (explicit && g?.direction) || (beat % 960 === 0 ? 'down' : 'up')
        attacks.set(t, { shape, direction, end, direct })
      } else if (direct) {
        guitarIssue(
          issues,
          direct,
          '实录扫弦缺少至少两根可响弦，未改写为单弦拨音。'
        )
      } else {
        // 由当前指型的可响低音出发，向中高弦移动再回落。略过图中的禁弹弦。
        const strings = [playable.at(-1), playable[2], playable[1], playable[2]]
        const picked =
          strings[change ? 0 : Math.floor(beat / 480) % 4] ?? playable[0]
        if (picked) attacks.set(t, { shape, string: picked.string, end })
      }
    }
  }
  return { attacks, symbols, chords, plucks }
}
