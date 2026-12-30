// @env node
import { isIP } from 'node:net'
import type { Context, Middleware } from 'koa'
import { allowsOrigin, isLocalRequest } from '../cors.ts'
import { HttpError } from '../middleware.ts'
import type { AuthenticatedState, RouteDependencies } from '../router/types.ts'
import { AuthError } from './service.ts'

// HTTP 回环开发和官网 HTTPS 的会话互不通用，两个 Cookie 路径共用同一组安全属性。
const cookieName = (local: boolean) => (local ? 'lxm-dev' : '__Secure-lxm')

export function sessionToken(ctx: Context, local: boolean) {
  return ctx.cookies.get(cookieName(local), { signed: false }) ?? ''
}

export function writeSessionCookie(
  ctx: Context,
  local: boolean,
  session?: { token: string; expiresAt: number }
) {
  const name = cookieName(local)
  // cookies 的 overwrite 只按名称去重。保留两条 Set-Cookie，让浏览器按路径分别处理。
  const flags = {
    httpOnly: true,
    secure: !local,
    sameSite: 'lax',
    signed: false,
    overwrite: false
  } as const
  ctx.cookies.set(name, session?.token ?? null, {
    ...flags,
    path: '/api',
    expires: session && new Date(session.expiresAt)
  })
  ctx.cookies.set(name, null, { ...flags, path: '/api/auth' })
}

/** 公开账号操作也要检查来源。浏览器同源 GET 通常不带 Origin，写操作则沿用
 * 原规则，仅允许无浏览器来源标记的客户端省略 Origin。预检已由 CORS 单独处理。 */
export function checkAuthRequest(
  ctx: Context,
  { isAccepting, localAuth = false }: RouteDependencies
) {
  ctx.set('Cache-Control', 'no-store')
  if (!isAccepting())
    throw new HttpError(503, 'SERVER_STOPPING', '服务正在停止')
  const site = ctx.get('Sec-Fetch-Site')
  const checkOrigin =
    ctx.get('Origin') ||
    site === 'cross-site' ||
    (['POST', 'DELETE'].includes(ctx.method) && (site || ctx.get('Referer')))
  if (
    !(localAuth ? isLocalRequest(ctx) : ctx.secure) ||
    !isIP(ctx.ip) ||
    (checkOrigin && !allowsOrigin(ctx, localAuth))
  )
    throw new HttpError(403, 'INVALID_ORIGIN', '请求来源无效')
}

/**
 * 仅挂到需要登录的路由，在读取上传流或 JSON 前验证会话。账号和识谱共用同一套 HttpError。
 * 会话缺失或过期返回 401 和 AUTH_REQUIRED。暂时无法验证身份时返回 503 和 AUTH_UNAVAILABLE，
 * 让官网保留会话恢复机会。两者都由公共中间件把字符串原因放入 data.errorCode。
 */
export function requireAuth(
  options: RouteDependencies
): Middleware<AuthenticatedState> {
  const { auth, localAuth = false } = options
  return (ctx, next) => {
    checkAuthRequest(ctx, options)
    const token = sessionToken(ctx, localAuth)
    const unauthorized = () => new HttpError(401, 'AUTH_REQUIRED', '请先登录')
    function authenticate() {
      if (!auth || !token) throw unauthorized()
      let session: AuthenticatedState['session']
      try {
        session = auth.session(token)
      } catch (error) {
        if (error instanceof AuthError && error.status === 401)
          throw unauthorized()
        // 复查也可能在识谱的预占事务中执行。无法读取身份时明确阻止受理，
        // 让客户端稍后重试，避免把数据库暂时不可用误报为需要重新登录。
        throw new HttpError(503, 'AUTH_UNAVAILABLE', '登录状态暂时无法验证')
      }
      if (!session?.user?.id || typeof session.user.id !== 'string')
        throw unauthorized()
      return session
    }
    const session = authenticate()
    const userId = session.user.id
    ctx.state.session = session
    ctx.state.userId = userId
    // 上传可能跨过退出、改密撤销或会话到期。预占前同步复核同一个令牌和账号，
    // 不能根据请求体、请求头或后来变化的 ctx.state.userId 认定身份。
    ctx.state.recheckAuth = () => {
      if (authenticate().user.id !== userId) throw unauthorized()
    }
    return next()
  }
}
