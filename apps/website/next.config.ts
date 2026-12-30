import type { NextConfig } from 'next'
import path from 'node:path'

const WORKSPACE_ROOT = path.resolve(process.cwd(), '../..')

// Next.js 配置集中在这里，显式声明 monorepo 根目录避免上层 lockfile 干扰。
const nextConfig: NextConfig = {
  allowedDevOrigins: ['127.0.0.1'],
  output: 'standalone',
  outputFileTracingRoot: WORKSPACE_ROOT,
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
  const audio = '/api/audio-recognition/jobs'
  // 仅转发约定的三条路径；任务按 Cookie 归属，单条读取和删除由服务端再次鉴权。
  const audioId = `${audio}/:id([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})`
  const target = `${server}${recognition}`
  nextConfig.rewrites = async () => [
    { source: auth, destination: `${server}${auth}` },
    { source: audio, destination: `${server}${audio}` },
    { source: audioId, destination: `${server}${audio}/:id` },
    {
      source: `${audioId}/events`,
      destination: `${server}${audio}/:id/events`
    },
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
    incomingRequests: {
      ignore: [
        /^\/api\/score-recognition\/files\//,
        /^\/api\/audio-recognition\//
      ]
    }
  }
}

export default nextConfig
