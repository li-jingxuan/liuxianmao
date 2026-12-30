// @env node
import {
  compileAudioScore,
  type AudioAnalysis,
  type AudioIssue,
  type AudioResult
} from '@liuxianmao/lxm-editor'
import { requireComplete, windows, type Answer } from './analysis.ts'
import { digest } from './call-journal.ts'
import { coverageIssues } from './integration-coverage.ts'
import type {
  LayerAnalysis,
  PublishedLayerResult
} from './integration-contract.ts'
import {
  compileLayeredScore,
  tabPulseFrames,
  validateLayeredScore
} from './tab.ts'
import { reviewPitch, validatePitchReview } from './pitch-review.ts'
import {
  alignPerformance,
  validateVocalUnits,
  type VocalAlignment
} from './vocal.ts'

export type FinalAnalysis = {
  analysis: AudioAnalysis | LayerAnalysis
  issues: AudioIssue[]
}

type EvidenceAnswers = Pick<Answer, 'windowId' | 'performance'>[]

/** 仅凭重新编谱无法识别同一量化格内的帧偏移、下标替换或未采用的奏法丢失。
 * 工作流重启时已对照原答重算整个汇合检查点；此处等编谱产生最终逐遍映射后，
 * 才冻结恢复原主音的完整分析、校音候选与处置、逐片绑定和路线。谱文另由编谱器
 * 逐字节重建核对。摘要只用于保存内容的一致性检查，不能替代授权、回执或人工听辨。 */
function evidenceDigest({
  analysis,
  issues,
  bindings,
  structureVisits,
  compilerVersion
}: PublishedLayerResult) {
  return digest({
    compilerVersion,
    analysis: {
      ...analysis,
      performance: { ...analysis.performance, evidenceDigest: undefined }
    },
    issues,
    bindings,
    structureVisits
  })
}

/** 复核前和汇合时共用：逐窗时间与授权范围由对齐器严格验证。只有和弦名或
 * 混音瞬态不能证明吉他奏法；整段无可辨伴奏、有人声却完全无法对字时停止。 */
export function checkedPerformance(
  analysis: AudioAnalysis,
  answers: EvidenceAnswers,
  issues: AudioIssue[],
  revision: 1 | 2 = 1,
  pcm?: Buffer
) {
  const alignments: VocalAlignment[] = []
  // 复听前仅预检已有回答，避免为预检重复解码；汇合时才用选区 PCM 细化对字。
  // 一期不传配置，既有检查点必须能按原参数逐字节复现。
  const performance = alignPerformance(
    analysis,
    answers,
    issues,
    alignments,
    revision === 2 ? { version: 2, pcm } : undefined
  )
  performance.alignments = alignments
  if (revision === 2) validateVocalUnits(performance)
  issues.push(...coverageIssues(analysis, performance))
  performance.coverageVersion = 1
  return performance
}

/**
 * 完成旋律主线和跨窗校验后再对齐。本次模型同窗返回两层，既有材料也可以用
 * 分别核对过的同源补听窗走这里，无需拼造新模型答复。只消费逐窗证据，
 * 不发请求、不改原答、不接收自由文本。复算时也不能往原来的疑点数组重复追加。
 */
export function integratePerformance(
  draft: { analysis: AudioAnalysis; issues: AudioIssue[] },
  answers: EvidenceAnswers,
  pcm: Buffer,
  revision: 1 | 2 = 1
) {
  const { analysis } = draft
  const issues = [...draft.issues]
  // 一次选区解码供三个本地步骤共用；音高只比较已获授权的候选，既不向渠道
  // 重新发送，也不让采用的候选反过来影响听写、覆盖检查或原始主音。
  const pitch = revision === 2 ? reviewPitch(analysis, issues, pcm) : undefined
  const performance = checkedPerformance(
    analysis,
    answers,
    issues,
    revision,
    pcm
  )
  performance.pulseFrames = tabPulseFrames(analysis, pcm)
  if (pitch) {
    performance.revision = 2
    performance.pitch = pitch
  }
  return { analysis: { ...analysis, performance }, issues }
}

/** 编谱和取件必须从同一份未改主音出发。即使没有采纳任何候选，二期也必须
 * 携带可验证的本地复核结果和字位；缺证据、未知版本不能悄悄套用一期编谱器。 */
function scoreInput(analysis: LayerAnalysis, issues: AudioIssue[]) {
  const p = analysis.performance
  if (p.revision === undefined) {
    requireComplete(
      p.pitch === undefined &&
        p.evidenceDigest === undefined &&
        !p.alignments?.some((a) => a.lyricUnits !== undefined)
    )
    return analysis
  }
  requireComplete(p.revision === 2 && p.coverageVersion === 1 && p.pitch)
  validateVocalUnits(p)
  validatePitchReview(analysis, issues, p.pitch)
  const adopted = new Map(p.pitch.changes.map((c) => [c.noteId, c.toMidi]))
  // 包括未改音在内全部复制，防止编配器改写输入或把改音结果当作下次复算的原答。
  const melody = analysis.melody.map((note) => ({
    ...note,
    soundingMidi: adopted.get(note.noteId) ?? note.soundingMidi
  }))
  return { ...analysis, melody }
}

/** 发布与回读都按明确的分析/编谱版本分流，绝不在分层失败时改交旋律谱并扣费。 */
export function compileResult({
  analysis,
  issues
}: FinalAnalysis): AudioResult | PublishedLayerResult {
  if (!('performance' in analysis)) return compileAudioScore(analysis, issues)
  // 兼容只用于取件，任何新编谱都须先通过本版逐窗核验。不得把未标记的试编
  // 检查点作为新任务成品，历史输入应回到 integratePerformance 重新对齐。
  requireComplete(analysis.performance.coverageVersion === 1)
  const version =
    analysis.performance.revision === 2 ? 'layered-2' : 'layered-1'
  const score = compileLayeredScore(
    scoreInput(analysis, issues),
    issues,
    version
  )
  requireComplete(score.compilerVersion === version)
  const published: PublishedLayerResult = {
    ...score,
    // 保留编配时规范化的和声；音高保留汇合结果和独立复核记录，便于从原值重放。
    analysis: { ...score.analysis, melody: analysis.melody, schemaVersion: 2 }
  }
  if (version === 'layered-2') {
    // 不将输出摘要反写进工作流 final；同一检查点重复编谱或恢复后应产生相同字节。
    published.analysis.performance = {
      ...published.analysis.performance,
      evidenceDigest: evidenceDigest(published)
    }
  }
  return published
}

/**
 * 分层结果在磁盘只保存 v2。完成版本配对后，才给内部编谱器提供其认识的基础时间轴。
 * 此处不改 JSON 原文或文件字段；校验依赖已保存的起音帧，无需已清理的 MP3。
 */
export function validatePublishedLayer(result: PublishedLayerResult) {
  const { analysis } = result
  if (result.compilerVersion === 'layered-2')
    requireComplete(
      analysis.performance.evidenceDigest === evidenceDigest(result)
    )
  const { startFrame, endFrame } = analysis.source
  const { pulseFrames, accompaniment, lyrics, alignments } =
    analysis.performance
  const ids = new Set(analysis.melody.map((n) => n.noteId))
  // 保存的是原曲绝对帧。小数、越界、空区间即使恰好量化到同一格也必须拒收。
  const inRange = (span: { startFrame: number; endFrame: number }) =>
    Number.isSafeInteger(span.startFrame) &&
    Number.isSafeInteger(span.endFrame) &&
    span.startFrame >= startFrame &&
    span.endFrame <= endFrame &&
    span.startFrame < span.endFrame
  requireComplete(
    analysis.schemaVersion === 2 &&
      (analysis.performance.revision === 2
        ? result.compilerVersion === 'layered-2'
        : result.compilerVersion === 'layered-1' &&
          result.structureVisits === undefined) &&
      ids.size === analysis.melody.length &&
      analysis.melody.every(inRange) &&
      result.issues.every(
        (q) => (!q.noteId || ids.has(q.noteId)) && inRange(q)
      ) &&
      Array.isArray(pulseFrames) &&
      pulseFrames.every(
        (f, i) =>
          Number.isSafeInteger(f) &&
          f >= startFrame &&
          f < endFrame &&
          (!i || f > pulseFrames[i - 1])
      ) &&
      Array.isArray(accompaniment) &&
      accompaniment.length &&
      accompaniment.every(
        (g, i) =>
          inRange(g) && (!i || g.startFrame >= accompaniment[i - 1].startFrame)
      ) &&
      (!analysis.performance.techniques ||
        analysis.performance.techniques.every(inRange)) &&
      Array.isArray(lyrics) &&
      (lyrics.length || !analysis.melody.some((n) => n.voice === 'lead'))
  )
  // 单字拖腔可以覆盖多个音；同音连字可以多次引用同一个起音。两条链都必须
  // 可逆：每个字有本窗起唱证据，且仅主唱音能成为其实际落字位置。
  const plan = windows(analysis.source)
  const lead = analysis.melody.filter((n) => n.voice === 'lead')
  const positions = new Map(lead.map((n, i) => [n.noteId, i]))
  const written = new Set(lyrics.map((l) => l.noteId))
  const linked = new Set<string>()
  requireComplete(Array.isArray(alignments) && written.size === lyrics.length)
  for (const [i, a] of alignments.entries()) {
    const w = plan[a.windowId]
    const prev = alignments[i - 1]
    const first = positions.get(a.noteIds[0])
    // 不能只看 noteId 是否存在：原音休止上的错误绑定、复制同一答复下标，
    // 都可能让外观和播放保持不变，却让对听定位失效。逐音要求有真实时间交集。
    requireComplete(
      w &&
        Number.isSafeInteger(a.windowId) &&
        Number.isSafeInteger(a.index) &&
        a.index >= 0 &&
        a.index < 512 &&
        (!prev ||
          (prev.startFrame < a.startFrame &&
            (prev.windowId !== a.windowId || prev.index < a.index))) &&
        inRange(a) &&
        a.startFrame >= w.start &&
        a.startFrame < w.end &&
        a.endFrame <= w.right &&
        first !== undefined &&
        Array.isArray(a.noteIds) &&
        a.noteIds.every((id, j) => {
          // 同字拖腔只能沿连续主唱音前进，不能在同一条证据中复制某个音或跳过中间音。
          const note = lead[first + j]
          return (
            note?.noteId === id &&
            note.startFrame < a.endFrame &&
            note.endFrame > a.startFrame
          )
        }) &&
        Array.isArray(a.lyricNoteIds) &&
        a.lyricNoteIds.length &&
        a.lyricNoteIds.every((id, j) => a.noteIds[j] === id)
    )
    for (const id of a.lyricNoteIds) {
      requireComplete(written.has(id))
      linked.add(id)
    }
  }
  requireComplete(linked.size === written.size)
  // 从实际字音和奏法重新计算局部空白，防止只删掉提示、或借别窗还在的
  // 少量歌词和伴奏绕过整窗校验。缺口与演奏建议、音高疑点分开核对。
  const gaps = result.issues.filter((issue) => issue.id.startsWith('coverage-'))
  const expected = coverageIssues(analysis, analysis.performance)
  const prior = analysis.performance.coverageVersion === undefined
  requireComplete(
    (prior && gaps.length === 0) ||
      (analysis.performance.coverageVersion === 1 &&
        gaps.length === expected.length &&
        expected.every(
          (q, i) =>
            q.id === gaps[i].id &&
            q.reason === gaps[i].reason &&
            q.startFrame === gaps[i].startFrame &&
            q.endFrame === gaps[i].endFrame &&
            q.kind === gaps[i].kind
        ))
  )
  validateLayeredScore({
    ...result,
    analysis: scoreInput({ ...analysis, schemaVersion: 1 }, result.issues)
  })
  // 早期试编文件没有缺口提示，仍须经过同样的逐窗硬检查和完整编谱比对。
  // 回传补算出的提示，原始谱文、来源、绑定与磁盘文件均不被覆盖。
  if (!prior || !expected.length) return result
  return {
    ...result,
    analysis: {
      ...analysis,
      performance: { ...analysis.performance, coverageVersion: 1 as const }
    },
    issues: [...result.issues, ...expected]
  }
}
