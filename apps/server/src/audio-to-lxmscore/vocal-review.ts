// @env node
import {
  requireComplete,
  windows,
  type Source,
  type Window
} from './analysis.ts'
import { digest } from './call-journal.ts'
import { vocalSchema, type VocalAnswer } from './vocal-schema.ts'

type WindowEvidence = { windowId: number; performance: VocalAnswer }
type Word = VocalAnswer['syllables'][number]

/** 只接收调用侧已校验过授权范围、音频摘要和完成回执的复听结果。
 * 原首窗试听也可能带有伴奏，核摘要时保留完整原答，取字时不采用其中的伴奏。 */
export interface VocalReview {
  fileSha256: string
  originalDigest: string
  digest: string
  sourceWindow: Window
  left: number
  right: number
  indices: number[]
  answer: WindowEvidence | { windowId: number; syllables: Word[] }
}
type Reference = { digest: string; index: number; left: number; right: number }
type Candidate = Word & { reference: Reference }
type Correction = {
  windowId: number
  index: number
  originalDigest: string
  references: Reference[]
  kind: 'missing' | 'onset' | 'split'
  // 分词会移动后续投影下标；同时保留原答下标和修订后的位置，避免回查时串字。
  evidenceIndex: number
  count: number
}

/** 以主窗为共同时间基准，半个短区间重叠是必要条件。复听字若同时匹配两个原字，
 * 后续的唯一性校验会将其排除，禁止把拖腔拆成多个相同字。 */
function sameSlot(a: Word, b: Word) {
  return (
    Math.abs(a.startMs - b.startMs) <= 180 &&
    Math.abs(a.endMs - b.endMs) <= 200 &&
    (Math.min(a.endMs, b.endMs) - Math.max(a.startMs, b.startMs)) * 2 >=
      Math.min(a.endMs - a.startMs, b.endMs - b.startMs)
  )
}

function readReview(
  source: Source,
  w: Window,
  original: WindowEvidence,
  review: VocalReview
): Candidate[] {
  const { answer, left, right } = review
  const rate = source.sampleRate
  requireComplete(
    w &&
      original &&
      review.fileSha256 === source.fileSha256 &&
      review.originalDigest === digest(original) &&
      digest(answer) === review.digest &&
      digest(review.sourceWindow) === digest(w) &&
      Number.isSafeInteger(left) &&
      Number.isSafeInteger(right) &&
      left >= w.start &&
      right <= w.end &&
      left < right &&
      right - left <= 10 * rate &&
      review.indices.length <= 512 &&
      new Set(review.indices).size === review.indices.length
  )
  const raw = vocalSchema.shape.syllables.safeParse(
    'performance' in answer ? answer.performance.syllables : answer.syllables
  )
  requireComplete(raw.success)
  const offset = ((left - w.left) * 1000) / rate
  const duration = ((right - left) * 1000) / rate
  for (const index of review.indices) {
    const s = original.performance.syllables[index]
    requireComplete(
      Number.isInteger(index) &&
        s &&
        s.startMs >= offset &&
        s.endMs <= offset + duration &&
        w.left + Math.round((s.startMs * rate) / 1000) >= w.start &&
        w.left + Math.round((s.startMs * rate) / 1000) < w.end
    )
  }
  return raw.data.map(({ startMs, endMs, text }, index) => {
    requireComplete(
      startMs < endMs &&
        endMs <= duration &&
        (!index || startMs >= raw.data[index - 1].endMs)
    )
    return {
      startMs: startMs + offset,
      endMs: endMs + offset,
      text,
      reference: { digest: review.digest, left, right, index }
    }
  })
}

/** 原答的字和时间分开判断。未知字须两种裁法给出相同文字和相近时间；已有文字
 * 绝不替换。已知字只有两份复听都重现同一个字、且起唱位置一致时才校正起始时间，
 * 采用实际听写值，不取均值，不借其他唱段，也不改变相邻字或延长收音。 */
function decide(word: Word, listens: Candidate[][]) {
  // 外文整词已有明确字母时，允许独立短窗提供实际分音节的时间。只采纳拼回原词
  // 完全一致（忽略大小写）的两段以上实听结果，不按元音猜切分，不造音节或起音。
  // 以复听音节中心判定归属，避免相邻两个词因边缘轻微交叠共用一个音节。
  if (
    word.text &&
    /^\p{Script=Latin}{2,}$/u.test(word.text) &&
    listens.length === 1
  ) {
    const parts = listens[0].filter((p) => {
      const middle = (p.startMs + p.endMs) / 2
      return word.startMs <= middle && middle < word.endMs
    })
    if (
      parts.length >= 2 &&
      parts.every((p) => p.text) &&
      Math.abs(parts[0].startMs - word.startMs) <= 240 &&
      Math.abs(parts[parts.length - 1].endMs - word.endMs) <= 240 &&
      parts
        .map((p) => p.text)
        .join('')
        .toLowerCase() === word.text.toLowerCase()
    ) {
      return {
        kind: 'split' as const,
        words: parts.map(({ startMs, endMs, text }) => ({
          startMs,
          endMs,
          text
        })),
        references: parts.map((p) => p.reference)
      }
    }
  }
  const matches = listens.map((items) => items.filter((x) => sameSlot(word, x)))
  if (matches.length < 2 || matches.some((m) => m.length !== 1)) return
  const votes = matches.map((m) => m[0])
  const first = votes[0]
  if (
    !first.text ||
    votes.some(
      (x) =>
        x.text?.toLowerCase() !== first.text?.toLowerCase() ||
        Math.abs(x.startMs - first.startMs) > 120 ||
        Math.abs(x.endMs - first.endMs) > 150
    )
  )
    return
  const references = votes.map((x) => x.reference)
  if (!word.text)
    return {
      kind: 'missing' as const,
      words: [{ ...word, text: first.text }],
      references
    }
  if (word.text.toLowerCase() !== first.text.toLowerCase()) return
  const closest = votes.reduce((a, b) =>
    Math.abs(a.startMs - word.startMs) <= Math.abs(b.startMs - word.startMs)
      ? a
      : b
  )
  if (closest.startMs <= word.startMs + 120 || closest.startMs >= word.endMs)
    return
  return {
    kind: 'onset' as const,
    words: [{ ...word, startMs: closest.startMs }],
    references
  }
}

/** 疑点可能是局部整串起唱时间偏移。只有原词不变、两份短窗都连续听到至少三字、
 * 每一字同向偏移且彼此起止相近时，才采用整组实测时间。选与原时轴距离最小的
 * 一份完整片段，不拼接多个回答的首尾，不越过相邻字；遇到换字或换气立即停止。
 * 这里不读旋律音高和对齐分数，不能拿旋律起点反向伪造听写时间。 */
function reviewedRun(words: Word[], start: number, listens: Candidate[][]) {
  const first = words[start]
  if (!first.text || listens.length < 2) return
  const starts = listens.map((items) =>
    items.filter(
      (x) => x.text === first.text && Math.abs(x.startMs - first.startMs) <= 240
    )
  )
  if (starts.some((m) => m.length !== 1)) return
  const sign = Math.sign(starts[0][0].startMs - first.startMs)
  const groups: Candidate[][] = []
  for (let i = start; i < words.length; i++) {
    const s = words[i]
    if (!s.text || (i > start && s.startMs - words[i - 1].endMs > 120)) break
    const row = listens.map((items, j) =>
      items.find(
        (x) => x.reference.index === starts[j][0].reference.index + i - start
      )
    )
    if (
      !row.every(
        (x): x is Candidate =>
          !!x &&
          x.text === s.text &&
          sign * (x.startMs - s.startMs) >= 90 &&
          sign * (x.startMs - s.startMs) <= 240 &&
          Math.max(x.startMs, s.startMs) < Math.min(x.endMs, s.endMs)
      )
    )
      break
    if (
      row.some(
        (x) =>
          Math.abs(x.startMs - row[0].startMs) > 120 ||
          Math.abs(x.endMs - row[0].endMs) > 200
      )
    )
      break
    groups.push(row)
  }
  if (groups.length < 3) return
  const costs = listens.map((_, j) =>
    groups.reduce(
      (sum, row, k) =>
        sum + Math.abs(row[j].startMs - words[start + k].startMs),
      0
    )
  )
  const best = costs.indexOf(Math.min(...costs))
  if (
    groups[0][best].startMs < (words[start - 1]?.endMs ?? 0) ||
    groups[groups.length - 1][best].endMs >
      (words[start + groups.length]?.startMs ?? Infinity)
  )
    return
  return groups.map((row) => {
    const { startMs, endMs, text } = row[best]
    return {
      kind: 'onset' as const,
      words: [{ startMs, endMs, text }],
      references: row.map((x) => x.reference)
    }
  })
}

/** 离线与业务回放共用。先对照原窗、完整答复摘要和局部时间，再生成新投影；
 * 原答只读，修订表仅含下标和摘要，不重复留存歌词。复听没有写入原调用的权限。 */
export function reviewVocalEvidence(
  source: Source,
  originals: readonly WindowEvidence[],
  reviews: readonly VocalReview[]
) {
  requireComplete(
    Number.isSafeInteger(source.sampleRate) &&
      source.sampleRate > 0 &&
      Number.isSafeInteger(source.startFrame) &&
      Number.isSafeInteger(source.endFrame) &&
      source.startFrame >= 0 &&
      source.startFrame < source.endFrame &&
      source.endFrame <= source.validFrames &&
      source.endFrame - source.startFrame <= 600 * source.sampleRate
  )
  const plan = windows(source)
  requireComplete(
    plan.length === originals.length && plan.length + reviews.length <= 20
  )
  const crops = new Set<string>()
  const collected = new Map<number, Map<number, Candidate[][]>>()
  for (const r of reviews) {
    const id = r.answer.windowId
    const key = `${r.left}:${r.right}`
    requireComplete(!crops.has(key))
    crops.add(key)
    const candidates = readReview(source, plan[id], originals[id], r)
    const byIndex = collected.get(id) ?? new Map<number, Candidate[][]>()
    // 每个复听字只查一次原窗，避免密集字音出现三层遍历。无直接归属的字保留为
    // 相邻证据，后续只有在连续的时间、文字和原下标都一致时才可能参与整组校时。
    const owners = candidates.map((c) =>
      r.indices.filter((j) =>
        sameSlot(originals[id].performance.syllables[j], c)
      )
    )
    for (const index of r.indices) {
      const usable = candidates.filter(
        (_, i) =>
          !owners[i].length ||
          (owners[i].length === 1 && owners[i][0] === index)
      )
      byIndex.set(index, [...(byIndex.get(index) ?? []), usable])
    }
    collected.set(id, byIndex)
  }
  const corrections: Correction[] = []
  const evidence = originals.map((raw, windowId) => {
    requireComplete(raw.windowId === windowId)
    const performance = vocalSchema.parse(raw.performance)
    const syllables: Word[] = []
    const local = new Map<number, ReturnType<typeof decide>>()
    for (const [index, s] of performance.syllables.entries()) {
      const listens = collected.get(windowId)?.get(index) ?? []
      if (!local.has(index)) {
        reviewedRun(performance.syllables, index, listens)?.forEach(
          (decision, k) => local.set(index + k, decision)
        )
      }
      const decision = local.get(index) ?? decide(s, listens)
      if (decision) {
        corrections.push({
          windowId,
          index,
          originalDigest: digest(raw),
          kind: decision.kind,
          references: decision.references,
          evidenceIndex: syllables.length,
          count: decision.words.length
        })
        syllables.push(...decision.words)
      } else syllables.push(s)
    }
    // 未通过短窗校验的原始字保留原位；投影不能越过授权核心边界或倒置字序。
    requireComplete(
      syllables.length <= 512 &&
        syllables.every(
          (s, i) =>
            s.startMs < s.endMs && (!i || s.startMs > syllables[i - 1].startMs)
        )
    )
    return { windowId, performance: { ...performance, syllables } }
  })
  return { evidence, corrections }
}
