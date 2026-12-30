import {
  assemble,
  windows,
  type Answer,
  type Source,
  type Window
} from './analysis.ts'
import { UnexecutedAudioRequest } from './model.ts'
import { checkedPerformance } from './integration.ts'
import type { Recognition } from './recognition.ts'
import type { Envelope } from './pulse.ts'

/** 单窗复核只能裁定完整落在本窗核心区的音符；跨窗证据由用户对听，不能单侧改判。 */
function localNote(note: Answer['notes'][number], w: Window, rate: number) {
  return (
    !note.continued &&
    !note.continues &&
    w.left + Math.round((note.startMs * rate) / 1000) >= w.start &&
    w.left + Math.round((note.endMs * rate) / 1000) <= w.end
  )
}

/** 逐音对齐，禁止增删、挪动起音、改时长、换声部或改变延音身份。 */
function preservesNotes(
  original: Answer,
  candidate: Answer,
  w: Window,
  rate: number
) {
  // 本轮只允许从既有音高候选中裁定。复核同一段音频时模型有时也会重估速度、
  // 换和弦或省掉歌词；疑点数下降不能授权覆盖这些字段，须将整份候选退回。
  const { notes: originalNotes, ...evidence } = original
  const { notes: reviewedNotes, ...reviewedEvidence } = candidate
  return (
    JSON.stringify(evidence) === JSON.stringify(reviewedEvidence) &&
    reviewedNotes.length === originalNotes.length &&
    reviewedNotes.every((note, index) => {
      const previous = originalNotes[index]
      const options = [previous.midi, ...previous.alternatives]
      return (
        note.startMs === previous.startMs &&
        note.endMs === previous.endMs &&
        note.voice === previous.voice &&
        note.continued === previous.continued &&
        note.continues === previous.continues &&
        (localNote(previous, w, rate)
          ? options.includes(note.midi) &&
            note.alternatives.every((midi) => options.includes(midi))
          : note.midi === previous.midi &&
            JSON.stringify(note.alternatives) ===
              JSON.stringify(previous.alternatives))
      )
    })
  )
}

/**
 * 首轮必须独立通过整首拼接校验，复核不能用来补救缺窗或不合格的主线。
 * 只为第一处可在单窗裁定的候选申请复核；上下文副本和跨窗分歧不单独消耗复核预算。
 */
export async function reviewAnswers(
  source: Source,
  answers: Answer[],
  recognition: Pick<Recognition, 'canReview' | 'review'>,
  signal: AbortSignal,
  envelope?: Envelope,
  revision: 1 | 2 = 1
): Promise<Answer | null> {
  // 初稿和复核必须使用同一原音证据，不能因切换拼接算法而误判疑点减少。
  const draft = assemble(source, answers, false, envelope)
  const plan = windows(source)
  const index = answers.findIndex((answer, i) =>
    answer.notes.some(
      (note) =>
        note.alternatives.length && localNote(note, plan[i], source.sampleRate)
    )
  )
  if (index < 0 || !recognition.canReview()) return null
  // 升级前的分层原答未要求报告技巧。新接口必答 techniques，即便返回 [] 也和
  // 原答的“未询问”语义不同；不浪费一次不可能采纳的复听，也不改历史回执摘要。
  const original = answers[index].performance
  if (original && original.techniques === undefined) return null

  // 音高复核没有修补整层缺失、越界字音的权限。只要本单声明分层，第一次
  // 付费复听前必须先证明字音与伴奏可以对齐；预检疑点不混入后续音高计数。
  if (answers.some((a) => a.performance))
    checkedPerformance(draft.analysis, answers, [], revision)

  let candidate: Answer
  try {
    candidate = await recognition.review(index)
  } catch (error) {
    // 复核明确未执行可沿用初稿；取消、超时和收费不明不能被当作普通的复核拒绝。
    signal.throwIfAborted()
    if (error instanceof UnexecutedAudioRequest) return null
    throw error
  }

  try {
    // 先替换整窗重验跨窗接缝与覆盖，再判断疑点是否严格减少。保留渠道原答用于核验
    // 回执摘要，不在这里改写其字段，也不覆盖首轮数组，以便恢复时独立核对两次调用。
    const next = assemble(
      source,
      answers.with(index, candidate),
      false,
      envelope
    )
    if (
      next.issues.length < draft.issues.length &&
      preservesNotes(answers[index], candidate, plan[index], source.sampleRate)
    )
      return candidate
  } catch {
    // 仅候选拼接失败时回退；上面的初稿校验和模型请求异常仍按各自规则处理。
  }
  return null
}
