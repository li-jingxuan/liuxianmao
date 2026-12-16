import type { z } from 'zod'
import type { correctionSchema, recognitionOutputSchema } from './schema.ts'

export type Correction = z.infer<typeof correctionSchema>
export type Layer = Correction['changes'][number]['field']

// 从模型输出校验规则中取出谱页、小节和节拍的类型，避免转换层各自维护一套字段。
type TabContent = NonNullable<z.infer<typeof recognitionOutputSchema>['tab']>
type MeasureContent = TabContent['measures'][number]
type BeatContent = MeasureContent['beats'][number]

/** 模型用 null 表示未知信息，模块内部也允许直接省略这些字段。每个小节都要提供节拍列表。 */
export type RecognizedMeasure = Partial<Omit<MeasureContent, 'beats'>> & {
  beats: (Omit<BeatContent, 'chord' | 'diagramRef'> &
    Partial<Pick<BeatContent, 'chord' | 'diagramRef'>>)[]
}

/** 可进入合谱流程的一页六线谱，仍需检查拍号、时值和跨页衔接。 */
export type RecognizedTabPage = Partial<Omit<TabContent, 'measures'>> & {
  kind: 'tab'
  reason?: string
  measures: RecognizedMeasure[]
}

/** 单页识别的三种结果，无法继续转换的图片附有可展示的原因。 */
export type RecognizedPage =
  | RecognizedTabPage
  | { kind: 'not_tab'; reason: string }
  | { kind: 'unreadable'; reason: string }
