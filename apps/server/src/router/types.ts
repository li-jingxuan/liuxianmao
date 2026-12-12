import type { RecognitionDependencies } from '../image-to-lxmscore/types.ts'
import type { LogRequestError } from '../logger-types.ts'
import type { createAuth } from '../auth/service.ts'

export interface RouteDependencies {
  auth?: ReturnType<typeof createAuth>
  checkDatabase: () => void
  isAccepting: () => boolean
  recognition?: RecognitionDependencies
  logRequestError?: LogRequestError
}
