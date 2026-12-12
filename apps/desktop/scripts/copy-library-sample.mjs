import { readFile, writeFile } from 'node:fs/promises'

// 桌面构建只替换内置谱的标题，保留共享 mock 源文件和全部谱面数据。
const sample = JSON.parse(
  await readFile(
    new URL(
      '../../../packages/lxm-editor/example/ideal-score.lxm.json',
      import.meta.url
    ),
    'utf8'
  )
)
sample.score.title = '理想（示例）'
await writeFile(
  new URL('../dist/main/ideal.lxm', import.meta.url),
  JSON.stringify(sample),
  'utf8'
)
