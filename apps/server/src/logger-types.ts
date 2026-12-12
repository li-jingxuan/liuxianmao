import type { Context } from 'koa'

/** 延续已有结构化日志的级别名称。 */
export type LogLevel = 'info' | 'error'

/** 调用方只传当前事件允许记录的字段。 */
export interface LogWriter {
  write(level: LogLevel, event: string, fields?: Record<string, unknown>): void
}

/** 每个服务入口持有自己的日志实例，并在进程退出前排空文件。 */
export interface ServerLogger extends LogWriter {
  close(): Promise<void>
}

/** 路由可提供预定义的处理阶段与上游 HTTP 状态，原始上游响应不进入日志。 */
export type LogRequestError = (
  error: unknown,
  ctx?: Context,
  stage?: string,
  upstreamStatus?: number
) => void

/** koa-logger 所需的上下文子集。响应长度留空，响应体和其他请求字段不传入。 */
export type DevLogContext = Pick<
  Context,
  'method' | 'originalUrl' | 'res' | 'status'
> & { response: { length?: number } }
