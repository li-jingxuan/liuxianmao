import {
  calculateRhythmTicks,
  getMeasureDurationTicks,
  isNumberedToken,
  normalizeMusicText,
  numberedContinuationRhythm,
  type ILXMIdFactory,
  type ILXMNumberedEvent,
  type ILXMRhythm
} from '@liuxianmao/lxm-editor'
import type { RecognizedNumberedEvent } from '../model/numbered.ts'
import type { ScoreContext, SourceMeasure } from './context.ts'
import {
  applyNumberedMarks,
  eventKey,
  type EventIndex
} from './numbered-marks.ts'

/** 歌词跟随原始事件，不能用可用字数回推位置。逐事件按段号录入，整小节自然按时间、段号有序。 */
function bindLyrics(
  entry: SourceMeasure,
  ids: ILXMIdFactory,
  event: ILXMNumberedEvent,
  lyrics: RecognizedNumberedEvent['lyrics'],
  review: (message: string) => void
) {
  if (!lyrics.length) return
  if (event.kind === 'rest' || event.kind === 'continuation') {
    review('休止或延音不能挂接歌词，请核对文字位置。')
    return
  }
  const seen = new Set<number>()
  for (const { verse, text } of lyrics.toSorted((a, b) => a.verse - b.verse)) {
    if (verse !== 1 && verse !== 2 && verse !== 3 && verse !== 4) {
      review('歌词段号应为 1 至 4 的整数，请核对。')
      continue
    }
    const normalized = text === null ? null : normalizeMusicText(text, 64)
    if (!normalized) {
      review(`第 ${verse} 段歌词不清、为空、过长或含控制字符，请核对。`)
      continue
    }
    // 仅有效文字占位。前一候选不清时，同一段后续可辨的字仍可保留，冲突时不覆盖先前结果。
    if (seen.has(verse)) {
      review(`第 ${verse} 段歌词重复，已保留第一处有效文字，请核对。`)
      continue
    }
    seen.add(verse)
    entry.measure.lyrics.push({
      id: ids.createLyricId(),
      eventId: event.id,
      verse,
      text: normalized
    })
    entry.count('lyrics')
  }
}

/**
 * 已知时间与已知音级分开处理。多音里的坏音项不能让后面的有效音项改变原始引用序号。
 * 普通音全部不可辨时，若有歌词仍可用已定位的 gap 保留字位。禁止把休止、短横转换为歌词锚点。
 */
function createEvent(
  source: RecognizedNumberedEvent,
  ids: ILXMIdFactory,
  tick: number,
  rhythm: ILXMRhythm,
  canContinue: boolean,
  review: (message: string) => void
) {
  const { kind, tokens } = source
  const itemIds = new Map<number, string>()
  const items = []
  if (kind === 'notes') {
    if (tokens.length < 1 || tokens.length > 8) {
      review('普通音应有 1 至 8 个音级，请核对。')
    } else {
      for (const [index, token] of tokens.entries()) {
        if (!isNumberedToken(token) || token === '0' || token === '-') {
          review(`第 ${index + 1} 个音级无效，请核对。`)
          continue
        }
        const id = ids.createNumberedItemId()
        itemIds.set(index + 1, id)
        items.push({ id, token })
      }
    }
    if (!items.length && !source.lyrics.length) return
  } else if (kind === 'gap') {
    if (tokens.length) {
      review('留白中出现音级，已按留白保留时间，请核对。')
    }
  } else {
    const token = kind === 'rest' ? '0' : '-'
    if (tokens.length !== 1 || tokens[0] !== token) {
      review('休止或延音与音级标记不符，请核对该位置及歌词。')
      return
    }
    if (kind === 'continuation' && !canContinue) {
      review('延音缺少时间连续的前音或跨越反复边界，请核对。')
      return
    }
    items.push({ id: ids.createNumberedItemId(), token })
  }
  const id = ids.createNumberedEventId()
  const event: ILXMNumberedEvent =
    kind === 'gap' || !items.length
      ? { id, tick, rhythm, kind: 'gap', items: [] }
      : { id, tick, rhythm, kind, items }
  return { event, itemIds }
}

/**
 * TAB 合谱完成后仅借用小节的实际时长，简谱从小节零点独立累计。短横的书写时值由
 * 当前生效拍号决定。休止、留白、未录入的音、未写满的小节及反复跳转都切断续音。
 * 分页本身不切断，普通线和双线两边时间正好相接时可以延续。
 */
function writeMeasure(
  entry: SourceMeasure,
  ids: ILXMIdFactory,
  events: EventIndex,
  canContinue: boolean
): boolean {
  const { measure, source, pageNumber, localNumber } = entry
  const capacity = getMeasureDurationTicks(measure)
  const inputs = source.numberedEvents ?? []
  let tick = 0
  for (const [index, input] of inputs.entries()) {
    const position = index + 1
    const review = (message: string) =>
      entry.review(`简谱第 ${position} 个事件，${message}`)
    const rhythm =
      input.kind === 'continuation'
        ? numberedContinuationRhythm(measure.timeSignature)
        : input.rhythm
    const duration = rhythm && calculateRhythmTicks(rhythm)
    if (!rhythm || !duration?.ok || tick + duration.ticks > capacity) {
      // 相对时长链已断，后续起点不可信。只停止本小节，下一小节从新边界恢复，不能填休止兜底。
      const cause = duration?.ok ? '超出小节实际时长' : '时值不明或无效'
      review(`${cause}，请核对从此处至小节末的简谱和歌词。`)
      return false
    }
    if (
      input.kind === 'continuation' &&
      input.rhythm &&
      (input.rhythm.base !== rhythm.base || input.rhythm.dots !== 0)
    ) {
      review('延音已按当前拍号的一个无附点分母单位记录，请核对。')
    }
    const resolved = createEvent(input, ids, tick, rhythm, canContinue, review)
    // 内容错误仍消费已确认的时长。后续歌词和标记继续引用原序号，不按过滤后的数组下标查找。
    tick += duration.ticks
    canContinue =
      resolved?.event.kind === 'notes' ||
      resolved?.event.kind === 'continuation'
    if (!resolved) continue
    const { event } = resolved
    measure.numberedVoice.events.push(event)
    events.set(
      eventKey(pageNumber, { measure: localNumber, event: position }),
      resolved
    )
    if (event.kind !== 'gap') entry.count('numbered')
    bindLyrics(entry, ids, event, input.lyrics, review)
  }
  if (
    tick > 0 &&
    tick < capacity &&
    !inputs.some(({ kind }) => kind === 'gap')
  ) {
    entry.review(
      `简谱第 ${inputs.length} 个事件结束后仍有空白，已保留原时值，请核对小节总时长。`
    )
  }
  return (
    canContinue &&
    tick === capacity &&
    (measure.barline === 'single' || measure.barline === 'double')
  )
}

/** 全谱共用 ID 工厂和源位置索引，逐小节建立声部，最后绑定跨小节、跨页的记号。 */
export function applyNumbered(context: ScoreContext): void {
  const events: EventIndex = new Map()
  let canContinue = false
  for (const entry of context.measures) {
    canContinue = writeMeasure(entry, context.ids, events, canContinue)
  }
  // 到此时所有后续小节（含下一页）的端点都已分配稳定 ID，才能校验轨道级标记。
  applyNumberedMarks(context, events)
}
