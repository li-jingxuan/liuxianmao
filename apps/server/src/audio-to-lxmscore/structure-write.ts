import {
  decodeScoreFile,
  serializeScoreFile,
  type AudioBinding,
  type AudioIssue,
  type ILXMDocument
} from '@liuxianmao/lxm-editor'
import type { TabGrid } from './tab-grid.ts'
import type { StructureBar } from './structure-evidence.ts'
import { projectStructure, type StructurePattern } from './structure-route.ts'
import { verifyWrittenStructure } from './structure-verify.ts'
import type { StructuredScore } from './structure.ts'

type Candidate = StructurePattern & { changes: string[] }

const labels = {
  measure: '小节重复',
  repeat: '反复线',
  endings: '反复房子',
  dsAlFine: 'D.S. al Fine',
  dcAlFine: 'D.C. al Fine',
  dsAlCoda: 'D.S. al Coda',
  dcAlCoda: 'D.C. al Coda'
}

/** 共享段必须逐节一致。乐句检索的一格容差只供人工对听，不能用于自动写入。 */
function writable(p: Candidate, bars: StructureBar[], document: ILXMDocument) {
  if (p.changes.length) return false
  const track = document.score.tracks[0]
  const copies = p.third === undefined ? [p.second] : [p.second, p.third]
  for (const start of copies) {
    for (let k = 0; k < p.length; k++) {
      const next = track.measures[start + k]
      const source = track.measures[p.first + k]
      // 不删掉与首次到访不一致的段落标注。同名段落也须逐节比较实录指纹。
      if (next.sectionLabel && next.sectionLabel !== source.sectionLabel)
        return false
      if (bars[start + k].role !== bars[p.first + k].role) return false
    }
  }
  return true
}

/** 仅完全一致的主体可共享；先验证原音证据，再尝试书写及回读。未通过时
 * 保留原文件和所有绑定，校对提示沿用候选 ID，取件复算时不会重复追加。 */
export function writeStructure(
  document: ILXMDocument,
  grid: TabGrid,
  bindings: AudioBinding[],
  issues: AudioIssue[],
  bars: StructureBar[],
  candidates: Candidate[]
): StructuredScore | undefined {
  if (!candidates.length) return
  const eligible = candidates.filter((p) => writable(p, bars, document))
  // 自动编配不推断回跳与其他反复嵌套的先后次序；若有冲突，优先可独立
  // 验证的局部记号。每次最多投影一个带明确出口的跨段跳转。
  const local = eligible.filter(
    (p) => p.kind === 'repeat' || p.kind === 'measure' || p.kind === 'endings'
  )
  const chosen = eligible.length === 1 ? eligible : local
  const [track] = document.score.tracks
  const failures = new Map<Candidate, string>()
  function attempt(patterns: Candidate[]): StructuredScore | undefined {
    if (!patterns.length) return
    function rejected(reason: string) {
      for (const pattern of patterns) failures.set(pattern, reason)
      return undefined
    }
    const projected = projectStructure(track, patterns)
    const file = serializeScoreFile({
      ...document,
      score: { ...document.score, tracks: [projected.track] }
    })
    if (!file.ok) return rejected('记号、引用或版面未通过文件校验')
    const decoded = decodeScoreFile(new TextEncoder().encode(file.text))
    if (!decoded.ok) return rejected('带记号的文件无法重新解码')
    const checked = verifyWrittenStructure(
      document,
      decoded.document,
      projected.expected,
      grid,
      bindings
    )
    if (!checked) return rejected('展开后的演奏、唱词或来源绑定未能逐遍对应')
    return { document: decoded.document, baseLxmText: file.text, ...checked }
  }
  // 全部候选只共用一次完整序列化与回读。组合失败时最多再试一次不删节的
  // 小节重复，避免长谱上为每个子集反复构建布局。
  let accepted = chosen
  let result = attempt(chosen)
  if (!result && chosen.some((p) => p.kind !== 'measure')) {
    accepted = chosen.filter((p) => p.kind === 'measure')
    result = attempt(accepted)
  }
  for (const p of candidates) {
    const id = `tab-structure-${p.kind}-${p.second + 1}`
    const index = issues.findIndex((q) => q.id === id)
    const at = p.second + 1
    const last =
      (p.third ?? p.second) +
      (p.kind === 'endings' ? p.second - p.first : p.length)
    const original = issues[index]
    const range = (start: number, end: number) =>
      start === end ? `${start}` : `${start}–${end}`
    const copies = [range(at, p.second + p.length)]
    if (p.third !== undefined)
      copies.push(range(p.third + 1, p.third + p.length))
    const where = `录音第 ${range(p.first + 1, p.first + p.length)} 与 ${copies.join('、')} 小节`
    const change = p.changes.length
      ? `各遍次的${p.changes.join('、')}有差异`
      : (failures.get(p) ?? '段落或路线存在冲突')
    // 二次编谱可能带入上次的成功提示。按当前核验结果覆盖，不读旧提示
    // 决定是否落谱；若改词等导致回退，也不能残留“已自动写入”。
    const reason =
      result && accepted.includes(p)
        ? `${where}演奏一致，已自动写入${labels[p.kind]}，展开与逐遍绑定已核对。记号为编配建议。`
        : `${where}为${labels[p.kind]}候选，${change}，保留逐遍顺序。`
    const updated: AudioIssue = {
      id,
      reason,
      kind: 'layer',
      startFrame: grid.bars[p.second].frame,
      endFrame: grid.bars[last - 1].endFrame
    }
    if (original) issues[index] = updated
    else issues.push(updated)
  }
  return result
}
