import type { Contact } from './types'

// 与服务端统一大陆手机号的三种写法和邮箱大小写。冷却、验证码和登录限频
// 都按规范化后的联系方式隔离，展示名永远不参与匹配。最终有效性由接口判定。
export function parseContact(input: string): Contact | null {
  const value = input.trim()
  if (/^(?:\+?86)?1[3-9]\d{9}$/.test(value))
    return { kind: 'phone', target: '+86' + value.slice(-11) }
  if (value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
    return { kind: 'email', target: value.toLowerCase() }
  return null
}

export function maskContact({ kind, target }: Contact): string {
  return kind === 'phone'
    ? `${target.slice(3, 6)}****${target.slice(-4)}`
    : `${target[0]}***${target.slice(target.indexOf('@'))}`
}

// 密码允许两端含空格，trim 只用于拒绝全空白。前后端都以 Unicode 码点计数，
// 不用 HTML maxlength，以免把一个非 BMP 字符算成两位，粘贴时还会静默截断。
export function validNewPassword(value: string): boolean {
  const length = Array.from(value).length
  return !!value.trim() && length >= 8 && length <= 128
}
