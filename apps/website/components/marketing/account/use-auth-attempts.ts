// @env browser
import { useCallback, useState } from 'react'
import { updateAttempts } from './auth-attempts'
import type { AttemptEvent, Attempts, AuthAttempts } from './types'

/** 状态随导航存活。关闭弹窗只销毁输入草稿，重开时仍能使用原请求编号，
 * 换号或重新确认会话才整体清空。验证码明文和密码都不进入这份状态。 */
export function useAuthAttempts(): AuthAttempts {
  const [byKey, setAttempts] = useState<Attempts>({})
  const reset = useCallback((): void => setAttempts({}), [])

  function record(key: string, event: AttemptEvent, now: number): void {
    setAttempts((previous) => updateAttempts(previous, key, event, now))
  }

  return { byKey, record, reset }
}
