// @env node
import { randomBytes } from "node:crypto";
import { mkdir, open as openFile, rename, rm, unlink } from "node:fs/promises";
import { join } from "node:path";
import { and, eq, gt, lte, or } from "drizzle-orm";
import { imgToLxmArtifacts } from "../db/schema.ts";
import { HttpError, writeLog } from "../middleware.ts";
import type { LogWriter } from "../logger-types.ts";
import type {
  ArtifactInput,
  ArtifactStore,
  DownloadableArtifact,
  PublishedArtifact,
  ServerDatabase,
} from "./artifact-types.ts";
import {
  artifactIdBytes,
  artifactTtlMs,
  cleanupBatchSize,
  downloadPath,
} from "./constants.ts";

/** 将曲名规范为附件显示名，去除路径分隔符、控制字符及跨平台文件名的保留字符。 */
function safeFileName(fileName: string): string {
  const cleaned = fileName
    .normalize("NFC")
    .replace(/[\p{C}<>:"/\\|?*]/gu, "_")
    .trim()
    .replace(/\.lxm$/i, "")
    .replace(/^[. ]+|[. ]+$/g, "");
  // 按 Unicode 码点截断，保证四字节字符也能连同扩展名放入常见文件系统的 255 字节限制。
  const stem = Array.from(cleaned)
    .slice(0, 60)
    .join("")
    .replace(/[. ]+$/, "");
  const portableStem =
    /^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)/i.test(stem)
      ? `_${stem}`
      : stem;
  return `${portableStem || "识谱结果"}.lxm`;
}

function isMissingFile(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

function isArtifactId(id: string): boolean {
  return id.length === artifactIdBytes * 2 && /^[0-9a-f]+$/.test(id);
}

function notFound(): HttpError {
  return new HttpError(404, "ARTIFACT_NOT_FOUND", "下载文件不存在。");
}

function expired(): HttpError {
  return new HttpError(410, "ARTIFACT_EXPIRED", "下载文件已过期。");
}

/** 初始化同一数据卷下的私有产物目录。定时任务和数据库连接由服务入口管理。 */
export async function createArtifactStore(
  dataDirectory: string,
  db: ServerDatabase,
  logger: LogWriter = { write: writeLog },
): Promise<ArtifactStore> {
  const directory = join(dataDirectory, "img-to-lxm");
  const temporaryDirectory = join(directory, "tmp");
  const filesDirectory = join(directory, "files");

  await mkdir(directory, { recursive: true, mode: 0o700 });
  await Promise.all([
    mkdir(temporaryDirectory, { recursive: true, mode: 0o700 }),
    mkdir(filesDirectory, { recursive: true, mode: 0o700 }),
  ]);

  async function publish(
    { fileName, bytes }: ArtifactInput,
    signal: AbortSignal,
  ): Promise<PublishedArtifact> {
    signal.throwIfAborted();
    if (bytes.length === 0) throw new Error("无法发布空的识谱产物。");

    const id = randomBytes(artifactIdBytes).toString("hex");
    const name = safeFileName(fileName);
    const temporaryPath = join(temporaryDirectory, `${id}.lxm`);
    const finalPath = join(filesDirectory, `${id}.lxm`);
    let ownedPath: string | undefined;

    try {
      // 独占创建后才记录待清理路径，避免创建失败时误删本次请求未创建的文件。
      const file = await openFile(temporaryPath, "wx", 0o600);
      ownedPath = temporaryPath;
      try {
        await file.writeFile(bytes, { signal });
      } finally {
        await file.close();
      }

      // 发布文件后才登记元数据。两者之间若取消或登记失败，撤销刚刚写出的文件。
      signal.throwIfAborted();
      await rename(temporaryPath, finalPath);
      ownedPath = finalPath;
      signal.throwIfAborted();
      const createdAt = Date.now();
      const expiresAt = createdAt + artifactTtlMs;
      db.insert(imgToLxmArtifacts)
        .values({
          id,
          fileName: name,
          sizeBytes: bytes.length,
          createdAt,
          expiresAt,
        })
        .run();
      return {
        fileName: name,
        downloadUrl: `${downloadPath}/${id}.lxm`,
        expiresAt: new Date(expiresAt).toISOString(),
      };
    } catch (error) {
      if (ownedPath) {
        try {
          await rm(ownedPath, { force: true });
        } catch {
          // 保留原始失败以便上游按错误类型响应，日志仅记录固定事件，不暴露下载 ID。
          logger.write("error", "score_recognition.artifact_rollback_failed");
        }
      }
      // Node 的文件写入取消会抛自己的 AbortError，这里恢复请求方设置的取消原因。
      signal.throwIfAborted();
      throw error;
    }
  }

  async function open(id: string): Promise<DownloadableArtifact> {
    // 路由负责剥离固定扩展名；裸 ID 校验通过后才查库和拼路径。
    if (!isArtifactId(id)) throw notFound();
    const row = db
      .select()
      .from(imgToLxmArtifacts)
      .where(eq(imgToLxmArtifacts.id, id))
      .get();
    if (!row) throw notFound();
    if (row.expiresAt <= Date.now()) throw expired();

    // 先打开文件再返回流，使缺文件能在响应头发出前返回 404。流接管句柄并自动关闭。
    let file;
    try {
      file = await openFile(join(filesDirectory, `${id}.lxm`), "r");
    } catch (error) {
      if (isMissingFile(error)) throw notFound();
      throw error;
    }
    if (row.expiresAt <= Date.now()) {
      await file.close();
      throw expired();
    }
    return {
      fileName: row.fileName,
      size: row.sizeBytes,
      stream: file.createReadStream(),
    };
  }

  async function sweepExpired(): Promise<void> {
    const expiresBy = Date.now();
    let after: { id: string; expiresAt: number } | undefined;
    do {
      // 按到期时间和主键分批推进。某个文件删除失败时留给下一轮，仍清理本轮其余记录。
      const rows = db
        .select({
          id: imgToLxmArtifacts.id,
          expiresAt: imgToLxmArtifacts.expiresAt,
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
                  gt(imgToLxmArtifacts.id, after.id),
                ),
              ),
          ),
        )
        .orderBy(imgToLxmArtifacts.expiresAt, imgToLxmArtifacts.id)
        .limit(cleanupBatchSize)
        .all();

      for (const { id } of rows) {
        // 仅从已验证的 ID 构造路径。异常元数据没有对应的合法产物路径，可直接回收记录。
        if (isArtifactId(id)) {
          try {
            await unlink(join(filesDirectory, `${id}.lxm`));
          } catch (error) {
            if (!isMissingFile(error)) {
              logger.write(
                "error",
                "score_recognition.artifact_cleanup_failed",
              );
              continue;
            }
          }
        }
        // 先删文件再删记录。若删库失败，下次看到文件不存在即可继续删库。
        db.delete(imgToLxmArtifacts).where(eq(imgToLxmArtifacts.id, id)).run();
      }
      after = rows[cleanupBatchSize - 1];
    } while (after);
  }

  let activeCleanup: Promise<void> | undefined;
  function cleanupExpired(): Promise<void> {
    // 定时器触发与停机可能重叠，复用同一次回收，调用方可等待它完成后关闭数据库。
    activeCleanup ??= sweepExpired().finally(() => {
      activeCleanup = undefined;
    });
    return activeCleanup;
  }

  return { publish, open, cleanupExpired };
}
