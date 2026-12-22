// @env browser
import {
  downloadBlob,
  type ScoreRecognition,
  type RecognitionResult
} from '@liuxianmao/lxm-editor-react'
import { readJson, request } from '../http/client'
import { recognitionPath } from './constants'
import {
  RecognitionError,
  invalidResponse,
  parseArtifact,
  parseQuota,
  publicFailure,
  readRecognitionResult
} from './protocol'

/** 忽略字符集参数。上传成功应当返回事件流，取件成功才允许读取整谱字节。 */
function mediaType(response: Response): string | undefined {
  return response.headers
    .get('content-type')
    ?.split(';')[0]
    .trim()
    .toLowerCase()
}

/** 读流静默超时与断网都按网络异常处理，工作区据此提示结果未确认。仅调用方主动中止
 * 会触发原始 signal，必须优先保留它的原因，避免迟到的读流失败覆盖取消后的批次。 */
function requestFailure(error: unknown, signal: AbortSignal): RecognitionError {
  signal.throwIfAborted()
  if (error instanceof RecognitionError) return error
  if (error instanceof SyntaxError) return invalidResponse()
  return new RecognitionError('NETWORK_ERROR', '连接中断，请检查网络后重试。')
}

// 只在查额和上传时附带环境指纹。取件即使在会话过期后也能独立完成。
const fingerprintHeader = 'X-Recognition-Fingerprint'
function requireSession(response: Response) {
  if (response.status === 401)
    throw new RecognitionError('SESSION_EXPIRED', '登录已失效，请重新登录。')
}

/** 官网只负责传输和下载。图片排序、同批重提及过期恢复由共享编辑器管理。 */
export const webRecognition = {
  async quota(fingerprint: string, signal: AbortSignal) {
    const response = await request(`${recognitionPath}/quota`, {
      method: 'GET',
      headers: { [fingerprintHeader]: fingerprint },
      signal
    })
    // HTTP 401 已能确认会话失效。其余失败继续解析业务码，区分浏览器指纹缺失和服务不可用。
    // 查额不包含上传图片，传入页数 0，防止异常响应把错误关联到当前面板中的某一页。
    requireSession(response)
    const result = await readJson(response)
    if (!response.ok) throw publicFailure(result, 0) ?? invalidResponse()
    return parseQuota(result.data)
  },

  async recognize(
    fingerprint: string,
    ...[files, onProgress, signal]: Parameters<ScoreRecognition['recognize']>
  ): Promise<RecognitionResult> {
    const count = files.length
    const body = new FormData()
    // 保留调用时的显示顺序和原图，multipart 的边界由浏览器随请求生成。
    for (const file of files) body.append('images', file)
    try {
      const response = await request(recognitionPath, {
        method: 'POST',
        headers: {
          Accept: 'text/event-stream',
          [fingerprintHeader]: fingerprint
        },
        body,
        signal
      })
      if (!response.ok) {
        requireSession(response)
        // 即使请求了 SSE，服务端也会在开始推送前用普通 JSON 报告上传、鉴权和额度错误。
        // 优先恢复业务码和出错页，代理直接返回空体或 HTML 时再按 HTTP 状态给短提示。
        const failure = publicFailure(await readJson(response), count)
        if (failure) throw failure
        if (response.status === 413)
          throw new RecognitionError(
            'UPLOAD_TOO_LARGE',
            '上传超过服务限制，请减小图片后重试。'
          )
        throw new RecognitionError(
          `HTTP_${response.status}`,
          `识谱请求失败（${response.status}），请重试。`
        )
      }
      if (mediaType(response) !== 'text/event-stream' || !response.body)
        throw invalidResponse()
      return await readRecognitionResult(
        response.body,
        count,
        onProgress,
        signal
      )
    } catch (error) {
      throw requestFailure(error, signal)
    }
  },

  async retrieve(
    { downloadUrl, expiresAt }: RecognitionResult,
    signal: AbortSignal
  ): Promise<ArrayBuffer> {
    signal.throwIfAborted()
    const { deadline } = parseArtifact(downloadUrl, expiresAt)
    const expired = new RecognitionError(
      'EXPIRED',
      '识谱结果已过期，请重新提交图片。'
    )
    if (deadline <= Date.now()) throw expired
    try {
      const response = await request(downloadUrl, { signal })
      // 清理前过期返回 410，清理后同一路径返回 404，两者都要重提。其余故障允许重试取件。
      if (response.status === 410 || response.status === 404) throw expired
      if (!response.ok)
        throw new RecognitionError(
          `HTTP_${response.status}`,
          '取件失败，请稍后重试。'
        )
      if (mediaType(response) !== 'application/json') throw invalidResponse()
      // .lxm 虽然采用 JSON 格式，下载和 ZIP 必须保留原始字节。预览时再交给 Core 解码。
      const bytes = await response.arrayBuffer()
      signal.throwIfAborted()
      if (!bytes.byteLength) throw invalidResponse()
      return bytes
    } catch (error) {
      throw requestFailure(error, signal)
    }
  },

  async save(name: string, bytes: ArrayBuffer): Promise<void> {
    // ZIP 已由面板生成。两种下载都原样交给浏览器，不触发编辑器当前谱的保存基线更新。
    const type = name.endsWith('.zip')
      ? 'application/zip'
      : 'application/json;charset=utf-8'
    try {
      downloadBlob(name, new Blob([bytes], { type }))
    } catch {
      throw new RecognitionError(
        'DOWNLOAD_FAILED',
        '浏览器未能发起下载，请重试。'
      )
    }
  }
}
