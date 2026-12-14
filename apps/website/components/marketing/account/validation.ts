import type { Contact } from '../../../lib/auth/types'
import { validNewPassword } from '../../../lib/auth/validation'
import { expiredCode, invalidContact, usernameLimit } from './constants'
import type { Challenge, FieldName, Mode, Submission } from './types'

// 与输入框计数保持一致。去除首尾空白后按 Unicode 码点计数，避免把一个
// 非 BMP 字符当成两个字符，或让全空白的用户名通过校验。
export function usernameLength(value: string): number {
  return Array.from(value.trim()).length
}

function invalid(field: FieldName, message: string): Submission {
  return { type: 'invalid', field, message }
}

/** 只读取当前模式需要的字段。密码原样提交，确认密码只在这里比对，
 * 首次设置时不传当前密码，避免被接口误判为修改已有密码。 */
export function validateSubmission(
  mode: Mode,
  data: FormData,
  contact: Contact | null,
  challenge: Challenge | undefined,
  now: number
): Submission {
  if (mode === 'code' || mode === 'password') {
    if (!contact) return invalid('target', invalidContact)
    if (mode === 'password') {
      const password = String(data.get('password') ?? '')
      if (!password) return invalid('password', '请输入登录密码。')
      return {
        type: 'login',
        input: { method: 'password', ...contact, password }
      }
    }
    // 后台标签页的定时器可能降频。即使画面还没显示过期，提交也要复查期限。
    if (!challenge) return invalid('code', '请先获取验证码。')
    if (challenge.expiresAt <= now) return invalid('code', expiredCode)
    const code = String(data.get('code') ?? '')
    if (!/^\d{6}$/.test(code)) return invalid('code', '请输入 6 位数字验证码。')
    return {
      type: 'login',
      input: { method: 'code', requestId: challenge.requestId, code }
    }
  }

  if (mode === 'name') {
    const username = String(data.get('username') ?? '').trim()
    if (!username || usernameLength(username) > usernameLimit)
      return invalid('username', '请输入 1 至 20 个字符，不能全为空白。')
    return { type: 'rename', username }
  }

  const current =
    mode === 'change' ? String(data.get('currentPassword') ?? '') : undefined
  const next = String(data.get('newPassword') ?? '')
  if (mode === 'change' && !current)
    return invalid('currentPassword', '请输入当前密码。')
  if (!validNewPassword(next))
    return invalid('newPassword', '请输入 8 至 128 个字符，不能全为空白。')
  if (current === next)
    return invalid('newPassword', '新密码不能与当前密码相同。')
  if (next !== data.get('confirm'))
    return invalid('confirm', '两次输入的新密码不一致。')
  return { type: 'password', next, current }
}
