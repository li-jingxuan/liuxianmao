import type { createArtifactStore } from './artifacts.ts'
import type { RecognizedPage } from './model-types.ts'

/** 已通过上传校验的谱页，识别时直接使用内存中的图片数据。 */
export interface UploadedImage {
  /** 在本批中的页号，从 1 开始，按上传顺序分配。 */
  pageNumber: number
  data: Buffer
  /** 从图片实际内容识别出的格式，用于告诉模型如何读取 data。 */
  mediaType: string
}

/** 单次模型调用只处理一页，接收整批共用的取消信号。 */
export type RecognitionModel = (
  image: UploadedImage,
  signal: AbortSignal
) => Promise<RecognizedPage>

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

/** 整批只发布一个成品，此处记录前端取件需要的信息。 */
export interface RecognitionResult {
  fileName: string
  downloadUrl: string
  /** 下载截止时间，使用 ISO 时间字符串。 */
  expiresAt: string
  pageCount: number
}

/** 普通 HTTP 响应和事件流共用的公开错误格式，能定位到具体页时附上 pages。 */
export interface RecognitionErrorBody {
  error: { code: string; message: string; pages?: readonly PageError[] }
}

/** 路由运行所需的组件。模型缺省时拒绝新识谱请求，已有成品仍可取件。 */
export interface RecognitionDependencies {
  model?: RecognitionModel
  artifacts: Awaited<ReturnType<typeof createArtifactStore>>
  /** 服务开始停机时触发，上传和识别都可以据此取消。 */
  shutdownSignal?: AbortSignal
}
