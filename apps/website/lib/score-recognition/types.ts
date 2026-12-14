/** 后端可能附带其他字段，向面板转发时只选用公开的错误码和原因。 */
export type FailureReason = Record<string, unknown> & {
  code: string
  message: string
}

export interface Artifact {
  downloadUrl: string
  expiresAt: string
  /** 本地检查有效期使用毫秒时间戳，原始时间字符串仍交给编辑器批次。 */
  deadline: number
}
