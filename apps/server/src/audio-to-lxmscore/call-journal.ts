// @env node
import { createHash, randomUUID } from 'node:crypto'
import { appendFileSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import { requireComplete, type Answer, type Window } from './analysis.ts'
import type { AudioChannel } from './model.ts'

type Entry = {
  op: string
  id: string
  status: 'pending' | 'unsent' | 'complete' | 'unknown'
  deadline: number
  at: number
  digest?: string
}

// 完成回执必须能与检查点中的答案对账。失败时在请求元数据上只补记状态和时间，不记录异常原文或音频。
type Receipt = { queuedAt: number; sentAt?: number } & (
  | { status: 'unsent' | 'unknown' }
  | {
      status: 'complete'
      answer: Answer
      inputTokens: number
      outputTokens: number
    }
)

export type FinishCall = (receipt: Receipt) => void
export const unknownCall = () => new Error('AUDIO_CALL_UNKNOWN')

/** 旧线程按 JSON 原有字段顺序计算摘要。计划、模型原答和成品必须沿用同一序列化规则。 */
export const digest = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex')

/** 仅新受理且明确授权的弹唱单进入二期。旋律凭据不增字段，保证历史摘要不变。
 * revision 由服务端固化，客户端和恢复进程都不能临时挑选编谱算法。 */
export async function admission(
  path: string,
  identity: string,
  performance = false
) {
  const fileSha256 = createHash('sha256')
    .update(await readFile(path))
    .digest('hex')
  return {
    fileSha256,
    identity,
    version: 1,
    ...(performance ? { performance: true as const, revision: 2 as const } : {})
  }
}
type Admission = Awaited<ReturnType<typeof admission>>

/**
 * 上传时将本次听写授权固化在原有受理凭据中。恢复不能通过模型能力、候选内容
 * 或当前配置推断旧单同意；首行必须逐字匹配旋律、一期分层或二期分层凭据。
 * 随后 readHistory 仍逐行校验签名和回执，不能凭首行单独取得补发资格。
 */
export async function acceptedInput(
  dir: string,
  identity: string
): Promise<Admission> {
  const input = await admission(join(dir, 'source.mp3'), identity)
  try {
    const text = await readFile(join(dir, 'calls.jsonl'), 'utf8')
    const layered = { ...input, performance: true as const }
    const current = { ...layered, revision: 2 as const }
    if (text.startsWith(JSON.stringify(current) + '\n')) return current
    if (text.startsWith(JSON.stringify(layered) + '\n')) return layered
    if (text.startsWith(JSON.stringify(input) + '\n')) return input
  } catch {
    // 日志不可读与原先 readHistory 的失败口径一致：无法排除已经收费。
  }
  throw unknownCall()
}

/** 只有首行凭据完整且所有回执都能配对时，才允许依据日志决定能否继续发送。 */
function readHistory(path: string, input: Admission, signature: string) {
  const history: Entry[] = []
  try {
    const text = readFileSync(path, 'utf8')
    // 损坏的尾行可能正是一次已收费请求。即使剩余内容恰好能解析，也不能截掉重试。
    if (!text.endsWith('\n')) throw unknownCall()
    const [header, ...lines] = text.split('\n').slice(0, -1)
    if (header !== JSON.stringify(input)) throw unknownCall()
    for (const line of lines) {
      const entry = JSON.parse(line)
      if (
        entry.signature !== signature ||
        !entry.id ||
        typeof entry.op !== 'string' ||
        !['pending', 'unsent', 'complete', 'unknown'].includes(entry.status)
      )
        throw unknownCall()

      // 同一首歌串行派发。悬而未决的请求只能出现在末尾，孤立的 unsent 不能授权补发。
      const last = history.at(-1)
      if (entry.status === 'pending') {
        if (last?.status === 'pending' || last?.status === 'unknown')
          throw unknownCall()
      } else if (
        last?.status !== 'pending' ||
        last.id !== entry.id ||
        last.op !== entry.op ||
        last.deadline !== entry.deadline
      )
        throw unknownCall()
      history.push(entry)
    }
    // 每次接手都先查最后一笔。串行任务只有尾笔可能未决；即使首轮全齐、
    // 复核预算耗尽、时间不足或图已经有 final，收费不明仍禁止发布和重发。
    // 清理时 readUncertainCall 独立保留脱敏凭据，不在这里删改日志。
    const status = history.at(-1)?.status
    if (status === 'pending' || status === 'unknown') throw unknownCall()
    return history
  } catch {
    // 日志丢失、读盘失败和格式错误都无法排除外部已收费的可能，统一禁止重放。
    throw unknownCall()
  }
}

type JournalOptions = {
  dir: string
  input: Admission
  signature: string
  channel: AudioChannel
  windowCount: number
  runVersion: number
}

/** 每次接手都从磁盘恢复计数。runVersion 只用于审计，不能改变操作标识或重置预算。 */
export class CallJournal {
  private readonly options: JournalOptions
  private readonly path: string
  private readonly history: Entry[]

  constructor(options: JournalOptions) {
    this.options = options
    this.path = join(options.dir, 'calls.jsonl')
    this.history = readHistory(this.path, options.input, options.signature)
  }

  private latest(op: string) {
    return this.history.findLast((entry) => entry.op === op)
  }

  private append(entry: Entry) {
    // 先刷盘后更新内存。pending 写入失败时不得入队；回执写入失败时不能返回成功答案。
    appendFileSync(this.path, JSON.stringify(entry) + '\n', {
      flush: true,
      mode: 0o600
    })
    this.history.push(entry)
  }

  private affordable(required: number) {
    const { windowCount, channel } = this.options
    // 每次 pending 都消耗一次尝试，明确未执行也不退回。复核与补发共用额外两次上限。
    const total =
      this.history.filter((entry) => entry.status === 'pending').length +
      required
    if (total > windowCount + 2) return false
    // 本地测试按次数封顶，单价未知不能乘成零；正式渠道仍按核定的单次最坏费用预留。
    return channel.maxCostPerCall === null
      ? total <= channel.budget
      : total * channel.maxCostPerCall <= channel.budget
  }

  canAffordReview(earliestDeadline: number) {
    // 复核只有一个目标。若已完成但结果未被采纳，恢复后沿用核验过的初稿；
    // 明确未执行也只能在第一次请求的原截止内补一次，过期后不重开预算。
    const last = this.history.at(-1)
    if (last?.status === 'pending' || last?.status === 'unknown')
      throw unknownCall()
    if (last?.op.startsWith('review:')) {
      if (last.status === 'complete' || last.deadline < earliestDeadline)
        return false
      if (
        this.history.filter((e) => e.op === last.op && e.status === 'pending')
          .length >= 2
      )
        return false
    }
    return this.affordable(1)
  }

  /** 解码前检查资格，入队前才写 pending。解码或阶段切换失败不会产生悬挂记录。 */
  prepare(kind: 'listen' | 'review', window: Window) {
    const op = `${kind}:${window.windowId}`
    const previous = this.latest(op)
    const attempt =
      1 +
      this.history.filter((e) => e.op === op && e.status === 'pending').length
    // 已有完成回执却找不到可验证的答案，也不能再次付费。仅明确未执行时可沿用原截止补一次。
    if (previous && (previous.status !== 'unsent' || attempt > 2))
      throw unknownCall()
    const required =
      kind === 'review' ? 1 : this.options.windowCount - window.windowId
    requireComplete(this.affordable(required))
    return {
      begin: (deadline: number) => this.begin(op, window, attempt, deadline),
      deadline: previous?.deadline,
      // 退避前重新计算，确保本次 pending 计入后仍能为后续所有必需窗留足预算。
      canRetry: () => attempt === 1 && this.affordable(required)
    }
  }

  /** 同一次请求共用一份不可变的关联信息，调用方只需提交执行结果，无法替换请求号或截止。 */
  private begin(
    op: string,
    window: Window,
    attempt: number,
    deadline: number
  ): FinishCall {
    const { signature, channel, runVersion } = this.options
    const base = {
      op,
      id: randomUUID(),
      signature,
      channel: channel.identity,
      deadline,
      attempt,
      runVersion,
      left: window.left,
      right: window.right,
      maxCost: channel.maxCostPerCall
    }
    this.append({ ...base, status: 'pending', at: Date.now() })
    return (receipt) => {
      const { status, queuedAt, sentAt } = receipt
      const entry = { ...base, status, at: Date.now(), queuedAt, sentAt }
      if (receipt.status === 'complete') {
        const { answer, inputTokens, outputTokens } = receipt
        const complete = {
          ...entry,
          digest: digest(answer),
          inputTokens,
          outputTokens
        }
        this.append(complete)
      } else this.append(entry)
    }
  }

  private verify(op: string, answer: Answer) {
    const entry = this.latest(op)
    if (entry?.status !== 'complete' || entry.digest !== digest(answer))
      throw unknownCall()
  }

  assertNoCalls() {
    if (this.history.length) throw unknownCall()
  }

  /** 首轮按计划位置核对，复核按独立操作核对，不能用复核回执替代缺失的首轮。 */
  verifyAnswers(answers: Answer[], reviewed?: Answer | null) {
    answers.forEach((answer, index) => this.verify(`listen:${index}`, answer))
    if (reviewed) this.verify(`review:${reviewed.windowId}`, reviewed)
  }
}

/** 对账文件只允许保留下列字段，禁止转存任务号、输入摘要、帧范围以及模型内容。 */
const uncertainCall = z.object({
  id: z.uuidv4(),
  channel: z.string().min(1).max(100),
  at: z.int().positive(),
  // 未核价的测试请求也可能已扣费，保留 null 及请求号供对账，不能因缺少单价丢掉回执。
  maxCost: z.number().positive().nullable(),
  status: z.enum(['pending', 'unknown'])
})

/** 清理时原音可能已删除，只提取串行调用的最后一笔。此宽松读取不能用于授权重试。 */
export async function readUncertainCall(dir: string) {
  let log: string
  try {
    log = await readFile(join(dir, 'calls.jsonl'), 'utf8')
  } catch (error) {
    // 清理可重入；仅文件已删除时跳过，其他读盘故障应留给下一轮清理重试。
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT')
      return
    throw error
  }
  const tail = log.trimEnd().split('\n').at(-1)
  if (!tail) return
  try {
    const parsed = uncertainCall.safeParse(JSON.parse(tail))
    if (parsed.success) return parsed.data
  } catch {
    // 截断的尾行不能提供可核查的请求号，不能拿更早的请求代替它。
  }
}
