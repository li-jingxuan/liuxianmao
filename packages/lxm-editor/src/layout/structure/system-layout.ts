import type { ILXMMusicTextMetrics } from '../music-text/music-text-metrics'
/**
 * 谱面行（system）布局。
 *
 * 此模块只负责按小节的固有宽度进行自动断行并分配最终坐标；小节内部弦线、
 * 音符、符干等几何仍完全由 measure-layout 计算，避免两个层级重复推导坐标。
 */

import type { ILXMMeasure, ILXMTrackStartBarlineType } from '../../core/types'
import type { createNumberedTrackRhythmContext } from '../../core/numbered/numbered-rhythm'
import type { ILXMLayoutMeasureContext } from './measure-layout'
import { layoutMeasure } from './measure-layout'
import {
  type ILXMSummarizeMeasureSpacingWidth,
  summarizeMeasureSpacingWidth
} from './measure-spacing'
import {
  LXM_LAYOUT_DENSITY_PROFILES,
  LXM_COMPACT_SYSTEM_MAX_MEASURES,
  LXM_LEADING_REPEAT_CLEARANCE_WIDTH,
  LXM_SPARSE_SYSTEM_MAX_CONTENT_SCALE,
  LXM_SYSTEM_HEADER_WIDTH,
  LXM_TIME_SIGNATURE_WIDTH
} from '../layout-constants'
import type {
  ILXMLayoutDensity,
  ILXMLayoutPurpose,
  ILXMSystemLayout
} from '../layout-types'
import { shouldShowTimeSignature } from './time-signature-layout'
import { layoutSystemHeader } from './system-header-layout'
import { alignSystemRhythm } from '../rhythm/rhythm-lane-layout'
import { alignSystemTuplets } from '../rhythm/tuplet-layout'
import { usesCompactNumberedSpacing } from '../rhythm/time-grid-spacing'
import { createChordBlock } from '../music-text/music-text-layout'
import type { TechniqueInsets } from '../techniques/technique-spacing'

/** system 断行所需的已解析配置，避免函数内部读取默认常量。 */
export interface ILXMSystemLayoutOptions {
  purpose?: ILXMLayoutPurpose
  editingTailWidth?: number
  editingNumberedMeasureId?: string
  musicTextMetrics?: ILXMMusicTextMetrics
  startX: number
  startY: number
  measureGap: number
  systemWidth: number
  systemGapY: number
  density: ILXMLayoutDensity
  presentationMeasureLimit?: number
  /** 第一小节之前的领域边界；只会投影到第一条 system。 */
  startBarline: ILXMTrackStartBarlineType
  /** 技巧与拍点共享横向空间，在自动断行前参与最小列宽计算。 */
  techniqueInsets?: ReadonlyMap<string, TechniqueInsets>
  chordTraversalBottomOffsets?: ReadonlyMap<string, number>
  numberedRhythm?: ReturnType<typeof createNumberedTrackRhythmContext>
}

/**
 * 先计算小节固有宽度。
 *
 * 断行阶段只需要节奏摘要，不提前生成音符、弦线和连梁等完整几何；等 System
 * 分组及 assignedWidth 确定后，每个小节只执行一次正式 layoutMeasure。
 */
interface ILXMPendingMeasure {
  measure: ILXMMeasure
  index: number
  /** 断行阶段得到并缓存的固有宽度，提交 System 时不再重复计算。 */
  intrinsicWidth: number
  spacingSummary: ILXMSummarizeMeasureSpacingWidth
  leadingWidth: number
  /** 不包含 density profile 左右 padding 的真实节奏内容宽度。 */
  intrinsicContentWidth: number
}

/**
 * System 被提交的原因。
 *
 * `wrapped` 表示加入下一个小节会超过行宽，此时当前行后面确定还有内容；`final`
 * 只在输入遍历结束时使用。显式携带原因比事后通过 system index 猜测更可靠，因为
 * flush 执行时完整的 systems 数组尚未生成。
 */
type ILXMSystemFlushReason = 'wrapped' | 'final'

/**
 * 将一组连续小节按贪心策略切分为多条谱面行。
 *
 * 关键算法：只有当“当前行已有小节”且再放入一个小节会超宽时才换行；因此超宽
 * 小节会独占一行而不会无限循环，也不会被缩放或截断。
 */
export const layoutSystems = (
  measures: ILXMMeasure[],
  options: ILXMSystemLayoutOptions
): ILXMSystemLayout[] => {
  // systemWidth 会参与除法和剩余空间计算，Infinity/NaN 不再只是一个“很大的
  // 断行上限”，而会直接污染所有子元素坐标，因此必须在布局入口拒绝。
  if (
    !Number.isFinite(options.systemWidth) ||
    options.systemWidth <= LXM_SYSTEM_HEADER_WIDTH
  ) {
    throw new RangeError(
      `systemWidth 必须是大于行头宽度 ${LXM_SYSTEM_HEADER_WIDTH} 的有限数值，实际为 ${options.systemWidth}`
    )
  }
  if (!Number.isFinite(options.measureGap) || options.measureGap < 0) {
    throw new RangeError(
      `measureGap 必须是大于等于 0 的有限数值，实际为 ${options.measureGap}`
    )
  }

  const systems: ILXMSystemLayout[] = []
  let pendingMeasures: ILXMPendingMeasure[] = []
  let pendingWidth = 0
  let systemY = options.startY
  // systemWidth 是整行宽度；measure 断行只能使用扣除 TAB 行头后的正文宽度。
  const staffWidthLimit = options.systemWidth - LXM_SYSTEM_HEADER_WIDTH
  const finalStaffWidthLimit = options.editingTailWidth
    ? Math.max(0, staffWidthLimit - options.editingTailWidth)
    : staffWidthLimit

  /**
   * 开始反复的圆点属于共享边界，却会伸入其后 measure。无论边界两侧最终是否
   * 换行，后一个 measure 都必须预留相同净空，避免断行变化时拍号突然跳动。
   */
  const getLeadingBarlineClearance = (measureIndex: number): number => {
    const previousBarline = measures[measureIndex - 1]?.barline
    const startsWithRepeat =
      measureIndex === 0
        ? options.startBarline === 'repeatStart'
        : previousBarline === 'repeatStart' || previousBarline === 'repeatBoth'
    return startsWithRepeat ? LXM_LEADING_REPEAT_CLEARANCE_WIDTH : 0
  }

  /** 候选行统一检查跨小节碰撞；只扩宽布局列，不改领域文档。 */
  const planPending = (
    entries: { measure: ILXMMeasure; index: number }[]
  ): ILXMPendingMeasure[] => {
    const padding = LXM_LAYOUT_DENSITY_PROFILES[options.density].measurePaddingX
    const planned = entries.map(({ measure, index }, position) => {
      const leadingWidth =
        (shouldShowTimeSignature(measures, index)
          ? LXM_TIME_SIGNATURE_WIDTH
          : 0) + getLeadingBarlineClearance(index)
      const spacingSummary = summarizeMeasureSpacingWidth(
        measure,
        options.density,
        leadingWidth,
        options.musicTextMetrics,
        position === entries.length - 1,
        options.techniqueInsets,
        {
          purpose: options.purpose,
          active: measure.id === options.editingNumberedMeasureId,
          rhythm: options.numberedRhythm
        }
      )
      return {
        measure,
        index,
        leadingWidth,
        spacingSummary,
        intrinsicWidth: spacingSummary.assignedWidth,
        intrinsicContentWidth: spacingSummary.contentWidth
      }
    })
    if (options.density === 'compact') {
      // 两个完整可行端点分别核验；最终整行以同一系数插值，跨小节净空也保留。
      for (const hard of [true, false]) {
        const widthKey = hard ? 'minWidth' : 'idealWidth'
        const leftKey = hard ? 'hardLeftExtra' : 'leftExtra'
        const tailKey = hard ? 'hardTailExtra' : 'tailExtra'
        const columns = planned.flatMap((entry) =>
          entry.spacingSummary.columns.map((column) => ({ entry, column }))
        )
        const chords = columns.flatMap(({ entry, column }, columnIndex) =>
          entry.measure.chordSymbols
            .filter((symbol) => column.tabBeatIds.includes(symbol.beatId))
            .map((symbol) => ({
              columnIndex,
              bounds: createChordBlock(symbol, options.musicTextMetrics).bounds
            }))
        )
        const anchorX = (columnIndex: number) => {
          let x = 0
          for (const entry of planned) {
            const summary = entry.spacingSummary
            const localIndex = summary.columns.indexOf(
              columns[columnIndex]!.column
            )
            if (localIndex >= 0)
              return (
                x +
                padding +
                entry.leadingWidth +
                (summary[leftKey] ?? 0) +
                summary.columns
                  .slice(0, localIndex)
                  .reduce((sum, c) => sum + c[widthKey], 0)
              )
            x += summary[widthKey] + options.measureGap
          }
          return x
        }
        for (let i = 0; i < chords.length; i++) {
          const current = chords[i]!
          for (const previous of chords.slice(0, i)) {
            if (previous.columnIndex === current.columnIndex) continue
            const deficit =
              anchorX(previous.columnIndex) +
              previous.bounds.x +
              previous.bounds.width +
              4 -
              anchorX(current.columnIndex) -
              current.bounds.x
            if (deficit <= 0) continue
            // 给当前锚点之前的整段后缀平移；所有向前 DAG 约束保持成立。
            const { entry, column } = columns[current.columnIndex - 1]!
            column[widthKey] += deficit
            entry.spacingSummary[widthKey] += deficit
          }
        }
        const rowWidth = planned.reduce(
          (sum, entry) => sum + entry.spacingSummary[widthKey],
          Math.max(0, planned.length - 1) * options.measureGap
        )
        const tailDeficit = Math.max(
          0,
          ...chords.map(
            ({ columnIndex, bounds }) =>
              anchorX(columnIndex) + bounds.x + bounds.width + 4 - rowWidth
          )
        )
        const last = planned.at(-1)
        if (last && tailDeficit > 0) {
          last.spacingSummary[tailKey] =
            (last.spacingSummary[tailKey] ?? 0) + tailDeficit
          last.spacingSummary[widthKey] += tailDeficit
        }
        if (hard) {
          // 额外和弦约束可能只抬高硬端点；理想端点仍须至少容纳硬预算。
          for (const { spacingSummary: summary } of planned) {
            const deficit = summary.minWidth - summary.idealWidth
            if (deficit > 0) {
              summary.columns.at(-1)!.idealWidth += deficit
              summary.idealWidth += deficit
            }
          }
        }
      }
      for (const entry of planned) {
        const summary = entry.spacingSummary
        summary.contentWidth = summary.columns.reduce(
          (sum, c) => sum + c.idealWidth,
          0
        )
        summary.assignedWidth = summary.idealWidth
        entry.intrinsicWidth = summary.idealWidth
        entry.intrinsicContentWidth = summary.contentWidth
      }
      return planned
    }
    const columns = planned.flatMap((entry) =>
      entry.spacingSummary.columns.map((column) => ({ entry, column }))
    )
    const chords = columns.flatMap(({ entry, column }, columnIndex) =>
      entry.measure.chordSymbols
        .filter((symbol) => column.tabBeatIds.includes(symbol.beatId))
        .map((symbol) => ({
          columnIndex,
          bounds: createChordBlock(symbol, options.musicTextMetrics).bounds
        }))
    )
    const anchorX = (columnIndex: number) => {
      let x = 0
      for (const entry of planned) {
        const localIndex = entry.spacingSummary.columns.indexOf(
          columns[columnIndex]!.column
        )
        if (localIndex >= 0)
          return (
            x +
            padding +
            entry.leadingWidth +
            entry.spacingSummary.leftExtra +
            entry.spacingSummary.columns
              .slice(0, localIndex)
              .reduce((sum, column) => sum + column.idealWidth, 0)
          )
        x += entry.intrinsicWidth + options.measureGap
      }
      return x
    }
    // 依拍点顺序扩宽当前块之前的列，已完成的前缀不会被移动，因此无需迭代求解。
    for (let i = 0; i < chords.length; i++) {
      const current = chords[i]!
      for (const previous of chords.slice(0, i)) {
        if (previous.columnIndex === current.columnIndex) continue
        const deficit =
          anchorX(previous.columnIndex) +
          previous.bounds.x +
          previous.bounds.width +
          4 -
          anchorX(current.columnIndex) -
          current.bounds.x
        if (deficit <= 0) continue
        const { entry, column } = columns[current.columnIndex - 1]!
        column.minWidth = Math.max(column.minWidth, column.idealWidth + deficit)
        column.idealWidth += deficit
        entry.spacingSummary.minWidth = entry.spacingSummary.columns.reduce(
          (sum, c) => sum + c.minWidth,
          entry.intrinsicWidth - entry.intrinsicContentWidth
        )
        entry.spacingSummary.idealWidth += deficit
        entry.spacingSummary.assignedWidth += deficit
        entry.spacingSummary.contentWidth += deficit
        entry.intrinsicWidth += deficit
        entry.intrinsicContentWidth += deficit
      }
    }
    // 前一小节的孤立长名称也可跨过后续空小节，最终只在整行尾部补足。
    const rowWidth = planned.reduce(
      (sum, entry) => sum + entry.intrinsicWidth,
      Math.max(0, planned.length - 1) * options.measureGap
    )
    const tailDeficit = Math.max(
      0,
      ...chords.map(
        ({ columnIndex, bounds }) =>
          anchorX(columnIndex) + bounds.x + bounds.width + 4 - rowWidth
      )
    )
    const last = planned.at(-1)
    if (last && tailDeficit > 0) {
      last.spacingSummary.tailExtra += tailDeficit
      last.spacingSummary.minWidth += tailDeficit
      last.spacingSummary.idealWidth += tailDeficit
      last.spacingSummary.assignedWidth += tailDeficit
      last.intrinsicWidth += tailDeficit
    }
    return planned
  }
  const pendingTotal = (entries: ILXMPendingMeasure[]) =>
    entries.reduce(
      (sum, entry) => sum + entry.intrinsicWidth,
      Math.max(0, entries.length - 1) * options.measureGap
    )
  const pendingMinimum = (entries: ILXMPendingMeasure[]) =>
    entries.reduce(
      (sum, entry) => sum + entry.spacingSummary.minWidth,
      Math.max(0, entries.length - 1) * options.measureGap
    )

  /** 将当前待布局小节提交为一条最终坐标确定的谱面行。 */
  const flushSystem = (reason: ILXMSystemFlushReason) => {
    if (pendingMeasures.length === 0) return

    const widthLimit =
      reason === 'final' ? finalStaffWidthLimit : staffWidthLimit
    const systemIndex = systems.length
    const flexibleWidths = pendingMeasures.map(
      ({ intrinsicContentWidth }) => intrinsicContentWidth
    )
    const totalFlexibleWidth = flexibleWidths.reduce(
      (total, width) => total + width,
      0
    )
    // 中间的多小节谱行两端对齐；短末行或单小节行保留稀疏排版。
    const preserveRhythmSpacing =
      options.density === 'compact' &&
      pendingMeasures.some(
        ({ measure }) =>
          usesCompactNumberedSpacing(measure, options.density) ||
          measure.chordSymbols.length > 1
      )
    const sparse = reason === 'final' || pendingMeasures.length === 1
    let maxStaffWidth = widthLimit
    if (sparse) {
      maxStaffWidth = preserveRhythmSpacing
        ? pendingWidth
        : pendingWidth +
          totalFlexibleWidth * (LXM_SPARSE_SYSTEM_MAX_CONTENT_SCALE - 1)
    }
    let targetStaffWidth = Math.max(
      pendingWidth,
      Math.min(widthLimit, maxStaffWidth)
    )
    if (
      options.density === 'compact' &&
      pendingMinimum(pendingMeasures) <= widthLimit
    )
      targetStaffWidth = Math.min(targetStaffWidth, widthLimit)
    const remainingWidth = targetStaffWidth - pendingWidth

    // 有简谱或小节内相邻和弦的紧凑谱行，用小节边距撑齐行宽，保留拍点间距。
    const justifyWithMargins = preserveRhythmSpacing && remainingWidth > 0
    const assignedWidths = pendingMeasures.map(
      ({ intrinsicWidth }, measureIndex) => {
        const weight =
          !justifyWithMargins && totalFlexibleWidth > 0
            ? flexibleWidths[measureIndex]! / totalFlexibleWidth
            : 1 / pendingMeasures.length
        return intrinsicWidth + remainingWidth * weight
      }
    )
    if (options.density === 'compact' && targetStaffWidth < pendingWidth) {
      const minimum = pendingMinimum(pendingMeasures)
      const ratio = Math.max(
        0,
        Math.min(1, (widthLimit - minimum) / (pendingWidth - minimum || 1))
      )
      pendingMeasures.forEach(({ spacingSummary: summary }, i) => {
        summary.compressionRatio = ratio
        assignedWidths[i] =
          summary.minWidth + (summary.idealWidth - summary.minWidth) * ratio
      })
    }

    const staffX = options.startX + LXM_SYSTEM_HEADER_WIDTH
    let cursorX = staffX
    const rawMeasures = pendingMeasures.map(
      ({ measure, index, spacingSummary }, measureIndex) => {
        const isLastMeasure = measureIndex === pendingMeasures.length - 1
        // 最后一个小节直接使用目标右边界减去当前游标，吸收小节比例分配、gap
        // 和 startX 参与运算后的全部浮点残差。这样视觉小节线不会逐节漂移。
        const assignedWidth = isLastMeasure
          ? staffX + targetStaffWidth - cursorX
          : assignedWidths[measureIndex]!

        // 反复开始边界若正好位于换行处，视觉主体必须移动到下一行开头；上一行
        // 仍需用普通单线收束 staff。双向反复则在上一行保留结束反复部分。
        const visualBarline =
          isLastMeasure && reason === 'wrapped'
            ? measure.barline === 'repeatStart'
              ? 'single'
              : measure.barline === 'repeatBoth'
                ? 'repeatEnd'
                : measure.barline
            : measure.barline
        const context: ILXMLayoutMeasureContext = {
          musicTextMetrics: options.musicTextMetrics,
          spacingSummary,
          numberedRhythm: options.numberedRhythm,
          chordTraversalBottomOffsets: options.chordTraversalBottomOffsets,
          index,
          systemIndex,
          x: cursorX,
          y: systemY,
          density: options.density,
          assignedWidth,
          justifyWithMargins,
          showTimeSignature: shouldShowTimeSignature(measures, index),
          leadingBarlineClearance: getLeadingBarlineClearance(index),
          visualBarline
        }
        const layout = layoutMeasure(measure, context)
        cursorX += layout.width + options.measureGap
        return layout
      }
    )
    // 小节的局部节奏净空计算完毕后统一连音高度；歌词和技巧消费此最终几何。
    const laidOutMeasures = alignSystemTuplets(
      alignSystemRhythm(
        pendingMeasures.map(({ measure }) => measure),
        rawMeasures
      )
    )
    const systemHeight = Math.max(
      ...laidOutMeasures.map((measure) => measure.height)
    )

    const firstPending = pendingMeasures[0]!
    const previousMeasure = measures[firstPending.index - 1]
    // 第一条 system 的行首反复来自 track.startBarline；后续行只在前一领域边界
    // 是 repeatStart/repeatBoth 时投影开始反复。文档本身永远不因断行而改写。
    const leadingBarline =
      systemIndex === 0
        ? options.startBarline === 'repeatStart'
          ? 'repeatStart'
          : null
        : previousMeasure?.barline === 'repeatStart' ||
            previousMeasure?.barline === 'repeatBoth'
          ? 'repeatStart'
          : null
    const firstMeasureStrings = laidOutMeasures[0]?.strings ?? []

    systems.push({
      index: systemIndex,
      x: options.startX,
      y: systemY,
      // 记录实际绘制宽度；受限行可短于画布，超宽小节行可长于配置行宽。
      width: LXM_SYSTEM_HEADER_WIDTH + targetStaffWidth,
      height: systemHeight,
      header: layoutSystemHeader({
        systemX: options.startX,
        systemY,
        staffX,
        firstMeasureStrings,
        leadingBarline
      }),
      measures: laidOutMeasures,
      techniques: [],
      techniqueLaneCount: 0
    })

    systemY += systemHeight + options.systemGapY
    pendingMeasures = []
    pendingWidth = 0
  }

  // 只允许展示层提前换行，不能突破原有紧凑上限或最小列宽；非法配置回退原规则。
  const limit = options.presentationMeasureLimit
  const presentationLimit =
    options.purpose === 'presentation' &&
    limit &&
    Number.isSafeInteger(limit) &&
    limit > 0
      ? limit
      : Infinity
  measures.forEach((measure, index) => {
    const candidate = planPending([...pendingMeasures, { measure, index }])
    const widthLimit =
      index === measures.length - 1 ? finalStaffWidthLimit : staffWidthLimit
    if (
      pendingMeasures.length > 0 &&
      (candidate.length > presentationLimit ||
        (options.density === 'compact'
          ? candidate.length > LXM_COMPACT_SYSTEM_MAX_MEASURES ||
            pendingMinimum(candidate) > widthLimit
          : pendingTotal(candidate) > widthLimit))
    ) {
      flushSystem('wrapped')
      pendingMeasures = planPending([{ measure, index }])
    } else {
      pendingMeasures = candidate
    }
    pendingWidth = pendingTotal(pendingMeasures)
  })

  // 定行展示恰好填满一行时与前行对齐。未指定上限的编辑器、导出及不足一行的尾奏
  // 保留原来的稀疏排版，避免两个短小节被过度铺满。
  flushSystem(
    pendingMeasures.length === presentationLimit ? 'wrapped' : 'final'
  )
  return systems
}
