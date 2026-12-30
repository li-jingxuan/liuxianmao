// @env node
import { once } from 'node:events'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { sql } from 'drizzle-orm'
import Koa from 'koa'
import { audioChannel } from './audio-to-lxmscore/model.ts'
import {
  createAudioRuntime,
  lockDirectory,
  type AudioRuntime
} from './audio-to-lxmscore/runner.ts'
import { createAuth } from './auth/service.ts'
import { aliyunChannels } from './auth/channels.ts'
import { proxyAddress } from './auth/routes.ts'
import {
  loadDevFingerprintKey,
  loadLocalEnvironment,
  readConfig
} from './config.ts'
import { cleanupIntervalMs, shutdownTimeoutMs } from './constants.ts'
import { apiCors } from './cors.ts'
import { openDatabase } from './db/connection.ts'
import { runMigrations } from './db/migrate.ts'
import type { ArtifactStore } from './image-to-lxmscore/artifacts/types.ts'
import { createArtifactStore } from './image-to-lxmscore/artifacts/index.ts'
import { createRecognitionModel } from './image-to-lxmscore/model/index.ts'
import { ModelQueue } from './image-to-lxmscore/model-queue.ts'
import { createRecognitionQuota } from './image-to-lxmscore/quota.ts'
import { createDevRequestLogger, createLogger } from './logger.ts'
import { createLoggingMiddleware, writeLog } from './middleware.ts'
import { createRouter } from './router/index.ts'
import type { AppOptions } from './server-types.ts'

// 进程启动时只创建一次。即使同一进程组装多个 Koa 应用也不能分别取得并发名额。
// 停机信号经各批次传入队列，取消仍在等待的页并通知已经发出的模型调用。
const modelQueue = new ModelQueue()

/**
 * 组装 Koa 应用和路由，监听端口与数据库生命周期由调用方管理。
 * 测试可提供自己的状态回调，并直接通过 app.callback() 发起请求。
 */
export function createApp(options: AppOptions): Koa {
  const app = new Koa()
  if (options.trustedProxy) {
    app.proxy = true
    app.maxIpsCount = 1
    // 在任何中间件读取 ctx.ip 或 ctx.secure 前丢弃非代理连接的转发头。
    app.use((ctx, next) => {
      if (ctx.req.socket.remoteAddress !== options.trustedProxy) {
        for (const name of [
          'x-forwarded-for',
          'x-forwarded-host',
          'x-forwarded-proto'
        ])
          delete ctx.req.headers[name]
      }
      return next()
    })
  }
  const { requestLog, errorResponse, logRequestError } =
    createLoggingMiddleware(options.logger)
  const router = createRouter({
    ...options,
    recognition: options.recognition && { ...options.recognition, modelQueue },
    logRequestError
  })
  // Koa 也会在发送流响应时触发 error 事件，经同一出口处理，避免默认日志输出异常堆栈。
  app.on('error', logRequestError)
  // 访问日志覆盖整个请求，统一错误响应包住路由分发及方法检查。
  app.use(requestLog)
  if (options.devRequestLogger) app.use(options.devRequestLogger)
  app.use(errorResponse)
  app.use(apiCors(options.localAuth))
  app.use(router.routes())
  app.use(router.allowedMethods())
  return app
}

/**
 * 直接执行入口时，依次验证配置、打开数据库、迁移和监听。只有启动完成才接流。
 * 迁移或监听失败时记录错误，关闭数据库和日志，并设置退出码。
 */
async function startServer(): Promise<void> {
  const args = process.argv.slice(2)
  const container = args.includes('--container')
  const development = args.includes('--dev')
  if (!container) loadLocalEnvironment()
  const {
    host,
    port,
    dataDirectory,
    modelId,
    apiBaseUrl,
    audioRecognition,
    recognitionFingerprintKey
  } = readConfig(process.env, args)
  const apiKey = process.env.API_KEY?.trim()
  if ((container || process.env.API_KEY !== undefined) && !apiKey) {
    throw new Error('API_KEY 不能为空。')
  }
  const logger = createLogger(dataDirectory)
  let database: ReturnType<typeof openDatabase> | undefined
  let server: ReturnType<typeof createServer>
  let artifacts: ArtifactStore
  let auth: ReturnType<typeof createAuth>
  let quota: ReturnType<typeof createRecognitionQuota> | undefined
  const stopping = new AbortController()
  // 路由通过闭包读取最新状态。启动完成后置为 true，收到停机信号时立即清零。
  let accepting = false
  let owner: ReturnType<typeof lockDirectory> | undefined
  let audio: AudioRuntime | undefined

  try {
    // 生产只安装运行依赖。等本地开发启动时再加载终端中间件。
    const devRequestLogger = development
      ? await createDevRequestLogger()
      : undefined
    owner = lockDirectory(dataDirectory)
    database = openDatabase(dataDirectory)
    const { db } = database
    // 只有迁移成功后才开始监听，避免并发请求读到尚未就绪的 schema。
    runMigrations(database)
    audio = await createAudioRuntime(
      dataDirectory,
      database.sqlite,
      modelQueue,
      logger,
      stopping.signal,
      audioChannel(apiKey, modelId, apiBaseUrl, audioRecognition)
    )
    const channels = aliyunChannels(process.env)
    // 开发时一次性提示通道配置。只列出缺失的变量名，不打印密钥、签名或 SDK 对象。
    // 初始化成功仅表示配置齐全，启动时不向阿里云发码或验证权限。
    if (devRequestLogger) {
      logger.write('info', 'auth.channels', {
        smsConfigured: Boolean(channels.sms),
        mailConfigured: Boolean(channels.mail),
        missingSmsConfig: [
          'AUTH_ACCESS_KEY_ID',
          'AUTH_ACCESS_KEY_SECRET',
          'AUTH_SMS_SIGN'
        ].filter((name) => !process.env[name]?.trim())
      })
    }
    auth = createAuth(
      db,
      channels,
      Number(process.env.AUTH_SMS_DAILY_LIMIT || 100)
    )
    artifacts = await createArtifactStore(dataDirectory, db, logger)
    // 仅回环开发模式可补齐本地密钥。常规启动及容器即使复用开发目录，也必须显式配置。
    let quotaKey = recognitionFingerprintKey
    if (development && !quotaKey) {
      try {
        quotaKey = await loadDevFingerprintKey(dataDirectory)
      } catch {
        // 数据目录不可写或文件损坏时保留账号和取件能力，查额及上传继续返回 503。
        // 不输出密钥、路径或底层异常，便于在开发日志中定位缺失配置。
        logger.write('error', 'score_recognition.dev_key_unavailable', {
          reason: '请检查本地指纹密钥文件或配置 RECOGNITION_FINGERPRINT_KEY。'
        })
      }
    }
    // 额度和成品使用同一个连接，发布时才能在同一事务中完成登记和结算。
    if (quotaKey) quota = createRecognitionQuota(database.sqlite, quotaKey)
    const app = createApp({
      audio,
      auth,
      localAuth: development,
      trustedProxy: container ? proxyAddress() : '127.0.0.1',
      checkDatabase: () => {
        db.get(sql`SELECT 1`)
      },
      isAccepting: () => accepting,
      logger,
      devRequestLogger,
      recognition: {
        logger,
        artifacts,
        quota,
        model: apiKey
          ? createRecognitionModel(apiKey, modelId, apiBaseUrl, logger)
          : undefined,
        shutdownSignal: stopping.signal
      }
    })
    server = createServer(app.callback())
    // 先挂监听结果，再调用 listen，端口冲突等异步错误会进入下方的清理分支。
    const listening = once(server, 'listening')
    server.listen(port, host)
    await listening
  } catch (error) {
    stopping.abort()
    await audio?.close()
    database?.sqlite.close()
    owner?.close()
    // 端口冲突可安全记录监听地址，方便定位残留进程。其余异常沿用固定文案，避免泄露运行数据。
    const code =
      error instanceof Error && 'code' in error && error.code === 'EADDRINUSE'
        ? 'EADDRINUSE'
        : 'SERVER_START_FAILED'
    logger.write('error', 'server.start_failed', {
      code,
      reason:
        code === 'EADDRINUSE'
          ? `监听地址 ${host}:${port} 已被占用。`
          : '启动失败。'
    })
    await logger.close()
    process.exitCode = 1
    return
  }

  let cleanup: Promise<void> | undefined
  function cleanupExpired(): void {
    if (cleanup) return
    audio?.scan()
    try {
      auth.cleanup()
    } catch {
      logger.write('error', 'auth.cleanup_failed')
    }
    // 清理仅回收过期记录。单次数据库异常不应影响成品文件或下个周期的回收。
    try {
      quota?.cleanup(Date.now())
    } catch {
      logger.write('error', 'score_recognition.quota_cleanup_failed')
    }
    cleanup = artifacts
      .cleanupExpired()
      .catch(() => {
        logger.write('error', 'score_recognition.cleanup_failed')
      })
      .finally(() => {
        cleanup = undefined
      })
  }
  cleanupExpired()
  const cleanupTimer = setInterval(cleanupExpired, cleanupIntervalMs)
  cleanupTimer.unref()

  /** 撤销就绪、停止接收连接，最后关闭数据库。重复信号复用当前停机过程。 */
  function shutdown(signal: NodeJS.Signals): void {
    if (!accepting) return
    accepting = false
    stopping.abort()
    clearInterval(cleanupTimer)
    logger.write('info', 'server.stopping', { signal })

    // 到期时切断仍在处理的连接并标记非零退出。数据库由 close 回调统一关闭。
    const forceClose = setTimeout(() => {
      process.exitCode = 1
      logger.write('error', 'server.shutdown_timeout', {
        timeoutMs: shutdownTimeoutMs
      })
      server.closeAllConnections()
    }, shutdownTimeoutMs)

    // 停止接收新连接。等已建立的 HTTP 连接排空后，再释放进程持有的数据库连接。
    server.close((error) => {
      void finishShutdown(error)
    })

    async function finishShutdown(error?: Error): Promise<void> {
      // 回收任务可能在等磁盘操作。让它结束后再关库，否则文件已删时来不及删除对应记录。
      await cleanup
      await audio?.close()
      clearTimeout(forceClose)
      process.off('SIGINT', onInterrupt)
      process.off('SIGTERM', onTerminate)
      try {
        database?.sqlite.close()
        owner?.close()
        if (error) throw error
        logger.write('info', 'server.stopped')
      } catch {
        process.exitCode = 1
        logger.write('error', 'server.shutdown_failed')
      }
      try {
        await logger.close()
      } catch {
        process.exitCode = 1
        writeLog('error', 'server.log_close_failed')
      }
    }
  }

  // 保留具名的信号回调，完成停机后可精确移除。支持本地 Ctrl+C 和容器停止。
  const onInterrupt = () => shutdown('SIGINT')
  const onTerminate = () => shutdown('SIGTERM')
  process.on('SIGINT', onInterrupt)
  process.on('SIGTERM', onTerminate)
  accepting = true
  logger.write('info', 'server.listening', { host, port })
}

// Node 24 的新旧小版本都可通过入口路径识别直接运行，开发和编译产物共用启动逻辑。
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  startServer().catch((error: unknown) => {
    writeLog('error', 'server.start_failed', {
      reason:
        error instanceof Error &&
        /^(?:PORT|DATA_DIR|API_KEY|启动只接受|容器启动)/.test(error.message)
          ? error.message
          : '启动失败。'
    })
    process.exitCode = 1
  })
}
