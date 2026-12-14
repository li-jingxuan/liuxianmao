import type { ReadStream } from 'node:fs'
import type { openDatabase } from '../db/connection.ts'

/** 复用服务入口打开的数据库连接类型，产物存储与服务共用连接。 */
export type ServerDatabase = ReturnType<typeof openDatabase>['db']

/** 等待发布的完整谱文件。 */
export interface ArtifactInput {
  /** 用于生成下载时显示的文件名，发布时会替换文件名中的保留字符。 */
  fileName: string
  /** 待写入磁盘的谱文件原始字节，发布时要求至少有一个字节。 */
  bytes: Buffer
}

/** 文件写入并登记成功后返回给识谱调用方的下载信息。 */
export interface PublishedArtifact {
  /** 规范化后的附件名，带 `.lxm` 扩展名。 */
  fileName: string
  /** 服务内的下载路径，包含随机产物 ID 和 `.lxm` 扩展名。 */
  downloadUrl: string
  /** 到期时刻的 ISO 8601 字符串，达到该时刻即停止接受新的下载。 */
  expiresAt: string
}

/** 通过有效期检查且已经打开的文件，可直接用于 HTTP 下载。 */
export interface DownloadableArtifact {
  /** 下载响应使用的附件名。 */
  fileName: string
  /** 发布时登记的文件字节数，可用于设置响应的 Content-Length。 */
  size: number
  /** 读取时持有文件句柄，流结束或被销毁时自动关闭句柄。 */
  stream: ReadStream
}

export interface ArtifactStore {
  /** 用服务端请求编号结算本批预占，发布失败时清理本次写入的文件。 */
  publish: (
    input: ArtifactInput,
    signal: AbortSignal,
    requestId: string
  ) => Promise<PublishedArtifact>
  /** 按成品编号打开文件，传入的编号不带 `.lxm` 扩展名。 */
  open: (id: string) => Promise<DownloadableArtifact>
  /** 回收已到期的产物，同一实例的重叠调用等待同一轮任务。 */
  cleanupExpired: () => Promise<void>
}
