// 在完整仓库里用 Node 24 执行。三个目标文件保留静态值，官网镜像与 Nginx 无需
// 复制服务端代码。--check 只报告漂移，缺少目标或出现歧义时拒绝写入任何文件。
import { readFile, writeFile } from 'node:fs/promises'
import {
  recognitionProxyTimeoutMs,
  recognitionSilenceTimeoutMs
} from '../apps/server/src/image-to-lxmscore/constants.ts'

const args = process.argv.slice(2)
if (args.length && (args.length !== 1 || args[0] !== '--check'))
  throw new Error('用法：node scripts/sync-recognition-timeouts.mjs [--check]')
const check = args.includes('--check')

function milliseconds(value) {
  if (!Number.isSafeInteger(value) || value <= 0)
    throw new Error('识谱超时必须为正整数毫秒。')
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '_')
}

if (recognitionProxyTimeoutMs % 1000 !== 0)
  throw new Error('代理超时必须能精确转换为整秒。')

const targets = [
  {
    path: 'apps/website/lib/score-recognition/constants.ts',
    pattern: /^(export const recognitionSilenceTimeoutMs = )[\d_]+$/gm,
    value: milliseconds(recognitionSilenceTimeoutMs)
  },
  {
    path: 'apps/website/next.config.ts',
    pattern: /^(\s*proxyTimeout: )[\d_]+(?=,?$)/gm,
    value: milliseconds(recognitionProxyTimeoutMs)
  },
  {
    path: 'deploy/aliyun-v2/nginx.conf',
    // 只允许精确匹配上传路径的 location，避免误改查额、取件或其他代理。
    pattern:
      /^(\s*location = \/api\/score-recognition \{[^{}]*?^\s*proxy_read_timeout )\d+s(?=;)/gm,
    value: `${recognitionProxyTimeoutMs / 1000}s`
  },
  {
    path: 'deploy/aliyun-v2/nginx.conf',
    pattern:
      /^(\s*location \^~ \/api\/audio-recognition\/jobs \{[^{}]*?^\s*proxy_read_timeout )\d+s(?=;)/gm,
    value: `${recognitionProxyTimeoutMs / 1000}s`
  }
]

const changes = []
for (const { path, pattern, value } of targets) {
  const url = new URL(`../${path}`, import.meta.url)
  // 图片与音频位于同一配置文件。叠加两处更新，避免后一次写入覆盖前一次。
  const pending = changes.find((change) => change.path === path)
  const source = pending?.updated ?? (await readFile(url, 'utf8'))
  if (Array.from(source.matchAll(pattern)).length !== 1)
    throw new Error(`无法唯一定位识谱超时配置：${path}`)
  const updated = source.replace(pattern, (_, prefix) => prefix + value)
  if (pending) pending.updated = updated
  else if (updated !== source) changes.push({ path, url, updated, value })
}
for (const { path, url, updated, value } of changes) {
  if (check) {
    console.error(`${path} 的识谱超时应为 ${value}`)
    process.exitCode = 1
  } else {
    await writeFile(url, updated)
    console.log(`已同步 ${path}`)
  }
}
