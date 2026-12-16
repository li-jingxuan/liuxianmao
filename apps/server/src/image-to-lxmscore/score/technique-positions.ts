import {
  GUITAR_STRING_COUNT,
  type ILXMBeat,
  type ILXMTechnique
} from '@liuxianmao/lxm-editor'
import type { RecognizedTechnique } from '../model/techniques.ts'
import type { ScoreContext, SourceMeasure } from './context.ts'

/** order 含补齐的休止拍，beatNumber 则用于回查原图。二者都不依赖生成的 ID 格式。 */
export interface Position {
  entry: SourceMeasure
  beat: ILXMBeat
  beatNumber: number
  order: number
}

/** 一处标记可能展开为多条逐弦延音线。校验时先处理依赖，输出时仍回到原标记顺序。 */
export interface TechniqueMark {
  id: string
  source: RecognizedTechnique
  at: Position
  review(message: string): void
  results: ILXMTechnique[]
}

export interface Connection {
  mark: TechniqueMark
  from: Position
  to: Position
  incoming?: TechniqueMark
}

/**
 * 先按原图检查引用，再按整谱拍序预留技巧 ID。同拍沿用模型的次序，忽略重复项也不回收编号。
 * 自动补的休止可以阻断查找前音，但模型不能引用原图中不存在的这些拍。
 */
export function indexTechniques({ measures, ids }: ScoreContext) {
  const marks: TechniqueMark[] = []
  const pages = new Map<number, Position[][]>()
  let order = 0
  for (const entry of measures) {
    const byBeat = new Map<number, RecognizedTechnique[]>()
    for (const source of entry.source.techniques ?? []) {
      const { beat } = source
      if (
        !Number.isInteger(beat) ||
        beat < 1 ||
        beat > entry.source.beats.length
      )
        throw entry.invalid('的演奏技巧指向不存在的节拍。')
      const items = byBeat.get(beat) ?? []
      items.push(source)
      byBeat.set(beat, items)
    }

    const page = pages.get(entry.pageNumber) ?? []
    pages.set(entry.pageNumber, page)
    page[entry.localNumber - 1] = entry.measure.beats.map((beat, index) => {
      const beatNumber = index + 1
      const at = { entry, beat, beatNumber, order: order++ }
      const review = (message: string) => entry.review(message, beatNumber)
      const hammerStrings = new Set<number>()
      for (const source of byBeat.get(beatNumber) ?? []) {
        const id = ids.createTechniqueId()
        if (source.type === 'hammerOn' && !('edge' in source)) {
          const { string } = source
          if (
            !Number.isInteger(string) ||
            string < 1 ||
            string > GUITAR_STRING_COUNT
          )
            throw entry.invalid('的击弦弦号无效。')
          if (hammerStrings.has(string)) {
            review(`第 ${string} 弦有重复的击弦标记，已忽略重复项，请核对。`)
            continue
          }
          hammerStrings.add(string)
        }
        marks.push({ id, source, at, review, results: [] })
      }
      return at
    })
  }
  return { pages, marks }
}

/**
 * 匹配图上明确写出的连接，保护所有涉及的箭头。即使另一端缺失或有歧义，
 * 也保留可定位的纯箭头，不让 BUG-104 补出的 x 变成判断原图是否写有逐弦音的依据。
 */
export function resolveConnections({
  pages,
  marks
}: ReturnType<typeof indexTechniques>) {
  const links = new Map<TechniqueMark, Connection>()
  const connected = new Set<ILXMBeat>()
  const pending = new Map<
    string,
    { outgoing: TechniqueMark[]; incoming: TechniqueMark[] }
  >()
  for (const mark of marks) {
    const { at, source, review } = mark
    const pageNumber = at.entry.pageNumber
    const page = pages.get(pageNumber)!
    if (source.type === 'traversalTie') connected.add(at.beat)
    if ('toMeasure' in source) {
      const to = page[source.toMeasure - 1]?.[source.toBeat - 1]
      if (!to || to.beatNumber > to.entry.source.beats.length) {
        review('演奏技巧的终点不在本页原谱中，已保留原音符，请核对连接位置。')
        continue
      }
      if (source.type === 'traversalTie') connected.add(to.beat)
      links.set(mark, { mark, from: at, to })
    } else if ('edge' in source) {
      // 只允许相邻上传页的末拍和首拍互相配对。前页若有补休止，原图末拍不再紧邻后页。
      const outgoing = source.edge === 'outgoing'
      const boundary = outgoing ? page.at(-1)?.at(-1) : page[0]?.[0]
      if (at !== boundary) {
        review('跨页技巧未落在页尾或页首，已保留原音符，请核对连接位置。')
        continue
      }
      const key = `${outgoing ? pageNumber : pageNumber - 1}:${source.type}:${'string' in source ? source.string : ''}`
      const pair = pending.get(key) ?? { outgoing: [], incoming: [] }
      pair[source.edge].push(mark)
      pending.set(key, pair)
    }
  }
  for (const { outgoing, incoming } of pending.values()) {
    if (outgoing.length !== 1 || incoming.length !== 1) {
      for (const mark of [...outgoing, ...incoming])
        mark.review(
          '相邻页缺少唯一匹配的技巧端点，已保留原音符，请核对跨页连接。'
        )
      continue
    }
    const [mark] = outgoing
    links.set(mark, {
      mark,
      from: mark.at,
      to: incoming[0].at,
      incoming: incoming[0]
    })
  }
  return { links, connected }
}

/**
 * 旧模型只报告 H 的目标音。按书写顺序找最近同弦前音，跨小节、跨页不清空，
 * 也不沿反复跳回去找音。原谱休止和补齐休止都阻断查找，琶音补音后才可判断是否为休止。
 */
export function resolveHammerOns(
  { pages, marks }: ReturnType<typeof indexTechniques>,
  links: Map<TechniqueMark, Connection>
) {
  const previous = new Map<number, Position>()
  let index = 0
  for (const page of pages.values()) {
    for (const measure of page) {
      for (const to of measure) {
        while (marks[index]?.at === to) {
          const mark = marks[index++]
          const { source } = mark
          if (source.type !== 'hammerOn' || 'edge' in source) continue
          const from = previous.get(source.string)
          if (!from) mark.review(hammerReview(source.string))
          else links.set(mark, { mark, from, to })
        }
        if (to.beat.kind === 'rest') previous.clear()
        for (const note of to.beat.notes) previous.set(note.string, to)
      }
    }
  }
}

export function hammerReview(string: number) {
  return `第 ${string} 弦缺少先低后高的两个确定品位，已保留原音符，请核对并补标击弦。`
}
