import { sql } from 'drizzle-orm'
import {
  check,
  index,
  integer,
  sqliteTable,
  text
} from 'drizzle-orm/sqlite-core'

// 未绑定的一侧保留 NULL，让 SQLite 分别保证手机号和邮箱唯一，不按展示名合并账号。
export const users = sqliteTable(
  'auth_users',
  {
    id: text('id').primaryKey(),
    username: text('username'),
    avatarUrl: text('avatar_url'),
    phone: text('phone').unique(),
    email: text('email').unique(),
    passwordHash: text('password_hash'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
    lastLoginAt: integer('last_login_at').notNull()
  },
  (t) => [
    check('auth_contact', sql`${t.phone} IS NOT NULL OR ${t.email} IS NOT NULL`)
  ]
)

// 发码先落库再调用上游，失败记录也参与冷却和短信日预算统计。
export const requests = sqliteTable(
  'auth_verification_requests',
  {
    id: text('id').primaryKey(),
    kind: text('kind', { enum: ['phone', 'email'] }).notNull(),
    target: text('target').notNull(),
    codeHash: text('code_hash'),
    status: text('status', { enum: ['sending', 'ready', 'closed'] }).notNull(),
    attemptCount: integer('attempt_count').notNull().default(0),
    createdAt: integer('created_at').notNull(),
    expiresAt: integer('expires_at').notNull()
  },
  (t) => [
    index('auth_target_time').on(t.target, t.createdAt),
    index('auth_kind_time').on(t.kind, t.createdAt),
    index('auth_expiration').on(t.expiresAt),
    check(
      'auth_code_source',
      sql`(${t.kind}='phone' AND ${t.codeHash} IS NULL) OR (${t.kind}='email' AND ${t.codeHash} IS NOT NULL)`
    )
  ]
)

// 会话只存摘要，退出一个设备不会影响同账号的其他设备。
export const sessions = sqliteTable(
  'auth_sessions',
  {
    tokenHash: text('token_hash').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    expiresAt: integer('expires_at').notNull()
  },
  (t) => [index('auth_session_expiration').on(t.expiresAt)]
)

// 一个请求只保存一行。按预占时间归属自然日，成品过期或跨日发布都不改变计量日期。
export const recognitionRequests = sqliteTable(
  'recognition_requests',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    fingerprintHash: text('fingerprint_hash').notNull(),
    pageCount: integer('page_count').notNull(),
    status: text('status', { enum: ['pending', 'succeeded'] }).notNull(),
    createdAt: integer('created_at').notNull(),
    deadlineAt: integer('deadline_at').notNull()
  },
  (t) => [
    index('rr_user_time').on(t.userId, t.createdAt),
    index('rr_fingerprint_time').on(t.fingerprintHash, t.createdAt),
    check('rr_hash_length', sql`length(${t.fingerprintHash}) = 64`),
    check('rr_page_count', sql`${t.pageCount} BETWEEN 1 AND 5`),
    check('rr_status', sql`${t.status} IN ('pending', 'succeeded')`),
    check('rr_deadline', sql`${t.deadlineAt} > ${t.createdAt}`)
  ]
)

/** 识谱产物的下载元数据。文件路径由持有链接的随机 ID 推导，库里只保留下载所需字段。 */
export const imgToLxmArtifacts = sqliteTable(
  'img_to_lxm_artifacts',
  {
    id: text('id').primaryKey().notNull(),
    fileName: text('file_name').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    createdAt: integer('created_at').notNull(),
    expiresAt: integer('expires_at').notNull()
  },
  (table) => [
    index('img_to_lxm_artifacts_expires_at_idx').on(table.expiresAt),
    check('img_to_lxm_artifacts_size_positive', sql`${table.sizeBytes} > 0`),
    check(
      'img_to_lxm_artifacts_expires_after_creation',
      sql`${table.expiresAt} > ${table.createdAt}`
    )
  ]
)
