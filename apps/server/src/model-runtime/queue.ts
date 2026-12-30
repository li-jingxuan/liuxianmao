// @env node
const maxModelConcurrency = 30

/**
 * 所有业务的首轮识别和定向复核共用一份 FIFO。Map 保持插入顺序，且可直接删除
 * 已取消的等待项，避免长时间排队时仍引用已断线用户的图片。每项只代表一次调用。
 * 截止定时器由整批或复核持有，触发后同一信号会同时通知队列和底层模型。
 */
export class ModelQueue {
  private readonly waiting = new Map<() => void, boolean>()
  private active = 0
  private audioActive = 0
  private readonly timeout: () => Error

  constructor(timeout: () => Error) {
    this.timeout = timeout
  }

  private drain() {
    for (const [start, audio] of this.waiting) {
      if (this.active >= maxModelConcurrency) break
      // 音频名额已满时跳过但保留原序位，图片仍能使用剩下的全局名额。
      if (audio && this.audioActive >= 2) continue
      this.waiting.delete(start)
      start()
    }
  }

  run<T>(
    signal: AbortSignal,
    deadline: number,
    call: () => Promise<T>,
    audio = false
  ) {
    const timeout = audio ? () => new Error('AUDIO_TIMEOUT') : this.timeout
    return new Promise<T>((resolve, reject) => {
      signal.throwIfAborted()
      if (Date.now() >= deadline) throw timeout()

      // 无论是否已出队，先结束调用方的等待。运行中的任务仍持有名额，直到模型
      // Promise 确实结束。即使模型迟到成功或抛错，也无法再次改变外层 Promise。
      const cancel = () => {
        this.waiting.delete(start)
        reject(signal.reason)
      }
      const start = async () => {
        this.active++
        if (audio) this.audioActive++
        try {
          // 同步合谱或数据库事务可能推迟定时器回调，出队时须再看绝对截止时间。
          signal.throwIfAborted()
          if (Date.now() >= deadline) throw timeout()
          const result = await call()
          signal.throwIfAborted()
          if (Date.now() >= deadline) throw timeout()
          resolve(result)
        } catch (error) {
          reject(error)
        } finally {
          signal.removeEventListener('abort', cancel)
          this.active--
          if (audio) this.audioActive--
          // 先让调用方处理故障并取消同批其他页，避免补位时又发出本批的下一页。
          queueMicrotask(() => this.drain())
        }
      }
      signal.addEventListener('abort', cancel, { once: true })
      this.waiting.set(start, audio)
      this.drain()
    })
  }
}
