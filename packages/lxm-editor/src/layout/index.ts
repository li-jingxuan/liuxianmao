import { unionMusicBounds } from './music-text/music-text-metrics'
import { layoutScoreHeader } from './structure/score-header-layout'
/**
 * 整谱布局公开门面。
 *
 * 该模块负责解析默认配置、选择当前轨道、调用 system-layout 自动断行，并构建
 * 渲染与编辑共享的命中索引；不直接参与单小节内的坐标计算。
 */

import type { ILXMDocument } from '../core/types'
import { createNumberedTrackRhythmContext } from '../core/numbered/numbered-rhythm'
import { getMusicTextRows } from '../core/music-text/music-text-rows'
import {
  LXM_LAYOUT_DEFAULT_X,
  LXM_LAYOUT_DEFAULT_Y,
  LXM_LAYOUT_DEFAULT_DENSITY,
  LXM_SYSTEM_DEFAULT_WIDTH,
  LXM_SYSTEM_GAP_Y
} from './layout-constants'
import { buildHitIndex } from './hit-test'
import type { ILXMLayout, ILXMLayoutOptions } from './layout-types'
import { chordDisplayTrack } from './music-text/chord-display'
import { layoutSystems } from './structure/system-layout'
import { layoutSystemContent } from './structure/system-content-layout'
import { buildTechniqueInsets } from './techniques/technique-spacing'
import { getChordTraversalBottomOffsets } from './techniques/technique-geometry'
export { getMeasureNumberPosition } from './structure/barline-layout'
export {
  layoutChordDiagram,
  translateChordDiagram,
  scaleChordDiagram
} from './music-text/chord-diagram-layout'

/** 没有可布局轨道时返回的空布局，保持调用方无需做 null 判断。 */
const getDefaultLayout = (options: ILXMLayoutOptions): ILXMLayout => {
  const x = options.x ?? LXM_LAYOUT_DEFAULT_X
  const y = options.y ?? LXM_LAYOUT_DEFAULT_Y

  return {
    trackId: '',
    x,
    y,
    width: 0,
    height: 0,
    systems: [],
    hitIndex: { measureBounds: [], techniqueBounds: [] }
  }
}

/**
 * 根据第一条轨道构建整谱布局。
 *
 * systemWidth 是明确传入的逻辑宽度，不读取浏览器视口，因此同一输入始终会得到
 * 相同的自动换行结果，方便服务端、测试和页面层共享。
 */
export const buildLayout = (
  document: ILXMDocument,
  options: ILXMLayoutOptions = {}
): ILXMLayout => {
  const sourceTrack = document.score.tracks[0]
  if (!sourceTrack) return getDefaultLayout(options)
  const track = chordDisplayTrack(sourceTrack, options.showChordDiagrams)
  const numberedRhythm = createNumberedTrackRhythmContext(track)
  const purpose = options.purpose ?? 'presentation'
  const editing = purpose === 'editing' ? options.paragraphEditing : undefined
  const placeholders =
    purpose === 'editing' ? options.paragraphPlaceholders : undefined

  const x = options.x ?? LXM_LAYOUT_DEFAULT_X
  const y = options.y ?? LXM_LAYOUT_DEFAULT_Y
  const systemWidth = options.systemWidth ?? LXM_SYSTEM_DEFAULT_WIDTH
  const systemGapY = options.systemGapY ?? LXM_SYSTEM_GAP_Y
  const requestedTailWidth = options.editingTailWidth ?? 0
  const editingTailWidth =
    purpose === 'editing' && Number.isFinite(requestedTailWidth)
      ? Math.max(0, requestedTailWidth)
      : 0
  const header = layoutScoreHeader(
    document.score,
    track,
    x,
    y,
    systemWidth,
    options.musicTextMetrics
  )
  const baseSystems = layoutSystems(track.measures, {
    startX: x,
    startY: y + header.height,
    measureGap: options.measureGap ?? 0,
    systemWidth,
    systemGapY,
    density: options.density ?? LXM_LAYOUT_DEFAULT_DENSITY,
    presentationMeasureLimit: options.presentationMeasureLimit,
    startBarline: track.startBarline,
    musicTextMetrics: options.musicTextMetrics,
    techniqueInsets: buildTechniqueInsets(track),
    chordTraversalBottomOffsets: getChordTraversalBottomOffsets(
      track.techniques
    ),
    numberedRhythm,
    purpose,
    editingTailWidth,
    editingNumberedMeasureId:
      editing?.kind === 'numbered'
        ? editing.measureId
        : placeholders?.numberedMeasureId
  })
  const systems = layoutSystemContent(
    track,
    baseSystems,
    systemGapY,
    options.musicTextMetrics,
    editing,
    purpose,
    purpose === 'editing' ? getMusicTextRows(document) : undefined,
    placeholders,
    numberedRhythm,
    purpose === 'editing' ? options.repeatEndingPreview : undefined,
    purpose === 'editing' ? options.repeatEndingGroupPreview : undefined
  )
  const lastSystem = systems[systems.length - 1]

  return {
    trackId: track.id,
    scoreHeader: header.labels,
    scoreHeaderHeight: header.height,
    scoreHeaderBounds: unionMusicBounds(
      header.labels.map((label) => label.bounds)
    ),
    x,
    y,
    // 稀疏行可短于 systemWidth，画布仍保留配置宽度；超宽内容可继续扩大画布。
    width: lastSystem
      ? systems.reduce(
          (maxWidth, system) =>
            Math.max(maxWidth, system.width, system.visualBounds?.width ?? 0),
          Math.max(systemWidth, lastSystem.width + editingTailWidth)
        )
      : 0,
    height: lastSystem ? lastSystem.y + lastSystem.height - y + 0.5 : 0,
    systems,
    hitIndex: buildHitIndex(track.id, systems)
  }
}

export {
  hitTestLayout,
  hitTestMusicText,
  hitTestNumbered,
  hitTestNumberedMark,
  hitTestTechnique,
  hitTestTechniqueTarget,
  hitTestTuplet
} from './hit-test'
/** 命中输入与技巧端点结果作为根入口类型提供，方便宿主封装坐标转换。 */
export type { ILXMLayoutPoint, ILXMTechniqueHitTarget } from './hit-test'
export { layoutTabCellCaret, layoutTabCellSelection } from './selection-layout'
export type {
  ILXMTabCellCaretLayout,
  ILXMTabCellSelectionRect
} from './selection-layout'
export { layoutSystems } from './structure/system-layout'

export * from './music-text/music-text-metrics'
export * from './music-text/chord-diagram-layout'
export * from './music-text/music-text-layout'

export * from './music-text/chord-display'

export * from './music-text/numbered-notation-layout'
export { translateNumberedMark } from './music-text/numbered-mark-layout'
export { getMeasureContentBottom } from './rhythm/rhythm-bounds'
export * from './structure/page-layout'
export * from './music-text/numbered-input-layout'
export * from './music-text/lyric-placeholder-layout'
