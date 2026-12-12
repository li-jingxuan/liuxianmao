import {
  createNumberedRhythmContext,
  type createNumberedTrackRhythmContext
} from '../../core/numbered/numbered-rhythm'
import { summarizeTimeGrid } from '../rhythm/time-grid-spacing'
import { musicTextInsets } from '../music-text/music-text-layout'
import type { ILXMMusicTextMetrics } from '../music-text/music-text-metrics'
import { createMeasureRhythmContext } from '../../core/rhythm/tuplet'
import { tabTupletBracketMinSpan } from '../rhythm/tuplet-layout'
import {
  fretHalfWidth,
  type TechniqueInsets
} from '../techniques/technique-spacing'
import type { ILXMMeasure } from '../../core/types'
import { isMeasureRepeat } from '../../core/document/measure-repeat'
import { getMeasureDurationTicks } from '../../core/rhythm/rhythm'
import {
  LXM_DURATION_MIN_COLUMN_WIDTH,
  LXM_DURATION_VISUAL_WEIGHT,
  LXM_LAYOUT_DEFAULT_DENSITY,
  LXM_LAYOUT_DENSITY_PROFILES
} from '../layout-constants'
import type {
  ILXMBeatLayout,
  ILXMNumberedSlotLayout,
  ILXMLayoutDensity,
  ILXMLayoutPurpose,
  ILXMRhythmicColumn
  // ILXMColumnWidthContributors,
} from '../layout-types'

interface ILXMMeasureSpacingSummary {
  // 小节 ID
  measureId: string
  leadingWidth: number
  // 小节最小宽度
  minWidth: number
  // 小节理想宽度
  idealWidth: number
  // 当前小节的节奏列信息
  columns: ILXMRhythmicColumn[]

  // 小节已分配宽度
  assignedWidth: number
  leftExtra: number
  tailExtra: number
  /** compact 的硬边界；与理想边界同整套 DAG 位置一起插值。 */
  hardLeftExtra?: number
  hardTailExtra?: number
  /** System 对整行采用同一比例，跨小节约束因而也保持可行。 */
  compressionRatio?: number
  slotsByBeatId: Record<string, ILXMBeatLayout>
  slotsByNumberedEventId: Record<string, ILXMNumberedSlotLayout>
  xByTick: Record<number, number>
}
export type ILXMSummarizeMeasureSpacingWidth = Omit<
  ILXMMeasureSpacingSummary,
  'slotsByBeatId' | 'slotsByNumberedEventId' | 'xByTick'
> & {
  // 小节内容的宽度（不包含左右边距）
  contentWidth: number
}

/** 构建节奏列；同一 tick 的 TAB、歌词、简谱未来会共享这一列。 */
export const buildRhythmicColumns = (
  measure: ILXMMeasure,
  density: ILXMLayoutDensity = LXM_LAYOUT_DEFAULT_DENSITY
): ILXMRhythmicColumn[] => {
  const profile = LXM_LAYOUT_DENSITY_PROFILES[density]
  const context = createMeasureRhythmContext(measure)
  // 当前只需要考虑 notes 类型的节拍
  // 数据结构中暂时不考虑相同 tick 存在多个 beat（节拍）的情况：多轨和多声部才可能出现这种情况
  const columns = [...measure.beats]
    // 先复制再排序；layout 是纯计算，绝不能改变调用方的文档 beat 顺序。
    .sort((left, right) => left.tick - right.tick)
    .map((beat) => {
      const duration = context.getBeatDurationTicks(beat)
      if (!duration.ok) throw new Error(`无效实际时值：${beat.id}`)
      const rhythmTicks = duration.ticks
      // 当前节拍的时值权重
      const durationWeight = LXM_DURATION_VISUAL_WEIGHT[beat.rhythm.base]
      // 当前节拍的最小宽度限制
      const durationMinWidth = LXM_DURATION_MIN_COLUMN_WIDTH[beat.rhythm.base]
      const baseIdealWidth = Math.max(
        durationMinWidth,
        durationMinWidth * durationWeight
      )
      const minWidth = profile.minColumnWidth ?? durationMinWidth

      return {
        tick: beat.tick,
        tabBeatIds: [beat.id],
        numberedEventIds: [],
        endTick: beat.tick + rhythmTicks,
        rhythmTicks,
        durationWeight,
        minWidth,
        // 理想宽度 = Max(最小宽度限制, 最小宽度限制 * 时值权重)
        // thirtySecond 三十二分音符（durationWeight = 0.72）会使用 minWidth 作为理想宽度
        // TODO 这里应该多种因素来计算小节理想宽度
        idealWidth: Math.max(
          minWidth,
          baseIdealWidth * profile.idealColumnScale
        )
      }
    })
  // 纯 TAB 的旧节奏列与双谱时间网格共用括线宽度下限；跨度只累计到末拍起点。
  const byBeat = new Map(
    columns.flatMap((column) =>
      column.tabBeatIds.map((id) => [id, column] as const)
    )
  )
  for (const group of measure.tuplets) {
    const members = group.beatIds.map((id) => byBeat.get(id)!)
    const span = members
      .slice(0, -1)
      .reduce((sum, column) => sum + column.minWidth, 0)
    const required = tabTupletBracketMinSpan(String(group.ratio.actual))
    if (span < required) {
      const extra = (required - span) / Math.max(1, members.length - 1)
      members.slice(0, -1).forEach((column) => {
        column.minWidth += extra
        column.idealWidth = Math.max(column.minWidth, column.idealWidth)
      })
    }
  }
  return columns
}

export const summarizeMeasureSpacingWidth = (
  measure: ILXMMeasure,
  density: ILXMLayoutDensity = LXM_LAYOUT_DEFAULT_DENSITY,
  /** 拍号等固定前导记号的宽度；它属于小节但不属于可伸展节奏内容。 */
  leadingWidth = 0,
  musicTextMetrics?: ILXMMusicTextMetrics,
  reserveChordTail = true,
  techniqueInsets?: ReadonlyMap<string, TechniqueInsets>,
  numberedOptions?: {
    purpose?: ILXMLayoutPurpose
    active?: boolean
    rhythm?: ReturnType<typeof createNumberedTrackRhythmContext>
  }
): ILXMSummarizeMeasureSpacingWidth => {
  const profile = LXM_LAYOUT_DENSITY_PROFILES[density]
  if (isMeasureRepeat(measure)) {
    // 用一个无音符 ID 的可见列给符号留净空。快照再密也不应撑宽小节或产生编辑坐标。
    const contentWidth = 44
    const width = contentWidth + profile.measurePaddingX * 2 + leadingWidth
    const endTick = getMeasureDurationTicks(measure)
    return {
      measureId: measure.id,
      leadingWidth,
      leftExtra: 0,
      tailExtra: 0,
      minWidth: width,
      idealWidth: width,
      assignedWidth: width,
      contentWidth,
      columns: [
        {
          tick: 0,
          endTick,
          rhythmTicks: endTick,
          durationWeight: 1,
          tabBeatIds: [],
          numberedEventIds: [],
          minWidth: contentWidth,
          idealWidth: contentWidth
        }
      ]
    }
  }
  if (
    density === 'compact' ||
    measure.numberedVoice.events.length ||
    numberedOptions?.active
  )
    return summarizeTimeGrid(
      measure,
      density,
      leadingWidth,
      musicTextMetrics,
      techniqueInsets,
      // 隐藏简谱层的纯 TAB 不预留编辑输入框；各输出用途共享正文几何。
      measure.numberedVoice.events.length || numberedOptions?.active
        ? numberedOptions?.purpose
        : 'presentation',
      numberedOptions?.rhythm
    )
  // 计算每个 beat 节拍列信息
  const columns = buildRhythmicColumns(measure, density)
  // 当前技巧右缘与下一拍文字左缘共同约束列宽；无技巧的列保留既有节奏间距。
  columns.forEach((column, index) => {
    const current = techniqueInsets?.get(column.tabBeatIds[0]!)
    const nextColumn = columns[index + 1]
    const next = nextColumn && techniqueInsets?.get(nextColumn.tabBeatIds[0]!)
    if (!current && !next) return
    const noteHalf = (beatIds: string[]) =>
      Math.max(
        0,
        ...measure.beats
          .filter((b) => beatIds.includes(b.id))
          .flatMap((b) => b.notes.map((n) => fretHalfWidth(n.fret)))
      )
    const right = Math.max(current?.right ?? 0, noteHalf(column.tabBeatIds))
    const nextLeft = nextColumn
      ? Math.max(next?.left ?? 0, noteHalf(nextColumn.tabBeatIds))
      : 0
    column.minWidth = Math.max(column.minWidth, right + nextLeft + 4)
    column.idealWidth = Math.max(column.idealWidth, column.minWidth)
  })
  // 小节内左右边距
  const measurePaddingX = profile.measurePaddingX * 2
  const textInsets = musicTextInsets(
    measure,
    columns,
    profile.measurePaddingX,
    leadingWidth,
    musicTextMetrics,
    reserveChordTail
  )
  const firstInset =
    columns[0] && techniqueInsets?.get(columns[0].tabBeatIds[0]!)
  const leftExtra = Math.max(
    textInsets.leftExtra,
    (firstInset?.left ?? 0) + 2 - profile.measurePaddingX - leadingWidth
  )
  const tailExtra = textInsets.tailExtra
  columns.forEach((column) => {
    column.idealWidth = Math.max(column.idealWidth, column.minWidth)
  })
  const fixedWidth = measurePaddingX + leadingWidth + leftExtra + tailExtra
  // 当前小节内容最小宽度
  const minWidth = columns.reduce(
    (total, column) => total + column.minWidth,
    fixedWidth
  )

  // 当前小节内容理想宽度
  const idealWidth = columns.reduce(
    (total, column) => total + column.idealWidth,
    fixedWidth
  )

  const assignedWidth = Math.max(idealWidth, minWidth)

  return {
    measureId: measure.id,
    leadingWidth,
    leftExtra,
    tailExtra,
    // 理想宽度 和 最小宽度
    minWidth,
    idealWidth,
    columns,
    // 小节分配的宽度
    assignedWidth,
    // 小节内容的宽度（不包含左右边距）
    contentWidth: assignedWidth - fixedWidth
  }
}

/**
 * 将节奏列转换成最终 beat slot。
 *
 * compact 在完整硬/理想位置之间统一插值，首尾保护边界也使用同一系数。
 * 超出理想宽度的空间按理想列宽分配，或均分给小节两侧以保留拍点间距。
 * 拍点、音符、休止符与后续命中区域共用最终位置。
 */
export const layoutMeasureSpacing = (
  measure: ILXMMeasure,
  context: {
    x: number
    /** 当前谱面的横向排版密度。 */
    density?: ILXMLayoutDensity
    /** 由 System 分配的最终宽度；省略时使用小节固有宽度。 */
    assignedWidth?: number
    justifyWithMargins?: boolean
    /** 当前小节拍号等前导记号占用的固定宽度。 */
    leadingWidth?: number
    musicTextMetrics?: ILXMMusicTextMetrics
    spacingSummary?: ILXMSummarizeMeasureSpacingWidth
    numberedRhythm?: ReturnType<typeof createNumberedTrackRhythmContext>
  }
): ILXMMeasureSpacingSummary => {
  const density = context.density ?? LXM_LAYOUT_DEFAULT_DENSITY
  const profile = LXM_LAYOUT_DENSITY_PROFILES[density]
  const leadingWidth = context.leadingWidth ?? 0
  // summary 中的 assignedWidth 是仅由节奏内容推导出的固有宽度。为了避免把
  // “固有宽度”和“最终分配宽度”混在一起，下面分别保留两个变量。
  const summary =
    context.spacingSummary ??
    summarizeMeasureSpacingWidth(
      measure,
      density,
      leadingWidth,
      context.musicTextMetrics,
      true,
      undefined,
      { rhythm: context.numberedRhythm }
    )
  const intrinsicWidth = summary.assignedWidth
  const assignedWidth = context.assignedWidth ?? intrinsicWidth

  const minimumWidth = density === 'compact' ? summary.minWidth : intrinsicWidth
  const widthEpsilon = Number.EPSILON * Math.max(1, intrinsicWidth) * 8
  if (
    !Number.isFinite(assignedWidth) ||
    assignedWidth + widthEpsilon < minimumWidth
  ) {
    throw new RangeError(
      `assignedWidth 必须是大于等于小节最小宽度 ${minimumWidth} 的有限数值，实际为 ${assignedWidth}`
    )
  }

  const ratio =
    density === 'compact'
      ? (summary.compressionRatio ??
        (summary.idealWidth > summary.minWidth
          ? Math.min(
              1,
              Math.max(
                0,
                (assignedWidth - summary.minWidth) /
                  (summary.idealWidth - summary.minWidth)
              )
            )
          : 1))
      : 1
  const interpolate = (hard: number, ideal: number) =>
    hard + (ideal - hard) * ratio
  const surplus = Math.max(0, assignedWidth - intrinsicWidth)
  const extraMargin = context.justifyWithMargins ? surplus / 2 : 0
  const leftExtra =
    interpolate(summary.hardLeftExtra ?? summary.leftExtra, summary.leftExtra) +
    extraMargin
  const tailExtra =
    interpolate(summary.hardTailExtra ?? summary.tailExtra, summary.tailExtra) +
    extraMargin
  const extraWidth = context.justifyWithMargins ? 0 : surplus
  const assignedContentWidth =
    assignedWidth -
    profile.measurePaddingX * 2 -
    leadingWidth -
    leftExtra -
    tailExtra
  let allocatedContentWidth = 0

  // 计算每个 beat 节拍的x坐标信息
  const slotsByBeatId: Record<string, ILXMBeatLayout> = {}
  const slotsByNumberedEventId: Record<string, ILXMNumberedSlotLayout> = {}
  const xByTick: Record<number, number> = {}
  // 当前 x 游标位置
  // 弦线仍从 measure.x 开始，但第一个 beat 必须越过左 padding 和拍号前导区。
  // 这样拍号可以画在六线谱上，同时不会压住第一拍品位数字或命中区域。
  let cursorX = context.x + profile.measurePaddingX + leadingWidth + leftExtra
  const sourceBeats = new Map(measure.beats.map((b) => [b.id, b]))
  const sourceEvents = new Map(
    measure.numberedVoice.events.map((e) => [e.id, e])
  )
  summary.columns.forEach((column, columnIndex) => {
    const isLastColumn = columnIndex === summary.columns.length - 1
    // 前 n - 1 列按 idealWidth 比例获得额外空间；最后一列直接吸收内容区剩余值，
    // 避免多次浮点加法让最后一个 slot 偏离右 padding。
    const proportionalWidth =
      summary.contentWidth > 0
        ? interpolate(column.minWidth, column.idealWidth) +
          (extraWidth * column.idealWidth) / summary.contentWidth
        : column.idealWidth
    const width = isLastColumn
      ? assignedContentWidth - allocatedContentWidth
      : proportionalWidth

    xByTick[column.tick] = cursorX
    for (const eventId of column.numberedEventIds) {
      const event = sourceEvents.get(eventId)!
      slotsByNumberedEventId[eventId] = {
        id: eventId,
        kind: event.kind,
        measureId: measure.id,
        tick: event.tick,
        x: cursorX,
        width,
        rhythm: event.rhythm,
        columnIndex
      }
    }
    for (const beatId of column.tabBeatIds) {
      const beat = sourceBeats.get(beatId)
      if (!beat) continue

      slotsByBeatId[beatId] = {
        id: beatId,
        measureId: measure.id,
        tick: column.tick,
        x: cursorX,
        width,
        rhythm: beat.rhythm,
        columnIndex
      }
    }

    cursorX += width
    allocatedContentWidth += width
  })

  const terminalTick = summary.columns.at(-1)!.endTick
  xByTick[terminalTick] = cursorX
  const tabContext = createMeasureRhythmContext(measure)
  const numberedContext =
    context.numberedRhythm ?? createNumberedRhythmContext(measure.numberedVoice)
  for (const beat of measure.beats) {
    const duration = tabContext.getBeatDurationTicks(beat)
    const slot = slotsByBeatId[beat.id]
    if (duration.ok && slot)
      slot.width = xByTick[beat.tick + duration.ticks]! - slot.x
  }
  for (const event of measure.numberedVoice.events) {
    const duration = numberedContext.getEventDurationTicks(event)
    const slot = slotsByNumberedEventId[event.id]
    if (duration.ok && slot)
      slot.width =
        xByTick[Math.min(terminalTick, event.tick + duration.ticks)]! - slot.x
  }
  return {
    ...summary,
    assignedWidth,
    leftExtra,
    tailExtra,
    slotsByBeatId,
    slotsByNumberedEventId,
    xByTick
  }
}
