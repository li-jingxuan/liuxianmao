/** 宿主按本次上传顺序从 1 开始编号。单页完成时尚不能交付整谱。 */
export type RecognitionProgress =
  | { pageNumber: number; stage: 'recognizing' | 'converting' | 'succeeded' }
  | (RecognitionPageError & { stage: 'failed' })

type RecognitionPageError = {
  pageNumber: number
  code: string
  message: string
}

/** 宿主抛出的公开错误。仅取件链接过期或已经清理时使用 EXPIRED。 */
export interface RecognitionFailure {
  code: string
  message: string
  pages?: readonly RecognitionPageError[]
}

/** 一批连续图片只生成一份曲谱。取件信息只留在当前工作区内存。 */
export interface RecognitionResult {
  fileName: string
  downloadUrl: string
  expiresAt: string
  pageCount: number
}

/** 宿主决定如何联网和保存副本。取消时应终止传输，不再推送进度。 */
export interface ScoreRecognition {
  recognize(
    files: readonly File[],
    onProgress: (progress: RecognitionProgress) => void,
    signal: AbortSignal
  ): Promise<RecognitionResult>
  retrieve(result: RecognitionResult, signal: AbortSignal): Promise<ArrayBuffer>
  save(name: string, bytes: ArrayBuffer): Promise<void>
}
