import { copyFileSync, mkdirSync, rmSync } from 'node:fs'
import {
  readChordManifest,
  verifyChordCatalog
} from '../dist/image-to-lxmscore/score/chord-catalog.js'

// tsc 增量构建会保留旧版本文件，先清空仅由本脚本生成的目录，避免旧件混进发布包。
const source = new URL('../../website/public/assets/chords/', import.meta.url)
const target = new URL('../dist/assets/chords/', import.meta.url)
const { catalogUrl } = readChordManifest(source)
rmSync(target, { recursive: true, force: true })
mkdirSync(target, { recursive: true })
for (const name of ['manifest.json', catalogUrl])
  copyFileSync(new URL(name, source), new URL(name, target))

// 从编译模块自己的路径重新读取，防止复制目标与服务实际使用的目录不一致。
verifyChordCatalog()
