import {
  CHORD_PRESETS,
  GUITAR_STRING_COUNT,
  STANDARD_GUITAR_TUNING,
  cloneChordDiagram,
  parseChordCatalogName,
  usesChordVoicingForTraversal,
  type ChordCatalog,
  type ILXMChordDiagram,
  type ILXMChordSymbol
} from '@liuxianmao/lxm-editor'
import type { RecognizedDiagram } from '../model/diagram.ts'
import { loadChordCatalog } from './chord-catalog.ts'
import { diagramKey, resolveDiagram } from './chord-diagram.ts'
import type { ScoreContext, SourceMeasure } from './context.ts'

interface Position {
  entry: SourceMeasure
  beatNumber: number
}

// 单弦表示明确弹奏的 TAB x；多弦表示纯箭头，区间内至少一根弦发声即可。
interface StringUse extends Position {
  minString: number
  maxString: number
}
interface Occurrence extends Position {
  symbol: ILXMChordSymbol
  // undefined 是谱上仅有名称，null 是有引用但图号不可信，后者不能丢弃证据直接猜图。
  image: RecognizedDiagram | null | undefined
  uses: StringUse[]
}

/** 页内编号不能跨页复用。重复编号即使只有一处引用也不能靠字典覆盖顺序决定取哪张图。 */
function pageImages(entry: SourceMeasure) {
  const images = new Map<number, RecognizedDiagram | null>()
  for (const image of entry.page.diagrams ?? []) {
    const { id } = image
    images.set(
      id,
      Number.isSafeInteger(id) && id > 0 && !images.has(id) ? image : null
    )
  }
  return images
}

/**
 * 按书写顺序扫描一次。和弦从它所在的拍生效，后一处同名标记也可能换把位，必须另开范围。
 * 换行、换页和补在末尾的休止都不清空当前指法。此时已合并重复音，尚未给琶音补 x，
 * 因而可以准确区分指法必须覆盖的弦和纯箭头只需部分发声的弦区。
 */
function collectOccurrences(context: ScoreContext): Occurrence[] {
  const result: Occurrence[] = []
  let active: Occurrence | undefined
  const pages = new Map<
    number,
    {
      entry: SourceMeasure
      images: ReturnType<typeof pageImages>
      used: Set<number>
    }
  >()
  for (const entry of context.measures) {
    const { measure, source, pageNumber } = entry
    let page = pages.get(pageNumber)
    if (!page) {
      page = { entry, images: pageImages(entry), used: new Set() }
      pages.set(pageNumber, page)
    }
    const symbols = new Map<string, ILXMChordSymbol>()
    const duplicates = new Set<string>()
    for (const symbol of measure.chordSymbols) {
      if (symbols.has(symbol.beatId)) duplicates.add(symbol.beatId)
      else symbols.set(symbol.beatId, symbol)
    }
    const arrows = new Map<number, { minString: number; maxString: number }>()
    for (const technique of source.techniques ?? []) {
      if (technique.type !== 'arpeggio' && technique.type !== 'strum') continue
      const minString = Math.min(technique.minString, technique.maxString)
      const maxString = Math.max(technique.minString, technique.maxString)
      // 与技巧合谱保持一致，非法区间交给技巧校验，不用来排除本来可用的指法。
      if (
        Number.isInteger(minString) &&
        Number.isInteger(maxString) &&
        minString >= 1 &&
        maxString <= GUITAR_STRING_COUNT &&
        minString < maxString &&
        !arrows.has(technique.beat)
      )
        arrows.set(technique.beat, { minString, maxString })
    }
    measure.chordSymbols = []
    for (const [index, beat] of measure.beats.entries()) {
      const beatNumber = index + 1
      const symbol = symbols.get(beat.id)
      const original = source.beats[index]
      const ref = original?.diagramRef
      if (ref != null) page.used.add(ref)
      if (symbol) {
        if (duplicates.has(beat.id))
          entry.review(
            '同拍和弦重复，已保留第一个，请核对名称和指法。',
            beatNumber
          )
        measure.chordSymbols.push(symbol)
        active = {
          entry,
          beatNumber,
          symbol,
          uses: [],
          image: ref == null ? undefined : (page.images.get(ref) ?? null)
        }
        result.push(active)
      } else if (ref != null) {
        entry.review(
          '指法图缺少对应的和弦名称，未绑定到本拍，请核对。',
          beatNumber
        )
      }
      if (!active) continue
      for (const { string, fret } of beat.notes) {
        // 数字音按原品位发声，延音沿用前音。completeNotes 还会把未知品位暂记为 x，
        // 这种占位不证明原谱要求从指法取音，不能因此排除一个本来匹配的把位。
        if (
          fret === 'x' &&
          original?.notes.some(
            (note) => note.string === string && note.fret === 'x'
          )
        )
          active.uses.push({
            entry,
            beatNumber,
            minString: string,
            maxString: string
          })
      }
      const arrow = arrows.get(beatNumber)
      if (arrow && usesChordVoicingForTraversal(beat))
        active.uses.push({ entry, beatNumber, ...arrow })
    }
  }
  for (const { entry, images, used } of pages.values()) {
    if ([...images.keys()].some((id) => !used.has(id)))
      entry.review('本页有未关联拍位的指法图，请核对和弦位置。')
  }
  return result
}

function sounds(
  diagram: ILXMChordDiagram,
  { minString, maxString }: StringUse
) {
  return diagram.strings.some(
    ({ string, fret }) =>
      string >= minString && string <= maxString && fret !== 'x'
  )
}

function save({ symbol }: Occurrence, diagram: ILXMChordDiagram) {
  // 字典、Core 常用指法、只读完整库及每处落谱快照之间不能共享可编辑对象。
  symbol.chord.diagram = cloneChordDiagram(diagram)
  symbol.display = 'nameAndDiagram'
}

/** 同一优先级先过滤再去重，歧义时到此为止，不能用下一档或默认把位打破平局。 */
function choose(
  item: Occurrence,
  candidates: Iterable<ILXMChordDiagram>,
  source: string
): boolean {
  let chosen: ILXMChordDiagram | undefined
  for (const candidate of candidates) {
    const diagram = item.image
      ? resolveDiagram(item.image, candidate)
      : candidate
    if (!diagram || !item.uses.every((use) => sounds(diagram, use))) continue
    if (chosen && diagramKey(chosen) !== diagramKey(diagram)) {
      item.entry.review(
        '有多个符合用弦的和弦指法，已保留名称，请核对把位。',
        item.beatNumber
      )
      return true
    }
    chosen = diagram
  }
  if (!chosen) return false
  save(item, chosen)
  item.entry.review(
    `已根据${source}推导和弦指法，请核对把位和用弦。`,
    item.beatNumber
  )
  return true
}

/**
 * 整批只有一条吉他轨，合谱入口已校验各页调弦和夹位一致。先收齐所有清楚且合法的原图，
 * 再回填缺图，既可参考后页，又避免推导图变成下一次推导的依据。只有真实原图计入覆盖。
 */
export function applyChords(context: ScoreContext): void {
  const confirmed = new Map<string, Map<string, ILXMChordDiagram>>()
  const pending: Occurrence[] = []
  for (const item of collectOccurrences(context)) {
    const { entry, beatNumber, image, symbol } = item
    if (image === null) {
      entry.review(
        '指法图编号重复或引用无效，已保留和弦名称，请核对。',
        beatNumber
      )
      continue
    }
    const diagram = image?.visibility === 'clear' ? resolveDiagram(image) : null
    if (!diagram) {
      // 清晰图缺少个别品位时仍保留可见约束。明确无效的图不能用同名预设悄悄换掉。
      if (
        image?.visibility === 'clear' &&
        image.startFret !== null &&
        !image.frets.includes(null)
      )
        entry.review(
          '原图指法的弦序、品位、横按或指号无效，已保留和弦名称，请核对。',
          beatNumber
        )
      else pending.push(item)
      continue
    }
    save(item, diagram)
    entry.count('diagrams')
    const conflicts = item.uses.filter((use) => !sounds(diagram, use))
    for (const use of conflicts) {
      const range =
        use.minString === use.maxString
          ? `第 ${use.minString} 弦`
          : `箭头范围第 ${use.minString} 至 ${use.maxString} 弦`
      use.entry.review(
        `${range}与原图指法的禁奏标记冲突，已保留原图和 TAB，请核对发声。`,
        use.beatNumber
      )
    }
    if (conflicts.length) continue
    const name = symbol.chord.name
    const shapes = confirmed.get(name) ?? new Map<string, ILXMChordDiagram>()
    shapes.set(diagramKey(diagram), diagram)
    confirmed.set(name, shapes)
  }

  const { strings } = context.track.tuning
  const standard =
    strings.length === STANDARD_GUITAR_TUNING.length &&
    STANDARD_GUITAR_TUNING.every(
      ({ midi, index }) =>
        strings[index - 1].index === index && strings[index - 1].midi === midi
    )
  let catalog: ChordCatalog | null | undefined
  for (const item of pending) {
    const name = item.symbol.chord.name
    const song = confirmed.get(name)
    if (song && choose(item, song.values(), '同曲已确认的指法')) continue
    const identity = parseChordCatalogName(name)
    if (standard && identity) {
      const { rootPc, quality } = identity
      // 解析完整名称，防止查询 C 时把 C7 等同根音和弦混入。Capo 影响实际音高，不平移指法。
      const presets = CHORD_PRESETS.filter((preset) => {
        const parsed = parseChordCatalogName(preset.name)
        return parsed?.rootPc === rootPc && parsed.quality === quality
      })
      if (
        choose(
          item,
          presets.map(({ diagram }) => diagram),
          '常用指法'
        )
      )
        continue
      if (catalog === undefined) catalog = loadChordCatalog()
      const chord = catalog?.items.find(
        (c) => c.rootPc === rootPc && c.quality === quality
      )
      if (
        chord &&
        choose(
          item,
          chord.voicings.map(({ diagram }) => diagram),
          '和弦库'
        )
      )
        continue
    }
    const reason =
      standard && identity && catalog === null ? '和弦库不可用，' : ''
    item.entry.review(
      `${reason}无法确认符合原图和用弦的指法，已保留和弦名称，请核对。`,
      item.beatNumber
    )
  }
}
