import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { AudioSession } from './session'
import type { AudioTransport } from './api'
export type { AudioSession, AudioTransport }

/** 账号变化直接换实例，旧任务的迟到响应不会经过新账号的订阅。登录回调变化不重建任务。 */
export function useAudioSession(
  userId?: string,
  expire?: () => void,
  request?: AudioTransport
) {
  const session = useMemo(
    () => new AudioSession(userId, undefined, request),
    [userId, request]
  )
  // 提交渲染后再绑定登录处理器，且先于下方 start。回调变化不销毁订阅、上传或校对草稿。
  useEffect(() => {
    session.setExpireHandler(expire)
  }, [session, expire])
  const state = useSyncExternalStore(
    session.subscribe,
    session.snapshot,
    session.snapshot
  )
  useEffect(() => {
    if (!userId) return
    const visibility = () => session.visibility(document.hidden)
    const online = () => session.retry()
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') session.stop()
    }
    const leave = (event: BeforeUnloadEvent) => {
      const current = session.snapshot()
      if (
        current.status === 'uploading' ||
        current.draft ||
        current.candidate ||
        current.confirmed.length
      ) {
        event.preventDefault()
        event.returnValue = true
      }
    }
    session.start()
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('online', online)
    window.addEventListener('keydown', escape)
    window.addEventListener('beforeunload', leave)
    return () => {
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('online', online)
      window.removeEventListener('keydown', escape)
      window.removeEventListener('beforeunload', leave)
      session.dispose()
    }
  }, [session, userId])
  return { state, session }
}
