import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getRewrittenUrl,
  unstable_getResponseFromNextConfig as getResponseFromNextConfig
} from 'next/experimental/testing/server'
import { webRecognition } from '../lib/score-recognition/api'

const endpoint = '/api/score-recognition'
const fingerprint = 'a'.repeat(32)
const result = {
  fileName: '一首歌.lxm',
  downloadUrl: `${endpoint}/files/${'a0'.repeat(16)}.lxm`,
  expiresAt: new Date(Date.now() + 1_800_000).toISOString(),
  pageCount: 2
}
const files = ['第 2 张', '第 1 张'].map(
  (name) => new File([name], `${name}.png`, { type: 'image/png' })
)
const review = {
  pageNumber: 2,
  measureNumber: 18,
  message: '时值不足，已补休止符。'
}

function mockFetch(response: Response) {
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetch)
  return fetch
}

function stream(body: BodyInit) {
  return new Response(body, {
    headers: { 'Content-Type': 'text/event-stream; charset=utf-8' }
  })
}

function event(name: string, data: unknown) {
  return `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`
}

function submit(onProgress = vi.fn(), signal = new AbortController().signal) {
  return webRecognition.recognize(fingerprint, files, onProgress, signal)
}

/** 由用例决定每一块的到达时间、异常和断开点，流本身不会自动结束。 */
function controlledStream() {
  vi.useFakeTimers()
  let source!: ReadableStreamDefaultController<Uint8Array<ArrayBuffer>>
  const cancel = vi.fn()
  const response = stream(
    new ReadableStream<Uint8Array<ArrayBuffer>>({
      start(controller) {
        source = controller
      },
      cancel
    })
  )
  const fetch = mockFetch(response)
  const send = (text: string) => source.enqueue(new TextEncoder().encode(text))
  return { source, send, fetch, cancel, response }
}

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('官网图片识谱请求', () => {
  it('上传期间不计时，开始读流后首帧前连续 60 秒静默即按网络异常处理', async () => {
    const { response, fetch, cancel } = controlledStream()
    let respond!: (value: Response) => void
    fetch.mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        respond = resolve
      })
    )
    const check = expect(submit()).rejects.toMatchObject({
      code: 'NETWORK_ERROR'
    })
    await vi.advanceTimersByTimeAsync(90_000)
    expect(vi.getTimerCount()).toBe(0)
    respond(response)
    await vi.advanceTimersByTimeAsync(59_999)
    expect(cancel).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    await check
    expect(cancel).toHaveBeenCalledOnce()
    expect(fetch).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('第 59 秒送达心跳、排队、半帧及页进度均重新计时，仅完整页事件产生进度', async () => {
    const { send, cancel } = controlledStream()
    const progress = vi.fn()
    const check = expect(submit(progress)).rejects.toMatchObject({
      code: 'NETWORK_ERROR'
    })
    const page = { pageNumber: 2, stage: 'recognizing' }
    const frame = event('page', page)
    for (const chunk of [
      ': heartbeat\n\n',
      event('queue', { position: 3 }),
      frame.slice(0, 9),
      frame.slice(9)
    ]) {
      await vi.advanceTimersByTimeAsync(59_000)
      expect(progress).not.toHaveBeenCalled()
      send(chunk)
    }
    await vi.advanceTimersByTimeAsync(59_999)
    expect(progress.mock.calls).toEqual([[page]])
    expect(cancel).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    await check
    expect(cancel).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(0)
  })

  it.each(['completed', 'failed', '断流', '读取失败', '主动取消'])(
    '%s 后立即清理计时及监听',
    async (end) => {
      const { send, source, response } = controlledStream()
      const controller = new AbortController()
      const remove = vi.spyOn(controller.signal, 'removeEventListener')
      const pending = submit(vi.fn(), controller.signal)
      send(': heartbeat\n\n')
      await vi.advanceTimersByTimeAsync(1)
      expect(vi.getTimerCount()).toBe(1)
      if (end === 'completed') {
        send(event('completed', result))
        await expect(pending).resolves.toEqual(result)
      } else if (end === 'failed') {
        const error = { code: 'INVALID_SCORE', message: '合谱失败' }
        send(event('failed', { error }))
        await expect(pending).rejects.toMatchObject(error)
      } else if (end === '主动取消') {
        controller.abort()
        await expect(pending).rejects.toBe(controller.signal.reason)
      } else {
        if (end === '断流') source.close()
        else source.error(new TypeError('连接中断'))
        await expect(pending).rejects.toMatchObject({
          code: end === '断流' ? 'INCOMPLETE_RESPONSE' : 'NETWORK_ERROR'
        })
      }
      expect(response.body?.locked).toBe(false)
      expect(remove).toHaveBeenCalledWith('abort', expect.any(Function))
      expect(vi.getTimerCount()).toBe(0)
    }
  )

  it('查额不传页数，允许剩余 0 张，忽略非公开字段', async () => {
    const quota = {
      limit: 30,
      remaining: 0,
      resetAt: '2027-01-01T16:00:00.000Z'
    }
    // data 中额外放入非公开字段，验证解包后仍按额度协议挑选字段，同时保留有效的零余额。
    const fetch = mockFetch(
      Response.json({ code: 0, data: { ...quota, user: 'unused' }, msg: '' })
    )
    const { signal } = new AbortController()
    await expect(
      webRecognition.quota(fingerprint, signal)
    ).resolves.toStrictEqual(quota)
    expect(fetch).toHaveBeenCalledWith(
      `${endpoint}/quota`,
      expect.objectContaining({
        method: 'GET',
        signal,
        headers: { 'X-Recognition-Fingerprint': fingerprint }
      })
    )
  })

  it.each([
    { remaining: -1 },
    { remaining: 31 },
    { remaining: 2.5 },
    { limit: 0 },
    { resetAt: '无效' }
  ])('不接受异常额度 %j', async (data) => {
    mockFetch(
      Response.json({
        code: 0,
        data: {
          limit: 30,
          remaining: 0,
          resetAt: '2027-01-01T16:00:00.000Z',
          ...data
        },
        msg: ''
      })
    )
    await expect(
      webRecognition.quota(fingerprint, new AbortController().signal)
    ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })

  it('上传和取件默认使用同源路径，完成事件只携带取件路径', async () => {
    const fetch = mockFetch(Response.json({}))
    fetch.mockResolvedValueOnce(stream(event('completed', result)))
    const artifact = await submit()
    expect(artifact.downloadUrl).toBe(result.downloadUrl)
    await webRecognition.retrieve(artifact, new AbortController().signal)
    expect(
      new Headers(fetch.mock.calls[1][1]?.headers).has(
        'X-Recognition-Fingerprint'
      )
    ).toBe(false)
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      endpoint,
      result.downloadUrl
    ])
  })

  it('按当前页序发送原图，保留 multipart 边界，逐字节读跨块中文、CRLF、注释和多行 data', async () => {
    const text = [
      ': 等待识谱',
      '',
      'event: page',
      'data: {"pageNumber": 1,',
      'data: "stage": "recognizing"}',
      '',
      'event:page',
      'data:{"pageNumber":1,"stage":"converting"}',
      '',
      'event: completed',
      `data: ${JSON.stringify(result)}`,
      '',
      ''
    ].join('\r\n')
    // 每个字节单独送出，确保事件字段、中文码点及换行都可能跨块。
    const response = stream(
      new ReadableStream({
        start(controller) {
          for (const byte of new TextEncoder().encode(text)) {
            controller.enqueue(Uint8Array.of(byte))
          }
          controller.close()
        }
      })
    )
    const fetch = mockFetch(response)
    const progress = vi.fn()
    const { signal } = new AbortController()
    await expect(submit(progress, signal)).resolves.toStrictEqual(result)
    expect(fetch).toHaveBeenCalledTimes(1)
    const [url, request] = fetch.mock.calls[0]
    expect(url).toBe(endpoint)
    expect(request).toMatchObject({
      method: 'POST',
      signal,
      redirect: 'error',
      headers: {
        Accept: 'text/event-stream',
        'X-Recognition-Fingerprint': fingerprint
      }
    })
    expect(new Headers(request?.headers).has('Content-Type')).toBe(false)
    expect(Array.from((request?.body as FormData).entries())).toEqual(
      files.map((file) => ['images', file])
    )
    expect(progress.mock.calls).toEqual([
      [{ pageNumber: 1, stage: 'recognizing' }],
      [{ pageNumber: 1, stage: 'converting' }]
    ])
  })

  it('completed 保留整谱小节号和可选节拍，仅传递公开的复核字段', async () => {
    const beat = { ...review, beatNumber: 3, message: '品位不清，已保留节奏。' }
    const reviews = [review, beat]
    mockFetch(
      stream(
        event('completed', {
          ...result,
          reviews: reviews.map((item) => ({ ...item, internal: '不可展示' }))
        })
      )
    )
    await expect(submit()).resolves.toStrictEqual({ ...result, reviews })
  })

  it('允许 completed 带空复核清单', async () => {
    const completed = { ...result, reviews: [] }
    mockFetch(stream(event('completed', completed)))
    await expect(submit()).resolves.toStrictEqual(completed)
  })

  it.each([
    ['非数组', review],
    ['非对象', [null]],
    ['页号越界', [review, { ...review, pageNumber: 3 }]],
    ['缺少小节号', [{ ...review, measureNumber: undefined }]],
    ['小节号为零', [{ ...review, measureNumber: 0 }]],
    ['小节号超出精度', [{ ...review, measureNumber: 2 ** 53 }]],
    ['节拍为零', [{ ...review, beatNumber: 0 }]],
    ['非整数节拍', [{ ...review, beatNumber: 1.5 }]],
    ['节拍为 null', [{ ...review, beatNumber: null }]],
    ['缺少原因', [{ ...review, message: '  ' }]],
    ['原因非文本', [{ ...review, message: 3 }]]
  ] as const)('拒绝异常复核信息（%s）', async (_, reviews) => {
    mockFetch(stream(event('completed', { ...result, reviews })))
    await expect(submit()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })

  it('HTTP 入流前保留上传错误页号，仅取公开错误字段', async () => {
    // 整批业务码位于 data.errorCode，页内仍是 code 和 message。面板应能定位到第 2 页，
    // 且不应把服务端额外返回的内部信息复制到展示用错误对象。
    const error = {
      code: 'INVALID_IMAGE',
      message: '图片损坏',
      pages: [
        { pageNumber: 2, code: 'INVALID_IMAGE', message: '第 2 页无法解码' }
      ]
    }
    mockFetch(
      Response.json(
        {
          code: 415,
          data: {
            errorCode: error.code,
            pages: error.pages,
            internal: '不可展示'
          },
          msg: error.message
        },
        { status: 415 }
      )
    )
    const failure = submit()
    await expect(failure).rejects.toBeInstanceOf(Error)
    await expect(failure).rejects.toMatchObject(error)
    await expect(failure).rejects.not.toHaveProperty('internal')
  })

  it.each([
    [413, '', 'UPLOAD_TOO_LARGE'],
    [502, '<html>代理故障</html>', 'HTTP_502'],
    [504, '', 'HTTP_504']
  ] as const)('代理 HTTP %s 不直接展示响应体', async (status, body, code) => {
    mockFetch(new Response(body, { status }))
    await expect(submit()).rejects.toMatchObject({
      code,
      message: expect.not.stringContaining('<html>')
    })
  })

  it('SSE 先发逐页错误再发整批 failed，不能把后面的 completed 当作成功', async () => {
    const problem = { pageNumber: 2, code: 'NOT_TAB', message: '不是六线谱' }
    const error = {
      code: 'UNRECOGNIZABLE_PAGES',
      message: '请替换异常页',
      pages: [problem]
    }
    const page = { ...problem, stage: 'failed' }
    mockFetch(
      stream(
        event('page', page) +
          event('failed', { error }) +
          event('completed', result)
      )
    )
    const progress = vi.fn()
    await expect(submit(progress)).rejects.toMatchObject(error)
    expect(progress).toHaveBeenCalledWith(page)
  })

  it.each([
    ['JSON 成功体', Response.json(result)],
    ['已知事件 JSON 损坏', stream('event: page\ndata: {\n\n')],
    [
      '页号越界',
      stream(event('page', { pageNumber: 3, stage: 'recognizing' }))
    ],
    ['阶段未知', stream(event('page', { pageNumber: 1, stage: 'ready' }))],
    ['坏页缺原因', stream(event('page', { pageNumber: 1, stage: 'failed' }))],
    [
      '失败清单页号非法',
      stream(
        event('failed', {
          error: {
            code: 'INVALID_SCORE',
            message: '合谱失败',
            pages: [
              { pageNumber: 0, code: 'INVALID_SCORE', message: '小节错误' }
            ]
          }
        })
      )
    ],
    ['终态页数不一致', stream(event('completed', { ...result, pageCount: 1 }))],
    [
      '终态链接无效',
      stream(event('completed', { ...result, downloadUrl: '/api/other' }))
    ],
    [
      '截止时间无效',
      stream(event('completed', { ...result, expiresAt: 'invalid' }))
    ],
    [
      '文件名含路径',
      stream(event('completed', { ...result, fileName: '../song.lxm' }))
    ]
  ] as const)('拒绝异常响应（%s）', async (_, response) => {
    mockFetch(response)
    await expect(submit()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })

  it.each([
    event('page', { pageNumber: 1, stage: 'succeeded' }),
    event('completed', result).trimEnd()
  ])('单页成功或末尾事件截断均视为未完成（%#）', async (text) => {
    mockFetch(stream(text))
    await expect(submit()).rejects.toMatchObject({
      code: 'INCOMPLETE_RESPONSE'
    })
  })

  it('收到首个进度时取消，同一块后续进度和终态都失效', async () => {
    const controller = new AbortController()
    const progress = vi.fn(() => controller.abort())
    const page = event('page', { pageNumber: 1, stage: 'recognizing' })
    mockFetch(stream(page + page + event('completed', result)))
    await expect(submit(progress, controller.signal)).rejects.toMatchObject({
      name: 'AbortError'
    })
    expect(progress).toHaveBeenCalledTimes(1)
  })

  it('长连接保持打开时及时通知进度，等待下一页期间仍可取消', async () => {
    const controller = new AbortController()
    const cancel = vi.fn()
    const page = { pageNumber: 1, stage: 'recognizing' }
    mockFetch(
      stream(
        new ReadableStream({
          start(source) {
            source.enqueue(new TextEncoder().encode(event('page', page)))
          },
          cancel
        })
      )
    )
    const progress = vi.fn()
    const pending = submit(progress, controller.signal)
    await vi.waitFor(() => expect(progress).toHaveBeenCalledWith(page))
    controller.abort()
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    expect(cancel).toHaveBeenCalledOnce()
  })
})

describe('整谱取件和浏览器下载', () => {
  it('浏览器拒绝点击时报告下载失败，临时链接和地址仍会清理', async () => {
    vi.useFakeTimers()
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:failed')
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const link = {
      click() {
        throw new Error('浏览器拒绝')
      },
      remove: vi.fn()
    }
    vi.stubGlobal('document', {
      createElement: () => link,
      body: { appendChild: vi.fn() }
    })
    await expect(
      webRecognition.save(result.fileName, new ArrayBuffer(1))
    ).rejects.toMatchObject({ code: 'DOWNLOAD_FAILED' })
    expect(link.remove).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(60_000)
    expect(revoke).toHaveBeenCalledWith('blob:failed')
  })
  const { signal } = new AbortController()

  it('同源取件禁用缓存和重定向，原样返回服务端字节', async () => {
    const bytes = new TextEncoder().encode('{"title":"曲谱"}')
    const fetch = mockFetch(
      new Response(bytes, {
        headers: { 'Content-Type': 'application/json; charset=utf-8' }
      })
    )
    const data = await webRecognition.retrieve(result, signal)
    expect(new Uint8Array(data)).toEqual(bytes)
    expect(fetch).toHaveBeenCalledWith(result.downloadUrl, {
      credentials: 'same-origin',
      mode: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      signal
    })
  })

  it.each([
    `https://example.com${result.downloadUrl}`,
    `//example.com${result.downloadUrl}`,
    `${result.downloadUrl}?token=test`,
    `${result.downloadUrl}#part`,
    `${endpoint}/files/../other.lxm`,
    `${endpoint}/files/abc.lxm`,
    `${endpoint}/files/${'A'.repeat(32)}.lxm`,
    `${result.downloadUrl}%2fmore`
  ])('路径异常时不发出取件请求（%#）', async (downloadUrl) => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    await expect(
      webRecognition.retrieve({ ...result, downloadUrl }, signal)
    ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('到达本地截止时间即停止取件', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(result.expiresAt))
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    await expect(webRecognition.retrieve(result, signal)).rejects.toMatchObject(
      { code: 'EXPIRED' }
    )
    expect(fetch).not.toHaveBeenCalled()
  })

  it.each([
    [404, 'EXPIRED'],
    [410, 'EXPIRED'],
    [503, 'HTTP_503']
  ] as const)('取件 HTTP %s 映射为 %s', async (status, code) => {
    mockFetch(new Response(null, { status }))
    await expect(webRecognition.retrieve(result, signal)).rejects.toMatchObject(
      { code }
    )
  })

  it('取件断网可重试，异常不包含取件凭证', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError(result.downloadUrl))
    )
    await expect(webRecognition.retrieve(result, signal)).rejects.toMatchObject(
      {
        code: 'NETWORK_ERROR',
        message: expect.not.stringContaining(result.downloadUrl)
      }
    )
  })

  it('不把成功状态的 HTML 代理页作为曲谱下载', async () => {
    mockFetch(
      new Response('<html>错误</html>', {
        headers: { 'Content-Type': 'text/html' }
      })
    )
    await expect(webRecognition.retrieve(result, signal)).rejects.toMatchObject(
      { code: 'INVALID_RESPONSE' }
    )
  })

  it.each([
    [result.fileName, 'application/json;charset=utf-8'],
    ['整谱.zip', 'application/zip']
  ])(
    '按传入字节下载 %s，移除临时链接并延时回收 Blob 地址',
    async (name, type) => {
      vi.useFakeTimers()
      const create = vi
        .spyOn(URL, 'createObjectURL')
        .mockReturnValue('blob:test')
      const revoke = vi
        .spyOn(URL, 'revokeObjectURL')
        .mockImplementation(() => {})
      const link = { click: vi.fn(), remove: vi.fn() }
      vi.stubGlobal('document', {
        createElement: () => link,
        body: { appendChild: vi.fn() }
      })
      const bytes = Uint8Array.of(0, 1, 255).buffer
      await webRecognition.save(name, bytes)
      const blob = create.mock.calls[0][0] as Blob
      expect(blob.type).toBe(type)
      expect(await blob.arrayBuffer()).toEqual(bytes)
      expect(link).toMatchObject({ href: 'blob:test', download: name })
      expect(link.click).toHaveBeenCalledOnce()
      expect(link.remove).toHaveBeenCalledOnce()
      expect(revoke).not.toHaveBeenCalled()
      vi.runAllTimers()
      expect(revoke).toHaveBeenCalledWith('blob:test')
    }
  )
})

describe('官网开发代理', () => {
  it('本地转发认证、上传和成品路径，保留原路径以及足够的上传空间和等待时间', async () => {
    vi.resetModules()
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('LXM_DEV_SERVER_PORT', undefined)
    const { default: nextConfig } = await import('../next.config')
    expect(nextConfig.experimental).toMatchObject({
      proxyTimeout: 3_660_000,
      proxyClientMaxBodySize: 52 * 1024 * 1024
    })
    const rules = await nextConfig.rewrites?.()
    expect(rules).toHaveLength(7)
    if (!Array.isArray(rules)) throw new Error('缺少开发代理规则')
    for (const rule of rules) {
      expect(new URL(rule.destination).origin).toBe('http://127.0.0.1:3100')
    }
    // 由 Next 自身匹配路径和参数，避免测试与配置复用同一条正则而遗漏路由语法错误。
    const rewrite = async (path: string) =>
      getRewrittenUrl(
        await getResponseFromNextConfig({
          url: `http://localhost:3000${path}`,
          nextConfig
        })
      )
    // Next 测试工具以 hostname 重建绝对地址，会丢失端口。上面从原规则核对
    // 端口，这里只验证路径展开，真实端口转发由 --dev-proxy 浏览器联调覆盖。
    const authPaths = [
      'send-code',
      'login',
      'me',
      'set-username',
      'set-password',
      'change-password',
      'logout'
    ].map((action) => `/api/auth/${action}`)
    const jobs = '/api/audio-recognition/jobs'
    const job = `${jobs}/ab147231-d27d-4dd2-8991-3fd8a74162ba`
    for (const path of [
      jobs,
      job,
      `${job}/events`,
      endpoint,
      `${endpoint}/quota`,
      result.downloadUrl,
      ...authPaths
    ]) {
      expect(new URL((await rewrite(path))!).pathname).toBe(path)
    }
    expect(await rewrite('/api/other')).toBeNull()
    expect(await rewrite(`${jobs}/invalid`)).toBeNull()
    expect(await rewrite(`${job}/source`)).toBeNull()
    expect(await rewrite(`${endpoint}/other`)).toBeNull()
    expect(await rewrite(`${endpoint}/files/invalid.lxm`)).toBeNull()
  })

  it('生产配置不附带本地代理', async () => {
    vi.resetModules()
    vi.stubEnv('NODE_ENV', 'production')
    const { default: nextConfig } = await import('../next.config')
    expect(nextConfig.rewrites).toBeUndefined()
  })
})
