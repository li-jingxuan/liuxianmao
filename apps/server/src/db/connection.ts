import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from './schema.ts'

/** 账号、识谱额度和成品存储共用服务入口创建的 Drizzle 连接。 */
export type ServerDatabase = ReturnType<typeof openDatabase>['db']

/**
 * 创建数据目录，打开进程持有的 SQLite 连接，并用同一连接创建 Drizzle 实例。
 * 返回的 sqlite 负责连接管理和启动检查，db 供 ORM 查询和迁移使用。
 * 初始化失败时在此关闭连接，成功后由调用方在停机时关闭。
 */
export function openDatabase(dataDirectory: string) {
  mkdirSync(dataDirectory, { recursive: true })
  // 数据库和 WAL 辅助文件写在同一个挂载目录。锁等待以毫秒计，限制同步驱动阻塞请求的时间。
  const sqlite = new Database(join(dataDirectory, 'server.sqlite'), {
    timeout: 1_000
  })
  try {
    // 若 SQLite 无法切换至 WAL，启动立即失败，避免在不同的锁与读写行为下接流。
    if (sqlite.pragma('journal_mode = WAL', { simple: true }) !== 'wal') {
      throw new Error('无法开启 SQLite WAL。')
    }
    // 外键检查按连接启用，后续通过此连接执行的事务都会受约束。
    sqlite.pragma('foreign_keys = ON')
    return { sqlite, db: drizzle(sqlite, { schema }) }
  } catch (error) {
    sqlite.close()
    throw error
  }
}
