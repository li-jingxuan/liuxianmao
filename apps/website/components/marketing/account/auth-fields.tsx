// @env browser
import { useState, type InputHTMLAttributes, type ReactElement } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { maskContact } from '../../../lib/auth/validation'
import { expiredCode, usernameLimit } from './constants'
import type {
  AuthFieldsProps,
  FieldName,
  FieldProps,
  PasswordProps,
  Problem
} from './types'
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

function inputProps(
  name: FieldName,
  problem?: Problem
): InputHTMLAttributes<HTMLInputElement> {
  const invalid = problem?.field === name
  return {
    name,
    id: name,
    'aria-invalid': invalid,
    'aria-describedby': invalid ? `${name}-error` : undefined
  }
}

// 每个密码框独立控制可见性。密码由原生表单保存到提交或卸载，切换登录
// 方式或更换联系方式会销毁原输入框，避免把上一个账号的密码带到新账号。
function Password({ name, label, problem, busy }: PasswordProps): ReactElement {
  const [visible, setVisible] = useState(false)
  return (
    <Field {...{ name, label, problem }}>
      <input
        {...inputProps(name, problem)}
        readOnly={busy}
        type={visible ? 'text' : 'password'}
        autoComplete={
          name === 'password' || name === 'currentPassword'
            ? 'current-password'
            : 'new-password'
        }
        placeholder={
          name === 'newPassword'
            ? '请输入 8 至 128 个字符'
            : name === 'confirm'
              ? '请再次输入新密码'
              : `请输入${label}`
        }
      />
      <button
        type='button'
        className={styles.reveal}
        disabled={busy}
        aria-label={`${visible ? '隐藏' : '显示'}${label}`}
        onClick={() => setVisible(!visible)}
      >
        {visible ? <EyeOff /> : <Eye />}
      </button>
    </Field>
  )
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
        <Password
          key={target}
          name='password'
          label='密码'
          {...{ busy, problem }}
        />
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
      {mode === 'change' && (
        <Password
          name='currentPassword'
          label='当前密码'
          {...{ busy, problem }}
        />
      )}
      {(mode === 'set' || mode === 'change') && (
        <>
          <Password name='newPassword' label='新密码' {...{ busy, problem }} />
          <Password name='confirm' label='确认新密码' {...{ busy, problem }} />
        </>
      )}
    </>
  )
}
