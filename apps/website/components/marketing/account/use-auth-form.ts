// @env browser
import { useEffect, useRef, useState } from 'react'
import { auth, AuthError } from '../../../lib/auth/api'
import { parseContact } from '../../../lib/auth/validation'
import { isLastFailure, remaining } from './auth-attempts'
import { invalidContact } from './constants'
import type {
  AttemptEvent,
  AuthDialogProps,
  AuthForm,
  FieldName,
  LoginMode,
  PasswordValues,
  Problem
} from './types'
import { validateSubmission } from './validation'

export function useAuthForm({
  initialMode,
  session,
  attempts,
  close
}: AuthDialogProps): AuthForm {
  const { user, busy, setBusy, finish, isCurrent, onBackgroundError } = session
  const dialog = useRef<HTMLDialogElement>(null)
  const [mode, setMode] = useState(initialMode)
  const [problem, setProblem] = useState<Problem>()
  const [target, setTarget] = useState('')
  const [code, setCode] = useState('')
  const [username, setUsername] = useState(user?.username ?? '')
  const [sending, setSending] = useState(false)
  const [now, setNow] = useState(Date.now)
  const login = mode === 'code' || mode === 'password'
  const contact = parseContact(target)
  const key = login ? (contact?.target ?? '') : mode
  const attempt = attempts.byKey[key] ?? {}
  const { challenge } = attempt
  const wait = remaining(attempt.sendAfter, now)
  const retry = remaining(attempt.retryAfter, now)

  useEffect(() => {
    if (!login && !attempt.retryAfter) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [login, attempt.retryAfter])

  function switchLogin(next: LoginMode): void {
    if (busy || next === mode) return
    setMode(next)
    setProblem(undefined)
    setCode('')
  }

  function fail(message: string, field?: FieldName): void {
    // 关窗后请求仍可能返回。当前会话的错误改由导航提示，避免对已卸载的
    // 输入框设置焦点。发生换号时则在处理响应前丢弃旧表单的错误和倒计时。
    if (!dialog.current) return onBackgroundError(message)
    setProblem({ field, message })
    if (field)
      dialog.current
        .querySelector<HTMLInputElement>(`[name="${field}"]`)
        ?.focus()
  }

  function record(event: AttemptEvent): void {
    // 显示值和冷却期限使用同一时刻，避免毫秒差被向上取整为多等一秒。
    const receivedAt = Date.now()
    setNow(receivedAt)
    attempts.record(key, event, receivedAt)
  }

  async function send(): Promise<void> {
    if (busy || wait) return
    if (!contact) return fail(invalidContact, 'target')
    setProblem(undefined)
    setBusy(true)
    setSending(true)
    try {
      const receipt = await auth.send(contact)
      if (!isCurrent()) return
      record({ type: 'sent', receipt })
      setCode('')
      dialog.current?.querySelector<HTMLInputElement>('[name=code]')?.focus()
    } catch (error) {
      if (!isCurrent()) return
      if (error instanceof AuthError) {
        const { status, resendAfter } = error
        record({ type: 'sendFailed', status, resendAfter })
        if (status === 502) {
          setCode('')
          return fail('发送失败，之前的验证码已失效，请重新获取。')
        }
        if (status === 400) return fail(error.message, 'target')
        if (status === 429) return fail('发送过于频繁，请稍后重试。')
      }
      fail('暂时无法发送验证码，请稍后重试或使用密码登录。')
    } finally {
      setSending(false)
      setBusy(false)
    }
  }

  function handleSubmitError(error: unknown): void {
    if (!isCurrent()) return
    if (!(error instanceof AuthError))
      return fail('请求未能确认，请检查网络后重试。')
    if (error.status === 429) {
      record({ type: 'throttled', resendAfter: error.resendAfter })
      return fail('操作过于频繁，请稍后重试。')
    }
    // 登录的 401 指向本次凭据，只有已登录操作的 401 才要求清空身份。
    if (error.status === 401) {
      if (mode === 'password')
        return fail('账号或密码错误，请重试或用验证码登录。', 'password')
      if (mode === 'code') return fail('验证码已失效，请重新获取。', 'code')
      return finish(null, '登录已过期，请重新登录。', true)
    }
    if (error.status === 409 && (mode === 'set' || mode === 'change')) {
      // 其他设备已改变密码状态。按冲突语义更新入口，不能自动重放用户的密码。
      return finish(
        { ...user!, hasPassword: mode === 'set' },
        mode === 'set'
          ? '已设置密码，请使用修改密码。'
          : '尚未设置密码，请先设置。',
        true
      )
    }
    if (mode === 'code' && challenge) {
      // 核验服务失败时原码仍有效，只有明确的验证码错误才扣减尝试次数。
      if (error.status === 502) return fail('暂时无法核验，请用原验证码重试。')
      if (error.status === 400) {
        record({ type: 'invalidCode' })
        if (isLastFailure(challenge)) {
          setCode('')
          return fail('验证码已失效，请重新获取。', 'code')
        }
        return fail('验证码错误或已失效，请检查后重试。', 'code')
      }
    }
    if (error.status === 400 && error.message === '当前密码不正确')
      return fail(error.message, 'currentPassword')
    fail(error.message)
  }

  async function submit(data: FormData | PasswordValues): Promise<void> {
    // Ant Design 校验完成时弹窗可能已经关闭，不能再发起写请求。
    if (busy || retry || !dialog.current) return
    setProblem(undefined)
    const submission = validateSubmission(
      mode,
      data,
      contact,
      challenge,
      Date.now()
    )
    if (submission.type === 'invalid')
      return fail(submission.message, submission.field)
    if (submission.type === 'rename' && submission.username === user?.username)
      return close()

    // 关闭弹窗只能丢弃未提交的草稿，已发出的写请求可能已经生效。由导航持有
    // busy，直到本次请求结束才允许下一次操作，避免旧响应覆盖另一个账号。
    setBusy(true)
    try {
      if (submission.type === 'login') {
        finish(await auth.login(submission.input), '登录成功')
      } else if (submission.type === 'rename') {
        finish(await auth.rename(submission.username), '用户名已保存')
      } else {
        await auth.password(submission.next, submission.current)
        finish(
          { ...user!, hasPassword: true },
          mode === 'change' ? '密码已修改' : '密码已设置'
        )
      }
    } catch (error) {
      handleSubmitError(error)
    } finally {
      setBusy(false)
    }
  }

  return {
    dialog,
    retry,
    submit,
    switchLogin,
    clearProblem: () => setProblem(undefined),
    fields: {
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
      expired: !!challenge && challenge.expiresAt <= now,
      wait,
      sending,
      send
    }
  }
}
