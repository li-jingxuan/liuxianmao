// @env node
import { randomUUID } from 'node:crypto'
import { performance } from 'node:perf_hooks'
import { Stream } from 'node:stream'
import type { Context, Middleware, Next } from 'koa'
import { createLogger } from './logger.ts'
import type { LogLevel, LogRequestError, LogWriter } from './logger-types.ts'

/** 框架主动返回的 HTTP 错误。传给构造函数的 code 和 message 会公开给调用方。 */
export class HttpError extends Error {
  /** 应写入响应的 HTTP 状态码。 */
  readonly status: number
  /** 客户端可据此区分同一状态码下的不同原因。 */
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

// 路由器可能只设置状态码和响应头。响应体为空时，为这些状态补上统一的 JSON 错误体。
const statusErrors: Partial<Record<number, HttpError>> = {
  404: new HttpError(404, 'NOT_FOUND', '请求路径不存在。'),
  405: new HttpError(405, 'METHOD_NOT_ALLOWED', '此路径不支持该请求方法。'),
  501: new HttpError(501, 'METHOD_NOT_IMPLEMENTED', '服务不支持此请求方法。')
}
// 任意未识别的运行时异常统一使用此文案，防止异常详情进入 HTTP 响应。
const internalError = new HttpError(500, 'INTERNAL_ERROR', '服务内部错误。')

/** BUG-109 约定的普通 JSON 响应。路由负责 HTTP 状态和业务内容，中间件只封装一次。 */
interface ApiResponse<T> {
  /** 所有 2xx 成功响应填 0，包括发码的 201。失败时与 HTTP 状态相同，便于调用方核对。 */
  code: number
  /** 成功时原样保留路由返回值。失败时只包含业务码和可用于下一步操作的公开信息。 */
  data: T
  /** 成功时为空字符串。失败时只使用已筛选的用户提示，避免返回底层异常原文。 */
  msg: string
}

/** 账号和识谱路由已筛选出的公开错误。重发间隔与错误页按业务场景提供。 */
interface PublicFailure {
  /** 同为 429 时，客户端依靠这个字符串区分账号限频和识谱额度不足。 */
  code: string
  message: string
  /** 账号允许再次发码前需要等待的秒数。0 表示可以重发，缺省表示服务未提供间隔。 */
  resendAfter?: number
  /** 识谱路由已生成的逐页错误。公共层保留上传顺序和原始页号，具体字段由识谱协议定义。 */
  pages?: readonly unknown[]
}

/**
 * Koa 不约束路由写入的 body。缺少字符串业务码或提示时回退到通用错误，以免序列化丢失字段。
 * 这里检查路由构造的公开错误结构。可选字段既可能省略，也可能在 JSON 序列化前显式为 undefined。
 * 未捕获的异常另由 handleErrorResponse 处理，不能仅凭异常也带有 code 和 message 就公开它。
 */
function isPublicFailure(value: unknown): value is PublicFailure {
  return (
    typeof value === 'object' &&
    value !== null &&
    'code' in value &&
    typeof value.code === 'string' &&
    'message' in value &&
    typeof value.message === 'string' &&
    (!('resendAfter' in value) ||
      value.resendAfter === undefined ||
      typeof value.resendAfter === 'number') &&
    (!('pages' in value) ||
      value.pages === undefined ||
      Array.isArray(value.pages))
  )
}

/**
 * 数字状态写在顶层，字符串业务码移入 data.errorCode，避免两种 code 在合并时相互覆盖。
 * 只提取约定字段，避免展开异常对象时带出上游诊断、堆栈或请求参数。JSON 会自动省略
 * 值为 undefined 的可选字段，已明确返回的 0 秒倒计时和空数组则会保留。
 */
function apiFailure(
  status: number,
  { code, message, resendAfter, pages }: PublicFailure
): ApiResponse<{
  errorCode: string
  resendAfter?: number
  pages?: readonly unknown[]
}> {
  return {
    code: status,
    data: { errorCode: code, resendAfter, pages },
    msg: message
  }
}

/**
 * 方法检查结束后，只处理 /api/ 下已有正文的 JSON 响应。路径匹配与路由器一样忽略大小写，
 * 避免同一路由因请求大小写不同返回两种格式。健康探针、退出和预检的空响应沿用原协议。
 * 下载的 .lxm 也声明 application/json，必须先识别文件流，防止改写原始字节和 Content-Length。
 * SSE 的 page、completed 和 failed 由识谱路由逐条写出，中间件不能读取或替换事件流。
 */
function formatApiResponse(ctx: Context) {
  if (
    !/^\/api\//i.test(ctx.path) ||
    ctx.body == null ||
    ctx.body instanceof Stream ||
    !ctx.response.is('json')
  )
    return

  if (ctx.status >= 400) {
    const error =
      typeof ctx.body === 'object' && 'error' in ctx.body
        ? ctx.body.error
        : undefined
    // 没有公开错误信息时使用固定提示，不能把未知错误体直接返回给客户端。
    ctx.body = apiFailure(
      ctx.status,
      isPublicFailure(error) ? error : internalError
    )
  } else if (ctx.status >= 200 && ctx.status < 300) {
    // 只包裹最外层，不检查业务对象是否也含 code、data 或 msg，避免意外拆掉同名业务字段。
    ctx.body = {
      code: 0,
      data: ctx.body,
      msg: ''
    } satisfies ApiResponse<unknown>
  }
}

/** 兼容直接调用的日志入口。服务启动时将 Pino 实例注入中间件。 */
export function writeLog(
  level: LogLevel,
  event: string,
  fields: Record<string, unknown> = {}
) {
  console[level](JSON.stringify({ level, event, ...fields }))
}

/**
 * 放在中间件链最外层，为路由、探针和错误响应生成同一个请求 ID。
 * 在响应完成或连接关闭时记录一次访问日志，确保最终状态已经确定。
 */
async function handleRequestLog(ctx: Context, next: Next, logger: LogWriter) {
  const requestId = randomUUID()
  // 使用单调时钟计算耗时，避免系统时间校准影响测量。
  const started = performance.now()
  ctx.state.requestId = requestId
  ctx.set('X-Request-Id', requestId)

  // finish 与 close 可能先后触发，首个事件触发时同时移除两个监听器。
  function logEnd() {
    ctx.res.off('finish', logEnd)
    ctx.res.off('close', logEnd)
    // 记录实际发出的状态。响应头发送前断连时，状态留空并标记为 aborted。
    logger.write('info', 'http.request', {
      requestId,
      method: ctx.method,
      route: ctx.routerPath ?? '(unmatched)',
      status: ctx.res.headersSent ? ctx.res.statusCode : null,
      durationMs: Math.round(performance.now() - started),
      end: ctx.res.writableFinished ? 'finished' : 'aborted'
    })
  }

  ctx.res.once('finish', logEnd)
  ctx.res.once('close', logEnd)
  await next()
}

/** 识别驱动返回的锁等待错误，也处理 ORM 包装后保存在 cause 中的驱动错误。 */
function isDatabaseBusy(error: unknown) {
  for (const candidate of [
    error,
    error instanceof Error ? error.cause : null
  ]) {
    if (
      candidate instanceof Error &&
      'code' in candidate &&
      typeof candidate.code === 'string' &&
      /^SQLITE_BUSY(?:_|$)/.test(candidate.code)
    ) {
      return true
    }
  }
  return false
}

/**
 * 供中间件、探针和 Koa 错误事件共用的日志出口。异常文案或堆栈可能含有 SQL、路径、请求值
 * 或凭据，因此这里只记录请求 ID、受控错误码、固定阶段和可选的上游 HTTP 状态。
 * 只有服务自身的 HttpError 直接使用 code，驱动及上游错误统一映射为固定分类。
 */
function writeRequestError(
  logger: LogWriter,
  error: unknown,
  ctx?: Context,
  stage?: string,
  upstreamStatus?: number
) {
  const code =
    error instanceof HttpError
      ? error.code
      : isDatabaseBusy(error)
        ? 'SQLITE_BUSY'
        : 'INTERNAL_ERROR'

  logger.write('error', 'http.error', {
    requestId: ctx?.state.requestId,
    code,
    ...(stage === undefined ? {} : { stage }),
    ...(upstreamStatus === undefined ? {} : { upstreamStatus })
  })
}

/**
 * 包住路由和方法检查。路由主动设置的结果由 formatApiResponse 处理，抛出的异常和路由器
 * 只给状态码的失败则在这里生成完整响应。两种路径互斥，防止错误体被当作业务数据再次封装。
 * 若响应已经开始发送，记录错误并结束连接，避免尝试重写响应头或成功响应中的部分内容。
 */
async function handleErrorResponse(
  ctx: Context,
  next: Next,
  logger: LogWriter
) {
  // 先让路由完成状态和响应头设置，抛出的异常与路由主动返回的失败共用 apiFailure。
  let failure: HttpError | undefined
  try {
    await next()
    // 等方法检查完成后再补错误体，避免把 405 提前当作 404，也保留 Router 写入的 Allow。
    if (ctx.body == null) failure = statusErrors[ctx.status]
  } catch (error) {
    if (ctx.headerSent || !ctx.writable) {
      writeRequestError(logger, error, ctx)
      ctx.res.destroy()
      return
    }
    // 主动抛出的公开错误可直接返回。数据库锁等待可暂时重试，其他未知异常使用通用 500。
    if (error instanceof HttpError) {
      failure = error
    } else {
      writeRequestError(logger, error, ctx)
      failure = isDatabaseBusy(error)
        ? new HttpError(503, 'SQLITE_BUSY', '数据库繁忙，请稍后重试。')
        : internalError
    }
  }

  // 等待异步路由期间，客户端可能取消上传或断开连接。即使业务已完成，也不能再写响应。
  if (ctx.headerSent || !ctx.writable) return
  if (failure) {
    ctx.status = failure.status
    ctx.body = apiFailure(failure.status, failure)
  } else formatApiResponse(ctx)
}

/** 同一应用的访问日志、错误响应和错误事件共用调用方提供的日志出口。 */
export function createLoggingMiddleware(logger: LogWriter = createLogger()) {
  const requestLog: Middleware = (ctx, next) =>
    handleRequestLog(ctx, next, logger)
  const errorResponse: Middleware = (ctx, next) =>
    handleErrorResponse(ctx, next, logger)
  const logRequestError: LogRequestError = (
    error,
    ctx,
    stage,
    upstreamStatus
  ) => writeRequestError(logger, error, ctx, stage, upstreamStatus)
  return {
    requestLog,
    errorResponse,
    logRequestError
  }
}

// 保留独立使用中间件的入口。单独调用时沿用控制台日志，应用实例通过工厂绑定自己的日志出口。
export const { requestLog, errorResponse, logRequestError } =
  createLoggingMiddleware({ write: writeLog })
