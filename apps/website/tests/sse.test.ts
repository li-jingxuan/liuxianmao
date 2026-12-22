import { afterEach, describe, expect, it, vi } from 'vitest'
import { readSse } from '../lib/http/sse'

describe('通用事件流', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('默认不设时限，主动中止立即退出并移除监听，底层清理迟到也不阻塞', async () => {
    vi.useFakeTimers()
    const controller = new AbortController()
    const remove = vi.spyOn(controller.signal, 'removeEventListener')
    const cancel = vi.fn(() => new Promise<void>(() => {}))
    const body = new ReadableStream<Uint8Array<ArrayBuffer>>({ cancel })
    const next = readSse(body, controller.signal).next()
    await vi.advanceTimersByTimeAsync(120_000)
    expect(cancel).not.toHaveBeenCalled()
    controller.abort()
    await expect(next).rejects.toBe(controller.signal.reason)
    expect(remove).toHaveBeenCalledWith('abort', expect.any(Function))
    expect(cancel).toHaveBeenCalledOnce()
    expect(body.locked).toBe(false)
  })

  it('尚未解出完整汉字的字节仍刷新计时，空块不延长等待时间', async () => {
    vi.useFakeTimers()
    let source!: ReadableStreamDefaultController<Uint8Array<ArrayBuffer>>
    const body = new ReadableStream<Uint8Array<ArrayBuffer>>({
      start(controller) {
        source = controller
      }
    })
    const check = expect(
      readSse(body, new AbortController().signal, 1000).next()
    ).rejects.toMatchObject({ name: 'TimeoutError' })
    await vi.advanceTimersByTimeAsync(999)
    source.enqueue(new TextEncoder().encode('谱').slice(0, 1))
    await vi.advanceTimersByTimeAsync(999)
    expect(body.locked).toBe(true)
    source.enqueue(new Uint8Array())
    await vi.advanceTimersByTimeAsync(1)
    await check
    expect(body.locked).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
  })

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
