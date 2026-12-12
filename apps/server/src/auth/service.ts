// @env node
import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  randomUUID,
  timingSafeEqual
} from 'node:crypto'
import { and, count, eq, gt, gte, isNull, lte, ne, desc } from 'drizzle-orm'
import { z } from 'zod'
import type { openDatabase } from '../db/connection.ts'
import { users, requests, sessions } from '../db/schema.ts'
import type { Channels } from './channels.ts'
import { matchesPassword, passwordHash } from './password.ts'

type User = typeof users.$inferSelect
type Contact = Pick<typeof requests.$inferSelect, 'kind' | 'target'>
type Body = Record<string, unknown>
const minute = 60000
const day = 86400000
const digest = (token: string) =>
  createHash('sha256').update(token).digest('hex')
const mailHash = (key: string, id: string, code: string) =>
  createHmac('sha256', key).update(`${id}:${code}`).digest('hex')
const seconds = (ms: number) => Math.max(0, Math.ceil(ms / 1000))
export class AuthError extends Error {
  status: number
  resendAfter?: number
  constructor(status: number, message: string, resendAfter?: number) {
    super(message)
    this.status = status
    this.resendAfter = resendAfter
  }
}
const invalidCode = () => new AuthError(400, '验证码错误或已失效')
const tooOften = (ms: number) => new AuthError(429, '操作过于频繁', seconds(ms))

// 统一登录和发码入口的规范化，否则同一手机号的多种写法会绕过冷却或创建重复账号。
function contact({ kind, target }: Body): Contact {
  if (typeof target === 'string') {
    const value = target.trim()
    if (kind === 'phone' && /^(?:\+?86)?1[3-9]\d{9}$/.test(value))
      return { kind, target: `+86${value.slice(-11)}` }
    if (
      kind === 'email' &&
      value.length <= 254 &&
      z.email().safeParse(value).success
    )
      return { kind, target: value.toLowerCase() }
  }
  throw new AuthError(400, '联系方式无效')
}
function validPassword(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) return false
  const length = Array.from(value).length
  return length >= 8 && length <= 128
}
function profile(user: User) {
  const { id, phone, email, passwordHash } = user
  return {
    id,
    phone: phone ? `${phone.slice(3, 6)}****${phone.slice(-4)}` : null,
    email: email ? `${email[0]}***${email.slice(email.indexOf('@'))}` : null,
    hasPassword: !!passwordHash
  }
}

export function createAuth(
  db: ReturnType<typeof openDatabase>['db'],
  channels: Channels,
  dailyLimit = 100,
  now = Date.now
) {
  if (!Number.isSafeInteger(dailyLimit) || dailyLimit < 1)
    throw new Error('短信日上限无效')
  // 单进程按目标排队，发送和远端核验共享队列。网络等待不持有 SQLite 写锁。
  const pending = new Map<string, Promise<void>>()
  async function serial<T>(target: string, work: () => Promise<T>) {
    const previous = pending.get(target)
    let release!: () => void
    const current = new Promise<void>((resolve) => {
      release = resolve
    })
    pending.set(target, current)
    await previous
    try {
      return await work()
    } finally {
      release()
      if (pending.get(target) === current) pending.delete(target)
    }
  }
  // 短窗口按 IP 与目标独立计数。键只保留摘要，冷却和跨重启短信日预算另由数据库保证。
  const buckets = new Map<string, number[]>()
  function limit(key: string, max: number) {
    const time = now(),
      hash = digest(key)
    const recent = (buckets.get(hash) ?? []).filter(
      (t) => t > time - 10 * minute
    )
    if (recent.length >= max) throw tooOften(recent[0] + 10 * minute - time)
    buckets.set(hash, [...recent, time])
  }
  function cleanup() {
    const time = now()
    for (const [key, list] of buckets)
      if (list[list.length - 1] <= time - 10 * minute) buckets.delete(key)
    db.delete(sessions).where(lte(sessions.expiresAt, time)).run()
    // 保留一天已关闭和失败的记录，避免清理任务提前释放当天预算。
    db.delete(requests)
      .where(lte(requests.expiresAt, time - day))
      .run()
  }
  function send(body: Body, ip: string) {
    const { kind, target } = contact(body)
    limit(`send-ip:${ip}`, 20)
    return serial(target, async () => {
      const createdAt = now(),
        expiresAt = createdAt + 5 * minute,
        id = randomUUID()
      const code =
        kind === 'email' ? String(randomInt(1000000)).padStart(6, '0') : null
      if (!channels[kind === 'phone' ? 'sms' : 'mail'])
        throw new AuthError(503, '发码服务未配置')
      const codeHash = code ? mailHash(channels.mail!.key, id, code) : null
      db.transaction(
        (tx) => {
          const latest = tx
            .select()
            .from(requests)
            .where(eq(requests.target, target))
            .orderBy(desc(requests.createdAt))
            .get()
          if (latest && latest.createdAt + minute > createdAt)
            throw tooOften(latest.createdAt + minute - createdAt)
          if (kind === 'phone') {
            // 以北京时间零点为分界；失败也占用额度，避免回执不确定时超预算。
            const offset = 8 * 60 * minute,
              start = Math.floor((createdAt + offset) / day) * day - offset
            const sent = tx
              .select({ n: count() })
              .from(requests)
              .where(
                and(eq(requests.kind, 'phone'), gte(requests.createdAt, start))
              )
              .get()!
            if (sent.n >= dailyLimit) throw tooOften(start + day - createdAt)
          }
          limit(`send:${target}`, 5)
          tx.update(requests)
            .set({ status: 'closed' })
            .where(
              and(eq(requests.target, target), ne(requests.status, 'closed'))
            )
            .run()
          tx.insert(requests)
            .values({
              kind,
              target,
              id,
              createdAt,
              expiresAt,
              status: 'sending',
              codeHash
            })
            .run()
        },
        { behavior: 'immediate' }
      )
      const transition = (status: 'closed' | 'ready') =>
        db
          .update(requests)
          .set({ status })
          .where(and(eq(requests.id, id), eq(requests.status, 'sending')))
          .run()
      const remaining = () => seconds(createdAt + minute - now())
      try {
        if (code) await channels.mail!.send(target, code)
        else await channels.sms!.send(target, id)
      } catch {
        transition('closed')
        throw new AuthError(502, '验证码发送失败', remaining())
      }
      if (!transition('ready').changes) throw invalidCode()
      return { requestId: id, expiresAt, resendAfter: remaining() }
    })
  }
  // 请求消费、首次注册、最近登录时间和会话必须一起提交。调用方只在事务成功返回后写 Cookie。
  function issue({ kind, target }: Contact, requestId?: string) {
    return db.transaction(
      (tx) => {
        const time = now(),
          expiresAt = time + 30 * day,
          token = randomBytes(32).toString('hex')
        if (requestId) {
          const consumed = tx
            .update(requests)
            .set({ status: 'closed' })
            .where(
              and(
                eq(requests.id, requestId),
                eq(requests.status, 'ready'),
                gt(requests.expiresAt, time)
              )
            )
            .run()
          if (!consumed.changes) throw invalidCode()
        }
        const times = { updatedAt: time, lastLoginAt: time }
        let user = tx
          .update(users)
          .set(times)
          .where(eq(users[kind], target))
          .returning()
          .get()
        if (!user && requestId)
          user = tx
            .insert(users)
            .values({
              id: randomUUID(),
              [kind]: target,
              createdAt: time,
              ...times
            })
            .returning()
            .get()
        if (!user) throw new AuthError(401, '账号或密码错误')
        tx.insert(sessions)
          .values({ tokenHash: digest(token), userId: user.id, expiresAt })
          .run()
        return { user: profile(user), token, expiresAt }
      },
      { behavior: 'immediate' }
    )
  }
  async function login(body: Body, ip: string) {
    limit(`login-ip:${ip}`, 60)
    const { method, requestId, code, password } = body
    if (method === 'password') {
      const account = contact(body)
      limit(`login:${account.target}`, 15)
      const user = db
        .select()
        .from(users)
        .where(eq(users[account.kind], account.target))
        .get()
      if (
        !validPassword(password) ||
        !(await matchesPassword(password, user?.passwordHash))
      )
        throw new AuthError(401, '账号或密码错误')
      return issue(account)
    }
    if (method !== 'code') throw new AuthError(400, '登录方式无效')
    if (
      typeof requestId !== 'string' ||
      typeof code !== 'string' ||
      !/^\d{6}$/.test(code)
    )
      throw invalidCode()
    const read = () =>
      db.select().from(requests).where(eq(requests.id, requestId)).get()
    const initial = read()
    if (!initial || initial.status !== 'ready' || initial.expiresAt <= now())
      throw invalidCode()
    limit(`login:${initial.target}`, 15)
    return serial(initial.target, async () => {
      // 排队期间请求可能被消费或重发替换，轮到本次时必须重新读取。
      const row = read()
      if (!row || row.status !== 'ready' || row.expiresAt <= now())
        throw invalidCode()
      let pass: boolean
      try {
        pass =
          row.kind === 'phone'
            ? await channels.sms!.check(row.target, requestId, code)
            : timingSafeEqual(
                Buffer.from(row.codeHash!, 'hex'),
                Buffer.from(
                  mailHash(channels.mail!.key, requestId, code),
                  'hex'
                )
              )
      } catch {
        throw new AuthError(502, '验证码核验暂不可用')
      }
      if (!pass) {
        const attemptCount = row.attemptCount + 1
        db.update(requests)
          .set({ attemptCount, status: attemptCount >= 5 ? 'closed' : 'ready' })
          .where(and(eq(requests.id, requestId), eq(requests.status, 'ready')))
          .run()
        throw invalidCode()
      }
      return issue(row, requestId)
    })
  }
  function current(token: string) {
    const row = db
      .select({ user: users })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(
        and(
          eq(sessions.tokenHash, digest(token)),
          gt(sessions.expiresAt, now())
        )
      )
      .get()
    if (!row) throw new AuthError(401, '请先登录')
    return row.user
  }
  async function setPassword(token: string, password: unknown) {
    const user = current(token)
    if (!validPassword(password))
      throw new AuthError(400, '密码须为 8 至 128 个字符，且不能全为空白')
    const conflict = () => new AuthError(409, '已设置密码')
    if (user.passwordHash) throw conflict()
    const hash = await passwordHash(password)
    // 派生期间可能已退出，或另一个请求先完成。重查会话并对空密码做条件写入。
    current(token)
    if (
      !db
        .update(users)
        .set({ passwordHash: hash, updatedAt: now() })
        .where(and(eq(users.id, user.id), isNull(users.passwordHash)))
        .run().changes
    )
      throw conflict()
    return { hasPassword: true }
  }
  return {
    send,
    login,
    setPassword,
    cleanup,
    me: (token: string) => profile(current(token)),
    logout: (token: string) =>
      db
        .delete(sessions)
        .where(eq(sessions.tokenHash, digest(token)))
        .run()
  }
}
