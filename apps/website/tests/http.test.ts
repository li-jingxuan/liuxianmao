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
