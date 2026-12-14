// @env node
import { readFileSync } from 'node:fs'
import { isIP } from 'node:net'
import type Router from '@koa/router'
import type { Context } from 'koa'
import { AuthError } from './service.ts'
import { allowsOrigin, isLocalRequest } from '../cors.ts'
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

export function registerAuthRoutes(
  router: Router,
  { auth, isAccepting, localAuth = false }: RouteDependencies
) {
  if (!auth) return
  // 开发时 HTTP 无法使用生产的 __Secure- Cookie。独立名称只供回环服务使用，
  // 登录写入、读取身份和退出清理必须始终选择同一套 Cookie 属性。
  const cookie = localAuth ? 'lxm-dev' : '__Secure-lxm'
  const flags = {
    path: '/api/auth',
    httpOnly: true,
    secure: !localAuth,
    sameSite: 'lax',
    signed: false,
    overwrite: true
  } as const
  const token = (ctx: Context) =>
    ctx.cookies.get(cookie, { signed: false }) ?? ''
  router.use('/api/auth', async (ctx, next) => {
    ctx.set('Cache-Control', 'no-store')
    try {
      if (!isAccepting()) throw new AuthError(503, '服务正在停止')
      // 预检通过后，实际写请求仍需检查来源。无 Origin 的非浏览器客户端须同时没有浏览器来源标记。
      const origin = ctx.get('Origin')
      if (
        !(localAuth ? isLocalRequest(ctx) : ctx.secure) ||
        !isIP(ctx.ip) ||
        (ctx.method === 'POST' &&
          (origin || ctx.get('Sec-Fetch-Site') || ctx.get('Referer')) &&
          !allowsOrigin(ctx, localAuth))
      )
        throw new AuthError(403, '请求来源无效')
      await next()
    } catch (error) {
      if (!(error instanceof AuthError)) throw error
      ctx.status = error.status
      ctx.body = { error: error.message, resendAfter: error.resendAfter }
    }
  })
  router.post('/api/auth/send-code', async (ctx) => {
    ctx.body = await auth.send(await json(ctx), ctx.ip)
    ctx.status = 201
  })
  router.post('/api/auth/login', async (ctx) => {
    const result = await auth.login(await json(ctx), ctx.ip)
    ctx.cookies.set(cookie, result.token, {
      ...flags,
      expires: new Date(result.expiresAt)
    })
    ctx.body = result.user
  })
  router.get('/api/auth/me', (ctx) => {
    ctx.body = auth.me(token(ctx))
  })
  // 保持首次设密的错误顺序，未登录先返回 401。读取请求体可能跨过退出或过期
  // 时刻，服务层仍需根据同一个 Cookie 重新鉴权，不能直接复用这里的用户信息。
  const sessionBody = async (ctx: Context) => {
    const session = token(ctx)
    auth.me(session)
    return { session, body: await json(ctx) }
  }
  router.post('/api/auth/set-username', async (ctx) => {
    const { session, body } = await sessionBody(ctx)
    ctx.body = auth.setUsername(session, body.username, ctx.ip)
  })
  router.post('/api/auth/set-password', async (ctx) => {
    const { session, body } = await sessionBody(ctx)
    ctx.body = await auth.setPassword(session, body.password)
  })
  router.post('/api/auth/change-password', async (ctx) => {
    const { session, body } = await sessionBody(ctx)
    ctx.body = await auth.changePassword(session, body, ctx.ip)
  })
  router.post('/api/auth/logout', (ctx) => {
    auth.logout(token(ctx))
    ctx.cookies.set(cookie, null, flags)
    ctx.status = 204
  })
}
