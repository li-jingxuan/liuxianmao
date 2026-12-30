import type { RecognitionDependencies } from '../image-to-lxmscore/types.ts'
import type { LogRequestError } from '../logger-types.ts'
import type { createAuth } from '../auth/service.ts'
import type { AudioRuntime } from '../audio-to-lxmscore/runner.ts'

/** 只在 requireAuth 之后使用。原始 Cookie 仅由请求读取，不能放到可序列化的状态里。 */
export interface AuthenticatedState {
  userId: string
  session: ReturnType<ReturnType<typeof createAuth>['session']>
  recheckAuth: () => void
}

export interface RouteDependencies {
  auth?: ReturnType<typeof createAuth>
  /** 只由显式 --dev 启动的回环服务开启，其他启动方式沿用官网 HTTPS。 */
  localAuth?: boolean
  checkDatabase: () => void
  isAccepting: () => boolean
  recognition?: RecognitionDependencies
  audio?: AudioRuntime
  logRequestError?: LogRequestError
}
