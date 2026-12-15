// @env node
import { createHmac } from 'node:crypto'
import type Database from 'better-sqlite3'
import { and, eq, gt } from 'drizzle-orm'
import type { ServerDatabase } from '../db/connection.ts'
import { recognitionRequests } from '../db/schema.ts'
import { HttpError } from '../middleware.ts'

// 预占时确定唯一的截止时间，路由取消与成品结算都以此为准，上传校验不计入时限。
const recognitionTimeoutMs = 300_000
const limit = 30
const dayMs = 24 * 60 * 60 * 1000
const beijingOffset = 8 * 60 * 60 * 1000

// 先平移到 UTC+8 取整，再移回 UTC 毫秒。服务所在机器的时区不影响计量和清理。
function dayStart(now: number) {
  return Math.floor((now + beijingOffset) / dayMs) * dayMs - beijingOffset
}

interface Batch {
  id: string
  userId: string
  fingerprint: string
  pageCount: number
  recheckAuth: () => void
}

/** 额度只保留当日成功和未到期的预占。查询与预占共用同一套计量规则。 */
export function createRecognitionQuota(sqlite: Database.Database, key: string) {
  if (!key.trim()) throw new Error('识谱指纹密钥不能为空。')

  // 在同一条只读语句中分别走账号和指纹索引，两个维度读取同一快照。
  // 截止时间仅对预占生效，计量正确性不依赖定时清理是否执行。
  const occupied = sqlite.prepare<
    { userId: string; hash: string; start: number; end: number; now: number },
    { pages: number }
  >(`SELECT MAX(
    (SELECT COALESCE(SUM(page_count), 0) FROM recognition_requests
     WHERE user_id = @userId AND created_at >= @start AND created_at < @end
       AND (status = 'succeeded' OR deadline_at > @now)),
    (SELECT COALESCE(SUM(page_count), 0) FROM recognition_requests
     WHERE fingerprint_hash = @hash AND created_at >= @start AND created_at < @end
       AND (status = 'succeeded' OR deadline_at > @now))
  ) AS pages`)
  const insert = sqlite.prepare(`INSERT INTO recognition_requests
    (id, user_id, fingerprint_hash, page_count, status, created_at, deadline_at)
    VALUES (?, ?, ?, ?, 'pending', ?, ?)`)
  const remove = sqlite.prepare(
    "DELETE FROM recognition_requests WHERE id = ? AND status = 'pending'"
  )
  const sweep = sqlite.prepare(`DELETE FROM recognition_requests
    WHERE (status = 'pending' AND deadline_at <= ?)
       OR (status = 'succeeded' AND created_at < ?)`)

  function balance(userId: string, fingerprint: string, now: number) {
    const start = dayStart(now)
    const end = start + dayMs
    // 同日不同账号共用摘要。日期取北京时间零点的时间戳，原始指纹不传入 SQL。
    const hash = createHmac('sha256', key)
      .update(`${start}:${fingerprint}`)
      .digest('hex')
    const { pages } = occupied.get({ userId, hash, start, end, now })!
    return { hash, end, remaining: Math.max(0, limit - pages) }
  }

  // 取得写锁后再复查登录和余量，避免上传期间退出或并发两批同时拿到最后几张。
  const reserve = sqlite.transaction((batch: Batch) => {
    batch.recheckAuth()
    const { id, userId, fingerprint, pageCount } = batch
    const now = Date.now()
    const { hash, remaining } = balance(userId, fingerprint, now)
    if (pageCount > remaining) {
      throw new HttpError(
        429,
        'QUOTA_INSUFFICIENT',
        `本批需要 ${pageCount} 张，当前还可转换 ${remaining} 张。`
      )
    }
    const deadlineAt = now + recognitionTimeoutMs
    insert.run(id, userId, hash, pageCount, now, deadlineAt)
    return deadlineAt
  })

  return {
    get(userId: string, fingerprint: string) {
      const { remaining, end } = balance(userId, fingerprint, Date.now())
      return { limit, remaining, resetAt: new Date(end).toISOString() }
    },
    reserve: reserve.immediate,
    release(id: string) {
      remove.run(id)
    },
    cleanup(now: number) {
      // 昨天发起但仍在处理的请求可以跨零点结算，不能随昨天的成功行删除。
      sweep.run(now, dayStart(now))
    }
  }
}

/** 定时器取消与写入时发现预占过期，向调用方报告同一种超时。 */
export function recognitionTimeoutError(): HttpError {
  return new HttpError(504, 'RECOGNITION_TIMEOUT', '识谱超时，请稍后重试。')
}

/** 必须使用登记成品的同一个事务。过期、已释放或重复结算都不能再发布链接。 */
export function settleRecognition(
  tx: Pick<ServerDatabase, 'update'>,
  id: string
) {
  const { changes } = tx
    .update(recognitionRequests)
    .set({ status: 'succeeded' })
    .where(
      and(
        eq(recognitionRequests.id, id),
        eq(recognitionRequests.status, 'pending'),
        gt(recognitionRequests.deadlineAt, Date.now())
      )
    )
    .run()
  if (changes !== 1) throw recognitionTimeoutError()
}
