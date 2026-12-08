import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import type { Context, Middleware } from "koa";

/** 框架主动返回的 HTTP 错误。传给构造函数的 code 和 message 会公开给调用方。 */
export class HttpError extends Error {
  /** 应写入响应的 HTTP 状态码。 */
  readonly status: number;
  /** 客户端可据此区分同一状态码下的不同原因。 */
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// 路由器可能只设置状态码和响应头。响应体为空时，为这些状态补上统一的 JSON 错误体。
const statusErrors: Partial<Record<number, HttpError>> = {
  404: new HttpError(404, "NOT_FOUND", "请求路径不存在。"),
  405: new HttpError(405, "METHOD_NOT_ALLOWED", "此路径不支持该请求方法。"),
  501: new HttpError(501, "METHOD_NOT_IMPLEMENTED", "服务不支持此请求方法。"),
};
// 任意未识别的运行时异常统一使用此文案，防止异常详情进入 HTTP 响应。
const internalError = new HttpError(500, "INTERNAL_ERROR", "服务内部错误。");

/** 输出一行结构化日志。各调用方提供允许记录的字段，便于按事件和请求 ID 查询。 */
export function writeLog(
  level: "info" | "error",
  event: string,
  fields: Record<string, unknown> = {},
) {
  console[level](JSON.stringify({ level, event, ...fields }));
}

/**
 * 放在中间件链最外层，为路由、探针和错误响应生成同一个请求 ID。
 * 在响应完成或连接关闭时记录一次访问日志，确保最终状态已经确定。
 */
export const requestLog: Middleware = async (ctx, next) => {
  const requestId = randomUUID();
  // 使用单调时钟计算耗时，避免系统时间校准影响测量。
  const started = performance.now();
  ctx.state.requestId = requestId;
  ctx.set("X-Request-Id", requestId);

  // finish 与 close 可能先后触发，首个事件触发时同时移除两个监听器。
  function logEnd() {
    ctx.res.off("finish", logEnd);
    ctx.res.off("close", logEnd);
    // 记录实际发出的状态。响应头发送前断连时，状态留空并标记为 aborted。
    writeLog("info", "http.request", {
      requestId,
      method: ctx.method,
      route: ctx.routerPath ?? "(unmatched)",
      status: ctx.res.headersSent ? ctx.res.statusCode : null,
      durationMs: Math.round(performance.now() - started),
      end: ctx.res.writableFinished ? "finished" : "aborted",
    });
  }

  ctx.res.once("finish", logEnd);
  ctx.res.once("close", logEnd);
  await next();
};

/** 识别驱动返回的锁等待错误，也处理 ORM 包装后保存在 cause 中的驱动错误。 */
function isDatabaseBusy(error: unknown) {
  for (const candidate of [
    error,
    error instanceof Error ? error.cause : null,
  ]) {
    if (
      candidate instanceof Error &&
      "code" in candidate &&
      typeof candidate.code === "string" &&
      /^SQLITE_BUSY(?:_|$)/.test(candidate.code)
    ) {
      return true;
    }
  }
  return false;
}

/**
 * 供中间件、探针和 Koa 错误事件共用的日志出口。异常文案或堆栈可能含有 SQL、路径、请求值
 * 或凭据，因此这里只记录请求 ID 和固定错误分类。无请求上下文时，请求 ID 自动省略。
 */
export function logRequestError(error: unknown, ctx?: Context) {
  writeLog("error", "http.error", {
    requestId: ctx?.state.requestId,
    code: isDatabaseBusy(error) ? "SQLITE_BUSY" : "INTERNAL_ERROR",
  });
}

/**
 * 包住路由和方法检查，统一处理空响应与抛出的异常。
 * 若响应已经开始发送，记录错误并结束连接，避免尝试重写响应头或成功响应中的部分内容。
 */
export const errorResponse: Middleware = async (ctx, next) => {
  // 将需要转换的失败汇集到同一个响应出口，业务已设置的响应体保留原样。
  let failure: HttpError | undefined;
  try {
    await next();
    // 等方法检查完成后再补错误体，避免把 405 提前当作 404，也保留 Router 写入的 Allow。
    if (ctx.body == null) failure = statusErrors[ctx.status];
  } catch (error) {
    if (ctx.headerSent || !ctx.writable) {
      logRequestError(error, ctx);
      ctx.res.destroy();
      return;
    }
    // 主动抛出的公开错误可直接返回。数据库锁等待可暂时重试，其他未知异常使用通用 500。
    if (error instanceof HttpError) {
      failure = error;
    } else {
      logRequestError(error, ctx);
      failure = isDatabaseBusy(error)
        ? new HttpError(503, "SQLITE_BUSY", "数据库繁忙，请稍后重试。")
        : internalError;
    }
  }

  if (failure && !ctx.headerSent && ctx.writable) {
    ctx.status = failure.status;
    ctx.body = { error: { code: failure.code, message: failure.message } };
  }
};
