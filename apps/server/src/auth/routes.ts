// @env node
import { readFileSync } from 'node:fs'
import type Router from '@koa/router'
import type { Context, Middleware } from 'koa'
import { HttpError } from '../middleware.ts'
import {
  checkAuthRequest,
  requireAuth,
  sessionToken,
  writeSessionCookie
} from './middleware.ts'
import { AuthError } from './service.ts'
import type { RouteDependencies } from '../router/types.ts'

// Compose 仅把端口发布到宿主机回环。Linux 网桥从宿主机转入的连接来自默认网关，
// 解析内核小端地址，避免硬编码可能随部署变化的 Docker 子网或信任整个内网。
export function proxyAddress(routes = readFileSync('/proc/net/route', 'utf8')) {
  const gateway = routes
    .split('\n')
    .map((line) => line.trim().split(/\s+/))
    .find((fields) => fields[1] === '00000000')?.[2]
  if (!gateway || !/^([0-9A-F]{8})$/i.test(gateway) || gateway === '00000000')
    throw new Error('容器网关不可用')
  return Array.from(Buffer.from(gateway, 'hex').reverse()).join('.')
}

async function json(ctx: Context) {
  if (!ctx.is('application/json')) throw new AuthError(400, '需要 JSON 请求体')
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of ctx.req) {
    size += chunk.length
    if (size > 8192) throw new AuthError(413, '请求体过大')
    chunks.push(chunk)
  }
  try {
    const data: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (data && typeof data === 'object' && !Array.isArray(data))
      return data as Record<string, unknown>
  } catch {
    /* 不返回解析错误中的原始输入。 */
  }
  throw new AuthError(400, '请求格式错误')
}

export function registerAuthRoutes(router: Router, options: RouteDependencies) {
  const { auth, localAuth = false } = options
  if (!auth) return
  const authenticated = requireAuth(options)
  const publicRequest: Middleware = (ctx, next) => {
    checkAuthRequest(ctx, options)
    return next()
  }
  const token = (ctx: Context) => sessionToken(ctx, localAuth)
  router.use('/api/auth', async (ctx, next) => {
    try {
      await next()
    } catch (error) {
      if (!(error instanceof AuthError || error instanceof HttpError))
        throw error
      ctx.status = error.status
      ctx.body = {
        error: error.message,
        resendAfter: error instanceof AuthError ? error.resendAfter : undefined
      }
    }
  })
  router.post('/api/auth/send-code', publicRequest, async (ctx) => {
    ctx.body = await auth.send(await json(ctx), ctx.ip)
    ctx.status = 201
  })
  router.post('/api/auth/login', publicRequest, async (ctx) => {
    const result = await auth.login(await json(ctx), ctx.ip)
    writeSessionCookie(ctx, localAuth, result)
    ctx.body = result.user
  })
  router.get('/api/auth/me', authenticated, (ctx) => {
    // 浏览器不会回传 Cookie 的路径。验证成功后按原过期时间写入 /api，
    // 即使已迁移也不会续期，旧用户无需重新登录就能使用识谱。
    const { user, expiresAt } = ctx.state.session
    writeSessionCookie(ctx, localAuth, { token: token(ctx), expiresAt })
    ctx.body = user
  })
  // 先验证，再读请求体。服务层在写入前仍以同一 Cookie 复查会话。
  router.post('/api/auth/set-username', authenticated, async (ctx) => {
    ctx.body = auth.setUsername(token(ctx), (await json(ctx)).username, ctx.ip)
  })
  router.post('/api/auth/set-password', authenticated, async (ctx) => {
    ctx.body = await auth.setPassword(token(ctx), (await json(ctx)).password)
  })
  router.post('/api/auth/change-password', authenticated, async (ctx) => {
    ctx.body = await auth.changePassword(token(ctx), await json(ctx), ctx.ip)
  })
  router.post('/api/auth/logout', publicRequest, (ctx) => {
    auth.logout(token(ctx))
    writeSessionCookie(ctx, localAuth)
    ctx.status = 204
  })
}
