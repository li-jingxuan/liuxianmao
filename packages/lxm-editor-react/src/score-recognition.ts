/** 宿主按本次上传顺序从 1 开始编号。单页完成时尚不能交付整谱。 */
export type RecognitionProgress =
  | { pageNumber: number; stage: 'recognizing' | 'converting' | 'succeeded' }
  | (RecognitionPageError & { stage: 'failed' })

type RecognitionPageError = {
  pageNumber: number
  code: string
  message: string
}

/** 宿主抛出的公开错误。上传未收到终态用 RESULT_UNKNOWN，仅取件链接失效用 EXPIRED。 */
export interface RecognitionFailure {
  code: string
  message: string
  pages?: readonly RecognitionPageError[]
}

/** 自动处理后建议复核的位置。页号按上传顺序，小节号按合并后的整谱，均从 1 开始。 */
export interface RecognitionReview {
  pageNumber: number
  measureNumber: number
  /** 小节内从 1 开始的节拍序号。只有小节级定位时省略，不推断为第一拍。 */
  beatNumber?: number
  message: string
}

/** 一批连续图片只生成一份曲谱。取件信息只留在当前工作区内存。 */
export interface RecognitionResult {
  fileName: string
  downloadUrl: string
  expiresAt: string
  pageCount: number
  reviews?: readonly RecognitionReview[]
}

/** 账号和浏览器额度由宿主合并计算。只有 ready 的余额可以用于判断能否上传。 */
export interface RecognitionAccessState {
  phase:
    | 'loading'
    | 'guest'
    | 'first'
    | 'checking'
    | 'blocked'
    | 'error'
    | 'expired'
    | 'ready'
  quota?: { limit: number; remaining: number; resetAt: string }
}

/** 读取快照和订阅不会启用指纹。用户主动开始时由宿主处理登录、环境检查和首次查额。 */
export interface RecognitionAccess {
  getState: () => RecognitionAccessState
  subscribe: (listener: () => void) => () => void
  start: () => void
  refresh: () => void
}

/** 宿主决定如何联网和保存副本。取消时应终止传输，不再推送进度。 */
export interface ScoreRecognition {
  /** 未接入额度的宿主沿用原流程。接入后由宿主在上传结束时刷新，取件不受限制。 */
  access?: RecognitionAccess
  recognize(
    files: readonly File[],
    onProgress: (progress: RecognitionProgress) => void,
    signal: AbortSignal
  ): Promise<RecognitionResult>
  retrieve(result: RecognitionResult, signal: AbortSignal): Promise<ArrayBuffer>
  save(name: string, bytes: ArrayBuffer): Promise<void>
}
