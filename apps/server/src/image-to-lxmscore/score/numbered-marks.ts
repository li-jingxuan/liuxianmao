import {
  buildNumberedIndex,
  getMeasureDurationTicks,
  validateNumberedMarks,
  type ILXMNumberedEvent,
  type ILXMNumberedMark
} from '@liuxianmao/lxm-editor'
import type { RecognizedNumberedMark } from '../model/numbered.ts'
import type { ScoreContext } from './context.ts'

type Connection = Exclude<RecognizedNumberedMark, { type: 'fermata' }>
type Endpoint = NonNullable<Connection['from']>
type Review = (message: string) => void

/** 识别序号是原图页内的位置，合谱时过滤坏音或保留空白都不能改变后续引用。 */
export const eventKey = (page: number, at: Endpoint) =>
  `${page}:${at.measure}:${at.event}`
export type EventIndex = Map<
  string,
  { event: ILXMNumberedEvent; itemIds: Map<number, string> }
>

interface Pending {
  type: Connection['type']
  id: string
  review: Review
}

/**
 * 先处理页内标记，再匹配分页两侧的挂起端点。Core 统一检查音高、绝对时间、反复、重复和
 * 连音线的交叉与嵌套。只回退本次失败的标记，不能让一条坏弧线清空已确认的连接或事件。
 */
export function applyNumberedMarks(
  { track, measures, ids }: ScoreContext,
  events: EventIndex
) {
  if (!measures.some(({ source }) => source.numberedMarks?.length)) return
  // 插入标记不会改变事件、音项及其时间，故全谱索引仅需建立一次。
  const index = buildNumberedIndex(track)
  const pending = new Map<
    string,
    { incoming: Pending[]; outgoing: Pending[] }
  >()
  const add = (mark: ILXMNumberedMark, review: Review) => {
    track.numberedMarks.push(mark)
    const issue = validateNumberedMarks(track, index)
    if (issue) {
      track.numberedMarks.pop()
      review(`${issue}，请核对。`)
    }
  }
  const connect = (
    type: Connection['type'],
    from: string,
    to: string,
    review: Review
  ) => {
    const id = ids.createNumberedMarkId()
    add(
      type === 'tie'
        ? { id, type, fromItemId: from, toItemId: to }
        : { id, type, fromEventId: from, toEventId: to },
      review
    )
  }
  for (const entry of measures) {
    const { pageNumber, localNumber, source, page, measure } = entry
    const resolve = (at: Endpoint) => {
      const found = events.get(eventKey(pageNumber, at))
      return 'item' in at ? found?.itemIds.get(at.item) : found?.event.id
    }
    for (const [i, mark] of (source.numberedMarks ?? []).entries()) {
      const at = mark.type === 'fermata' ? mark.at : (mark.from ?? mark.to)
      const location = at
        ? `简谱第 ${at.event} 个事件`
        : `简谱第 ${i + 1} 个标记`
      const review: Review = (message) =>
        entry.review(`${location}的标记未写入，${message}`)
      if (!at || at.measure !== localNumber) {
        review('请核对标记所在小节和端点。')
        continue
      }
      const first = resolve(at)
      if (!first) {
        review('请核对原始事件及音项序号。')
        continue
      }
      if (mark.type === 'fermata') {
        add(
          { id: ids.createNumberedMarkId(), type: 'fermata', eventId: first },
          review
        )
        continue
      }
      if (mark.from && mark.to) {
        const last = resolve(mark.to)
        if (last) connect(mark.type, first, last, review)
        else
          review(
            `请核对本页第 ${mark.to.measure} 小节第 ${mark.to.event} 个事件的终点。`
          )
        continue
      }

      // 连音线可以跨越多个音，起止须分属相邻页末、首小节。延音线还须紧贴分页时刻。
      // 无效端点先隔离，不参与歧义判定，避免挡住同一页上另一对可确定的连接。
      const outgoing = !!mark.from
      const item = index.items.get(first)
      const position = item ?? index.events.get(first)
      if (
        !position ||
        position.event.kind !== 'notes' ||
        localNumber !== (outgoing ? page.measures.length : 1) ||
        (item &&
          (outgoing
            ? item.event.tick + item.end - item.start !==
              getMeasureDurationTicks(measure)
            : item.event.tick !== 0))
      ) {
        review('请核对页首或页尾的跨页连接位置。')
        continue
      }
      // 与 Core 的同音判断保持一致，显式还原号和未升降音可配对。相同音高的多条候选
      // 不能仅凭出现顺序配对。键中的页号始终指前一页，不允许越过缺页寻找后续端点。
      const pitch = item?.item.token.replace(/^n/, '') ?? ''
      const key = `${outgoing ? pageNumber : pageNumber - 1}:${mark.type}:${pitch}`
      const group = pending.get(key) ?? { incoming: [], outgoing: [] }
      group[outgoing ? 'outgoing' : 'incoming'].push({
        type: mark.type,
        id: first,
        review
      })
      pending.set(key, group)
    }
  }
  for (const { outgoing, incoming } of pending.values()) {
    if (outgoing.length !== 1 || incoming.length !== 1) {
      for (const endpoint of [...outgoing, ...incoming]) {
        endpoint.review('相邻页缺少唯一匹配的端点，请核对跨页连接。')
      }
      continue
    }
    const [from] = outgoing
    const [to] = incoming
    connect(from.type, from.id, to.id, (message) => {
      from.review(message)
      to.review(message)
    })
  }
}
