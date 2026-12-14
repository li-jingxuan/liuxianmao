import { getJson, isRecord, postJson } from '../http/client'
import { authPath, authTimeoutMs } from './constants'
import type { CodeReceipt, Contact, Login, Profile } from './types'

/** 只有收到明确的 HTTP 失败才构造 AuthError。超时或断网时，表单无法确认写入结果。 */
export class AuthError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly resendAfter = 0
  ) {
    super(message)
  }
}

/** 账号错误携带重发间隔，网关异常则只给固定提示。只有退出成功允许空响应。 */
async function requestAccount(
  path: string,
  body?: object
): Promise<Record<string, unknown>> {
  const url = `${authPath}/${path}`
  const signal = AbortSignal.timeout(authTimeoutMs)
  const { response, data } =
    body === undefined
      ? await getJson(url, signal)
      : await postJson(url, body, signal)
  if (!response.ok) {
    const details = isRecord(data) ? data : {}
    throw new AuthError(
      response.status,
      typeof details.error === 'string'
        ? details.error
        : '服务暂不可用，请稍后重试。',
      Number.isFinite(details.resendAfter) ? Number(details.resendAfter) : 0
    )
  }
  if (path === 'logout') {
    // 登录状态在确认退出后才清除。即使网关回了 200 页面，也不能当作退出成功。
    if (response.status !== 204) throw new Error('退出状态未确认')
    return {}
  }
  if (!isRecord(data)) throw new Error('无效的认证响应')
  return data
}

/** 只返回导航会展示的公开账号字段，避免把未校验的响应直接带入组件状态。 */
function profile(value: Record<string, unknown>): Profile {
  if (
    typeof value.id !== 'string' ||
    !value.id ||
    !(value.email || value.phone) ||
    typeof value.hasPassword !== 'boolean' ||
    !(value.username === null || typeof value.username === 'string') ||
    !(value.email === null || typeof value.email === 'string') ||
    !(value.phone === null || typeof value.phone === 'string')
  )
    throw new Error('无效的账号资料')
  const { id, username, email, phone, hasPassword } = value
  return { id, username, email, phone, hasPassword }
}

export const auth = {
  async me(): Promise<Profile | null> {
    try {
      return profile(await requestAccount('me'))
    } catch (error) {
      // 只有 401 能确认会话失效。其余错误交给导航降级展示，保留下次恢复的机会。
      if (error instanceof AuthError && error.status === 401) return null
      throw error
    }
  },
  async send(contact: Contact): Promise<CodeReceipt> {
    const { requestId, expiresAt, resendAfter } = await requestAccount(
      'send-code',
      contact
    )
    if (
      typeof requestId !== 'string' ||
      !requestId ||
      !Number.isFinite(expiresAt) ||
      !Number.isFinite(resendAfter)
    )
      throw new Error('无效的验证码响应')
    return {
      requestId,
      expiresAt: Number(expiresAt),
      resendAfter: Number(resendAfter)
    }
  },
  // 首次验证码登录由服务端完成注册，两种登录方式共用同一个资料响应。
  async login(input: Login): Promise<Profile> {
    return profile(await requestAccount('login', input))
  },
  async rename(username: string): Promise<Profile> {
    return profile(await requestAccount('set-username', { username }))
  },
  async password(newPassword: string, currentPassword?: string): Promise<void> {
    // 首设和改密是两个独立操作。确认密码仅供本地比对，不进入请求体。
    const result =
      currentPassword === undefined
        ? await requestAccount('set-password', { password: newPassword })
        : await requestAccount('change-password', {
            currentPassword,
            newPassword
          })
    if (result.hasPassword !== true) throw new Error('密码状态未确认')
  },
  async logout(): Promise<void> {
    await requestAccount('logout', {})
  }
}
