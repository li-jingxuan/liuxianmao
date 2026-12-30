// @env node
import type { AudioAnalysis, AudioIssue } from '@liuxianmao/lxm-editor'
import { digest } from './call-journal.ts'
import {
  pitchProbe,
  validPitchMeasurement,
  type PitchMeasurement
} from './pitch-evidence.ts'

type Note = AudioAnalysis['melody'][number]
type Target = Pick<Note, 'noteId' | 'voice' | 'startFrame' | 'endFrame'> & {
  issueId: string
  // 顺序冻结为原答主音在前、备选在后；跨窗追加项沿用汇合结果，不臆测各自供应商置信度。
  candidates: number[]
  boundary: boolean
  transition: boolean
  /** 可供人工对听、但不允许自动采用的候选下标。 */
  protectedIndices: number[]
}
type Decision = {
  status: 'corrected' | 'supported' | 'priority' | 'uncertain'
  /** 仅供对听排序，不能将排序第一直接用于编谱。无持续支持时为 null。 */
  preferred: number | null
}
export type PitchReview = {
  version: 1
  entries: (Target & PitchMeasurement & Decision)[]
  changes: { noteId: string; fromMidi: number; toMidi: number }[]
  checksum: string
}

function check(ok: unknown): asserts ok {
  if (!ok) throw new Error('AUDIO_INCOMPLETE')
}

/** 只检查原识别已列出的实响候选。主音和候选均不经过调号、简谱相对唱名、
 * 指法或变调夹换算。以原曲绝对帧绑定起音，在读 PCM 时才减去选区起点。 */
function targets(
  { source, melody, keyRegions }: AudioAnalysis,
  issues: AudioIssue[]
) {
  const { startFrame, endFrame, validFrames, sampleRate } = source
  check(
    [startFrame, endFrame, validFrames, sampleRate].every(
      Number.isSafeInteger
    ) &&
      startFrame >= 0 &&
      endFrame > startFrame &&
      endFrame <= validFrames &&
      sampleRate >= 8000 &&
      sampleRate <= 48000 &&
      endFrame - startFrame <= 600 * sampleRate &&
      melody.length <= 20000
  )
  const byId = new Map<string, AudioIssue>()
  for (const issue of issues) {
    if (issue.kind !== 'pitch') continue
    check(issue.noteId && !byId.has(issue.noteId))
    byId.set(issue.noteId, issue)
  }
  const entries: Target[] = []
  const ids = new Set<string>()
  for (const [i, note] of melody.entries()) {
    const {
      noteId,
      voice,
      soundingMidi,
      startFrame: start,
      endFrame: end
    } = note
    const previous = melody[i - 1]
    check(
      noteId &&
        !ids.has(noteId) &&
        (voice === 'lead' || voice === 'instrumental') &&
        Number.isInteger(soundingMidi) &&
        soundingMidi >= 0 &&
        soundingMidi <= 127 &&
        Number.isSafeInteger(start) &&
        Number.isSafeInteger(end) &&
        start >= (previous?.endFrame ?? startFrame) &&
        end > start &&
        end <= endFrame
    )
    ids.add(noteId)
    const issue = byId.get(noteId)
    if (!issue) continue
    const candidates = issue.candidates?.map((c) => c.soundingMidi)
    check(
      issue.startFrame === start &&
        issue.endFrame === end &&
        candidates &&
        candidates[0] === soundingMidi &&
        new Set(candidates).size === candidates.length &&
        candidates.every((n) => Number.isInteger(n) && n >= 0 && n <= 127)
    )
    // 即使两窗只是同一延音的轻微分歧，也不能拿一侧的伴奏替另一侧判调。
    // 交接处常有换声部或八度混淆，前后两个起音均提高到人工对听优先级。
    const boundary =
      Math.floor((start - startFrame) / (30 * sampleRate)) !==
      Math.floor((end - 1 - startFrame) / (30 * sampleRate))
    const neighbours = [previous, melody[i + 1]].filter(Boolean)
    const transition = neighbours.some(
      (other) =>
        other &&
        (other.voice !== voice ||
          Math.abs(other.soundingMidi - soundingMidi) >= 12)
    )
    // 相邻两音同时被校正也不能合起来制造新八度跳进。先看两侧所有可能被
    // 采纳的小音程候选，避免按先后顺序改判。简谱与吉他仍遵守原有可表示范围。
    const nearby = neighbours.flatMap((other) => [
      other.soundingMidi,
      ...(byId.get(other.noteId)?.candidates ?? [])
        .map((c) => c.soundingMidi)
        .filter((midi) => Math.abs(midi - other.soundingMidi) <= 4)
    ])
    const one = keyRegions[0]?.oneMidi
    const protectedIndices = candidates.flatMap((midi, j) => {
      const playable =
        voice === 'lead'
          ? Number.isInteger(one) && midi >= one - 24 && midi < one + 48
          : midi >= 40 && midi <= 88
      return !playable ||
        Math.abs(midi - soundingMidi) > 4 ||
        nearby.some((pitch) => Math.abs(pitch - midi) >= 12) ||
        candidates.some((pitch) => Math.abs(pitch - midi) === 12)
        ? [j]
        : []
    })
    entries.push({
      noteId,
      voice,
      startFrame: start,
      endFrame: end,
      issueId: issue.id,
      candidates,
      boundary,
      transition,
      protectedIndices
    })
  }
  check(entries.length === byId.size)
  return entries
}

/** 只有一种候选能在全部时间位置独占谐波、两侧有可比较的背景、原答主音
 * 完全没有反证时，才允许在小音程内纠正。禁止把整曲统计变成统一移调量。 */
function decide(target: Target, measured: PitchMeasurement): Decision {
  const { candidates, transition, boundary } = target
  const { frames, scores } = measured
  const winner = scores.findIndex(
    (s) => s.wins >= 3 && s.wins * 3 >= frames * 2
  )
  const preferred = candidates[winner] ?? null
  if (transition || boundary) return { status: 'priority', preferred }
  if (winner < 0) return { status: 'uncertain', preferred }
  if (winner === 0) return { status: 'supported', preferred }
  const isolated =
    frames === 6 &&
    scores[winner].clean === frames &&
    scores.every((s, i) => i === winner || s.support === 0)
  if (isolated && !target.protectedIndices.includes(winner))
    return { status: 'corrected', preferred }
  return { status: 'priority', preferred }
}

function summarize(
  analysis: AudioAnalysis,
  entries: PitchReview['entries']
): PitchReview {
  const changes = entries.flatMap((e) =>
    e.status === 'corrected'
      ? [{ noteId: e.noteId, fromMidi: e.candidates[0], toMidi: e.preferred! }]
      : []
  )
  // 取件时原音已被清理；摘要只能发现存储损坏及跨任务误配，不是原唱准确性的凭证。
  const checksum = digest({ source: analysis.source, entries, changes })
  return { version: 1, entries, changes, checksum }
}

/** 纯校对模式：只输出证据和建议变更，不写回主音或疑点。调用方可单独保留
 * 对照稿；仅新版编谱器在副本上应用 changes，取件仍以原主音和原候选复验。 */
export function reviewPitch(
  analysis: AudioAnalysis,
  issues: AudioIssue[],
  pcm: Buffer
): PitchReview {
  const { sampleRate, startFrame, endFrame } = analysis.source
  check(pcm.length === (endFrame - startFrame) * 2)
  const list = targets(analysis, issues)
  const probe = pitchProbe(sampleRate, pcm)
  return summarize(
    analysis,
    list.map((target) => {
      const measured = probe(
        target.startFrame - startFrame,
        target.endFrame - startFrame,
        target.candidates
      )
      return { ...target, ...measured, ...decide(target, measured) }
    })
  )
}

/** 按原候选、帧范围和冻结统计重新裁定；不信任单独传入的 changes。
 * 即使结果没有自动采纳，也须逐条覆盖原音高疑点，不能用空表跳过校准。 */
export function validatePitchReview(
  analysis: AudioAnalysis,
  issues: AudioIssue[],
  review: PitchReview
): void {
  const list = targets(analysis, issues)
  check(
    review?.version === 1 &&
      Array.isArray(review.entries) &&
      review.entries.length === list.length
  )
  const { startFrame, endFrame, sampleRate } = analysis.source
  const entries = list.map((target, i) => {
    const { frames, scores } = review.entries[i]
    check(Array.isArray(scores) && scores.length === target.candidates.length)
    const measured = {
      frames,
      scores: scores.map(({ support, wins, background, clean }) => ({
        support,
        wins,
        background,
        clean
      }))
    }
    check(
      validPitchMeasurement(
        measured,
        target.startFrame - startFrame,
        target.endFrame - startFrame,
        endFrame - startFrame,
        sampleRate
      )
    )
    return { ...target, ...measured, ...decide(target, measured) }
  })
  check(digest(summarize(analysis, entries)) === digest(review))
}
