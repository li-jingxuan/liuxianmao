import type {
  AudioBinding,
  AudioIssue,
  ILXMDocument,
  ILXMTrack
} from '@liuxianmao/lxm-editor'
import type { LayerAnalysis } from './integration-contract.ts'
import type { TabGrid } from './tab-grid.ts'
import { writeStructure } from './structure-write.ts'
import {
  differences,
  samePhrase,
  structureEvidence,
  type StructureBar
} from './structure-evidence.ts'
import {
  verifyStructureRoute,
  type StructurePattern
} from './structure-route.ts'

/** measure 是录音顺序的 1 基小节号，与 AudioBinding.measure 一致；书写谱
 * 用 writtenMeasure、measureId 定位。回跳时只有 visitIndex 和帧范围能区分各遍。 */
export type StructureVisit = NonNullable<
  ReturnType<typeof verifyStructureRoute>
>[number]

export interface StructuredScore {
  document: ILXMDocument
  baseLxmText: string
  bindings: AudioBinding[]
  structureVisits: StructureVisit[]
}

/** 仅在新版编配已完成线性回读校验后调用。成品另建，失败时调用方继续使用
 * 已校验的线性文件及其原绑定。校对文字不是识别证据，二次复算不依赖它。 */
export function foldStructure(
  document: ILXMDocument,
  grid: TabGrid,
  bindings: AudioBinding[],
  issues: AudioIssue[],
  analysis: LayerAnalysis
): StructuredScore | undefined {
  const [track] = document.score.tracks
  if (
    document.score.tracks.length !== 1 ||
    track.measures.length !== grid.bars.length
  )
    return
  const { bars, candidates } = detectStructure(
    track,
    grid,
    analysis,
    issues,
    true
  )
  return writeStructure(document, grid, bindings, issues, bars, candidates)
}

/** 只拿段落边界佐证回跳。必须在两个段首听到相同主体，中间另有完整段，
 * 后一次恰好到曲尾或接唯一尾奏。相同副歌出现多次时没有唯一 Segno；
 * 选段开头也不能当作曲首。剪去尾段的选区不据截断位置推断 Fine。 */
function jump(
  bars: StructureBar[],
  p: StructurePattern,
  analysis: LayerAnalysis
) {
  const { first, second, length } = p
  const { startFrame, endFrame, validFrames } = analysis.source
  const after = second + length
  const role = bars[first].section
  const middle = bars[first + length].section
  if (
    (!first && startFrame !== 0) ||
    endFrame !== validFrames ||
    !role ||
    role !== bars[second].section ||
    !middle ||
    middle === role ||
    bars.slice(first + length, second).some((b) => b.gap) ||
    (after < bars.length &&
      (bars[after].section !== 'outro' ||
        bars.filter((b) => b.section === 'outro').length !== 1))
  )
    return
  for (let i = 0; i + length <= bars.length; i++) {
    if (i === first || i === second || bars[i].section !== role) continue
    if (
      bars.slice(i, i + length).every((b, k) => samePhrase(b, bars[first + k]))
    )
      return
  }
  if (after === bars.length) return first ? 'dsAlFine' : 'dcAlFine'
  return first ? 'dsAlCoda' : 'dcAlCoda'
}

/** 只在较长主体之后找短而等长、各有实际起音的不同结尾。必须能听出
 * 尾音走向的区别，单纯换词、换技巧或时值抖动不等于换房。后一房结束
 * 必须有段界或收束，防止任意截取随后乐句来凑二房。 */
function endings(bars: StructureBar[], p: StructurePattern) {
  const { first, second, length } = p
  const period = second - first
  const tail = period - length
  if (tail > 2 || tail * 2 > length || bars[first].role !== bars[second].role)
    return
  const valid = (start: number) => {
    const part = bars.slice(start + length, start + period)
    return (
      part.length === tail &&
      part.every(
        (b, i) =>
          !b.gap &&
          !b.boundary &&
          b.attacks &&
          b.meter === bars[first + length + i].meter
      )
    )
  }
  if (!valid(first) || !valid(second)) return
  // 只比较已听到音高的尾句，扫弦方向、段落名称均不能替代尾音证据。
  const ends = (start: number) =>
    JSON.stringify(
      bars[start + period - 1].source
        .filter((n) => n.pitch !== undefined)
        .map((n) => [n.voice, n.pitch])
    )
  if (ends(first) === '[]' || ends(second) === '[]') return
  if (ends(first) === ends(second)) return
  const third = second + period
  if (
    valid(third) &&
    !bars[third].continued &&
    !bars[third + length].continued &&
    bars[third].role === bars[first].role &&
    bars
      .slice(third, third + length)
      .every((b, i) => samePhrase(b, bars[first + i])) &&
    ends(third) !== '[]' &&
    ends(third) !== ends(first) &&
    ends(third) !== ends(second)
  )
    p.third = third
  const last = (p.third ?? second) + period
  if (
    bars[last]?.continued ||
    (last < bars.length && !bars[last].boundary && !bars[last - 1].release)
  )
    return
  return 'endings' as const
}

function starts(p: StructurePattern) {
  return p.third === undefined
    ? [p.first, p.second]
    : [p.first, p.second, p.third]
}

function limit(p: StructurePattern) {
  return (
    (p.third ?? p.second) +
    (p.kind === 'endings' ? p.second - p.first : p.length)
  )
}

/** 分别沿每种小节间距寻找最长连续匹配，不枚举所有子串。不能把长段
 * 单一节型当成独立段落，至少两节有不同音序，合计具备四个实听起音。 */
function patterns(bars: StructureBar[], analysis: LayerAnalysis) {
  const found: StructurePattern[] = []
  for (let distance = 1; distance < bars.length; distance++) {
    let matched = 0
    for (let i = bars.length - distance - 1; i >= 0; i--) {
      const second = i + distance
      const a = bars[i],
        b = bars[second]
      if (!samePhrase(a, b)) {
        matched = 0
        continue
      }
      matched++
      if (!a.attacks || !b.attacks || a.continued || b.continued) continue
      if (distance === 1) {
        // previousSingle 不允许有词、跨段、跨节或引用前一节的简写。
        // 恰好同拍的孤立单音不提供足够节奏证据。
        if (
          a.attacks >= 2 &&
          a.plainEnd &&
          a.words === '[]' &&
          b.words === '[]' &&
          !b.boundary &&
          a.role === b.role &&
          !bars[second + 1]?.continued &&
          !differences(a, b).length
        )
          found.push({ kind: 'measure', first: i, second, length: 1 })
        continue
      }
      if (
        matched < 2 ||
        (i &&
          !a.boundary &&
          bars[i - 1].attacks &&
          samePhrase(bars[i - 1], bars[second - 1]))
      )
        continue
      const length = Math.min(distance, matched)
      const body = bars.slice(i, i + length)
      if (
        !body.at(-1)!.attacks ||
        body.reduce((sum, x) => sum + x.attacks, 0) < 4 ||
        new Set(body.filter((x) => x.attacks).map((x) => x.pitches)).size < 2 ||
        bars[i + length]?.continued ||
        bars[second + length]?.continued
      )
        continue
      const p: StructurePattern = { first: i, second, length, kind: 'repeat' }
      if (length < distance) {
        const kind = jump(bars, p, analysis) ?? endings(bars, p)
        if (!kind) continue
        p.kind = kind
      }
      found.push(p)
    }
  }
  return found
}

/** 对照逐遍原音给出可复核的路线候选。试走结果仅在本地返回，不能替换
 * 原谱、绑定或冻结识别数据。多解重叠时先保留证据跨度最大的完整乐句。 */
export function detectStructure(
  track: ILXMTrack,
  grid: TabGrid,
  analysis: LayerAnalysis,
  issues: readonly AudioIssue[] = [],
  forWriting = false
) {
  const bars = structureEvidence(track, grid, analysis, issues, forWriting)
  const occupied = new Uint8Array(bars.length)
  const candidates = []
  for (const p of patterns(bars, analysis).sort(
    (a, b) => b.length - a.length || a.first - b.first
  )) {
    const end = limit(p)
    if (occupied.subarray(p.first, end).includes(1)) continue
    const visits = verifyStructureRoute(track, grid, p)
    if (!visits) continue
    const changes = new Set<string>()
    for (const start of starts(p).slice(1)) {
      for (let k = 0; k < p.length; k++) {
        for (const d of differences(bars[p.first + k], bars[start + k]))
          changes.add(d)
      }
    }
    occupied.fill(1, p.first, end)
    candidates.push({ ...p, changes: [...changes], visits })
  }
  return { bars, candidates: candidates.sort((a, b) => a.first - b.first) }
}

function description(p: StructurePattern) {
  const { first, second, length, kind } = p
  const range = (start: number, end: number) =>
    start + 1 === end ? `${end}` : `${start + 1}–${end}`
  const body = starts(p)
    .map((s) => range(s, s + length))
    .join('、')
  if (kind === 'measure') return `小节重复候选：第 ${body} 小节逐音及节奏一致`
  if (kind === 'repeat')
    return `反复段候选：第 ${body} 小节音序与节奏相近，请核对反复线`
  if (kind === 'endings') {
    const tails = starts(p).map(
      (s, i) => `${i + 1} 房 ${range(s + length, s + second - first)}`
    )
    return `反复房子候选：主体第 ${body} 小节，${tails.join('、')} 小节`
  }
  const target = first ? `D.S. 回第 ${first + 1} 小节 Segno` : 'D.C. 回曲首'
  const exit = kind.endsWith('Fine')
    ? `第 ${first + length} 小节 Fine 停止`
    : `第 ${first + length} 小节 To Coda 转第 ${second + length + 1} 小节 Coda`
  return `跳转候选：第 ${body} 小节重现，第 ${second} 小节末 ${target}，回跳后在${exit}`
}

/** 只向校对列表追加本次演奏的绝对帧区间。旧成品可带 tab-repeat-* 再次
 * 进入编谱，按 ID 保留原有疑点；同段已有结构提示时不再逐小节刷唱腔提示。 */
export function reviewStructure(
  track: ILXMTrack,
  grid: TabGrid,
  issues: AudioIssue[],
  analysis: LayerAnalysis
): void {
  const { bars, candidates } = detectStructure(track, grid, analysis, issues)
  const ids = new Set(issues.map((q) => q.id))
  const covered = new Set<number>()
  function add(id: string, start: number, end: number, reason: string) {
    if (ids.has(id)) return
    ids.add(id)
    issues.push({
      id,
      kind: 'layer',
      startFrame: grid.bars[start].frame,
      endFrame: grid.bars[end - 1].endFrame,
      reason
    })
  }
  for (const p of candidates) {
    const change = p.changes.length
      ? `各遍次的${p.changes.join('、')}有差异，不能合并`
      : '录音不能确定书面记号'
    add(
      `tab-structure-${p.kind}-${p.second + 1}`,
      p.second,
      limit(p),
      `${description(p)}。${change}，保留逐遍原音顺序。`
    )
    for (const s of starts(p))
      for (let i = s; i < s + p.length; i++) covered.add(i)
  }
  const seen = new Map<string, number>()
  for (const [i, b] of bars.entries()) {
    if (b.gap || b.lead === '[]') continue
    const phrase = b.meter + b.lead
    const previous = seen.get(phrase)
    seen.set(phrase, i)
    if (previous === undefined || covered.has(i)) continue
    const change = differences(bars[previous], b)
    if (!change.length || (b.attacks < 2 && b.words === bars[previous].words))
      continue
    add(
      `tab-repeat-${i + 1}`,
      i,
      i + 1,
      `与第 ${previous + 1} 小节唱腔相同，各遍次的${change.join('、')}有差异，保留录音顺序。`
    )
  }
}
