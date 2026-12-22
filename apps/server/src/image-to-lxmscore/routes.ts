// @env node
import { PassThrough } from 'node:stream'
import Router from '@koa/router'
import { SCORE_FILE_EXTENSION } from '@liuxianmao/lxm-editor'
import { requireAuth } from '../auth/middleware.ts'
import type { RouteDependencies } from '../router/types.ts'
import { HttpError } from '../middleware.ts'
import {
  downloadRoute,
  recognitionHeartbeatMs,
  recognitionPath
} from './constants.ts'
import { recognitionTimeoutError } from './quota.ts'
import { recognizeImages, RecognitionPageError } from './recognize.ts'
import type { PageProgress, RecognitionErrorBody } from './types.ts'
import { readImages } from './upload.ts'

/** 只公开明确约定的业务错误。上游和系统异常的原始内容可能包含上传图片或密钥。 */
function errorBody(error: HttpError): RecognitionErrorBody {
  const body: RecognitionErrorBody['error'] = {
    code: error.code,
    message: error.message
  }
  if ('pages' in error && Array.isArray(error.pages)) body.pages = error.pages
  return { error: body }
}

/**
 * 注册识谱和取件接口。识谱接受图片表单，调用方可通过 Accept 选择 JSON 或 SSE 进度。
 * 取件使用识谱成功后返回的地址，下载内容和文件名以保存时的记录为准。
 */
export function createRecognitionRouter(options: RouteDependencies): Router {
  // prefix 会改写同一路由器上已注册的路径。单独创建子路由，避免给探针和账号接口
  // 一并加上识谱前缀。登录校验只挂在查额和上传入口，持链取件仍可匿名访问。
  const router = new Router().prefix(recognitionPath)
  const recognition = options.recognition
  const authenticated = requireAuth(options)
  // 指纹由 FingerprintJS 生成，统一大小写以免同一 visitorId 被计入不同额度。
  // 即使未装配额度服务也必须先登录，只有持链下载不依赖这两项配置。
  function quotaContext(value: string) {
    if (!/^[0-9a-f]{32}$/i.test(value))
      throw new HttpError(400, 'FINGERPRINT_REQUIRED', '请重新检查浏览器环境。')
    if (!recognition?.quota)
      throw new HttpError(503, 'QUOTA_UNAVAILABLE', '图片识谱额度尚未配置。')
    return { quota: recognition.quota, fingerprint: value.toLowerCase() }
  }

  router.get('/quota', authenticated, (ctx) => {
    const { quota, fingerprint } = quotaContext(
      ctx.get('X-Recognition-Fingerprint')
    )
    ctx.set('Cache-Control', 'no-store')
    ctx.body = quota.get(ctx.state.userId, fingerprint)
  })

  // 非严格匹配下，根路径同时接受原上传地址和带尾斜杠的地址。
  router.post('/', authenticated, async (ctx) => {
    const { quota, fingerprint } = quotaContext(
      ctx.get('X-Recognition-Fingerprint')
    )
    if (!recognition?.model) {
      throw new HttpError(503, 'MODEL_UNAVAILABLE', '图片识谱尚未配置。')
    }

    const requestId: string = ctx.state.requestId
    let pending = false
    const disconnected = new AbortController()
    // close 也会在正常响应结束后触发，只有提前断开才取消请求。
    const closeRequest = () => {
      if (!ctx.res.writableFinished) disconnected.abort()
    }
    ctx.res.once('close', closeRequest)
    const shutdown = recognition.shutdownSignal
    // 在接收图片时监听停机和断连，识谱用的整批倒计时稍后才开始。
    const uploadSignal = shutdown
      ? AbortSignal.any([shutdown, disconnected.signal])
      : disconnected.signal
    const timeout = new AbortController()
    let deadlineTimer: NodeJS.Timeout | undefined
    let heartbeatTimer: NodeJS.Timeout | undefined
    /** 请求结束后撤销断连监听，只有尚未发布成品的批次需要释放预占。 */
    const finish = () => {
      // 成功、失败、断线和停机都经过同一出口，避免短请求完成后仍保留整小时的定时器。
      clearInterval(heartbeatTimer)
      clearTimeout(deadlineTimer)
      ctx.res.off('close', closeRequest)
      if (pending) {
        // 仅删除本次请求仍未结算的行。即使释放时数据库不可用，到期后也会自动退出统计。
        try {
          quota.release(requestId)
        } catch (error) {
          options.logRequestError?.(error, ctx, 'recognition')
        }
      }
    }

    // SSE 交给 Koa 后路由会先返回。由后台任务在识别结束后清理，避免提前释放预占。
    let streaming = false
    /** 把异常变成可公开的错误。SSE 开始后 HTTP 状态仍是 200，失败原因写入事件和日志。 */
    const publicError = (error: unknown): HttpError => {
      let failure: HttpError
      if (shutdown?.aborted)
        failure = new HttpError(503, 'SERVER_STOPPING', '服务正在停止。')
      else if (timeout.signal.aborted) failure = recognitionTimeoutError()
      else if (error instanceof HttpError) failure = error
      else failure = new HttpError(500, 'INTERNAL_ERROR', '服务内部错误。')
      const modelFailure =
        failure instanceof RecognitionPageError
          ? failure.modelFailure
          : undefined
      options.logRequestError?.(
        failure.status === 500 ? error : failure,
        ctx,
        modelFailure?.stage ?? (pending ? 'recognition' : 'upload'),
        modelFailure?.upstreamStatus
      )
      return failure
    }

    try {
      // 图片先校验，再确定是否开始 SSE。这样格式错误仍能用普通 HTTP 状态码告知调用方。
      const images = await readImages(ctx.req, uploadSignal)
      uploadSignal.throwIfAborted()
      // 拿到预占之后才能调用模型或发送进度。超时信号与数据库采用同一个截止时刻。
      const deadline = quota.reserve({
        id: requestId,
        userId: ctx.state.userId,
        fingerprint,
        pageCount: images.length,
        recheckAuth: ctx.state.recheckAuth
      })
      pending = true
      deadlineTimer = setTimeout(
        () => timeout.abort(recognitionTimeoutError()),
        Math.max(0, deadline - Date.now())
      )
      const signal = AbortSignal.any([uploadSignal, timeout.signal])
      const model = recognition.model
      const run = async (report: (page: PageProgress) => void) => {
        // 等待磁盘操作时也能及时结束 HTTP 请求。模型名额只由队列归还，成品库另在
        // 提交前检查信号与截止时间。若提交后断线，release 只删除 pending，不撤销成功行。
        signal.throwIfAborted()
        let cancel!: () => void
        const cancelled = new Promise<never>((_, reject) => {
          cancel = () => reject(signal.reason)
          signal.addEventListener('abort', cancel, { once: true })
        })
        try {
          const result = await Promise.race([
            recognizeImages(
              images,
              model,
              recognition.modelQueue,
              recognition.artifacts,
              requestId,
              signal,
              report,
              deadline,
              recognition.logger
            ),
            cancelled
          ])
          pending = false
          return result
        } finally {
          signal.removeEventListener('abort', cancel)
        }
      }
      ctx.vary('Accept')
      if (
        ctx.accepts('application/json', 'text/event-stream') !==
        'text/event-stream'
      ) {
        ctx.set('Cache-Control', 'private, no-store')
        ctx.body = await run(() => {})
        return
      }

      // 让浏览器及时收到进度，提示代理立即转发，并禁止缓存识别结果。
      const stream = new PassThrough()
      ctx.set('Content-Type', 'text/event-stream; charset=utf-8')
      ctx.set('Cache-Control', 'no-store, no-transform')
      ctx.set('X-Accel-Buffering', 'no')
      ctx.body = stream
      streaming = true

      const write = (frame: string) => {
        if (!disconnected.signal.aborted && stream.writable) stream.write(frame)
      }
      const send = (event: string, data: object) =>
        write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
      // 先写注释让 Koa 立即下发响应头，排队和模型无输出期间照常保活。注释不计入
      // 页进度，也不刷新整批时限。取消后只允许发送尚能送达的失败终态。
      const heartbeat = () => {
        if (!signal.aborted) write(': heartbeat\n\n')
      }
      heartbeat()
      heartbeatTimer = setInterval(heartbeat, recognitionHeartbeatMs)
      // 先把流交给 Koa，让识别期间也能返回进度。
      void (async () => {
        try {
          const result = await run((page) => {
            if (!signal.aborted) send('page', page)
          })
          send('completed', result)
        } catch (error) {
          if (!disconnected.signal.aborted)
            send('failed', errorBody(publicError(error)))
        } finally {
          finish()
          stream.end()
        }
      })()
    } catch (error) {
      if (disconnected.signal.aborted || !ctx.writable) return
      const failure = publicError(error)
      ctx.status = failure.status
      ctx.body = errorBody(failure)
    } finally {
      if (!streaming) finish()
    }
  })

  router.get(downloadRoute, async (ctx) => {
    const name: string = ctx.params.file
    if (!recognition || !name.endsWith(SCORE_FILE_EXTENSION)) {
      throw new HttpError(404, 'NOT_FOUND', '下载文件不存在。')
    }
    // 地址尾部是编号加扩展名。去掉扩展名后由成品库验证编号和有效期。
    const file = await recognition.artifacts.open(
      name.slice(0, -SCORE_FILE_EXTENSION.length)
    )
    ctx.attachment(file.fileName)
    ctx.set('Content-Type', 'application/json; charset=utf-8')
    ctx.set('Cache-Control', 'private, no-store')
    ctx.length = file.size
    ctx.body = file.stream
  })
  return router
}
