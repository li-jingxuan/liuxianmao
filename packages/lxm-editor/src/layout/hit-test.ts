/**
 * SVG 逻辑坐标命中模块。
 *
 * 命中计算只依赖 layout 产物，避免页面根据数组下标或 CSS 尺寸重新猜测业务位置。
 */

import { getBeatCellBounds } from './rhythm/beat-cell-bounds'
import {
  LXM_STRING_HIT_RADIUS_Y,
  LXM_TECHNIQUE_TEXT_HALO_WIDTH
} from './layout-constants'
import {
  getTechniqueInkBounds,
  getTextBounds
} from './techniques/technique-geometry'
import type {
  ILXMHitIndex,
  ILXMHitTarget,
  ILXMLayout,
  ILXMMeasureHitBounds,
  ILXMSystemLayout
} from './layout-types'

/** SVG 中待命中的逻辑坐标点。 */
export interface ILXMLayoutPoint {
  x: number
  y: number
}

/** 从所有谱面行汇总小节矩形边界，供命中时快速过滤。 */
export const buildHitIndex = (
  trackId: string,
  systems: ILXMSystemLayout[]
): ILXMHitIndex => ({
  numberedMarkBounds: systems.flatMap((s) =>
    (s.numberedMarks ?? []).filter((m) => m.target)
  ),
  numberedBounds: [
    ...systems.flatMap((system) =>
      system.measures.flatMap((m) =>
        (m.numberedNotation ?? []).flatMap((n) =>
          (n.itemBounds ?? []).map((i) => ({
            ...i.bounds,
            target: {
              kind: 'numberedEvent' as const,
              trackId,
              measureId: m.id,
              eventId: n.eventId,
              itemId: i.itemId
            }
          }))
        )
      )
    ),
    ...systems.flatMap((system) =>
      system.measures.flatMap((m) =>
        (m.numberedNotation ?? []).map((n) => ({
          ...n.bounds,
          target: {
            kind: 'numberedEvent' as const,
            trackId,
            measureId: m.id,
            eventId: n.eventId,
            // 单音的数字和节奏区域属于同一编辑对象，避免悬停时来回切换成员／事件。
            ...(n.itemBounds?.length === 1
              ? { itemId: n.itemBounds[0]!.itemId }
              : {})
          }
        }))
      )
    ),
    ...systems.flatMap((system) =>
      system.measures.flatMap((m) => m.numberedInputSlots ?? [])
    )
  ],
  musicTextBounds: [
    ...systems.flatMap((system) =>
      system.measures.flatMap((m) => [
        ...(m.lyrics ?? []).map((l) => ({
          ...l.bounds,
          trackId,
          measureId: m.id,
          eventId: l.eventId,
          id: l.id,
          kind: 'lyric' as const,
          verse: l.verse
        })),
        ...(m.chordSymbols ?? []).map((b) => ({
          ...b.bounds,
          trackId,
          measureId: m.id,
          beatId: b.beatId,
          id: b.id,
          kind: 'chord' as const
        }))
      ])
    ),
    ...systems.flatMap((system) =>
      (system.musicTextCells ?? []).filter((c) => c.kind !== 'numbered')
    )
  ],
  // 真实文字排在空白单元格之前，保持既有图元点击的优先级。
  measureBounds: systems.flatMap((system) =>
    system.measures.map<ILXMMeasureHitBounds>((measure) => ({
      trackId,
      systemIndex: system.index,
      measureId: measure.id,
      x: measure.x,
      y: measure.y,
      width: measure.width,
      height: measure.height
    }))
  ),
  techniqueBounds: systems.flatMap((system) =>
    system.techniques.map((technique) => ({
      trackId,
      techniqueId: technique.techniqueId,
      systemIndex: system.index,
      ...technique.bounds,
      ...(technique.focusEndpoints
        ? { focusEndpoints: technique.focusEndpoints }
        : {})
    }))
  )
})

/**
 * 独立技巧命中避免 SVG DOM 层反推领域对象。
 *
 * 同一个跨行技巧会有多个 bounds；命中任意一个 segment 都返回同一 techniqueId。
 */
export const hitTestTechnique = (
  layout: ILXMLayout,
  point: ILXMLayoutPoint
): string | null => findTechniqueHitBounds(layout, point)?.techniqueId ?? null

/** 保护框可跨弦重叠；先选标签墨迹，再按最近的实际图元消除数组顺序偏差。 */
const findTechniqueHitBounds = (layout: ILXMLayout, point: ILXMLayoutPoint) => {
  const candidates = layout.hitIndex.techniqueBounds.filter((bounds) =>
    isPointInBounds(point, bounds)
  )
  const distanceSquared = (rect: {
    x: number
    y: number
    width: number
    height: number
  }) => {
    const dx = Math.max(rect.x - point.x, 0, point.x - rect.x - rect.width)
    const dy = Math.max(rect.y - point.y, 0, point.y - rect.y - rect.height)
    return dx * dx + dy * dy
  }
  const score = (bounds: (typeof candidates)[number]) => {
    const segment = layout.systems[bounds.systemIndex]?.techniques.find(
      (item) => item.techniqueId === bounds.techniqueId
    )
    if (!segment) return [1, Infinity]
    const onLabel = segment.texts.some((label) =>
      isPointInBounds(
        point,
        getTextBounds(label, LXM_TECHNIQUE_TEXT_HALO_WIDTH)
      )
    )
    return [
      onLabel ? 0 : 1,
      Math.min(...getTechniqueInkBounds(segment).map(distanceSquared))
    ]
  }
  return candidates
    .map((bounds) => ({ bounds, score: score(bounds) }))
    .sort((a, b) => a.score[0]! - b.score[0]! || a.score[1]! - b.score[1]!)[0]
    ?.bounds
}

export interface ILXMTechniqueHitTarget {
  techniqueId: string
  focusEndpoint: 'start' | 'end'
}

/** 命中技巧并把像素距离折叠为稳定的音乐起止端提示。 */
export const hitTestTechniqueTarget = (
  layout: ILXMLayout,
  point: ILXMLayoutPoint
): ILXMTechniqueHitTarget | null => {
  const bounds = findTechniqueHitBounds(layout, point)
  if (!bounds) return null
  const endpoints = bounds.focusEndpoints
  if (!endpoints)
    return { techniqueId: bounds.techniqueId, focusEndpoint: 'start' }
  const distanceSquared = (endpoint: { x: number; y: number }) =>
    (endpoint.x - point.x) ** 2 + (endpoint.y - point.y) ** 2
  return {
    techniqueId: bounds.techniqueId,
    focusEndpoint:
      distanceSquared(endpoints.start) <= distanceSquared(endpoints.end)
        ? 'start'
        : 'end'
  }
}

/** 判断点是否落在小节的可见矩形内，边界点属于该小节。 */
const isPointInBounds = (
  point: ILXMLayoutPoint,
  bounds: { x: number; y: number; width: number; height: number }
) =>
  point.x >= bounds.x &&
  point.x <= bounds.x + bounds.width &&
  point.y >= bounds.y &&
  point.y <= bounds.y + bounds.height

/** TAB 连音直接消费最终布局；只命中数字及括号线段附近，不占用组内空白。 */
export const hitTestTuplet = (
  layout: ILXMLayout,
  point: ILXMLayoutPoint,
  tolerance = 4
) => {
  for (const system of layout.systems) {
    for (const measure of system.measures) {
      for (const group of measure.tuplets) {
        const bracket = group.bracket
        const onBracket = bracket?.lines.some((line) => {
          const dx = line.x2 - line.x1
          const dy = line.y2 - line.y1
          const lengthSquared = dx * dx + dy * dy
          const t = lengthSquared
            ? Math.max(
                0,
                Math.min(
                  1,
                  ((point.x - line.x1) * dx + (point.y - line.y1) * dy) /
                    lengthSquared
                )
              )
            : 0
          return (
            Math.hypot(
              point.x - line.x1 - t * dx,
              point.y - line.y1 - t * dy
            ) <=
            tolerance + bracket.strokeWidth / 2
          )
        })
        if (
          isPointInBounds(point, getTextBounds(group.label, tolerance)) ||
          onBracket
        )
          return {
            trackId: layout.trackId,
            measureId: measure.id,
            tupletId: group.id,
            beatIds: group.beatIds
          }
      }
    }
  }
  return null
}

/**
 * 将逻辑坐标转换为稳定编辑目标。
 *
 * 关键算法：先按小节边界过滤，再使用 beat slot 的水平列范围和弦线容错范围
 * 判断。这样小节换行只影响坐标，不会改变返回的 measureId / beatId / string。
 */
export const hitTestLayout = (
  layout: ILXMLayout,
  point: ILXMLayoutPoint
): ILXMHitTarget | null => {
  // 判断是否在小节内
  const bounds = layout.hitIndex.measureBounds.find((item) =>
    isPointInBounds(point, item)
  )
  if (!bounds) return null

  const system = layout.systems[bounds.systemIndex]
  // 找到命中的小节
  const measure = system?.measures.find((item) => item.id === bounds.measureId)
  if (!measure) return null

  // 命中和选框必须共享完全相同的 Beat 单元格边界。如果两处分别推导中点，后续
  // 修改其中一处时很容易再次出现“点击属于 A Beat，但高亮画在 B 区域”的偏差。
  // 这里仍按 x 排序后使用 find；公共边界点会稳定归入顺序靠前的 Beat，与修复前
  // 的右边界包含规则保持一致。
  const beatsByX = [...measure.beats].sort((left, right) => left.x - right.x)
  const beat = beatsByX.find((item) => {
    const cellBounds = getBeatCellBounds(measure, item.id)
    return (
      cellBounds !== null &&
      point.x >= cellBounds.left &&
      point.x <= cellBounds.right
    )
  })
  if (!beat) return null

  const continuation = measure.notes.find(
    (note) => note.beatId === beat.id && note.tabContinuation
  )
  if (
    continuation &&
    point.y >= measure.strings[0]!.y1 - LXM_STRING_HIT_RADIUS_Y &&
    point.y <= measure.strings.at(-1)!.y1 + LXM_STRING_HIT_RADIUS_Y
  )
    return {
      trackId: layout.trackId,
      systemIndex: bounds.systemIndex,
      measureId: measure.id,
      beatId: beat.id,
      string: 3
    }

  const string = measure.strings.find(
    (item) => Math.abs(point.y - item.y1) <= LXM_STRING_HIT_RADIUS_Y + 1e-9
  )
  if (!string) return null

  return {
    trackId: layout.trackId,
    systemIndex: bounds.systemIndex,
    measureId: measure.id,
    beatId: beat.id,
    string: string.index
  }
}

/** 文本位于独立区域，先于技巧和 TAB 命中；只返回稳定业务目标。 */
export const hitTestMusicText = (layout: ILXMLayout, point: ILXMLayoutPoint) =>
  layout.hitIndex.musicTextBounds?.find((bounds) =>
    isPointInBounds(point, bounds)
  ) ?? null

/** 独立简谱命中不读取 TAB 单元格。 */
export const hitTestNumbered = (layout: ILXMLayout, point: ILXMLayoutPoint) =>
  layout.hitIndex.numberedBounds?.find((b) => isPointInBounds(point, b))
    ?.target ?? null

/** 曲线用采样线段的真实距离命中，不能让整个弧线矩形抢走音符点击。 */
export const hitTestNumberedMark = (
  layout: ILXMLayout,
  point: ILXMLayoutPoint,
  tolerance = 5
) => {
  for (const mark of layout.hitIndex.numberedMarkBounds ?? []) {
    if (
      !mark.path ||
      !mark.target ||
      !isPointInBounds(point, {
        x: mark.bounds.x - tolerance,
        y: mark.bounds.y - tolerance,
        width: mark.bounds.width + tolerance * 2,
        height: mark.bounds.height + tolerance * 2
      })
    )
      continue
    const values =
      mark.path.d.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi)?.map(Number) ?? []
    const cubic = mark.path.d.includes('C')
    let previous = { x: values[0]!, y: values[1]! }
    for (let i = 1; i <= 24; i++) {
      const t = i / 24,
        u = 1 - t
      const next = cubic
        ? {
            x:
              u * u * u * values[0]! +
              3 * u * u * t * values[2]! +
              3 * u * t * t * values[4]! +
              t * t * t * values[6]!,
            y:
              u * u * u * values[1]! +
              3 * u * u * t * values[3]! +
              3 * u * t * t * values[5]! +
              t * t * t * values[7]!
          }
        : {
            x: u * u * values[0]! + 2 * u * t * values[2]! + t * t * values[4]!,
            y: u * u * values[1]! + 2 * u * t * values[3]! + t * t * values[5]!
          }
      const dx = next.x - previous.x,
        dy = next.y - previous.y,
        length = dx * dx + dy * dy
      const f = length
        ? Math.max(
            0,
            Math.min(
              1,
              ((point.x - previous.x) * dx + (point.y - previous.y) * dy) /
                length
            )
          )
        : 0
      if (
        Math.hypot(
          point.x - previous.x - f * dx,
          point.y - previous.y - f * dy
        ) <= tolerance
      )
        return {
          markId: mark.markId,
          target: {
            kind: 'numberedEvent' as const,
            trackId: layout.trackId,
            ...mark.target
          }
        }
      previous = next
    }
  }
  return null
}
