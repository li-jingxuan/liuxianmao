import type { Middleware } from 'koa'
import type { LogWriter } from './logger-types.ts'
import type { RouteDependencies } from './router/types.ts'

export interface AppOptions extends RouteDependencies {
  trustedProxy?: string
  logger?: LogWriter
  devRequestLogger?: Middleware
}
