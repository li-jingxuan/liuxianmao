import type { NextConfig } from 'next'
import path from 'node:path'

const WORKSPACE_ROOT = path.resolve(process.cwd(), '../..')

// Next.js 配置集中在这里，显式声明 monorepo 根目录避免上层 lockfile 干扰。
const nextConfig: NextConfig = {
  allowedDevOrigins: ['127.0.0.1'],
  output: 'standalone',
  outputFileTracingRoot: WORKSPACE_ROOT,
  // 仅由授权路由读取的评审素材需要跟随 standalone 产物，以便在运行时选择展示。
  outputFileTracingIncludes: {
    '/previews/ideal/*': ['./assets/marketing/ideal/*']
  },
  transpilePackages: ['@liuxianmao/lxm-editor', '@liuxianmao/lxm-editor-react'],
  turbopack: {
    root: WORKSPACE_ROOT
  }
}

// 本地页面通过同源路径调用认证、识谱查额、上传和取件。只允许调整 Koa 的回环端口，
// 不从请求中读取代理目标。生产环境沿用官网 Nginx，不打包开发代理。
if (process.env.NODE_ENV === 'development') {
  const port = process.env.LXM_DEV_SERVER_PORT ?? '3100'
  if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535)
    throw new Error('LXM_DEV_SERVER_PORT 必须是 1 至 65535 的整数。')
  const server = `http://127.0.0.1:${port}`
  const auth = '/api/auth/:path*'
  const recognition = '/api/score-recognition'
  const target = `${server}${recognition}`
  nextConfig.rewrites = async () => [
    { source: auth, destination: `${server}${auth}` },
    { source: recognition, destination: target },
    { source: `${recognition}/quota`, destination: `${target}/quota` },
    {
      source: `${recognition}/files/:id([0-9a-f]{32}).lxm`,
      destination: `${target}/files/:id.lxm`
    }
  ]
  // 覆盖含 multipart 边界的整批上限。代理为识谱终态事件预留传输时间，
  // 超时值由 scripts/sync-recognition-timeouts.mjs 同步，业务截止时间由服务端控制。
  nextConfig.experimental = {
    proxyClientMaxBodySize: 52 * 1024 * 1024,
    proxyTimeout: 3_660_000
  }
  // 地址中的随机编号就是取件凭证，开发访问日志也跳过该路径。
  nextConfig.logging = {
    incomingRequests: { ignore: [/^\/api\/score-recognition\/files\//] }
  }
}

export default nextConfig
