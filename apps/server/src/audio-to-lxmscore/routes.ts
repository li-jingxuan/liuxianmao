// @env node
import { randomUUID } from 'node:crypto'
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import Router from '@koa/router'
import type { ParameterizedContext } from 'koa'
import type { AuthenticatedState, RouteDependencies } from '../router/types.ts'
import { requireAuth } from '../auth/middleware.ts'
import { HttpError } from '../middleware.ts'
import {
  recognitionHeartbeatMs,
  recognitionSilenceTimeoutMs
} from '../image-to-lxmscore/constants.ts'
import { selection, visible, summary, type Job } from './jobs.ts'
import { readResult, type AudioRuntime } from './runner.ts'
import { decode, upload } from './upload.ts'

const watchers = new Map<string, number>()
let count = 0
/** 观察者只持有这一条 HTTP 流。先监听后重读；背压时仅标记需要重读，不能把数据库事件堆在内存中。 */
function subscribe(
  ctx: ParameterizedContext<AuthenticatedState>,
  runtime: AudioRuntime,
  row: Job
) {
  const { userId, recheckAuth } = ctx.state
  const active = watchers.get(userId) ?? 0
  if (active >= 5 || count >= 256)
    throw new HttpError(429, 'AUDIO_BUSY', '订阅连接过多。')
  watchers.set(userId, active + 1)
  count++
  ctx.set('Cache-Control', 'no-store, no-transform')
  ctx.set('X-Accel-Buffering', 'no')
  ctx.type = 'text/event-stream; charset=utf-8'
  const stream = new PassThrough()
  ctx.body = stream
  let seq = 0,
    last = '',
    closed = false,
    blocked = 0
  const timer = setInterval(() => send(true), recognitionHeartbeatMs)
  function close() {
    if (closed) return
    closed = true
    clearInterval(timer)
    runtime.events.off(row.id, send)
    runtime.signal.removeEventListener('abort', close)
    ctx.res.off('close', close)
    stream.off('drain', resume)
    count--
    const remaining = (watchers.get(userId) ?? 1) - 1
    if (remaining) watchers.set(userId, remaining)
    else watchers.delete(userId)
    stream.end()
  }
  function resume() {
    blocked = 0
    send()
  }
  function send(heartbeat = false) {
    if (closed) return
    try {
      recheckAuth()
      const next = summary(visible(runtime.store.get(userId, row.job_id)))
      if (blocked) {
        if (Date.now() - blocked >= recognitionSilenceTimeoutMs) {
          close()
          ctx.res.destroy()
        }
        return
      }
      const {
        jobId,
        status,
        billing,
        stage,
        stages,
        finishedAt,
        expiresAt,
        errorCode
      } = next
      const key = `${status}:${stage}`
      let frame = ': heartbeat\n\n'
      if (key !== last) {
        const event = !seq ? 'snapshot' : finishedAt ? 'terminal' : 'stage'
        frame = `event: ${event}\ndata: ${JSON.stringify({ seq: ++seq, jobId, status, billing, stage, ...(seq === 1 ? { stages } : {}), finishedAt, expiresAt, errorCode })}\n\n`
        last = key
      } else if (!heartbeat) return
      if (!stream.write(frame)) blocked = Date.now()
      if (finishedAt) close()
    } catch {
      close()
    }
  }
  runtime.events.on(row.id, send)
  runtime.signal.addEventListener('abort', close, { once: true })
  stream.on('drain', resume).once('close', close)
  ctx.res.once('close', close)
  send()
}

export function audioRouter(options: RouteDependencies, runtime: AudioRuntime) {
  const router = new Router<AuthenticatedState>({
    prefix: '/api/audio-recognition/jobs'
  })
  const { store, policy } = runtime
  const auth = requireAuth(options)
  router.get('/', auth, (ctx) => {
    ctx.body = { ...store.list(ctx.state.userId, ctx.query.cursor), policy }
  })
  router.get('/:jobId/events', auth, (ctx) => {
    const row = visible(store.get(ctx.state.userId, ctx.params.jobId))
    if (ctx.method === 'HEAD') {
      ctx.status = 200
      return
    }
    subscribe(ctx, runtime, row)
  })
  router.get('/:jobId', auth, async (ctx) => {
    const user = ctx.state.userId
    const row = visible(store.get(user, ctx.params.jobId))
    const job = summary(row)
    let result: Awaited<ReturnType<typeof readResult>> | undefined
    if (row.status === 'succeeded') {
      try {
        result = await readResult(runtime.folder(row.id), row)
      } catch {
        visible(store.get(user, row.job_id))
        runtime.logger.write('error', 'audio.result_unavailable')
        throw new HttpError(
          503,
          'AUDIO_RESULT_UNAVAILABLE',
          '成品暂不可取，请稍后重查。'
        )
      }
      // 读取文件期间另一标签页可能已删除任务或撤销会话，发送前必须重新确认。
      ctx.state.recheckAuth()
      visible(store.get(user, row.job_id))
    }
    // 共享 AudioJob 仍只描述旧分析。v2 只从已经过双层回读的 result 返回，避免
    // 强转为 v1 后被旧客户端静默重编，覆盖掉独立伴奏和逐字歌词。
    ctx.body = {
      job: result ? { ...job, result } : job,
      quota: store.quota(user)
    }
  })
  router.delete('/:jobId', auth, (ctx) => {
    const id = store.remove(
      ctx.state.userId,
      ctx.params.jobId,
      ctx.query.ifState
    )
    if (!id) {
      // 取消到达时可能已被事务判为超时，补发最终状态，不能悄悄改成删除。
      runtime.notify(store.get(ctx.state.userId, ctx.params.jobId).id)
      throw new HttpError(
        409,
        'AUDIO_STATE_CONFLICT',
        '任务状态已变化，请刷新后重新确认。'
      )
    }
    runtime.notify(id)
    ctx.status = 204
  })
  router.post('/', auth, async (ctx) => {
    const user = ctx.state.userId
    const release = await runtime.reserveUpload()
    const id = randomUUID(),
      dir = runtime.folder(id),
      tmp = join(runtime.tmp, randomUUID()),
      part = join(tmp, 'source.part')
    const disconnected = new AbortController()
    const close = () => disconnected.abort()
    ctx.res.once('close', close)
    const signal = AbortSignal.any([
      runtime.signal,
      disconnected.signal,
      AbortSignal.timeout(300000)
    ])
    let committed = false
    try {
      await mkdir(tmp, { mode: 0o700 })
      const request = await upload(ctx.req, part, signal)
      store.checkNew(user, request.jobId, policy.canSubmit)
      const range = selection(await decode(part, signal), request)
      await mkdir(dir, { mode: 0o700 })
      const path = join(dir, 'source.mp3')
      await rename(part, path)
      await writeFile(
        join(dir, 'calls.jsonl'),
        await runtime.receipt(path, request.consent.performance),
        { mode: 0o600, flag: 'wx', flush: true }
      )
      const response = store.accept(
        user,
        id,
        request.jobId,
        range,
        policy.canSubmit,
        () => {
          ctx.state.recheckAuth()
          signal.throwIfAborted()
          if (ctx.res.destroyed) throw new Error('上传断开')
        }
      )
      committed = true
      ctx.status = 202
      ctx.body = response
      runtime.wake()
    } finally {
      release()
      ctx.res.off('close', close)
      // 同号竞争只清除本次生成的内部目录；提交结果不明时先查库，绝不误删已受理的原音。
      try {
        await rm(tmp, { recursive: true, force: true })
        if (
          !committed &&
          !store.db.prepare('SELECT 1 FROM audio_jobs WHERE id=?').get(id)
        )
          await rm(dir, { recursive: true, force: true })
      } catch {
        runtime.logger.write('error', 'audio.upload_cleanup_failed')
      }
    }
  })
  return router
}
