type ResponseBody = NonNullable<Response['body']>
interface ServerEvent {
  type: string
  data: string
}

/**
 * 读取 fetch 返回的事件流，适用于需要 POST 请求体的接口。默认不限时，
 * 业务层决定静默阈值、是否解析 JSON、哪些事件表示终态和断流后是否允许重试。
 * 主动取消、遇到终态提前退出、消费方抛错时都要停止读取，避免连接继续占用名额。
 */
export async function* readSse(
  body: ResponseBody,
  signal: AbortSignal,
  silenceTimeoutMs?: number
): AsyncGenerator<ServerEvent, void> {
  signal.throwIfAborted()
  const reader = body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let timer: ReturnType<typeof setTimeout> | undefined
  let timedOut = false
  // cancel 会立即唤醒挂起的 read。底层连接的清理可能迟到或失败，不能让它拖延终态或覆盖原异常。
  const stop = () => {
    void reader.cancel().catch(() => {})
  }
  const resetTimer = () => {
    if (silenceTimeoutMs === undefined) return
    clearTimeout(timer)
    timer = setTimeout(() => {
      timedOut = true
      stop()
    }, silenceTimeoutMs)
  }
  let pending = ''
  let previousEndedWithCR = false
  let type = ''
  let data: string[] = []
  try {
    signal.addEventListener('abort', stop)
    resetTimer()
    while (true) {
      const { value: bytes, done } = await reader.read()
      signal.throwIfAborted()
      if (timedOut) throw new DOMException('事件流静默超时', 'TimeoutError')
      // 只有空行才能结束事件。断流时丢弃残余内容，不能把截断的结果当成有效数据。
      if (done) {
        decoder.decode() // 与 TextDecoderStream 一样，结束时检查残留的不完整 UTF-8 字符。
        return
      }
      // 注释心跳、排队信息甚至半个汉字都表明连接仍在传输，必须早于解码和事件过滤计时。
      // 空块及尚未解出字符的分块也不能改变上一块的 CR 状态。
      if (!bytes.byteLength) continue
      resetTimer()
      const value = decoder.decode(bytes, { stream: true })
      if (!value) continue
      // CR、LF 均可独立换行。跨块 CRLF 只计算一次，否则会提前派发半条事件。
      const chunk =
        previousEndedWithCR && value.startsWith('\n') ? value.slice(1) : value
      previousEndedWithCR = value.endsWith('\r')
      const lines = (pending + chunk).split(/\r\n|[\r\n]/)
      pending = lines.pop() ?? ''
      for (const line of lines) {
        // 消费方可能在上次 yield 时取消，当前块内剩余的事件也必须停止派发。
        signal.throwIfAborted()
        if (line === '') {
          if (data.length)
            yield { type: type || 'message', data: data.join('\n') }
          type = ''
          data = []
          continue
        }
        if (line.startsWith(':')) continue
        const separator = line.indexOf(':')
        const field = separator < 0 ? line : line.slice(0, separator)
        // 冒号后最多去掉一个空格，保留正文缩进和后续的冒号。
        const text =
          separator < 0 ? '' : line.slice(separator + 1).replace(/^ /, '')
        if (field === 'event') type = text
        if (field === 'data') data.push(text)
      }
    }
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', stop)
    stop()
    reader.releaseLock()
  }
}
