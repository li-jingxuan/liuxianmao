import type { Middleware } from 'koa'
import type { LogWriter } from './logger-types.ts'
import type { RouteDependencies } from './router/types.ts'
import type { RecognitionDependencies } from './image-to-lxmscore/types.ts'

export interface AppOptions extends Omit<RouteDependencies, 'recognition'> {
  recognition?: Omit<RecognitionDependencies, 'modelQueue'>
  trustedProxy?: string
  logger?: LogWriter
  devRequestLogger?: Middleware
}
