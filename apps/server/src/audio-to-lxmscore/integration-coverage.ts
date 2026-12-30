import type { AudioAnalysis, AudioIssue } from '@liuxianmao/lxm-editor'
import { requireComplete, windows, type Window } from './analysis.ts'
import type { LayerEvidence } from './integration-contract.ts'

type Span = { startFrame: number; endFrame: number }

/** 右窗可能只有左窗末字拖出的几个音。只有同一条跨窗证据从左窗真实落字音开始，
 * 依次覆盖右窗所有新音，才可以不另起字。逐音复用对齐器的 120 ms 换气与
 * 最短覆盖要求；截掉、乱序、重复和仅擦边的索引都不能充当拖腔。 */
function carriesAll(
  previous: Window | undefined,
  lead: AudioAnalysis['melody'],
  owned: AudioAnalysis['melody'],
  trace: NonNullable<LayerEvidence['alignments']>,
  tolerance: number
) {
  if (!previous) return false
  const first = lead.indexOf(owned[0])
  return trace.some((a) => {
    const prefix = a.noteIds.length - owned.length
    if (
      a.windowId !== previous.windowId ||
      a.startFrame < previous.start ||
      a.startFrame >= previous.end ||
      a.endFrame > previous.right ||
      prefix < 1 ||
      prefix > first ||
      a.lyricNoteIds[0] !== a.noteIds[0]
    )
      return false
    const start = first - prefix
    return a.noteIds.every((id, j) => {
      const n = lead[start + j]
      if (n.noteId !== id) return false
      if (!j)
        return (
          n.startFrame < previous.end &&
          Math.min(n.endFrame, a.endFrame) -
            Math.max(n.startFrame, a.startFrame) >=
            Math.min(tolerance / 3, (n.endFrame - n.startFrame) / 2)
        )
      return (
        n.startFrame - lead[start + j - 1].endFrame <= tolerance &&
        a.endFrame - n.startFrame >=
          Math.min(tolerance, (n.endFrame - n.startFrame) / 2)
      )
    })
  })
}

/**
 * 预检、汇合和磁盘取件共用。按起音归属判断本窗是否有新主唱，前窗拖音、
 * 纯器乐、换气与短尾休止不要求新字或额外扫弦。整曲仍须有独立吉他证据。
 * 用原音帧而非量化后的拍位，避免本来没有交集的短事件被吸到同一拍上。
 */
export function coverageIssues(
  { source, melody }: Pick<AudioAnalysis, 'source' | 'melody'>,
  { alignments, accompaniment }: LayerEvidence
) {
  requireComplete(alignments && accompaniment.length)
  const issues: AudioIssue[] = []
  const lead = melody.filter((n) => n.voice === 'lead')
  const covered = new Set(alignments.flatMap((a) => a.noteIds))
  const threshold = source.sampleRate * 0.04
  function gap(layer: '主唱' | '伴奏', from: number, to: number) {
    const last = issues.at(-1)
    if (last?.endFrame === from && last.reason.startsWith(layer)) {
      last.endFrame = to
      return
    }
    issues.push({
      id: `coverage-${issues.length + 1}`,
      kind: 'layer',
      startFrame: from,
      endFrame: to,
      reason:
        layer === '主唱'
          ? '主唱起音没有对应的字音证据，请对听确认是否拖腔或漏字。'
          : '伴奏奏法证据未覆盖此处主唱，请对听确认是否清唱或缺失。'
    })
  }
  const plan = windows(source)
  for (const w of plan) {
    const owned = lead.filter(
      (n) => n.startFrame >= w.start && n.startFrame < w.end
    )
    if (!owned.length) continue
    const ids = new Set(owned.map((n) => n.noteId))
    // 只有本窗真正落在主唱上的字音才可作证。邻窗补听区、未辨字、器乐上的
    // 误报和只碰到上一窗持续音的字音，均不能掩盖本窗整段丢词。
    requireComplete(
      alignments.some(
        (a) =>
          a.windowId === w.windowId && a.lyricNoteIds.some((id) => ids.has(id))
      ) ||
        carriesAll(
          plan[w.windowId - 1],
          lead,
          owned,
          alignments,
          source.sampleRate * 0.12
        )
    )
    for (const n of owned)
      if (!covered.has(n.noteId)) gap('主唱', n.startFrame, n.endFrame)

    // 连续奏法在对齐时已按核心区裁剪、合并；带方向或实响的独立事件只归起音窗。
    // 先合并交叠证据，不能把同一帧重复相加。40 ms 与字音接触下限一致，
    // 极短音按当前窗内实长的一半处理；仅跨界数帧的上下文不足以证明本窗有伴奏。
    const spans: Span[] = []
    for (const g of accompaniment) {
      if (g.startFrame >= w.end || g.endFrame <= w.start) continue
      if (g.startFrame < w.start && (g.direction || g.midi !== undefined))
        continue
      const startFrame = Math.max(g.startFrame, w.start)
      const endFrame = Math.min(g.endFrame, w.end)
      const last = spans.at(-1)
      if (last && startFrame <= last.endFrame)
        last.endFrame = Math.max(endFrame, last.endFrame)
      else spans.push({ startFrame, endFrame })
    }
    let heard = false
    let cursor = 0
    for (const n of owned) {
      const end = Math.min(n.endFrame, w.end)
      const minimum = Math.min(threshold, (end - n.startFrame) / 2)
      while (cursor < spans.length && spans[cursor].endFrame <= n.startFrame)
        cursor++
      let at = n.startFrame
      for (let j = cursor; j < spans.length && spans[j].startFrame < end; j++) {
        const left = Math.max(at, spans[j].startFrame)
        const right = Math.min(end, spans[j].endFrame)
        if (right - left >= minimum) heard = true
        if (left - at >= minimum) gap('伴奏', at, left)
        at = right
      }
      if (end - at >= minimum) gap('伴奏', at, end)
    }
    requireComplete(heard)
  }
  return issues
}
