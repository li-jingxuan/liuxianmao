// @env node
import { EventEmitter } from 'node:events'
import { mkdirSync, chmodSync } from 'node:fs'
import {
  mkdir,
  readFile,
  writeFile,
  rename,
  rm,
  readdir,
  stat,
  statfs
} from 'node:fs/promises'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { SqliteSaver } from '@langchain/langgraph-checkpoint-sqlite'
import {
  decodeScoreFile,
  createPlaybackPlan,
  type AudioResult
} from '@liuxianmao/lxm-editor'
import type { LogWriter } from '../logger-types.ts'
import { HttpError } from '../middleware.ts'
import type { ModelQueue } from '../model-runtime/queue.ts'
import { jobStore, retention, maxAudioBytes, type Job } from './jobs.ts'
import { admission, readUncertainCall } from './call-journal.ts'
import { workflow } from './workflow.ts'
import type { AudioChannel } from './model.ts'
import { requireComplete } from './analysis.ts'
import { compileResult, validatePublishedLayer } from './integration.ts'
import type { PublishedLayerResult } from './integration-contract.ts'

/** 独立 SQLite 文件只持排他锁，不锁业务库。旧进程崩溃时操作系统自动释放，无需猜测 PID。 */
export function lockDirectory(directory: string) {
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const lock = new Database(join(directory, 'model-owner.sqlite'), {
    timeout: 0
  })
  try {
    lock.exec('BEGIN EXCLUSIVE')
  } catch (error) {
    lock.close()
    throw error
  }
  return lock
}
const resultName = (row: Job) => `result-${row.run_version}.json`

/** 清理私有目录前先转存脱敏回执。以随机请求号命名，清理中断后重做只会覆盖同一份。 */
async function preserveCharge(dir: string, charges: string, expires: number) {
  const call = await readUncertainCall(dir)
  if (call && expires > Date.now()) {
    await writeFile(
      join(charges, `${expires}-${call.id}.json`),
      JSON.stringify(call),
      { mode: 0o600, flush: true }
    )
  }
}

/** 取件和发布使用同一校验规则。不能信任已发布文件仍然可读，也不能在缺谱时重新发起识别。 */
export async function readResult(dir: string, row: Job) {
  const path = join(dir, resultName(row))
  requireComplete(
    row.result_bytes && (await stat(path)).size === row.result_bytes
  )
  const data = await readFile(path)
  requireComplete(data.length === row.result_bytes)
  const result: AudioResult | PublishedLayerResult = JSON.parse(data.toString())
  const { analysis, bindings, issues } = result
  const { source } = analysis
  requireComplete(
    analysis.layers.melody === 'available' &&
      analysis.melody.length > 0 &&
      analysis.sections.length &&
      analysis.keyRegions.length &&
      analysis.anchors[0].frame === row.start_frame &&
      analysis.anchors.at(-1)?.frame === row.end_frame
  )
  requireComplete(
    source.sampleRate === row.sample_rate &&
      source.startFrame === row.start_frame &&
      source.endFrame === row.end_frame &&
      source.validFrames === row.valid_frames &&
      /^[a-f0-9]{64}$/.test(source.fileSha256)
  )
  // v2 的 TAB 播放伴奏，人声只绑定简谱。不能再按「播放音数等于原主线音数」
  // 判断成功；分层校验会独立解码、检查演奏事件并重建比对。未知版本不可降级。
  if (result.analysis.schemaVersion === 2) {
    requireComplete(
      result.compilerVersion === 'layered-1' ||
        result.compilerVersion === 'layered-2'
    )
    return validatePublishedLayer({
      ...result,
      analysis: result.analysis,
      compilerVersion: result.compilerVersion
    })
  }
  requireComplete(
    analysis.schemaVersion === 1 &&
      !('performance' in analysis) &&
      !result.compilerVersion.startsWith('layered-') &&
      !('structureVisits' in result)
  )
  const decoded = decodeScoreFile(Buffer.from(result.baseLxmText))
  requireComplete(decoded.ok && decoded.document.score.tracks.length === 1)
  const plan = createPlaybackPlan(decoded.document)
  requireComplete(
    plan.sounds.length === analysis.melody.length &&
      analysis.melody.every(
        (n, i) =>
          n.soundingMidi === plan.sounds[i].midi &&
          n.startFrame >= source.startFrame &&
          n.endFrame <= source.endFrame &&
          n.startFrame < n.endFrame
      )
  )
  const ids = new Set(analysis.melody.map((n) => n.noteId))
  const track = decoded.document.score.tracks[0]
  const tabs = new Map(
    track.measures.flatMap((m, i) =>
      m.beats.flatMap((b) =>
        b.notes.map((n) => [n.id, { measure: i + 1, tick: b.tick }] as const)
      )
    )
  )
  const numbers = new Set(
    track.measures.flatMap((m) =>
      m.numberedVoice.events.flatMap((e) => e.items.map((item) => item.id))
    )
  )
  requireComplete(
    result.compilerVersion &&
      bindings.length === tabs.size &&
      new Set(bindings.map((b) => b.noteId)).size === ids.size &&
      new Set(bindings.map((b) => b.tabNoteId)).size === tabs.size
  )
  requireComplete(
    bindings.every(
      (b) =>
        ids.has(b.noteId) &&
        tabs.get(b.tabNoteId)?.measure === b.measure &&
        tabs.get(b.tabNoteId)?.tick === b.tick &&
        (!b.numberedItemId || numbers.has(b.numberedItemId))
    ) && issues.every((i) => !i.noteId || ids.has(i.noteId))
  )
  return result
}

export async function createAudioRuntime(
  directory: string,
  db: Database.Database,
  queue: ModelQueue,
  logger: LogWriter,
  signal: AbortSignal,
  channel?: AudioChannel
) {
  const root = join(directory, 'audio-to-lxm'),
    tmp = join(root, 'tmp'),
    jobs = join(root, 'jobs')
  const folder = (id: string) => join(jobs, id)
  const charges = join(root, 'charges')
  await mkdir(charges, { recursive: true, mode: 0o700 })
  await mkdir(tmp, { recursive: true, mode: 0o700 })
  await mkdir(jobs, { recursive: true, mode: 0o700 })
  const store = jobStore(db)
  const file = join(directory, 'audio-checkpoints.sqlite')
  const saver = SqliteSaver.fromConnString(file)
  const events = new EventEmitter()
  const policy = {
    canSubmit: Boolean(channel),
    maxAudioBytes,
    maxDurationSeconds: 600,
    canTranscribePerformance: Boolean(channel?.recognizePerformance),
    notice: `完整 MP3 将上传到六线猫。仅将所选范围分段发送给第三方 AI 识别，整首则覆盖全曲。可能对局部片段复听。${channel?.recognizePerformance ? '仅在另行授权弹唱分层时，同时听写主唱歌词和伴奏；旧版客户端仅支持下载或添加该基础谱。' : ''}${channel?.notice ?? '音频识别渠道暂不可用。'}任务结束立即清理原音，记录保留 7 天，出谱后 24 小时内可取，可提前删除。`
  }
  let running: Promise<void> | undefined
  let current: { id: string; controller: AbortController } | undefined
  let maintenance: Promise<void> | undefined
  const cleaning = new Map<string, Promise<void>>()
  const rowById = db.prepare<[string], Job>(
    'SELECT * FROM audio_jobs WHERE id=?'
  )

  /** 当前线程写入结束后才删除检查点。重复清理沿用同一 Promise，删除/过期立即撤权与物理清理分离。 */
  async function clean(id: string) {
    const row = rowById.get(id)
    if (!row || row.finished_at === null) return
    const dir = folder(id)
    await rm(join(dir, 'source.mp3'), { force: true })
    if (current?.id === id) return
    await saver.deleteThread(id)
    requireComplete(
      !saver.db
        .prepare(
          'SELECT 1 FROM checkpoints WHERE thread_id=? UNION ALL SELECT 1 FROM writes WHERE thread_id=? LIMIT 1'
        )
        .get(id, id)
    )
    await preserveCharge(dir, charges, row.finished_at + retention)
    const keep =
      row.expires_at !== null &&
      row.expires_at > Date.now() &&
      row.deleted_at === null
    if (keep) {
      for (const name of await readdir(dir))
        if (name !== resultName(row)) await rm(join(dir, name), { force: true })
    } else {
      await rm(dir, { recursive: true, force: true })
      if (row.result_bytes !== null)
        db.prepare('UPDATE audio_jobs SET result_bytes=NULL WHERE id=?').run(id)
      if (row.finished_at <= Date.now() - retention)
        db.prepare('DELETE FROM audio_jobs WHERE id=?').run(id)
    }
  }
  function cleanup(id: string) {
    const active = cleaning.get(id)
    if (active) return active
    const task = clean(id)
      .catch(() => logger.write('error', 'audio.cleanup_failed'))
      .finally(() => cleaning.delete(id))
    cleaning.set(id, task)
    return task
  }
  function notify(id: string) {
    const row = rowById.get(id)
    if (row && row.finished_at !== null) {
      if (current?.id === id) current.controller.abort()
      void cleanup(id)
    }
    events.emit(id)
  }
  function expire() {
    for (const { id } of store.sweep()) notify(id)
  }
  async function execute(row: Job) {
    const dir = folder(row.id)
    const controller = new AbortController()
    current = { controller, id: row.id }
    const local = AbortSignal.any([signal, controller.signal])
    const timer = setTimeout(
      () => {
        controller.abort()
        try {
          expire()
        } catch {
          logger.write('error', 'audio.timeout_failed')
        }
      },
      Math.max(0, row.deadline_at - Date.now())
    )
    function stage(value: NonNullable<Job['stage']>) {
      local.throwIfAborted()
      store.stage(row, value)
      notify(row.id)
    }
    try {
      notify(row.id)
      if (!channel) throw new Error('AUDIO_CHANNEL_UNAVAILABLE')
      const { analysis, issues } = await workflow(
        row,
        dir,
        saver,
        channel,
        queue,
        local,
        () => stage('recognizing')
      )
      stage('building')
      const result = compileResult({ analysis, issues })
      stage('validating')
      const data = Buffer.from(JSON.stringify(result))
      requireComplete(data.length <= 16 * 1024 * 1024)
      const path = join(dir, resultName(row))
      await writeFile(path + '.part', data, {
        mode: 0o600,
        flag: 'wx',
        flush: true
      })
      await rename(path + '.part', path)
      await readResult(dir, { ...row, result_bytes: data.length })
      local.throwIfAborted()
      store.finish(row, data.length)
    } catch (error) {
      // 停机只中断执行，留下原截止和本线程供新进程核查；其他错误一律使用白名单，避免暴露模型原文。
      if (!signal.aborted) {
        const code =
          error instanceof Error &&
          ['AUDIO_CALL_UNKNOWN', 'AUDIO_CHANNEL_UNAVAILABLE'].includes(
            error.message
          )
            ? error.message
            : 'AUDIO_INCOMPLETE'
        store.finish(row, code)
        logger.write('error', 'audio.job_failed', { code })
      }
    } finally {
      clearTimeout(timer)
      current = undefined
      await cleaning.get(row.id)
      notify(row.id)
      await cleaning.get(row.id)
    }
  }
  function wake() {
    if (signal.aborted || running) return
    // 先登记执行器再异步领取，POST 只返回受理时的快照。多次唤醒不能并行接手同一首。
    running = Promise.resolve()
      .then(async () => {
        while (!signal.aborted) {
          const row = store.claim()
          if (!row) break
          await execute(row)
        }
      })
      .catch(() => logger.write('error', 'audio.runner_failed'))
      .finally(() => {
        running = undefined
      })
  }
  async function inspect() {
    expire()
    for (const name of await readdir(charges)) {
      if (Number(name.split('-')[0]) <= Date.now())
        await rm(join(charges, name), { force: true })
    }
    // 只重查仍有私有目录、线程或已到期的数据，避免每分钟遍历七天内所有失败记录并重复删除。
    const candidates = new Set(
      db
        .prepare<[number, number], { id: string }>(
          `SELECT id FROM audio_jobs WHERE finished_at<=? OR (result_bytes IS NOT NULL AND (expires_at<=? OR deleted_at IS NOT NULL))`
        )
        .all(Date.now() - retention, Date.now())
        .map((row) => row.id)
    )
    for (const { id } of saver.db
      .prepare<[], { id: string }>(
        'SELECT thread_id AS id FROM checkpoints UNION SELECT thread_id AS id FROM writes'
      )
      .all()) {
      if (rowById.get(id)) candidates.add(id)
      else await saver.deleteThread(id)
    }
    // 暂存和登记之间可能断电。超过整项任务时限，且业务库明确无主，才清除孤立目录。
    for (const base of [tmp, jobs]) {
      for (const id of await readdir(base)) {
        if (base === jobs && rowById.get(id)) {
          candidates.add(id)
          continue
        }
        const path = join(base, id)
        if ((await stat(path)).mtimeMs < Date.now() - 3600000)
          await rm(path, { recursive: true, force: true })
      }
    }
    for (const id of candidates) await cleanup(id)
  }
  try {
    chmodSync(file, 0o600)
    await saver.getTuple({ configurable: { thread_id: 'startup' } })
    db.exec(
      "UPDATE audio_jobs SET status='queued',stage=NULL WHERE status='running'"
    )
    await inspect()
  } catch (error) {
    saver.db.close()
    throw error
  }

  let uploading = 0
  return {
    store,
    policy,
    events,
    folder,
    async receipt(path: string, performance = false) {
      if (!channel || (performance && !channel.recognizePerformance))
        throw new HttpError(
          503,
          'AUDIO_CHANNEL_UNAVAILABLE',
          '音频识别渠道暂不可用。'
        )
      return (
        JSON.stringify(await admission(path, channel.identity, performance)) +
        '\n'
      )
    },
    tmp,
    signal,
    notify,
    wake,
    logger,
    async reserveUpload() {
      const volume = await statfs(root)
      if (uploading >= 2 || volume.bavail * volume.bsize < 256 * 1024 * 1024)
        throw new HttpError(429, 'AUDIO_BUSY', '服务繁忙，请稍后重试。')
      uploading++
      return () => {
        uploading--
      }
    },
    scan() {
      wake()
      maintenance ??= inspect()
        .catch(() => logger.write('error', 'audio.scan_failed'))
        .finally(() => {
          maintenance = undefined
        })
    },
    async close() {
      await Promise.all([running, maintenance])
      await Promise.all(cleaning.values())
      saver.db.close()
    }
  }
}
export type AudioRuntime = Awaited<ReturnType<typeof createAudioRuntime>>
