// @env node
import { readFileSync } from 'node:fs'
import { parseChordCatalog, type ChordCatalog } from '@liuxianmao/lxm-editor'
import { z } from 'zod'

// node --watch 直接执行源码时可以读取工作区资源。编译后只认服务端自己的副本，
// 即使同机的官网先发布了另一版，也不能改变当前服务使用的候选，更不能回源请求官网。
const directory = new URL(
  import.meta.filename.endsWith('.ts')
    ? '../../../../website/public/assets/chords/'
    : '../../assets/chords/',
  import.meta.url
)
const manifestSchema = z
  .object({
    format: z.literal('lxm-chord-catalog-manifest'),
    formatVersion: z.literal(1),
    dataVersion: z.string().regex(/^\d{4}\.\d{2}\.\d{2}\.\d+$/),
    catalogUrl: z.string()
  })
  .strict()

function readJson(file: URL): unknown {
  return JSON.parse(readFileSync(file, 'utf8'))
}

/** 构建复制和运行读取共用同一条路径约束，只允许清单同目录、与版本一一对应的文件。 */
export function readChordManifest(base: URL) {
  const manifest = manifestSchema.parse(
    readJson(new URL('manifest.json', base))
  )
  if (manifest.catalogUrl !== `./catalog-${manifest.dataVersion}.json`)
    throw new Error('和弦库清单文件名与版本不符')
  return manifest
}

function readCatalog(
  base: URL,
  manifest: ReturnType<typeof readChordManifest>
) {
  const result = parseChordCatalog(
    readJson(new URL(manifest.catalogUrl, base)),
    manifest.dataVersion
  )
  if (!result.ok) throw new Error(result.error)
  return result.catalog
}

/** 打包完成后和部署产物中各独立读盘一次。缺件、内容无效或版本不符均须中断构建。 */
export function verifyChordCatalog(base = directory): ChordCatalog {
  return readCatalog(base, readChordManifest(base))
}

let cached: ChordCatalog | undefined

/** 每次合谱按需查清单，完整库只解析一次。新版本损坏时禁止回退使用旧版本的缓存。 */
export function loadChordCatalog(): ChordCatalog | null {
  try {
    const manifest = readChordManifest(directory)
    if (cached?.dataVersion !== manifest.dataVersion)
      cached = readCatalog(directory, manifest)
    return cached
  } catch {
    // 运行期间资源不可读时仍能交付原图、同曲和常用指法。由合谱在缺图位置给出复核提示。
    return null
  }
}
