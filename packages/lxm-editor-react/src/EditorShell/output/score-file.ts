import { serializeScoreFile, type ILXMDocument } from "@liuxianmao/lxm-editor";

// 宿主和原有文件面板继续使用同一入口，导入、导出回读与服务端统一走 Core。
export {
  decodeScoreFile,
  inspectScoreFile,
  SCORE_FILE_EXTENSION,
  SCORE_FILE_LABEL,
  SCORE_FILE_MAX_BYTES,
  scoreFileName,
  serializeScoreFile,
  type ExportResult,
} from "@liuxianmao/lxm-editor";

/** 主动导出与离开确认都在实际下载时取当天日期，保留 UTF-8 JSON 内容类型。 */
export const downloadScoreFile = (
  score: ILXMDocument,
): { ok: true; name: string } | { ok: false; errors: string[] } => {
  const result = serializeScoreFile(score);
  if (!result.ok) return result;
  let url: string | undefined;
  let link: HTMLAnchorElement | undefined;
  try {
    url = URL.createObjectURL(
      new Blob([result.text], { type: "application/json;charset=utf-8" }),
    );
    link = document.createElement("a");
    link.href = url;
    link.download = result.name;
    document.body.appendChild(link);
    link.click();
    return { ok: true, name: result.name };
  } catch {
    return { ok: false, errors: ["浏览器未能发起下载，请重试。"] };
  } finally {
    link?.remove();
    const capturedUrl = url;
    // 下载交给浏览器后才释放地址，给浏览器留出读取文件的时间。
    if (capturedUrl)
      window.setTimeout(() => URL.revokeObjectURL(capturedUrl), 60_000);
  }
};
