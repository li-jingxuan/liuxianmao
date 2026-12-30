import {
  A4_CONTENT_WIDTH,
  buildLayout,
  buildScoreScene,
  serializeScoreFile,
  type ExportResult,
  type ILXMDocument,
  type ILXMLayout
} from '@liuxianmao/lxm-editor'

/** 与文件导入的紧凑 A4 投影口径一致。这里是编配的软目标，给用户改音、改词、
 * 增加少量技巧预留约 2500 个节点；硬限制与最终可保存性仍由编辑器自行判定。
 * 布局是可信的本地派生对象。共享引用按每条路径计算，达到目标即停止遍历。 */
function fitsEditing(value: unknown) {
  let left = 197_500
  function visit(v: unknown): boolean {
    if (--left < 0) return false
    if (!v || typeof v !== 'object') return true
    return (Array.isArray(v) ? v : Object.values(v)).every(visit)
  }
  return visit(value)
}

const project = (document: ILXMDocument) =>
  buildLayout(document, {
    x: 0,
    y: 0,
    systemWidth: A4_CONTENT_WIDTH,
    density: 'compact'
  })

/** 先选起行和段落入口的指型，再按实际演奏顺序找不同的和弦。只改变 display，
 * 所有名称模式仍保有原指型快照，X 与无品位扫弦能在没有外部和弦库时播放。 */
function selectRows(
  document: ILXMDocument,
  layout: ILXMLayout,
  limit: number,
  bonus: boolean
) {
  const measures = new Map(
    document.score.tracks[0].measures.map((m) => [m.id, m])
  )
  let changed = false
  for (const system of layout.systems) {
    const row = system.measures.map((m) => measures.get(m.id)!)
    const entries = row
      .flatMap((m) => m.chordSymbols)
      .filter((c) => c.chord.diagram)
    if (!entries.length) continue
    const capacity = limit + (bonus && row[0].sectionLabel ? 1 : 0)
    const heads = row.flatMap((m) =>
      m.sectionLabel
        ? m.chordSymbols.filter((c) => c.chord.diagram).slice(0, 1)
        : []
    )
    const chosen = new Map<string, string>()
    for (const c of [entries[0], ...heads, ...entries]) {
      if (chosen.size >= capacity) break
      if (!chosen.has(c.chord.name)) chosen.set(c.chord.name, c.id)
    }
    for (const c of entries) {
      const display =
        chosen.get(c.chord.name) === c.id ? 'nameAndDiagram' : 'name'
      if (display !== c.display) changed = true
      c.display = display
    }
  }
  return changed
}

/** 和弦图可能改变断行。只在前后两轮行分配一致时接受该档；每档最多五次
 * 重排，若临界宽度反复摆动则回收一档，防止尾部小节换行后指型挤到上一行。
 * 对于仍超出编辑预算的排法，逐档回收可选图，不移除音符、歌词或指型。 */
export function balanceTabCharts(
  document: ILXMDocument,
  original?: ExportResult
): ExportResult {
  if (
    original &&
    !original.ok &&
    !original.errors.some((e) => e.includes('曲谱布局无效：曲谱结构超过'))
  )
    return original
  let layout = project(document)
  const fits = () => fitsEditing(layout) && fitsEditing(buildScoreScene(layout))
  // 线性谱在预算内直接保留原显示。新版折叠后小节位置改变，若已启用稀疏
  // 指型模式，调用处不传 original，强制按实际书写行重新分配一次。
  if (original?.ok && fits()) return original
  for (const [limit, bonus] of [
    [3, true],
    [3, false],
    [2, false],
    [1, false]
  ] as const) {
    for (let i = 0; i < 5; i++) {
      if (!selectRows(document, layout, limit, bonus)) {
        if (fits()) return serializeScoreFile(document)
        break
      }
      layout = project(document)
    }
  }
  selectRows(document, layout, 0, false)
  return serializeScoreFile(document)
}
