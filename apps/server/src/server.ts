// @env node
import { once } from "node:events";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import Koa from "koa";
import { loadLocalEnvironment, readConfig } from "./config.ts";
import { shutdownTimeoutMs } from "./constants.ts";
import { openDatabase } from "./db/connection.ts";
import { runMigrations } from "./db/migrate.ts";
import { createArtifactStore } from "./image-to-lxmscore/artifacts.ts";
import { cleanupIntervalMs } from "./image-to-lxmscore/constants.ts";
import { createRecognitionModel } from "./image-to-lxmscore/model.ts";
import { createDevRequestLogger, createLogger } from "./logger.ts";
import { createLoggingMiddleware, writeLog } from "./middleware.ts";
import { createRouter } from "./router/index.ts";
import type { AppOptions } from "./server-types.ts";

/**
 * 组装 Koa 应用和路由，监听端口与数据库生命周期由调用方管理。
 * 测试可提供自己的状态回调，并直接通过 app.callback() 发起请求。
 */
export function createApp(options: AppOptions): Koa {
  const app = new Koa();
  const { requestLog, errorResponse, logRequestError } =
    createLoggingMiddleware(options.logger);
  const router = createRouter({ ...options, logRequestError });
  // Koa 也会在发送流响应时触发 error 事件，经同一出口处理，避免默认日志输出异常堆栈。
  app.on("error", logRequestError);
  // 访问日志覆盖整个请求，统一错误响应包住路由分发及方法检查。
  app.use(requestLog);
  if (options.devRequestLogger) app.use(options.devRequestLogger);
  app.use(errorResponse);
  app.use(router.routes());
  app.use(router.allowedMethods());
  return app;
}

/**
 * 直接执行入口时，依次验证配置、打开数据库、迁移和监听。只有启动完成才接流。
 * 迁移或监听失败时记录错误，关闭数据库和日志，并设置退出码。
 */
async function startServer(): Promise<void> {
  const args = process.argv.slice(2);
  const container = args.includes("--container");
  if (!container) loadLocalEnvironment();
  const { host, port, dataDirectory } = readConfig(process.env, args);
  const apiKey = process.env.API_KEY?.trim();
  if ((container || process.env.API_KEY !== undefined) && !apiKey) {
    throw new Error("API_KEY 不能为空。");
  }
  const logger = createLogger(dataDirectory);
  let database: ReturnType<typeof openDatabase> | undefined;
  let server: ReturnType<typeof createServer>;
  let artifacts: Awaited<ReturnType<typeof createArtifactStore>>;
  const stopping = new AbortController();
  // 路由通过闭包读取最新状态。启动完成后置为 true，收到停机信号时立即清零。
  let accepting = false;

  try {
    // 生产只安装运行依赖。等本地开发启动时再加载终端中间件。
    const devRequestLogger = args.includes("--dev")
      ? await createDevRequestLogger()
      : undefined;
    database = openDatabase(dataDirectory);
    const { db } = database;
    // 只有迁移成功后才开始监听，避免并发请求读到尚未就绪的 schema。
    runMigrations(database);
    artifacts = await createArtifactStore(dataDirectory, db, logger);
    const app = createApp({
      checkDatabase: () => {
        db.get(sql`SELECT 1`);
      },
      isAccepting: () => accepting,
      logger,
      devRequestLogger,
      recognition: {
        artifacts,
        model: apiKey ? createRecognitionModel(apiKey) : undefined,
        shutdownSignal: stopping.signal,
      },
    });
    server = createServer(app.callback());
    // 先挂监听结果，再调用 listen，端口冲突等异步错误会进入下方的清理分支。
    const listening = once(server, "listening");
    server.listen(port, host);
    await listening;
  } catch (error) {
    database?.sqlite.close();
    // 配置错误在打开日志前已检查。此处只记固定分类，避免驱动或模型配置异常把运行数据带进日志。
    const code =
      error instanceof Error && "code" in error && error.code === "EADDRINUSE"
        ? "EADDRINUSE"
        : "SERVER_START_FAILED";
    logger.write("error", "server.start_failed", {
      code,
      reason: "启动失败。",
    });
    await logger.close();
    process.exitCode = 1;
    return;
  }

  let cleanup: Promise<void> | undefined;
  function cleanupArtifacts(): void {
    if (cleanup) return;
    cleanup = artifacts
      .cleanupExpired()
      .catch(() => {
        logger.write("error", "score_recognition.cleanup_failed");
      })
      .finally(() => {
        cleanup = undefined;
      });
  }
  cleanupArtifacts();
  const cleanupTimer = setInterval(cleanupArtifacts, cleanupIntervalMs);
  cleanupTimer.unref();

  /** 撤销就绪、停止接收连接，最后关闭数据库。重复信号复用当前停机过程。 */
  function shutdown(signal: NodeJS.Signals): void {
    if (!accepting) return;
    accepting = false;
    stopping.abort();
    clearInterval(cleanupTimer);
    logger.write("info", "server.stopping", { signal });

    // 到期时切断仍在处理的连接并标记非零退出。数据库由 close 回调统一关闭。
    const forceClose = setTimeout(() => {
      process.exitCode = 1;
      logger.write("error", "server.shutdown_timeout", {
        timeoutMs: shutdownTimeoutMs,
      });
      server.closeAllConnections();
    }, shutdownTimeoutMs);

    // 停止接收新连接。等已建立的 HTTP 连接排空后，再释放进程持有的数据库连接。
    server.close((error) => {
      void finishShutdown(error);
    });

    async function finishShutdown(error?: Error): Promise<void> {
      // 回收任务可能在等磁盘操作。让它结束后再关库，否则文件已删时来不及删除对应记录。
      await cleanup;
      clearTimeout(forceClose);
      process.off("SIGINT", onInterrupt);
      process.off("SIGTERM", onTerminate);
      try {
        database?.sqlite.close();
        if (error) throw error;
        logger.write("info", "server.stopped");
      } catch {
        process.exitCode = 1;
        logger.write("error", "server.shutdown_failed");
      }
      try {
        await logger.close();
      } catch {
        process.exitCode = 1;
        writeLog("error", "server.log_close_failed");
      }
    }
  }

  // 保留具名的信号回调，完成停机后可精确移除。支持本地 Ctrl+C 和容器停止。
  const onInterrupt = () => shutdown("SIGINT");
  const onTerminate = () => shutdown("SIGTERM");
  process.on("SIGINT", onInterrupt);
  process.on("SIGTERM", onTerminate);
  accepting = true;
  logger.write("info", "server.listening", { host, port });
}

// Node 24 的新旧小版本都可通过入口路径识别直接运行，开发和编译产物共用启动逻辑。
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  startServer().catch((error: unknown) => {
    writeLog("error", "server.start_failed", {
      reason:
        error instanceof Error &&
        /^(?:PORT|DATA_DIR|API_KEY|启动只接受|容器启动)/.test(error.message)
          ? error.message
          : "启动失败。",
    });
    process.exitCode = 1;
  });
}
