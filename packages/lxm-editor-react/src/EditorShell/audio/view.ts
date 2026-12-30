import type {
  AudioAnalysis,
  AudioIssue,
  AudioRange
} from '@liuxianmao/lxm-editor'
import type { AudioState } from './types'

/** 服务端按顺序分配 q1、q2 等编号，不能靠编号判断和弦缺层。只有明确展示更具体的层状态时，
 * 才替换同义的通用提示；保留其他和弦诊断及未知版本的原文。旧成品的本地补项仍跟随和弦开关。 */
export function resultWarnings(
  issues: AudioIssue[],
  chords?: AudioAnalysis['layers']['chords']
) {
  const warning =
    chords === 'partial'
      ? '部分和弦待补'
      : chords === 'unavailable'
        ? '无和弦素材'
        : undefined
  const warnings = issues
    .filter(
      (q) =>
        q.kind !== 'pitch' &&
        !(
          q.kind === 'layer' &&
          (q.id === 'audio-chords-missing' ||
            (warning && q.reason === '部分或全部和弦无法确认。'))
        )
    )
    .map((q) => q.reason)
  if (warning) warnings.push(warning)
  return warnings
}

/** 时间轴沿用原曲位置；仅选区和授权需要精确到毫秒，普通播放摘要按秒展示。 */
export function time(ms: number, exact = false) {
  const whole = Math.floor(ms / 1000)
  const label = [Math.floor(whole / 60), whole % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
  return exact && ms % 1000
    ? `${label}.${String(ms % 1000).padStart(3, '0')}`
    : label
}
export function interval(range: AudioRange, exact = false) {
  return `${time(range.startMs, exact)} – ${time(range.endMs, exact)}`
}
export function estimate({ startMs, endMs }: AudioRange, duration: number) {
  // 非法区间不能静默裁剪，否则用户看到的授权范围会与实际上传请求不一致。
  if (
    !Number.isInteger(startMs) ||
    !Number.isInteger(endMs) ||
    startMs < 0 ||
    endMs > duration ||
    startMs >= endMs
  )
    return 0
  return Math.ceil((endMs - startMs) / 1000)
}
export function titleOf(state: AudioState) {
  return (
    state.file?.name.replace(/\.mp3$/i, '') ||
    state.document?.score.title ||
    '听歌扒谱'
  )
}
export function measureAt(bars: AudioRange[], ms: number) {
  // 相邻小节的时间边界可能因采样帧取整而重叠，边界归右侧，尾部不能跳到虚构的下一节。
  const next = bars.findIndex((bar) => bar.startMs > ms)
  return Math.max(1, next < 0 ? bars.length : next)
}
export function issueBar(state: AudioState, issue: AudioIssue) {
  const result = state.result
  if (!result) return 1
  return (
    state.bindings.find((b) => b.noteId === issue.noteId)?.measure ??
    measureAt(
      state.bars,
      (issue.startFrame * 1000) / result.analysis.source.sampleRate
    )
  )
}
export function pendingIssues(state: AudioState) {
  // 编配关闭器乐段时，源分析仍保留疑点。只对当前谱有绑定的事件提供校对，恢复该层后保留原决定。
  const notes = new Set(state.bindings.map((b) => b.noteId))
  return (
    state.result?.issues.filter(
      (q) =>
        q.kind === 'pitch' &&
        q.noteId &&
        notes.has(q.noteId) &&
        !state.confirmed.includes(q.id)
    ) ?? []
  )
}
export function groupStart(measure: number) {
  return Math.floor((measure - 1) / 10) * 10
}
