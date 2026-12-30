// @env node
import type { Context, Middleware } from 'koa'

const website = 'https://www.liuxianmao.com'
const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
const localHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/

/** 本地调试支持 Next 代理和浏览器直连 Koa。只有 --dev 才允许使用回环 HTTP，
 * 同时核对连接、客户端和目标主机，不能把普通容器的回环代理当作开发环境。 */
export function isLocalRequest(ctx: Context): boolean {
  return (
    loopback.has(ctx.req.socket.remoteAddress ?? '') &&
    loopback.has(ctx.ip) &&
    localHost.test(ctx.host)
  )
}

/** 预检、业务响应与认证写操作共用来源规则。浏览器提交的 Origin 只有协议、
 * 主机和可选端口，精确匹配可避免把其他站点或不透明来源 null 当作官网。 */
export function allowsOrigin(ctx: Context, development: boolean): boolean {
  const origin = ctx.get('Origin')
  if (!development) return ctx.secure && origin === website
  return (
    isLocalRequest(ctx) &&
    /^https?:\/\//.test(origin) &&
    localHost.test(origin.slice(origin.indexOf('//') + 2))
  )
}

/** 账号、识谱和取件都从 /api 进入。带 Cookie 的请求需要明确返回允许的来源，
 * 在路由前写头，确保表单也能读取限频、参数错误和发码通道未配置等响应。 */
export function apiCors(development = false): Middleware {
  return async (ctx, next) => {
    if (!ctx.path.startsWith('/api/')) return next()
    ctx.vary('Origin')
    if (!allowsOrigin(ctx, development)) return next()
    ctx.set('Access-Control-Allow-Origin', ctx.get('Origin'))
    ctx.set('Access-Control-Allow-Credentials', 'true')
    ctx.set('Access-Control-Expose-Headers', 'X-Request-Id')
    // 只有浏览器的预检在此结束。普通 OPTIONS 仍交给 router.allowedMethods()。
    if (ctx.method === 'OPTIONS' && ctx.get('Access-Control-Request-Method')) {
      ctx.set(
        'Access-Control-Allow-Methods',
        ctx.path.startsWith('/api/audio-recognition/jobs/')
          ? 'GET, POST, DELETE'
          : 'GET, POST'
      )
      ctx.set(
        'Access-Control-Allow-Headers',
        'Content-Type, Accept, X-Recognition-Fingerprint'
      )
      ctx.status = 204
      return
    }
    await next()
  }
}
