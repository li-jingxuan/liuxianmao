import { describe, expect, it } from 'vitest'
import {
  usernameLength,
  validateSubmission
} from '../components/marketing/account/validation'

describe('账号表单提交校验', () => {
  it('在提交时复查有效期，截止时刻即失效', () => {
    const data = new FormData()
    data.set('code', '000123')
    const contact = { kind: 'email', target: 'cat@example.com' } as const
    const challenge = { requestId: 'first', expiresAt: 5000, failures: 0 }
    expect(validateSubmission('code', data, contact, challenge, 4999)).toEqual({
      type: 'login',
      input: { method: 'code', requestId: 'first', code: '000123' }
    })
    expect(
      validateSubmission('code', data, contact, challenge, 5000)
    ).toMatchObject({
      type: 'invalid',
      field: 'code',
      message: '验证码已过期，请重新获取。'
    })
  })

  it('展示计数和保存校验都按去除首尾空白后的 Unicode 码点计算', () => {
    const data = new FormData()
    const username = '🐱'.repeat(20)
    data.set('username', ` ${username} `)
    expect(usernameLength(` ${username} `)).toBe(20)
    expect(validateSubmission('name', data, null, undefined, 0)).toEqual({
      type: 'rename',
      username
    })
    data.set('username', `${username}猫`)
    expect(validateSubmission('name', data, null, undefined, 0)).toMatchObject({
      type: 'invalid',
      field: 'username'
    })
  })

  it('首设密码不传当前密码，改密要求当前密码，均保留输入的首尾空格', () => {
    const data = new FormData()
    const next = ' abcdef '
    data.set('newPassword', next)
    data.set('confirm', next)
    expect(validateSubmission('set', data, null, undefined, 0)).toEqual({
      type: 'password',
      next
    })
    expect(
      validateSubmission('change', data, null, undefined, 0)
    ).toMatchObject({ type: 'invalid', field: 'currentPassword' })
    data.set('currentPassword', ' previous ')
    expect(validateSubmission('change', data, null, undefined, 0)).toEqual({
      type: 'password',
      next,
      current: ' previous '
    })
    data.set('confirm', next.trim())
    expect(
      validateSubmission('change', data, null, undefined, 0)
    ).toMatchObject({ type: 'invalid', field: 'confirm' })
  })
})
