// @env browser
import { useId, useLayoutEffect, type ReactElement } from 'react'
import { X } from 'lucide-react'
import { BrandIcon } from '../../brand-icon'
import { AuthFields } from './auth-fields'
import { PasswordForm } from './password-form'
import { loginTabs, modes } from './constants'
import type { AuthDialogProps } from './types'
import { useAuthForm } from './use-auth-form'
import styles from './account.module.scss'

export function AuthDialog(props: AuthDialogProps): ReactElement {
  const {
    close,
    session: { user }
  } = props
  const id = useId()
  const { dialog, fields, retry, submit, clearProblem, switchLogin } =
    useAuthForm(props)
  const { mode, busy, sending, problem } = fields
  const login = mode === 'code' || mode === 'password'
  const [title, action, hint] = modes[mode]

  useLayoutEffect(() => {
    // 原生模态框负责限制焦点和关窗后恢复焦点。只在首次打开时聚焦输入框，
    // 切换登录方式时保留方向键选中的标签，方便继续用键盘切换。
    const element = dialog.current!
    element.showModal()
    element.querySelector('input')?.focus()
    return () => element.close()
  }, [dialog])

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
    >
      <button
        className={styles.close}
        type='button'
        aria-label='关闭'
        onClick={close}
      >
        <X size={22} />
      </button>
      <h2 id={id}>
        <BrandIcon size={39} />
        {title}
      </h2>
      {login ? (
        <div role='tablist' aria-label='登录方式'>
          {loginTabs.map((tab) => (
            <button
              key={tab}
              type='button'
              role='tab'
              id={`${id}-${tab}`}
              aria-selected={mode === tab}
              aria-controls={`${id}-fields`}
              tabIndex={mode === tab ? 0 : -1}
              disabled={busy}
              onClick={() => switchLogin(tab)}
              onKeyDown={(event) => {
                if (!['ArrowRight', 'ArrowLeft'].includes(event.key)) return
                event.preventDefault()
                const next = tab === 'code' ? 'password' : 'code'
                switchLogin(next)
                document.getElementById(`${id}-${next}`)?.focus()
              }}
            >
              {tab === 'code' ? '验证码登录' : '密码登录'}
            </button>
          ))}
        </div>
      ) : (
        <p className={styles.profile}>
          当前账号 &nbsp; {user?.phone || user?.email}
        </p>
      )}
      {mode === 'set' || mode === 'change' ? (
        <PasswordForm
          {...{ id, mode, busy, problem, retry, submit, clearProblem }}
        />
      ) : (
        <form
          noValidate
          aria-busy={busy}
          id={`${id}-fields`}
          role={login ? 'tabpanel' : undefined}
          aria-labelledby={login ? `${id}-${mode}` : id}
          onInput={clearProblem}
          onSubmit={(event) => {
            event.preventDefault()
            void submit(new FormData(event.currentTarget))
          }}
        >
          <AuthFields {...fields} />
          <p className={styles.hint}>
            {hint}
            {mode === 'password' && (
              <button
                type='button'
                disabled={busy}
                onClick={() => {
                  switchLogin('code')
                  dialog.current?.querySelector('input')?.focus()
                }}
              >
                用验证码登录
              </button>
            )}
          </p>
          {problem && !problem.field && <p role='alert'>{problem.message}</p>}
          <div className={styles.actions}>
            {mode === 'name' && (
              <button type='button' disabled={busy} onClick={close}>
                取消
              </button>
            )}
            <button type='submit' disabled={busy || !!retry}>
              {busy && !sending
                ? login
                  ? '正在登录…'
                  : '正在保存…'
                : retry
                  ? `${retry} 秒后重试`
                  : action}
            </button>
          </div>
        </form>
      )}
    </dialog>
  )
}
