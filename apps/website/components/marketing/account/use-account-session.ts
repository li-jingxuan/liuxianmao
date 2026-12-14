// @env browser
import { useCallback, useEffect, useRef, useState } from 'react'
import { auth } from '../../../lib/auth/api'
import type { Profile } from '../../../lib/auth/types'
import { accountChannel, noticeDuration } from './constants'
import type { AccountSession, Notice } from './types'

// 会话 Cookie 仅由浏览器和服务端处理。这个标记只决定是否值得请求 /me，
// 不保存账号资料或凭据，也不能用它判断已登录。首次访客不产生身份查询。
const sessionHint = 'lxm-account:restore'

function shouldRestore(): boolean {
  try {
    return window.localStorage.getItem(sessionHint) === '1'
  } catch {
    // 浏览器禁止存储时仍允许本页登录，访问公开页面不依赖存储权限。
    return false
  }
}

function rememberSession(signedIn: boolean): void {
  try {
    if (signedIn) window.localStorage.setItem(sessionHint, '1')
    else window.localStorage.removeItem(sessionHint)
  } catch {
    // 写入提示失败不能把已经完成的登录、退出或资料修改变成表单错误。
  }
}

export function useAccountSession(resetUi: () => void): AccountSession & {
  expiredId: string | null
  expire: () => void
} {
  const [user, setUser] = useState<Profile | null>(null)
  const [expiredId, setExpiredId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [revision, setRevision] = useState(0)
  const generation = useRef(0)
  const channel = useRef<BroadcastChannel | null>(null)

  // 登录失效仅保留批次归属，供同一账号重新登录后恢复。主动退出会清空归属。
  const userId = user?.id
  const expire = useCallback(() => {
    if (!userId || generation.current !== revision) return
    rememberSession(false)
    setExpiredId(userId)
    setUser(null)
    resetUi()
  }, [userId, revision, resetUi])

  // 刷新会在下一次渲染才检查恢复标记，先同步递增版本，让这段间隙内返回的
  // 旧结果也能被识别。写请求仍由原调用方释放 busy，避免重复提交。
  const reload = useCallback((): void => {
    generation.current += 1
    setNotice(null)
    resetUi()
    setLoading(true)
    setRevision(generation.current)
  }, [resetUi])

  function isCurrent(): boolean {
    return generation.current === revision
  }

  // Strict Mode 在开发时会立即清理并重新挂载 effect。推迟到当前任务结束后
  // 再检查是否仍有效，避免一次刷新发出两次查询。换号后的旧响应也不能覆盖新状态。
  useEffect(() => {
    let active = true
    const current = () => active && generation.current === revision
    async function load(): Promise<void> {
      if (!current()) return
      try {
        if (!shouldRestore()) {
          setExpiredId(null)
          setUser(null)
          return
        }
        const profile = await auth.me()
        if (!current()) return
        if (!profile) rememberSession(false)
        // 另一标签页可能在本页失效后完成登录。恢复成功后不再沿用失效账号的批次归属。
        if (profile) setExpiredId(null)
        setUser(profile)
      } catch {
        // 403、网络异常或无效响应都不能确认当前身份。隐藏旧资料并直接开放
        // 登录弹窗，不执行退出，也不清除标记，之后刷新页面仍能恢复有效会话。
        if (current()) setUser(null)
      } finally {
        if (current()) setLoading(false)
      }
    }
    queueMicrotask(() => void load())
    return () => {
      active = false
    }
  }, [revision])

  useEffect(() => {
    // 同源标签页共享 Cookie，只广播变化信号，由各页按标记决定是否查询。往返缓存
    // 恢复时可能漏收广播，也要清除旧表单，防止换号后沿用上一账号的输入。
    function restore(event: PageTransitionEvent): void {
      if (event.persisted) reload()
    }
    window.addEventListener('pageshow', restore)
    if ('BroadcastChannel' in window) {
      channel.current = new BroadcastChannel(accountChannel)
      channel.current.onmessage = reload
    }
    return () => {
      window.removeEventListener('pageshow', restore)
      channel.current?.close()
      channel.current = null
    }
  }, [reload])

  useEffect(() => {
    if (!notice) return
    const duration = notice.error
      ? noticeDuration.error
      : noticeDuration.success
    const timer = setTimeout(() => setNotice(null), duration)
    return () => clearTimeout(timer)
  }, [notice])

  function finish(profile: Profile | null, text: string, error = false): void {
    // 跨标签换号时，较早发出的写请求仍可能改变 Cookie。重新确认当前身份，
    // 避免直接把旧回包中的资料或操作提示带到新账号。
    if (!isCurrent()) return reload()
    // 在广播前同步标记，其他标签页收到退出通知即可直接回到访客入口。
    rememberSession(profile !== null)
    setExpiredId(null)
    setUser(profile)
    resetUi()
    setNotice({ text, error })
    channel.current?.postMessage('refresh')
  }

  function onBackgroundError(text: string): void {
    if (isCurrent()) setNotice({ text, error: true })
  }

  async function logout(): Promise<void> {
    if (busy) return
    setBusy(true)
    try {
      await auth.logout()
      finish(null, '已退出登录')
    } catch {
      // 未收到退出确认时保留原账号的退出入口，便于网络恢复后重试。
      onBackgroundError('退出失败，请检查网络后重试。')
    } finally {
      setBusy(false)
    }
  }

  return {
    expiredId,
    expire,
    user,
    loading,
    busy,
    notice,
    setBusy,
    isCurrent,
    finish,
    logout,
    onBackgroundError,
    clearNotice: () => setNotice(null)
  }
}
