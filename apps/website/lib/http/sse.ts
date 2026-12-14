import type { ResponseBody, ServerEvent } from './types'

/**
 * 读取 fetch 返回的事件流，适用于需要 POST 请求体的接口。这里仅拆分事件，
 * 业务层决定是否解析 JSON、哪些事件表示终态和断流后是否允许重试。
 * 主动取消、遇到终态提前退出、消费方抛错时都要停止读取，避免连接继续占用名额。
 */
export async function* readSse(
  body: ResponseBody,
  signal: AbortSignal
): AsyncGenerator<ServerEvent, void> {
  signal.throwIfAborted()
  // 先跨块解码再按行处理，防止汉字的几个字节分散在相邻网络包中。
  const reader = body
    .pipeThrough(new TextDecoderStream('utf-8', { fatal: true }), { signal })
    .getReader()
  let pending = ''
  let previousEndedWithCR = false
  let type = ''
  let data: string[] = []
  try {
    while (true) {
      const { value, done } = await reader.read()
      signal.throwIfAborted()
      // 只有空行才能结束事件。断流时丢弃残余内容，不能把截断的结果当成有效数据。
      if (done) return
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
    // 流本身已报错时 cancel 也可能失败，保留最初的失败原因。
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}
