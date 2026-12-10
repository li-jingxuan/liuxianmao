// @env node
import { once } from "node:events";
import { join } from "node:path";
import type { Middleware, Next } from "koa";
import pino from "pino";
import type { DevLogContext, ServerLogger } from "./logger-types.ts";

/** 启动时创建日志目录和文件。独立创建 Koa 应用时可省略数据目录，仅输出到标准输出。 */
export function createLogger(dataDirectory?: string): ServerLogger {
  const file =
    dataDirectory === undefined
      ? undefined
      : pino.destination({
          dest: join(dataDirectory, "logs", "server.log"),
          mkdir: true,
          mode: 0o600,
          append: true,
          sync: true,
        });

  let closing: Promise<void> | undefined;
  const output = pino.multistream([process.stdout]);
  if (file) {
    // 停机排空后若还有请求回调记日志，仍可写入标准输出，避免向已关闭的文件写入。
    output.add({
      write(line) {
        if (!closing) file.write(line);
      },
    });
  }

  const logger = pino(
    {
      base: null,
      // 保留既有 info/error 字符串，便于原有日志查询继续按级别筛选。
      formatters: { level: (label) => ({ level: label }) },
    },
    output,
  );

  return {
    write(level, event, fields) {
      logger[level]({ ...fields, event });
    },
    async close() {
      if (!file) return;
      if (!closing) {
        // 先订阅 close，再通知 Pino destination 排空并释放文件描述符。
        closing = once(file, "close").then(() => undefined);
        file.end();
      }
      return closing;
    },
  };
}

/** 开发模式由 Koa 中间件输出请求进入和结束两条终端日志。 */
export async function createDevRequestLogger(): Promise<Middleware> {
  // 生产镜像只安装生产依赖。启动入口仅在本地开发时调用这里并加载 koa-logger。
  const { default: koaLogger } = await import("koa-logger");
  const terminal = koaLogger((_formatted, [, method, , status, duration]) => {
    // transporter 的第一个参数包含 koa-logger 格式化的 URL 和响应长度，只使用安全字段。
    if (typeof status === "number") {
      console.log(`  --> ${method} ${status} ${duration}`);
    } else {
      console.log(`  <-- ${method}`);
    }
  }) as (ctx: DevLogContext, next: Next) => ReturnType<Middleware>;

  return (ctx, next) => {
    // koa-logger 4 会在满足长度条件时把响应流另接到计数器。仅传所需的上下文属性，
    // 既让它监听真实响应的结束事件，也避免读取真实 URL、响应体或启动额外的流消费。
    return terminal(
      {
        method: ctx.method,
        originalUrl: "",
        res: ctx.res,
        get status() {
          return ctx.status;
        },
        response: { length: undefined },
      },
      next,
    );
  };
}
