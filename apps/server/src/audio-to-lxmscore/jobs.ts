import type Database from 'better-sqlite3'
import type { AudioJob, AudioQuota, AudioRequest } from '@liuxianmao/lxm-editor'
import type { audioJobs } from '../db/schema.ts'
import {
  beijingOffsetMs,
  dayMs,
  recognitionTimeoutMs
} from '../image-to-lxmscore/constants.ts'
import { HttpError } from '../middleware.ts'

export type Job = typeof audioJobs.$inferSelect
export const retention = 7 * dayMs
export const maxAudioBytes = 30 * 1024 * 1024
const stages = [
  { id: 'queued', label: '正在准备' },
  { id: 'analyzing', label: '分析调性和节拍' },
  { id: 'recognizing', label: '识别主旋律' },
  { id: 'building', label: '生成吉他谱' },
  { id: 'validating', label: '校验谱面与试听' }
]
const iso = (ms: number) => new Date(ms).toISOString()

/** 先以原采样率向内收紧授权范围。展示时反向取整，计费只看一次整段有效帧。 */
export function selection(
  { sampleRate, validFrames }: { sampleRate: number; validFrames: number },
  { range, maxSeconds }: AudioRequest
) {
  const start = range ? Math.ceil((range.startMs * sampleRate) / 1000) : 0
  const end = range
    ? Math.floor((range.endMs * sampleRate) / 1000)
    : validFrames
  const seconds = Math.ceil((end - start) / sampleRate)
  if (
    validFrames > 600 * sampleRate ||
    start < 0 ||
    end > validFrames ||
    seconds < 1
  )
    throw new HttpError(422, 'AUDIO_RANGE', '音频时长或选区超出范围。')
  if (seconds > maxSeconds)
    throw new HttpError(422, 'AUDIO_CONFIRMATION_REQUIRED', '请重新确认用量。')
  return {
    sample_rate: sampleRate,
    valid_frames: validFrames,
    start_frame: start,
    end_frame: end,
    seconds
  }
}
export function visible(row: Job, now = Date.now()) {
  if (row.deleted_at !== null || row.status === 'cancelled')
    throw new HttpError(410, 'AUDIO_REMOVED', '任务已移除。')
  if (
    (row.expires_at !== null && row.expires_at <= now) ||
    (row.finished_at !== null && row.finished_at <= now - retention)
  )
    throw new HttpError(410, 'AUDIO_EXPIRED', '任务已过期。')
  return row
}
export function summary(row: Job, now = Date.now()): AudioJob {
  if (row.status === 'cancelled')
    throw new HttpError(410, 'AUDIO_REMOVED', '任务已移除。')
  return {
    jobId: row.job_id,
    status: row.status,
    createdAt: iso(row.created_at),
    deadlineAt: iso(row.deadline_at),
    seconds: row.seconds,
    range: {
      startMs: Math.floor((row.start_frame * 1000) / row.sample_rate),
      endMs: Math.ceil((row.end_frame * 1000) / row.sample_rate)
    },
    billing:
      row.status === 'succeeded'
        ? 'charged'
        : row.finished_at === null
          ? 'reserved'
          : 'released',
    ...(row.finished_at === null
      ? { stages }
      : { finishedAt: iso(row.finished_at) }),
    ...(row.stage ? { stage: row.stage } : {}),
    ...(row.error_code ? { errorCode: row.error_code } : {}),
    ...(row.expires_at !== null
      ? { expiresAt: iso(row.expires_at), expired: row.expires_at <= now }
      : {})
  }
}

/** 路由与执行器共用同一连接，写锁内只做同步检查与条件更新，所有耗时文件操作放在事务外。 */
export function jobStore(db: Database.Database) {
  const find = db.prepare<[string, string], Job>(
    'SELECT * FROM audio_jobs WHERE user_id=? AND job_id=?'
  )
  function get(user: string, key: string) {
    const row = find.get(user, key)
    if (!row) throw new HttpError(404, 'AUDIO_NOT_FOUND', '任务不存在。')
    return row
  }
  function quota(user: string, now = Date.now()): AudioQuota {
    const start =
      Math.floor((now + beijingOffsetMs) / dayMs) * dayMs - beijingOffsetMs
    // 取件过期和主动删除都不退款；跨日活动任务继续运行，但只影响受理日的余额。
    const totals = db
      .prepare<
        [number, string, number, number],
        { usedSeconds: number; reservedSeconds: number }
      >(
        `SELECT
      COALESCE(SUM(seconds) FILTER(WHERE status='succeeded'),0) AS usedSeconds,
      COALESCE(SUM(seconds) FILTER(WHERE finished_at IS NULL AND deadline_at>?),0) AS reservedSeconds
      FROM audio_jobs WHERE user_id=? AND created_at>=? AND created_at<?`
      )
      .get(now, user, start, start + dayMs)!
    return {
      ...totals,
      limitSeconds: 600,
      remainingSeconds: Math.max(
        0,
        600 - totals.usedSeconds - totals.reservedSeconds
      ),
      resetAt: iso(start + dayMs)
    }
  }
  function list(user: string, cursor: unknown) {
    const now = Date.now()
    // 游标取公开编号，再按本人记录恢复稳定的时间与内部 ID 排序，不把目录名发给页面。
    const after =
      typeof cursor === 'string' ? find.get(user, cursor) : undefined
    if (cursor !== undefined && !after)
      throw new HttpError(422, 'AUDIO_CURSOR', '记录位置无效，请刷新。')
    const rows = db
      .prepare<unknown[], Job>(
        `SELECT * FROM audio_jobs WHERE user_id=? AND deleted_at IS NULL
      AND (finished_at IS NULL OR finished_at>?) ${after ? 'AND finished_at IS NOT NULL AND (created_at,id)<(?,?)' : ''}
      ORDER BY finished_at IS NULL DESC,created_at DESC,id DESC LIMIT 21`
      )
      .all(
        user,
        now - retention,
        ...(after ? [after.created_at, after.id] : [])
      )
    return {
      quota: quota(user, now),
      jobs: rows.slice(0, 20).map((r) => summary(r, now)),
      nextCursor: rows.length > 20 ? rows[19].job_id : null
    }
  }
  const expire = db.prepare<
    [number, number],
    { id: string }
  >(`UPDATE audio_jobs SET status='timed_out',error_code='AUDIO_TIMEOUT',stage=NULL,finished_at=?
    WHERE status IN ('queued','running') AND deadline_at<=? RETURNING id`)
  function sweep(now = Date.now()) {
    return expire.all(now, now)
  }
  function checkNew(user: string, key: string, available: boolean) {
    const old = find.get(user, key)
    if (old) {
      visible(old)
      throw new HttpError(
        409,
        'AUDIO_JOB_EXISTS',
        '该编号已有任务，本次上传未受理，请查看原任务。'
      )
    }
    if (!available)
      throw new HttpError(
        503,
        'AUDIO_CHANNEL_UNAVAILABLE',
        '音频识别渠道暂不可用。'
      )
  }
  const accept = db.transaction(
    (
      user: string,
      id: string,
      key: string,
      range: ReturnType<typeof selection>,
      available: boolean,
      recheck: () => void
    ) => {
      recheck()
      const now = Date.now()
      sweep(now)
      checkNew(user, key, available)
      if (
        db
          .prepare(
            'SELECT 1 FROM audio_jobs WHERE user_id=? AND finished_at IS NULL'
          )
          .get(user)
      )
        throw new HttpError(429, 'AUDIO_ACTIVE_JOB', '已有任务正在处理。')
      if (
        db
          .prepare(
            'SELECT 1 FROM audio_jobs WHERE finished_at IS NULL LIMIT 1 OFFSET 63'
          )
          .get()
      )
        throw new HttpError(429, 'AUDIO_BUSY', '任务较多，请稍后再试。')
      if (range.seconds > quota(user, now).remainingSeconds)
        throw new HttpError(
          429,
          'AUDIO_QUOTA_INSUFFICIENT',
          '今日可用秒数不足。'
        )
      db.prepare(
        `INSERT INTO audio_jobs(id,user_id,job_id,sample_rate,valid_frames,start_frame,end_frame,seconds,status,created_at,deadline_at)
      VALUES(@id,@user,@key,@sample_rate,@valid_frames,@start_frame,@end_frame,@seconds,'queued',@now,@deadline)`
      ).run({
        id,
        user,
        key,
        ...range,
        now,
        deadline: now + recognitionTimeoutMs
      })
      return { job: summary(get(user, key), now), quota: quota(user, now) }
    }
  )
  const remove = db.transaction(
    (user: string, key: string, expected: unknown) => {
      if (expected !== 'active' && expected !== 'finished')
        throw new HttpError(422, 'AUDIO_STATE_REQUIRED', '请确认任务状态。')
      const now = Date.now()
      sweep(now)
      const row = get(user, key)
      if (row.deleted_at !== null) return row.id
      if ((row.finished_at === null) !== (expected === 'active')) return null
      db.prepare(
        `UPDATE audio_jobs SET deleted_at=?,stage=NULL,status=CASE WHEN finished_at IS NULL THEN 'cancelled' ELSE status END,finished_at=COALESCE(finished_at,?) WHERE id=?`
      ).run(now, now, row.id)
      return row.id
    }
  )
  const claim = db.transaction(() => {
    sweep()
    return db
      .prepare<[], Job>(
        `UPDATE audio_jobs SET status='running',stage='analyzing',run_version=run_version+1
      WHERE id=(SELECT id FROM audio_jobs WHERE status='queued' ORDER BY created_at,id LIMIT 1) RETURNING *`
      )
      .get()
  })
  // 发布与取消争用同一行；先判绝对截止，旧执行器、重复回调、晚到失败都无法改写胜者。
  const finish = db.transaction((row: Job, result: number | string) => {
    const now = Date.now()
    sweep(now)
    const current =
      "WHERE id=? AND status='running' AND run_version=? AND deleted_at IS NULL AND deadline_at>?"
    const args = [row.id, row.run_version, now]
    return (
      (typeof result === 'number'
        ? db
            .prepare(
              `UPDATE audio_jobs SET status='succeeded',stage=NULL,finished_at=?,expires_at=?,result_bytes=? ${current} AND stage='validating'`
            )
            .run(now, now + dayMs, result, ...args)
        : db
            .prepare(
              `UPDATE audio_jobs SET status='failed',stage=NULL,finished_at=?,error_code=? ${current}`
            )
            .run(now, result, ...args)
      ).changes === 1
    )
  })
  function stage(row: Job, value: NonNullable<Job['stage']>) {
    if (
      !db
        .prepare(
          `UPDATE audio_jobs SET stage=? WHERE id=? AND status='running' AND run_version=? AND deadline_at>?`
        )
        .run(value, row.id, row.run_version, Date.now()).changes
    )
      throw new Error('任务已失效')
  }
  return {
    db,
    get,
    list,
    quota,
    checkNew,
    sweep,
    accept: accept.immediate,
    remove: remove.immediate,
    claim: claim.immediate,
    finish: finish.immediate,
    stage
  }
}
