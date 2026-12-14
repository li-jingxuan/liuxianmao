import { describe, expect, it, vi } from 'vitest'
import { readSse } from '../lib/http/sse'

describe('通用事件流', () => {
  it('支持跨块 CRLF、单独 CR、默认事件名、注释及多行文本，丢弃截断尾部', async () => {
    const chunks = [
      ': 等待\revent: note\r',
      '\ndata:  A:B\r',
      '\ndata: 第二行\r\rdata\n\ndata: 未结束\n'
    ]
    const body = new ReadableStream<Uint8Array<ArrayBuffer>>({
      start(controller) {
        for (const chunk of chunks)
          controller.enqueue(new TextEncoder().encode(chunk))
        controller.close()
      }
    })
    const events = []
    for await (const event of readSse(body, new AbortController().signal))
      events.push(event)
    expect(events).toEqual([
      { type: 'note', data: ' A:B\n第二行' },
      { type: 'message', data: '' }
    ])
  })

  it('调用方提前退出时即使服务仍在线也会关闭底层流', async () => {
    const cancel = vi.fn()
    const body = new ReadableStream<Uint8Array<ArrayBuffer>>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('data: ok\n\n'))
      },
      cancel
    })
    const events = readSse(body, new AbortController().signal)
    expect(await events.next()).toEqual({
      done: false,
      value: { type: 'message', data: 'ok' }
    })
    await events.return()
    await vi.waitFor(() => expect(cancel).toHaveBeenCalledOnce())
  })
})
