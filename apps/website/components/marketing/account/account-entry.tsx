// @env browser
'use client'

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactElement
} from 'react'
import {
  CheckCircle2,
  ChevronDown,
  KeyRound,
  LogOut,
  Pencil,
  UserRound
} from 'lucide-react'
import { useHydrated } from '../use-hydrated'
import { AuthDialog } from './auth-dialog'
import type { Mode } from './types'
import { useAccountSession } from './use-account-session'
import { useAuthAttempts } from './use-auth-attempts'
import styles from './account.module.scss'

/** 编辑器从侧栏发起登录时，仍由顶栏显示同一个弹窗，共用发码限频和账号状态。 */
export function useAccountEntry() {
  const [expanded, setExpanded] = useState(false)
  const [mode, setMode] = useState<Mode | null>(null)
  const attempts = useAuthAttempts()
  const { reset } = attempts
  // 普通关窗只清除 mode。只有会话刷新或写入确认后才丢弃请求编号和限频记录。
  const resetUi = useCallback((): void => {
    setMode(null)
    setExpanded(false)
    reset()
  }, [reset])
  const session = useAccountSession(resetUi)
  return { expanded, setExpanded, mode, setMode, attempts, session }
}

export function AccountEntry({ compact = false }: { compact?: boolean }) {
  const account = useAccountEntry()
  return <AccountControls account={account} compact={compact} />
}

export function AccountControls({
  compact,
  account
}: {
  compact: boolean
  account: ReturnType<typeof useAccountEntry>
}): ReactElement | null {
  const hydrated = useHydrated()
  const entry = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const { expanded, setExpanded, mode, setMode, attempts, session } = account
  const { user, loading, busy, notice } = session

  useEffect(() => {
    if (!expanded) return
    function outside(event: Event): void {
      const target = event.target as Node
      if (!entry.current?.contains(target) && !panel.current?.contains(target))
        setExpanded(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [expanded, setExpanded])

  function open(next: Mode): void {
    // 原生 dialog 关闭时恢复 showModal 之前的焦点。菜单项会被隐藏，
    // 因此先将焦点交给常驻的导航按钮，避免 Esc 或提交后落回页面开头。
    entry.current?.focus({ preventScroll: true })
    session.clearNotice()
    setExpanded(false)
    setMode(next)
  }

  function logout(): void {
    if (busy) return
    setExpanded(false)
    entry.current?.focus({ preventScroll: true })
    void session.logout()
  }

  // 与官网其他交互入口一致，脚本尚未接管时不提供无法点击的账号操作。
  // 编辑器从首帧开始预留同样的宽度，避免接管页面、恢复登录或退出时导出按钮跳动。
  if (!hydrated)
    return compact ? (
      <div className={styles.compact} aria-hidden='true' />
    ) : null
  const contact = user?.phone || user?.email
  const display = user?.username || contact
  const signedIn = user && !loading
  return (
    <div
      className={
        compact ? `${styles.account} ${styles.compact}` : styles.account
      }
      onKeyDown={(event) => {
        if (!signedIn || mode || busy) return
        if (event.key === 'Escape' && expanded) {
          setExpanded(false)
          entry.current?.focus()
        }
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
        event.preventDefault()
        // 仍是普通按钮组，Tab 可自由进出。上下键仅在账号区域内循环，不接管页面键盘。
        const buttons = Array.from(panel.current!.querySelectorAll('button'))
        const index = buttons.indexOf(event.target as HTMLButtonElement)
        const down = event.key === 'ArrowDown'
        setExpanded(true)
        const next =
          index < 0
            ? down
              ? 0
              : -1
            : (index + (down ? 1 : -1)) % buttons.length
        requestAnimationFrame(() => buttons.at(next)?.focus())
      }}
    >
      <button
        ref={entry}
        type='button'
        className={signedIn ? styles.accountButton : styles.loginButton}
        aria-expanded={signedIn ? expanded : undefined}
        aria-controls={signedIn ? panelId : undefined}
        aria-haspopup={!signedIn ? 'dialog' : undefined}
        aria-disabled={loading || busy}
        onClick={() => {
          if (loading || busy) return
          if (user) setExpanded(!expanded)
          else open('code')
        }}
      >
        {busy && !mode ? (
          '处理中…'
        ) : loading ? (
          '加载中…'
        ) : signedIn ? (
          <>
            <UserRound aria-hidden='true' />
            <span dir='auto' title={display ?? ''}>
              {display}
            </span>
            <ChevronDown size={18} aria-hidden='true' />
          </>
        ) : (
          '登录 / 注册'
        )}
      </button>
      {signedIn && (
        <div
          className={styles.panel}
          ref={panel}
          id={panelId}
          hidden={!expanded}
        >
          <div className={styles.summary}>
            <UserRound aria-hidden='true' />
            <div>
              <strong dir='auto'>{display}</strong>
              <span>{user.username ? contact : '尚未设置用户名'}</span>
            </div>
          </div>
          <button
            type='button'
            aria-haspopup='dialog'
            onClick={() => open('name')}
          >
            <Pencil />
            修改用户名
          </button>
          <button
            type='button'
            aria-haspopup='dialog'
            onClick={() => open(user.hasPassword ? 'change' : 'set')}
          >
            <KeyRound />
            {user.hasPassword ? '修改密码' : '设置密码'}
          </button>
          <hr />
          <button type='button' onClick={logout}>
            <LogOut />
            退出登录
          </button>
        </div>
      )}
      {mode && (
        <AuthDialog
          initialMode={mode}
          session={session}
          attempts={attempts}
          close={() => setMode(null)}
        />
      )}
      {notice && (
        <div role={notice.error ? 'alert' : 'status'} className={styles.toast}>
          {!notice.error && <CheckCircle2 size={18} />}
          {notice.text}
        </div>
      )}
    </div>
  )
}
