import { afterEach, describe, expect, it, vi } from 'vitest'
import { getJson, postJson, readJson, request } from '../lib/http/client'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('官网 API 地址', () => {
  // 地址在模块初始化时确定。每种场景重新导入，避免沿用上一页的请求目标。
  it.each([
    ['development', 'localhost', undefined, 'http://localhost:3100'],
    ['development', 'localhost', '', ''],
    ['development', '127.0.0.1', undefined, ''],
    ['production', 'localhost', undefined, ''],
    ['production', 'www.liuxianmao.com', undefined, ''],
    [
      'production',
      'www.liuxianmao.com',
      'https://api.liuxianmao.com/',
      'https://api.liuxianmao.com'
    ]
  ] as const)(
    '根据环境和站点选择发码地址与凭据模式（%s，%s，%s）',
    async (env, hostname, base, expected) => {
      vi.resetModules()
      vi.stubEnv('NODE_ENV', env)
      vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', base)
      const protocol = hostname === 'www.liuxianmao.com' ? 'https:' : 'http:'
      vi.stubGlobal('window', { location: { protocol, hostname } })
      const fetch = vi.fn().mockResolvedValue(new Response())
      vi.stubGlobal('fetch', fetch)
      const client = await import('../lib/http/client')
      await client.postJson('/api/auth/send-code', {})
      expect(fetch).toHaveBeenCalledWith(
        `${expected}/api/auth/send-code`,
        expect.objectContaining({
          method: 'POST',
          mode: expected ? 'cors' : 'same-origin',
          credentials: expected ? 'include' : 'same-origin'
        })
      )
    }
  )

  it('默认使用同源代理', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response())
    vi.stubGlobal('fetch', fetch)
    await request('/api/auth/me')
    expect(fetch).toHaveBeenCalledWith(
      '/api/auth/me',
      expect.objectContaining({
        mode: 'same-origin',
        credentials: 'same-origin'
      })
    )
  })

  it('业务层传入绝对地址时不会发出请求', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    await expect(
      request('https://other.example.com/api/auth/me')
    ).rejects.toThrow(TypeError)
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('官网同源请求', () => {
  // 用与外层完全同名的字段作为业务对象，验证客户端不会递归解包或覆盖业务字段。
  it('统一响应只解析一层，保留业务对象内的同名字段', async () => {
    const data = { code: '业务码', data: {}, msg: '业务提示' }
    const response = Response.json({ code: 0, data, msg: '' }, { status: 201 })
    expect(await readJson(response)).toEqual({ response, data, msg: '' })
  })

  // 新版响应缺字段或状态矛盾时应保留原始 Response，但不能让业务层继续使用可疑数据和提示。
  // 其中 503 配 500 覆盖了两者都表示失败、具体失败原因却不一致的情况。
  it.each([
    [200, { code: 400, data: {}, msg: '失败' }],
    [200, { code: 0, data: {} }],
    [429, { code: 0, data: {}, msg: '' }],
    [503, { code: 500, data: {}, msg: '错误' }]
  ] as const)(
    'HTTP %i 与响应字段不符时拒绝业务数据 %j',
    async (status, body) => {
      const response = Response.json(body, { status })
      expect(await readJson(response)).toEqual({
        response,
        data: null,
        msg: ''
      })
    }
  )

  it('官网先发布时兼容旧服务的成功体与两类错误', async () => {
    // 兼容期需要同时覆盖裸额度、字符串账号错误、带页清单的识谱错误，避免只验证成功场景。
    const quota = { remaining: 1 }
    expect((await readJson(Response.json(quota))).data).toEqual(quota)
    const limited = Response.json(
      { error: '稍后重试', resendAfter: 10 },
      { status: 429 }
    )
    expect(await readJson(limited)).toMatchObject({
      data: { resendAfter: 10 },
      msg: '稍后重试'
    })
    const rejected = Response.json(
      { error: { code: 'INVALID_IMAGE', message: '图片损坏', pages: [] } },
      { status: 415 }
    )
    expect(await readJson(rejected)).toMatchObject({
      data: { errorCode: 'INVALID_IMAGE', pages: [] },
      msg: '图片损坏'
    })
  })

  it('网关返回 HTML 时保留原始状态，空响应不尝试解析 JSON', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(
        new Response('<html>gateway</html>', { status: 502 })
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetch)
    const failure = await getJson('/api/example')
    expect(failure.response.status).toBe(502)
    expect(failure.data).toBeNull()
    const empty = await postJson('/api/example', {})
    expect(empty.response.status).toBe(204)
    expect(empty.data).toBeNull()
  })

  it('发送前取消不会访问网络，写入中断不会自动重发', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockRejectedValue(new TypeError('offline'))
    vi.stubGlobal('fetch', fetch)
    await expect(
      request('/api/example', { signal: AbortSignal.abort() })
    ).rejects.toMatchObject({ name: 'AbortError' })
    expect(fetch).not.toHaveBeenCalled()
    await expect(postJson('/api/example', { name: '曲谱' })).rejects.toThrow(
      'offline'
    )
    expect(fetch).toHaveBeenCalledOnce()
  })

  it('读取过程中取消和断网保留原始异常，不能当作空响应', async () => {
    for (const error of [
      new DOMException('取消', 'AbortError'),
      new TypeError('offline')
    ]) {
      const response = new Response(
        new ReadableStream({
          start(controller) {
            controller.error(error)
          }
        })
      )
      await expect(readJson(response)).rejects.toBe(error)
    }
  })
})
