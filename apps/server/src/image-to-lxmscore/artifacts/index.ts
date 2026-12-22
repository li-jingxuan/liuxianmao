// @env node
import { randomBytes } from 'node:crypto'
import { mkdir, open as openFile, rename, rm, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { SCORE_FILE_EXTENSION } from '@liuxianmao/lxm-editor'
import { and, eq, gt, lte, or } from 'drizzle-orm'
import type { ServerDatabase } from '../../db/connection.ts'
import { imgToLxmArtifacts } from '../../db/schema.ts'
import { HttpError, writeLog } from '../../middleware.ts'
import type { LogWriter } from '../../logger-types.ts'
import { recognitionTimeoutError, settleRecognition } from '../quota.ts'
import type {
  ArtifactInput,
  ArtifactStore,
  DownloadableArtifact,
  PublishedArtifact
} from './types.ts'
import { downloadPath } from '../constants.ts'

// 下载地址和磁盘文件使用同一随机编号。有效期从发布起算，取件无需等待清理任务即可拒绝过期请求。
const artifactIdBytes = 16
const artifactTtlMs = 30 * 60 * 1_000
const cleanupBatchSize = 100

function artifactFileName(id: string): string {
  return `${id}${SCORE_FILE_EXTENSION}`
}

/** 清理下载时显示的文件名，把路径分隔符和文件系统不允许的字符替换成下划线。 */
function safeFileName(fileName: string): string {
  const cleaned = fileName
    .normalize('NFC')
    .replace(/[\p{C}<>:"/\\|?*]/gu, '_')
    .trim()
  const base = cleaned.toLowerCase().endsWith(SCORE_FILE_EXTENSION)
    ? cleaned.slice(0, -SCORE_FILE_EXTENSION.length)
    : cleaned
  // 按 Unicode 码点截断，保证四字节字符也能连同扩展名放入常见文件系统的 255 字节限制。
  const stem = Array.from(base.replace(/^[. ]+|[. ]+$/g, ''))
    .slice(0, 60)
    .join('')
    .replace(/[. ]+$/, '')
  // Windows 的设备保留名即使带扩展名也不能作为普通文件名，已匹配的名称加下划线。
  const portableStem =
    /^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)/i.test(stem)
      ? `_${stem}`
      : stem
  return `${portableStem || '识谱结果'}${SCORE_FILE_EXTENSION}`
}

/** 只把 ENOENT 视为路径不存在，权限问题等其他文件系统错误仍交给调用方处理。 */
function isMissingFile(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT'
}

/** 磁盘文件名由固定长度的小写十六进制 ID 组成，校验后才允许拼入路径。 */
function isArtifactId(id: string): boolean {
  return id.length === artifactIdBytes * 2 && /^[0-9a-f]+$/.test(id)
}

/** 编号无效、查不到记录或文件已被移除时，使用同一条下载提示。 */
function notFound(): HttpError {
  return new HttpError(404, 'ARTIFACT_NOT_FOUND', '下载文件不存在。')
}

/** 下载记录仍在数据库、但已超过有效期时，提示用户重新识谱。 */
function expired(): HttpError {
  return new HttpError(410, 'ARTIFACT_EXPIRED', '下载文件已过期。')
}

/** 建立保存成品所需的目录。数据库连接由服务入口传入，定期清理也由它触发。 */
export async function createArtifactStore(
  dataDirectory: string,
  db: ServerDatabase,
  logger: LogWriter = { write: writeLog }
): Promise<ArtifactStore> {
  const directory = join(dataDirectory, 'img-to-lxm')
  // 在同一数据卷内写临时文件，再改名到正式目录。下载只从正式目录打开已登记的文件。
  const temporaryDirectory = join(directory, 'tmp')
  const filesDirectory = join(directory, 'files')

  await mkdir(directory, { recursive: true, mode: 0o700 })
  await Promise.all([
    mkdir(temporaryDirectory, { recursive: true, mode: 0o700 }),
    mkdir(filesDirectory, { recursive: true, mode: 0o700 })
  ])

  /** 完整写入文件并登记下载信息后，才返回供客户端使用的链接。 */
  async function publish(
    { fileName, bytes }: ArtifactInput,
    signal: AbortSignal,
    requestId: string,
    deadline: number
  ): Promise<PublishedArtifact> {
    // 写盘与获取事务锁都可能跨过截止点，SQLite 同步语句期间定时器还不能执行。
    // 提交前再核对一次绝对时刻，确保刚完成条件更新的批次若已超时仍会回滚。
    function checkDeadline() {
      signal.throwIfAborted()
      if (Date.now() >= deadline) throw recognitionTimeoutError()
    }
    checkDeadline()
    if (bytes.length === 0) throw new Error('无法发布空的识谱产物。')

    // 随机 ID 用于查找和存储。用户看到的曲名只保存在记录中，用来显示附件名。
    const id = randomBytes(artifactIdBytes).toString('hex')
    const name = safeFileName(fileName)
    const storedName = artifactFileName(id)
    const temporaryPath = join(temporaryDirectory, storedName)
    const finalPath = join(filesDirectory, storedName)
    // 跟踪本次写入的文件目前位于哪个目录，失败时据此选择要撤销的路径。
    let ownedPath: string | undefined

    try {
      // 独占创建后才记录待清理路径，避免创建失败时误删本次请求未创建的文件。
      const file = await openFile(temporaryPath, 'wx', 0o600)
      ownedPath = temporaryPath
      try {
        await file.writeFile(bytes, { signal })
      } finally {
        await file.close()
      }

      // 发布文件后才登记元数据。两者之间若取消或登记失败，撤销刚刚写出的文件。
      checkDeadline()
      await rename(temporaryPath, finalPath)
      ownedPath = finalPath
      checkDeadline()
      // 磁盘写入已结束。登记成品和结算预占一起提交，任何一步失败都回滚并移除文件。
      const expiresAt = db.transaction(
        (tx) => {
          const createdAt = Date.now()
          const expiresAt = createdAt + artifactTtlMs
          const { changes } = tx
            .insert(imgToLxmArtifacts)
            .values({
              id,
              fileName: name,
              sizeBytes: bytes.length,
              createdAt,
              expiresAt
            })
            .run()
          if (changes !== 1) throw new Error('未能登记识谱成品。')
          settleRecognition(tx, requestId)
          checkDeadline()
          return expiresAt
        },
        { behavior: 'immediate' }
      )
      // 提交后即使回包失败，链接和额度也已经生效。
      ownedPath = undefined
      return {
        fileName: name,
        downloadUrl: `${downloadPath}/${storedName}`,
        expiresAt: new Date(expiresAt).toISOString()
      }
    } catch (error) {
      if (ownedPath) {
        try {
          await rm(ownedPath, { force: true })
        } catch {
          // 保留原始失败以便上游按错误类型响应，日志仅记录固定事件，不暴露下载 ID。
          logger.write('error', 'score_recognition.artifact_rollback_failed')
        }
      }
      // Node 的文件写入取消会抛自己的 AbortError，这里恢复请求方设置的取消原因。
      signal.throwIfAborted()
      throw error
    }
  }

  /** 只有仍在有效期内、已登记且能打开的产物才会交给 HTTP 下载。 */
  async function open(id: string): Promise<DownloadableArtifact> {
    // 路由已去掉扩展名。编号格式正确后才用它查询数据库和定位文件。
    if (!isArtifactId(id)) throw notFound()
    const row = db
      .select()
      .from(imgToLxmArtifacts)
      .where(eq(imgToLxmArtifacts.id, id))
      .get()
    if (!row) throw notFound()
    if (row.expiresAt <= Date.now()) throw expired()

    // 先打开文件再返回流，使缺文件能在响应头发出前返回 404。流接管句柄并自动关闭。
    let file
    try {
      file = await openFile(join(filesDirectory, artifactFileName(id)), 'r')
    } catch (error) {
      if (isMissingFile(error)) throw notFound()
      throw error
    }
    // 打开文件期间也可能到期，此时关闭句柄并返回 410。交出流后到期不会由这里中断传输。
    if (row.expiresAt <= Date.now()) {
      await file.close()
      throw expired()
    }
    return {
      fileName: row.fileName,
      size: row.sizeBytes,
      stream: file.createReadStream()
    }
  }

  /** 按数据库的到期记录清理成品。意外退出留下的临时文件或未登记文件需要单独处理。 */
  async function sweepExpired(): Promise<void> {
    // 固定本轮开始时的截止时间，清理期间才到期的记录留给下一轮。
    const expiresBy = Date.now()
    let after: { id: string; expiresAt: number } | undefined
    do {
      // 按到期时间和主键分批推进。某个文件删除失败时留给下一轮，仍清理本轮其余记录。
      const rows = db
        .select({
          id: imgToLxmArtifacts.id,
          expiresAt: imgToLxmArtifacts.expiresAt
        })
        .from(imgToLxmArtifacts)
        .where(
          and(
            lte(imgToLxmArtifacts.expiresAt, expiresBy),
            after &&
              or(
                gt(imgToLxmArtifacts.expiresAt, after.expiresAt),
                and(
                  eq(imgToLxmArtifacts.expiresAt, after.expiresAt),
                  gt(imgToLxmArtifacts.id, after.id)
                )
              )
          )
        )
        .orderBy(imgToLxmArtifacts.expiresAt, imgToLxmArtifacts.id)
        .limit(cleanupBatchSize)
        .all()

      for (const { id } of rows) {
        // 仅从已验证的 ID 构造路径。异常元数据没有对应的合法产物路径，可直接回收记录。
        if (isArtifactId(id)) {
          try {
            await unlink(join(filesDirectory, artifactFileName(id)))
          } catch (error) {
            if (!isMissingFile(error)) {
              logger.write('error', 'score_recognition.artifact_cleanup_failed')
              continue
            }
          }
        }
        // 先删文件再删记录。若删库失败，下次看到文件不存在即可继续删库。
        db.delete(imgToLxmArtifacts).where(eq(imgToLxmArtifacts.id, id)).run()
      }
      // 满批时从最后一条记录之后继续，即使这条记录因删除失败而保留。未满批则结束本轮。
      after = rows[cleanupBatchSize - 1]
    } while (after)
  }

  // 保留正在执行的清理任务，重叠的调用可以等待同一次清理完成。
  let activeCleanup: Promise<void> | undefined
  function cleanupExpired(): Promise<void> {
    // 定时器触发与停机可能重叠，复用同一次回收，调用方可等待它完成后关闭数据库。
    activeCleanup ??= sweepExpired().finally(() => {
      activeCleanup = undefined
    })
    return activeCleanup
  }

  return { publish, open, cleanupExpired }
}
