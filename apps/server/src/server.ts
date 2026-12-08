import { once } from "node:events";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import Koa from "koa";
import { readConfig } from "./config.ts";
import { openDatabase } from "./db/connection.ts";
import { runMigrations } from "./db/migrate.ts";
import {
  errorResponse,
  logRequestError,
  requestLog,
  writeLog,
} from "./middleware.ts";
import { createRouter, type RouteDependencies } from "./router/index.ts";

// 在途请求的排空期限为 15 秒，短于 Compose 的 20 秒宽限期，超时还能记录原因并关闭数据库。
const shutdownTimeout = 15_000;

/**
 * 组装 Koa 应用和路由，监听端口与数据库生命周期由调用方管理。
 * 测试可提供自己的状态回调，并直接通过 app.callback() 发起请求。
 */
export function createApp(options: RouteDependencies) {
  const app = new Koa();
  const router = createRouter(options);
  // Koa 也会在发送流响应时触发 error 事件，经同一出口处理，避免默认日志输出异常堆栈。
  app.on("error", logRequestError);
  // 访问日志覆盖整个请求，统一错误响应包住路由分发及方法检查。
  app.use(requestLog);
  app.use(errorResponse);
  app.use(router.routes());
  app.use(router.allowedMethods());
  return app;
}

/**
 * 直接执行入口时，依次验证配置、打开数据库、迁移和监听。只有启动完成才接流。
 * 迁移或监听失败时关闭数据库并抛出错误，由进程入口记录失败、设置退出码。
 */
async function startServer() {
  const { host, port, dataDirectory } = readConfig(
    process.env,
    process.argv.slice(2),
  );
  const database = openDatabase(dataDirectory);
  // 路由通过闭包读取最新状态。启动完成后置为 true，收到停机信号时立即清零。
  let accepting = false;
  const app = createApp({
    checkDatabase: () => {
      // 确认 ORM 连接可以执行实际查询，同时保持探针独立于任何数据表。
      database.db.get(sql`SELECT 1`);
    },
    isAccepting: () => accepting,
  });
  const server = createServer(app.callback());

  try {
    // 只有迁移成功后才开始监听，避免并发请求读到尚未就绪的 schema。
    runMigrations(database);
    // 先挂监听结果，再调用 listen，端口冲突等异步错误会进入下方的清理分支。
    const listening = once(server, "listening");
    server.listen(port, host);
    await listening;
  } catch (error) {
    database.sqlite.close();
    throw error;
  }

  /** 撤销就绪、停止接收连接，最后关闭数据库。重复信号复用当前停机过程。 */
  function shutdown(signal: NodeJS.Signals) {
    if (!accepting) return;
    accepting = false;
    writeLog("info", "server.stopping", { signal });

    // 到期时切断仍在处理的连接并标记非零退出。数据库由 close 回调统一关闭。
    const forceClose = setTimeout(() => {
      process.exitCode = 1;
      writeLog("error", "server.shutdown_timeout", {
        timeoutMs: shutdownTimeout,
      });
      server.closeAllConnections();
    }, shutdownTimeout);

    // 停止接收新连接。等已建立的 HTTP 连接排空后，再释放进程持有的数据库连接。
    server.close((error) => {
      clearTimeout(forceClose);
      process.off("SIGINT", onInterrupt);
      process.off("SIGTERM", onTerminate);
      try {
        database.sqlite.close();
        if (error) throw error;
        writeLog("info", "server.stopped");
      } catch {
        process.exitCode = 1;
        writeLog("error", "server.shutdown_failed");
      }
    });
  }

  // 保留具名的信号回调，完成停机后可精确移除。支持本地 Ctrl+C 和容器停止。
  const onInterrupt = () => shutdown("SIGINT");
  const onTerminate = () => shutdown("SIGTERM");
  process.on("SIGINT", onInterrupt);
  process.on("SIGTERM", onTerminate);
  accepting = true;
  writeLog("info", "server.listening", { host, port });
}

// Node 24 的新旧小版本都可通过入口路径识别直接运行，开发和编译产物共用启动逻辑。
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  startServer().catch((error: unknown) => {
    writeLog("error", "server.start_failed", {
      reason: error instanceof Error ? error.message : "启动失败。",
    });
    process.exitCode = 1;
  });
}
