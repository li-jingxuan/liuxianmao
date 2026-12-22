import type { ArtifactStore, PublishedArtifact } from './artifacts/types.ts'
import type {
  Correction,
  Layer,
  RecognizedPage,
  RecognizedTabPage
} from './model/types.ts'
import type { createRecognitionQuota } from './quota.ts'
import type { ModelQueue } from './model-queue.ts'
import type { LogWriter } from '../logger-types.ts'

/** 已通过上传校验的谱页，识别时直接使用内存中的图片数据。 */
export interface UploadedImage {
  /** 在本批中的页号，从 1 开始，按上传顺序分配。 */
  pageNumber: number
  data: Buffer
  /** 从图片实际内容识别出的格式，用于告诉模型如何读取 data。 */
  mediaType: string
}

/** 只授权复核指定页内的字段和范围。小节号沿用原图页内序号，不能使用合谱后的全曲编号。 */
export interface ReviewTarget {
  pageNumber: number
  ranges: {
    first: number
    last: number
    beat?: number
    gapsOnly?: boolean
    field: Layer
    reason: string
  }[]
}

/** 保留原有逐页调用签名。未提供复核能力时仍执行相同的发布检查，禁止放行明显漏层的谱。 */
export interface RecognitionModel {
  (image: UploadedImage, signal: AbortSignal): Promise<RecognizedPage>
  review?(
    image: UploadedImage,
    page: RecognizedTabPage,
    target: ReviewTarget,
    signal: AbortSignal
  ): Promise<Correction>
}

/** 前端可用页号找到问题图片，用错误码区分原因并展示中文提示。 */
export interface PageError {
  pageNumber: number
  code: string
  message: string
}

/** 逐页进度。开始合谱前可以收到 converting，整批成品保存成功后才发送 succeeded。 */
export type PageProgress =
  | { pageNumber: number; stage: 'recognizing' | 'converting' | 'succeeded' }
  | (PageError & { stage: 'failed' })

/** 页号对应原图，小节号对应合并后的编辑器位置，拍位是该小节内从 1 开始的节拍序号。 */
export interface RecognitionReview {
  pageNumber: number
  measureNumber: number
  beatNumber?: number
  message: string
}

/** 整批只发布一个成品，复核提示随成功响应返回，不写入曲谱或取件记录。 */
export interface RecognitionResult extends PublishedArtifact {
  pageCount: number
  reviews?: RecognitionReview[]
}

/** 路由与 SSE failed 共用的公开错误，能定位到具体页时附上 pages。普通 JSON 由中间件统一封装。 */
export interface RecognitionErrorBody {
  error: { code: string; message: string; pages?: readonly PageError[] }
}

/** 模型或额度配置缺失时拒绝新识谱，已有成品仍可凭链接取件。 */
export interface RecognitionDependencies {
  /** 由服务入口统一注入，所有批次与两种响应格式均共享同一份队列。 */
  modelQueue: ModelQueue
  logger?: LogWriter
  model?: RecognitionModel
  quota?: ReturnType<typeof createRecognitionQuota>
  artifacts: ArtifactStore
  /** 服务开始停机时触发，上传和识别都可以据此取消。 */
  shutdownSignal?: AbortSignal
}
