// @env browser
import type {
  RecognitionAccessState,
  ScoreRecognition
} from '@liuxianmao/lxm-editor-react'
import { createStore } from 'zustand/vanilla'
import { webRecognition } from './api'
import { readFingerprint } from './fingerprint'
import { RecognitionError } from './protocol'

/** 一个工作区内的一个账号独占这份状态。身份和余额变化不需要重建编辑器或上传中的批次。 */
export function createWorkspaceRecognition(owner: string | null) {
  const store = createStore<RecognitionAccessState>(() => ({
    phase: 'loading'
  }))
  let fingerprint: string | undefined
  let current: AbortController | undefined
  let resetTimer: ReturnType<typeof setTimeout> | undefined
  let expire: (() => void) | undefined
  let openLogin: (() => void) | undefined
  let started = false

  function stop() {
    clearTimeout(resetTimer)
    current?.abort()
    current = undefined
    expire = undefined
    openLogin = undefined
  }

  function handleRefusal(error: unknown) {
    if (!(error instanceof RecognitionError)) return false
    if (error.code === 'SESSION_EXPIRED') {
      store.setState({ phase: 'expired' }, true)
      expire?.()
      return true
    }
    if (error.code === 'FINGERPRINT_REQUIRED') {
      fingerprint = undefined
      store.setState({ phase: 'blocked' }, true)
      return true
    }
    return false
  }

  async function refresh() {
    if (!expire || current) return
    started = true
    clearTimeout(resetTimer)
    current = new AbortController()
    const { signal } = current
    store.setState({ phase: 'checking' })
    try {
      // 动态加载不能取消，完成后先检查批次归属，避免退出后再用新 Cookie 发起旧查询。
      const id = fingerprint ?? (await readFingerprint())
      if (signal.aborted) return
      fingerprint = id
      const quota = await webRecognition.quota(
        id,
        AbortSignal.any([signal, AbortSignal.timeout(10000)])
      )
      if (signal.aborted) return
      store.setState({ phase: 'ready', quota }, true)
      const delay = Date.parse(quota.resetAt) - Date.now()
      // 客户端时间可能不准。避免已过去的日期触发零间隔循环。
      if (delay > 0 && delay <= 86_400_000)
        resetTimer = setTimeout(refresh, delay + 100)
    } catch (error) {
      if (!signal.aborted && !handleRefusal(error))
        store.setState({ phase: fingerprint ? 'error' : 'blocked' }, true)
    } finally {
      if (current?.signal === signal) current = undefined
    }
  }

  function start() {
    if (expire) void refresh()
    else openLogin?.()
  }

  const host: ScoreRecognition = {
    access: {
      getState: store.getState,
      subscribe: store.subscribe,
      start,
      refresh
    },
    async recognize(files, progress, signal) {
      const { phase, quota } = store.getState()
      if (
        !expire ||
        !fingerprint ||
        phase !== 'ready' ||
        !quota ||
        files.length > quota.remaining
      )
        throw new RecognitionError(
          'QUOTA_INSUFFICIENT',
          '请刷新可用额度后重试。'
        )
      let refused = false
      try {
        return await webRecognition.recognize(
          fingerprint,
          files,
          progress,
          signal
        )
      } catch (error) {
        signal.throwIfAborted()
        refused = handleRefusal(error)
        // 收到明确的 failed 才能断言没有扣额。代理超时或坏流可能发生在成品发布之后。
        if (
          error instanceof RecognitionError &&
          /^(NETWORK_ERROR|INCOMPLETE_RESPONSE|INVALID_RESPONSE|HTTP_5\d\d)$/.test(
            error.code
          )
        )
          throw new RecognitionError(
            'RESULT_UNKNOWN',
            '未收到最终结果。若已生成曲谱，重新转换成功会再次扣减。'
          )
        throw error
      } finally {
        if (!refused) {
          // 丢弃上传期间跨日触发的查询，只有提交结束后的快照包含最新结算。
          current?.abort()
          current = undefined
          void refresh()
        }
      }
    },
    retrieve: webRecognition.retrieve,
    save: webRecognition.save
  }

  function sync({
    loading,
    login,
    onExpire,
    fromLogin
  }: {
    loading: boolean
    login: () => void
    onExpire?: () => void
    fromLogin: boolean
  }) {
    stop()
    if (loading) store.setState({ phase: 'loading' }, true)
    else if (!onExpire) {
      openLogin = login
      fingerprint = undefined
      store.setState({ phase: owner ? 'expired' : 'guest' }, true)
    } else {
      expire = onExpire
      if (fromLogin || started) void refresh()
      else store.setState({ phase: 'first' }, true)
    }
  }

  return { host, sync, stop }
}
