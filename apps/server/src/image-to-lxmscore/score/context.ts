import type {
  ILXMIdFactory,
  ILXMMeasure,
  ILXMTrack
} from '@liuxianmao/lxm-editor'
import type {
  Layer,
  RecognizedMeasure,
  RecognizedTabPage
} from '../model/types.ts'

/** 关联原图、模型转录和实际落盘小节。所有序号从 1 开始，页内序号用于复核，整谱序号用于用户定位。 */
export interface SourceMeasure {
  page: RecognizedTabPage
  source: RecognizedMeasure
  pageNumber: number
  localNumber: number
  measureNumber: number
  measure: ILXMMeasure
  review(message: string, beatNumber?: number): void
  invalid(reason: string): Error
  /** 只统计校验通过且来自原图的记号。推导图和歌词占位均不能抵消整层漏识别。 */
  count(layer: Layer, amount?: number): void
}

/** 复核整谱时建立全新的上下文。各声部共用 ID 工厂，不能复用上一次试合谱产生的引用。 */
export interface ScoreContext {
  track: ILXMTrack
  ids: ILXMIdFactory
  measures: SourceMeasure[]
}
