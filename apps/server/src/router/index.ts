import Router from "@koa/router";
import { HttpError, logRequestError } from "../middleware.ts";

/** 路由所需的运行状态由服务入口提供，HTTP 测试可独立模拟数据库故障和停止接流。 */
export interface RouteDependencies {
  /** 运行轻量数据库查询，失败时抛出异常供就绪探针处理。 */
  checkDatabase: () => void;
  /** 每次请求时读取当前接流状态，停机后会立即返回 false。 */
  isAccepting: () => boolean;
}

/** 为每个应用实例创建路由器，集中注册存活、就绪和联调用的三个 GET 接口。 */
export function createRouter({
  checkDatabase,
  isAccepting,
}: RouteDependencies) {
  const router = new Router();

  // 存活探针只验证进程能否提供 HTTP 响应。禁用缓存，监控每次都读取当前进程的状态。
  router.get("/healthz", (ctx) => {
    ctx.set("Cache-Control", "no-store");
    ctx.body = { status: "ok" };
  });

  router.get("/readyz", (ctx) => {
    ctx.set("Cache-Control", "no-store");
    // 停机时不再查询数据库。查询失败只撤销就绪，保留存活探针供部署侧区分故障。
    if (isAccepting()) {
      try {
        checkDatabase();
        ctx.body = { status: "ready" };
        return;
      } catch (error) {
        logRequestError(error, ctx);
      }
    }
    ctx.status = 503;
    ctx.body = { status: "unavailable" };
  });

  // 联调接口验证路由和中间件，无需初始化数据。停机期间拒绝从现有连接收到的新增调用。
  router.get("/api/test", (ctx) => {
    if (!isAccepting()) {
      throw new HttpError(503, "SERVER_STOPPING", "服务正在停止。");
    }
    ctx.body = { message: "ok" };
  });

  return router;
}
