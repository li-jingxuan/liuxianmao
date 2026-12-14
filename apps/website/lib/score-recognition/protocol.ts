import type {
  RecognitionFailure,
  RecognitionProgress,
  RecognitionResult
} from '@liuxianmao/lxm-editor-react'
import { isRecord } from '../http/client'
import { readSse } from '../http/sse'
import type { ResponseBody } from '../http/types'
import { downloadPath } from './constants'
import type { Artifact, FailureReason } from './types'

/** 只向面板交付约定的公开字段，避免把代理页面、下载凭证或底层异常带入提示。 */
export class RecognitionError extends Error implements RecognitionFailure {
  constructor(
    readonly code: string,
    message: string,
    readonly pages?: RecognitionFailure['pages']
  ) {
    super(message)
  }
}

export function invalidResponse(): RecognitionError {
  return new RecognitionError('INVALID_RESPONSE', '识谱服务响应异常，请重试。')
}

function hasReason(value: unknown): value is FailureReason {
  return (
    isRecord(value) &&
    typeof value.code === 'string' &&
    value.code.trim() !== '' &&
    typeof value.message === 'string' &&
    value.message.trim() !== ''
  )
}

// 服务从 1 开始编号。进度和失败清单都只能引用此次实际提交的页，不能按可变的界面列表解释。
function isPage(value: unknown, count: number): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= count
  )
}

/** 上传校验返回的 JSON 和流内 failed 事件共用 { error }，错误页保留原位换图所需的原因。 */
export function publicFailure(
  body: unknown,
  count: number
): RecognitionError | undefined {
  if (!isRecord(body) || !hasReason(body.error)) return
  const { code, message, pages } = body.error
  if (pages === undefined) return new RecognitionError(code, message)
  if (!Array.isArray(pages)) throw invalidResponse()
  const problems = pages.map((page: unknown) => {
    if (!hasReason(page) || !isPage(page.pageNumber, count))
      throw invalidResponse()
    return {
      pageNumber: page.pageNumber,
      code: page.code,
      message: page.message
    }
  })
  return new RecognitionError(code, message, problems)
}

/** 通过阶段区分进度和失败原因，面板只接收本次上传中真实存在的页号。 */
function parseProgress(data: unknown, count: number): RecognitionProgress {
  if (!isRecord(data) || !isPage(data.pageNumber, count))
    throw invalidResponse()
  const { pageNumber, stage } = data
  if (
    stage === 'recognizing' ||
    stage === 'converting' ||
    stage === 'succeeded'
  ) {
    return { pageNumber, stage }
  }
  if (stage === 'failed' && hasReason(data)) {
    return { pageNumber, stage, code: data.code, message: data.message }
  }
  throw invalidResponse()
}

/** completed 和实际取件各检查一次，确保返回值是取件路径，域名只由 HTTP 客户端指定。 */
export function parseArtifact(
  downloadUrl: unknown,
  expiresAt: unknown
): Artifact {
  if (
    typeof downloadUrl !== 'string' ||
    !downloadPath.test(downloadUrl) ||
    typeof expiresAt !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(
      expiresAt
    )
  )
    throw invalidResponse()
  const deadline = Date.parse(expiresAt)
  if (!Number.isFinite(deadline)) throw invalidResponse()
  return { downloadUrl, expiresAt, deadline }
}

/** 完成事件必须覆盖本次提交的全部页。同一文件名也用于 ZIP 条目，不能带目录。 */
function parseResult(data: unknown, count: number): RecognitionResult {
  if (!isRecord(data)) throw invalidResponse()
  const { fileName, pageCount } = data
  if (
    pageCount !== count ||
    typeof fileName !== 'string' ||
    !/^[^/\\\p{C}]+\.lxm$/u.test(fileName)
  )
    throw invalidResponse()
  const { downloadUrl, expiresAt } = parseArtifact(
    data.downloadUrl,
    data.expiresAt
  )
  return { fileName, downloadUrl, expiresAt, pageCount }
}

/** 单页 succeeded 仅表示本页处理完毕。只有整批 completed 才能交付可取件的曲谱。 */
export async function readRecognitionResult(
  body: ResponseBody,
  count: number,
  onProgress: (progress: RecognitionProgress) => void,
  signal: AbortSignal
): Promise<RecognitionResult> {
  for await (const { type, data } of readSse(body, signal)) {
    // 允许服务将来添加文本心跳等扩展事件，只有协议内的三种事件需要解析 JSON。
    if (type !== 'page' && type !== 'completed' && type !== 'failed') continue
    const payload: unknown = JSON.parse(data)
    if (type === 'failed')
      throw publicFailure(payload, count) ?? invalidResponse()
    if (type === 'completed') return parseResult(payload, count)
    onProgress(parseProgress(payload, count))
  }
  throw new RecognitionError(
    'INCOMPLETE_RESPONSE',
    '未收到完整识谱结果，请重试。'
  )
}
