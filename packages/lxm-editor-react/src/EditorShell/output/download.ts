// @env browser
import { downloadUrlLifetimeMs } from './constants'

/**
 * 下载已经准备好的文件，保留调用方提供的字节、文件名和媒体类型。
 * 点击只代表已经向浏览器发起下载。是否确认保存、更新编辑器基线由文件流程决定，
 * 识谱面板下载的整谱和 ZIP 副本不会改变当前文档的待导出状态。
 */
export function downloadBlob(name: string, blob: Blob): void {
  const link = document.createElement('a')
  const url = URL.createObjectURL(blob)
  try {
    link.href = url
    link.download = name
    document.body.appendChild(link)
    link.click()
  } finally {
    // 点击失败也要清理临时节点和地址，具体错误交给调用方转成各自的操作提示。
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), downloadUrlLifetimeMs)
  }
}
