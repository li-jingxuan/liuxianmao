// @env node
import { setTimeout as delay } from 'node:timers/promises'
import type { ModelQueue } from '../model-runtime/queue.ts'
import {
  layeredAnswerSchema,
  melodyAnswerSchema,
  requireComplete,
  type Answer,
  type Source,
  type Window
} from './analysis.ts'
import {
  unknownCall,
  type CallJournal,
  type FinishCall
} from './call-journal.ts'
import type { Job } from './jobs.ts'
import {
  UnexecutedAudioRequest,
  wavWindow,
  type AudioChannel
} from './model.ts'
import { decode } from './upload.ts'
import { measureEnvelope, type Envelope } from './pulse.ts'

// 首轮各窗和复核分别在入队前确定截止时间，排队也计时；补发沿用原截止。
// 所有请求都受整单截止约束，必须为合谱、校验和发布预留时间。
const requestLimitMs = 180_000
const publishReserveMs = 10_000
const minimumRequestMs = 15_000
const retryDelayMs = 500

function checkTime(deadline: number) {
  if (deadline - Date.now() < minimumRequestMs) throw new Error('AUDIO_TIMEOUT')
}

/** 按本单授权校验实际渠道回包；旧模式拒绝写入未授权的字音，新模式拒绝漏掉整层。 */
function validateAnswer(
  result: Awaited<ReturnType<AudioChannel['recognize']>>,
  index: number,
  performance: boolean
) {
  const answer = (performance ? layeredAnswerSchema : melodyAnswerSchema).parse(
    result.answer
  )
  requireComplete(
    answer.windowId === index &&
      result.inputTokens > 0 &&
      result.outputTokens > 0
  )
  return answer
}

type RecognitionOptions = {
  row: Job
  path: string
  plan: Window[]
  journal: CallJournal
  channel: AudioChannel
  performance: boolean
  queue: ModelQueue
  signal: AbortSignal
  recognizing: () => void
}

/**
 * 每次接手任务创建一个执行器。首轮、补发、复核与节拍核验共享本次解码的 PCM。
 * PCM 和裁剪后的 WAV 都只保留在执行器内，不随工作流状态持久化，也不跨任务缓存。
 */
export class Recognition {
  private readonly options: RecognitionOptions
  private pcm?: Buffer
  private envelope?: Envelope

  constructor(options: RecognitionOptions) {
    this.options = options
  }

  listen(index: number) {
    return this.request('listen', index)
  }

  /** 分层单窗也需要原音起伏佐证；恢复时从同一受理文件提取，不发起新模型请求。 */
  async samples() {
    const { path, signal, row } = this.options
    signal.throwIfAborted()
    this.pcm ??= (await decode(path, signal, row)).pcm
    return this.pcm
  }

  /** 原有跨窗锁拍只用于多窗任务，不改变历史单窗校验与节拍口径。 */
  async evidence(source: Source) {
    if (this.options.plan.length < 2) return
    this.envelope ??= measureEnvelope(source, await this.samples())
    return this.envelope
  }

  canReview() {
    const { journal, row } = this.options
    const earliestDeadline = Date.now() + minimumRequestMs
    return (
      journal.canAffordReview(earliestDeadline) &&
      row.deadline_at - publishReserveMs >= earliestDeadline
    )
  }

  review(index: number) {
    return this.request('review', index)
  }

  private async request(
    kind: 'listen' | 'review',
    index: number
  ): Promise<Answer> {
    const { row, plan, journal, signal, recognizing } = this.options
    const window = plan[index]
    // 每一次尝试都重新核对日志，包括同进程补发。重启和正常退避共用同一套次数限制。
    while (true) {
      const attempt = journal.prepare(kind, window)
      signal.throwIfAborted()
      const wav = wavWindow(
        await this.samples(),
        window,
        row.sample_rate,
        row.start_frame
      )
      // 本代首次解码和裁剪完成后才切到识别阶段。后续窗口、补发和复核也要在
      // 写入 pending 前重新确认本代仍有执行权，即使页面阶段没有变化。
      recognizing()
      const deadline =
        attempt.deadline ??
        Math.min(
          row.deadline_at - publishReserveMs,
          Date.now() + requestLimitMs
        )
      checkTime(deadline)
      const local = AbortSignal.any([
        signal,
        AbortSignal.timeout(deadline - Date.now())
      ])
      const finish = attempt.begin(deadline)
      try {
        return await this.send({ kind, window, wav, deadline, local, finish })
      } catch (error) {
        if (
          !(error instanceof UnexecutedAudioRequest) ||
          deadline - Date.now() <= minimumRequestMs + retryDelayMs ||
          !attempt.canRetry()
        )
          throw error
        // 原调用已结束并归还名额。退避不占队列，受原截止和取消信号约束，随后从队尾重排。
        await delay(retryDelayMs, undefined, { signal: local })
      }
    }
  }

  /**
   * 入队前已写 pending，返回或抛错时再写回执；中途停机留下的 pending 不可重放。
   * 退避与补发放在上层，防止嵌套占用队列名额。
   */
  private async send(request: {
    kind: 'listen' | 'review'
    window: Window
    wav: Buffer
    deadline: number
    local: AbortSignal
    finish: FinishCall
  }) {
    const { channel, queue, row, performance } = this.options
    const { kind, window, wav, deadline, local, finish } = request
    const queuedAt = Date.now()
    let sentAt: number | undefined
    try {
      const result = await queue.run(
        local,
        deadline,
        () => {
          // 等待名额可能耗尽可用时间。在进入渠道前再次检查，此处失败可以确认尚未发出。
          checkTime(deadline)
          const recognize = performance
            ? channel.recognizePerformance
            : channel.recognize
          requireComplete(recognize)
          sentAt = Date.now()
          return recognize(
            wav,
            window,
            row.sample_rate,
            local,
            kind === 'review'
          )
        },
        true
      )
      const answer = validateAnswer(result, window.windowId, performance)
      finish({
        status: 'complete',
        queuedAt,
        sentAt,
        answer,
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens
      })
      return answer
    } catch (error) {
      // 已交给渠道后，网络异常、答案不合格或回执落盘失败均无法排除收费。
      // 仅渠道明确证明未执行时，才能把一次已派发请求记为 unsent。
      const uncertain =
        sentAt !== undefined && !(error instanceof UnexecutedAudioRequest)
      finish({ status: uncertain ? 'unknown' : 'unsent', queuedAt, sentAt })
      if (uncertain) throw unknownCall()
      throw error
    }
  }
}
