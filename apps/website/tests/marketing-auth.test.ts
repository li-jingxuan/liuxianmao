import { afterEach, describe, expect, it, vi } from 'vitest'
import { auth } from '../lib/auth/api'
import {
  maskContact,
  parseContact,
  validNewPassword
} from '../lib/auth/validation'

const user = {
  id: 'example',
  username: null,
  phone: '138****0000',
  email: null,
  hasPassword: false
}
const phone = { kind: 'phone', target: '+8613800000000' } as const
const sent = { requestId: 'example', expiresAt: 300000, resendAfter: 60 }

afterEach(() => vi.unstubAllGlobals())

describe('官网账号输入边界', () => {
  it('同一个手机号或邮箱的不同写法共享冷却，不接受展示名登录', () => {
    for (const prefix of ['', '+86', '86']) {
      expect(parseContact(` ${prefix}13800000000 `)).toEqual(phone)
    }
    expect(maskContact(phone)).toBe(user.phone)
    const mail = parseContact(' Tab@Example.com ')
    expect(mail).toEqual({ kind: 'email', target: 'tab@example.com' })
    expect(maskContact(mail!)).toBe('t***@example.com')
    for (const input of ['指尖小调', '12345678901', 'x@@y.z', 'x@', '']) {
      expect(parseContact(input)).toBeNull()
    }
  })

  it('按码点校验新密码，拒绝全空白，保留有意义的首尾空格', () => {
    expect(validNewPassword('🎵'.repeat(7))).toBe(false)
    expect(validNewPassword('🎵'.repeat(8))).toBe(true)
    expect(validNewPassword('🎵'.repeat(32))).toBe(true)
    expect(validNewPassword('🎵'.repeat(33))).toBe(false)
    expect(validNewPassword('        ')).toBe(false)
    expect(validNewPassword(' 123456 ')).toBe(true)
  })
})

describe('官网同源认证契约', () => {
  it('只有退出确认可返回 204，普通成功页面不能当作已退出', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response('<html>gateway</html>'))
    vi.stubGlobal('fetch', fetch)
    await expect(auth.me()).rejects.toThrow('无效的认证响应')
    await expect(auth.logout()).rejects.toThrow('退出状态未确认')
  })

  it('请求字段与认证路由一致，验证码保留前导零，确认密码不会上传', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>()
    vi.stubGlobal('fetch', fetch)
    const renamed = { ...user, username: '指尖小调' }
    // 按下方请求顺序模拟接口。发码返回 HTTP 201，其余有正文的成功请求返回 200，
    // 两者都需要从 code 为 0 的响应中取出 data，退出则单独模拟空响应。
    for (const result of [
      user,
      sent,
      user,
      user,
      renamed,
      { hasPassword: true },
      { hasPassword: true }
    ]) {
      fetch.mockResolvedValueOnce(
        Response.json(
          { code: 0, data: result, msg: '' },
          { status: result === sent ? 201 : 200 }
        )
      )
    }
    fetch.mockResolvedValueOnce(new Response(null, { status: 204 }))
    expect(await auth.me()).toEqual(user)
    expect(await auth.send(phone)).toEqual(sent)
    const code = {
      method: 'code',
      requestId: sent.requestId,
      code: '012345'
    } as const
    const password = {
      method: 'password',
      ...phone,
      password: ' 123456 '
    } as const
    expect(await auth.login(code)).toEqual(user)
    expect(await auth.login(password)).toEqual(user)
    expect(await auth.rename('指尖小调')).toEqual(renamed)
    await auth.password(password.password)
    await auth.password('87654321', password.password)
    await auth.logout()
    expect(
      fetch.mock.calls.map(([path, options]) => {
        expect(options).toMatchObject({
          mode: 'same-origin',
          credentials: 'same-origin',
          cache: 'no-store',
          redirect: 'error'
        })
        if (options?.method === 'POST')
          expect(options.headers).toEqual({
            'Content-Type': 'application/json'
          })
        return [
          path,
          options?.method,
          options?.body && JSON.parse(String(options.body))
        ]
      })
    ).toEqual([
      ['/api/auth/me', 'GET', undefined],
      ['/api/auth/send-code', 'POST', phone],
      ['/api/auth/login', 'POST', code],
      ['/api/auth/login', 'POST', password],
      ['/api/auth/set-username', 'POST', { username: '指尖小调' }],
      ['/api/auth/set-password', 'POST', { password: password.password }],
      [
        '/api/auth/change-password',
        'POST',
        { currentPassword: password.password, newPassword: '87654321' }
      ],
      ['/api/auth/logout', 'POST', {}]
    ])
  })

  it('仅 /me 401 代表游客，保留登录失败、限频与服务异常的区别', async () => {
    // /me 和改名收到相同的 401，只有 /me 可以将其转换为游客，改名仍需通知表单失败。
    const unauthorized = () =>
      Response.json(
        { code: 401, data: { errorCode: 'AUTH_REQUIRED' }, msg: '请先登录' },
        { status: 401 }
      )
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(
        Response.json(
          {
            code: 429,
            data: { errorCode: 'AUTH_ERROR', resendAfter: 42 },
            msg: '操作过于频繁'
          },
          { status: 429 }
        )
      )
      .mockResolvedValueOnce(
        new Response('<html>gateway</html>', { status: 502 })
      )
      .mockResolvedValueOnce(Response.json({}))
      .mockRejectedValueOnce(new Error('offline'))
    vi.stubGlobal('fetch', fetch)
    expect(await auth.me()).toBeNull()
    await expect(auth.rename('新名')).rejects.toMatchObject({ status: 401 })
    await expect(auth.send(phone)).rejects.toMatchObject({
      status: 429,
      message: '操作过于频繁',
      resendAfter: 42
    })
    await expect(auth.me()).rejects.toMatchObject({
      status: 502,
      message: '服务暂不可用，请稍后重试。'
    })
    await expect(auth.me()).rejects.toThrow('无效的账号资料')
    await expect(auth.logout()).rejects.toThrow('offline')
  })
})
