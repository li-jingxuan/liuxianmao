import { serializeScoreFile, type ILXMDocument } from '@liuxianmao/lxm-editor'
import { downloadBlob } from './download'

// 宿主和原有文件面板继续使用同一入口，导入、导出回读与服务端统一走 Core。
export {
  decodeScoreFile,
  inspectScoreFile,
  SCORE_FILE_EXTENSION,
  SCORE_FILE_LABEL,
  SCORE_FILE_MAX_BYTES,
  scoreFileName,
  serializeScoreFile,
  type ExportResult
} from '@liuxianmao/lxm-editor'

/** 主动导出与离开确认都在实际下载时取当天日期，保留 UTF-8 JSON 内容类型。 */
export const downloadScoreFile = (
  score: ILXMDocument
): { ok: true; name: string } | { ok: false; errors: string[] } => {
  const result = serializeScoreFile(score)
  if (!result.ok) return result
  try {
    downloadBlob(
      result.name,
      new Blob([result.text], { type: 'application/json;charset=utf-8' })
    )
    return { ok: true, name: result.name }
  } catch {
    return { ok: false, errors: ['浏览器未能发起下载，请重试。'] }
  }
}
