import Router from '@koa/router'
import { registerAuthRoutes } from '../auth/routes.ts'
import { registerRecognitionRoutes } from '../image-to-lxmscore/routes.ts'
import {
  HttpError,
  logRequestError as defaultLogRequestError
} from '../middleware.ts'
import type { RouteDependencies } from './types.ts'

/** 存活、就绪和业务路由共用同一个路由器，统一处理请求方法和错误响应。 */
export function createRouter(options: RouteDependencies): Router {
  const {
    checkDatabase,
    isAccepting,
    logRequestError = defaultLogRequestError
  } = options
  const router = new Router()

  // 存活探针只验证进程能否提供 HTTP 响应。禁用缓存，监控每次都读取当前进程的状态。
  router.get('/healthz', (ctx) => {
    ctx.set('Cache-Control', 'no-store')
    ctx.body = { status: 'ok' }
  })

  router.get('/readyz', (ctx) => {
    ctx.set('Cache-Control', 'no-store')
    // 停机时不再查询数据库。查询失败只撤销就绪，保留存活探针供部署侧区分故障。
    if (isAccepting()) {
      try {
        checkDatabase()
        ctx.body = { status: 'ready' }
        return
      } catch (error) {
        logRequestError(error, ctx)
      }
    }
    ctx.status = 503
    ctx.body = { status: 'unavailable' }
  })

  // 联调接口验证路由和中间件，无需初始化数据。停机期间拒绝从现有连接收到的新增调用。
  router.get('/api/test', (ctx) => {
    if (!isAccepting()) {
      throw new HttpError(503, 'SERVER_STOPPING', '服务正在停止。')
    }
    ctx.body = { message: 'ok' }
  })

  registerAuthRoutes(router, options)
  registerRecognitionRoutes(router, options)
  return router
}
