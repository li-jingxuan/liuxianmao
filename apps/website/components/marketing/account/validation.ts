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

/** 比较时保留首尾空白。首次设置没有当前密码，改密时只限制新密码的长度。 */
export function newPasswordError(
  next = '',
  current?: string
): string | undefined {
  if (!validNewPassword(next)) return '请输入 8 至 32 个字符，不能全为空白。'
  if (current === next) return '新密码不能与当前密码相同。'
}

/** 设密表单由 Ant Design 先完成失焦和提交校验，只取接口需要的字段。
 * 首次设置时不传当前密码，避免被接口误判为修改已有密码。 */
export function validateSubmission(
  mode: Mode,
  data: FormData | Partial<Record<FieldName, string>>,
  contact: Contact | null,
  challenge: Challenge | undefined,
  now: number
): Submission {
  // 由当前模式决定要提交的字段，兼容原生表单和 Ant Design 的字段值，避免换模式时串用草稿。
  function read(name: FieldName): string {
    return data instanceof FormData
      ? String(data.get(name) ?? '')
      : (data[name] ?? '')
  }
  if (mode === 'set' || mode === 'change') {
    const current = mode === 'change' ? read('currentPassword') : undefined
    if (mode === 'change' && !current)
      return invalid('currentPassword', '请输入当前密码。')
    const next = read('newPassword')
    const error = newPasswordError(next, current)
    if (error) return invalid('newPassword', error)
    if (next !== read('confirm'))
      return invalid('confirm', '两次输入的新密码不一致。')
    return { type: 'password', next, current }
  }
  if (mode === 'code' || mode === 'password') {
    if (!contact) return invalid('target', invalidContact)
    if (mode === 'password') {
      const password = read('password')
      if (!password) return invalid('password', '请输入登录密码。')
      return {
        type: 'login',
        input: { method: 'password', ...contact, password }
      }
    }
    // 后台标签页的定时器可能降频。即使画面还没显示过期，提交也要复查期限。
    if (!challenge) return invalid('code', '请先获取验证码。')
    if (challenge.expiresAt <= now) return invalid('code', expiredCode)
    const code = read('code')
    if (!/^\d{6}$/.test(code)) return invalid('code', '请输入 6 位数字验证码。')
    return {
      type: 'login',
      input: { method: 'code', requestId: challenge.requestId, code }
    }
  }

  const username = read('username').trim()
  if (!username || usernameLength(username) > usernameLimit)
    return invalid('username', '请输入 1 至 20 个字符，不能全为空白。')
  return { type: 'rename', username }
}
