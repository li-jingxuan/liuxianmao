// @env browser
import type { ReactElement } from 'react'
import { Input } from 'antd'
import { maskContact } from '../../../lib/auth/validation'
import { expiredCode, usernameLimit } from './constants'
import type { AuthFieldsProps, FieldName, FieldProps, Problem } from './types'
import { usernameLength } from './validation'
import styles from './account.module.scss'

function Field({ name, label, problem, children }: FieldProps): ReactElement {
  return (
    <div className={styles.group}>
      <label htmlFor={name}>{label}</label>
      <div className={styles.field}>{children}</div>
      {problem?.field === name && (
        <p id={`${name}-error`} role='alert'>
          {problem.message}
        </p>
      )}
    </div>
  )
}

function inputProps(name: FieldName, problem?: Problem) {
  const invalid = problem?.field === name
  return {
    name,
    id: name,
    'aria-invalid': invalid,
    'aria-describedby': invalid ? `${name}-error` : undefined
  }
}

export function AuthFields({
  mode,
  busy,
  problem,
  target,
  setTarget,
  username,
  setUsername,
  code,
  setCode,
  contact,
  attempt,
  expired,
  wait,
  sending,
  send
}: AuthFieldsProps): ReactElement {
  const count = usernameLength(username)
  const codeProblem: Problem | undefined =
    expired && !problem ? { field: 'code', message: expiredCode } : problem
  return (
    <>
      {(mode === 'code' || mode === 'password') && (
        <Field name='target' label='手机号或邮箱' problem={problem}>
          <input
            {...inputProps('target', problem)}
            autoComplete='username'
            spellCheck={false}
            autoCapitalize='off'
            placeholder='请输入中国大陆手机号或邮箱'
            readOnly={busy}
            value={target}
            onChange={(event) => {
              setTarget(event.target.value)
              setCode('')
            }}
          />
        </Field>
      )}
      {mode === 'code' && (
        <>
          <Field name='code' label='验证码' problem={codeProblem}>
            <input
              {...inputProps('code', codeProblem)}
              autoComplete='one-time-code'
              inputMode='numeric'
              placeholder='请输入 6 位验证码'
              value={expired ? '' : code}
              readOnly={busy}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, '').slice(0, 6))
              }
            />
            <button
              className={styles.send}
              type='button'
              disabled={busy || !!wait}
              onClick={send}
            >
              {sending
                ? '发送中…'
                : wait
                  ? `${wait} 秒后重发`
                  : attempt.sendAfter
                    ? '重新获取'
                    : '获取验证码'}
            </button>
          </Field>
          {contact && attempt.challenge && !expired && (
            <p role='status'>已发送至 {maskContact(contact)}，5 分钟内有效。</p>
          )}
        </>
      )}
      {mode === 'password' && (
        // 切换联系方式时丢弃旧密码和明文显示状态。登录允许使用历史长密码。
        <Field name='password' label='密码' problem={problem}>
          <Input.Password
            key={target}
            {...inputProps('password', problem)}
            variant='borderless'
            autoComplete='current-password'
            placeholder='请输入密码'
            readOnly={busy}
          />
        </Field>
      )}
      {mode === 'name' && (
        <Field name='username' label='用户名' problem={problem}>
          <input
            {...inputProps('username', problem)}
            autoComplete='off'
            spellCheck={false}
            placeholder='请输入 1 至 20 个字符'
            dir='auto'
            readOnly={busy}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
          <span className={count > usernameLimit ? styles.over : undefined}>
            {count} / {usernameLimit}
          </span>
        </Field>
      )}
    </>
  )
}
