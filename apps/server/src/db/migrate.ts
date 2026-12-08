import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { readMigrationFiles } from "drizzle-orm/migrator";
import type { openDatabase } from "./connection.ts";

// src/db/ 和 dist/db/ 都在包根下两层，开发和生产都读取随服务包分发的 drizzle/。
const defaultMigrationsDirectory = fileURLToPath(
  new URL("../../drizzle/", import.meta.url),
);

/**
 * 开始监听前校验发布清单与数据库历史，再执行尚未应用的迁移。
 * 空清单可用于启动基础框架。数据库超前或历史 SQL 已改写时抛错，由入口关闭连接并退出。
 * 测试可通过第二个参数传入不同版本的迁移目录，验证升级和重启。
 */
export function runMigrations(
  { sqlite, db }: ReturnType<typeof openDatabase>,
  migrationsDirectory = defaultMigrationsDirectory,
) {
  // 读取、核验和执行使用同一个目录及历史表，确保比较的是迁移器实际使用的记录。
  const config = {
    migrationsFolder: migrationsDirectory,
    migrationsTable: "__drizzle_migrations",
  };
  // 清单给出迁移顺序和时间戳，文件哈希用于识别已发布 SQL 的变更。
  const files = readMigrationFiles(config);
  // 迁移器以时间戳选择待执行版本。拒绝重复或乱序值，避免某条迁移被跳过。
  let previousVersion = 0;
  for (const { folderMillis } of files) {
    if (
      !Number.isSafeInteger(folderMillis) ||
      folderMillis <= previousVersion
    ) {
      throw new Error("迁移清单的版本必须严格递增。");
    }
    previousVersion = folderMillis;
  }

  // 新数据库还没有历史表。已存在时，按版本顺序核对每一条历史记录。
  const hasHistory = sqlite
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(config.migrationsTable);
  if (hasHistory) {
    const applied = sqlite
      .prepare<
        [],
        { created_at: number; hash: string }
      >("SELECT created_at, hash FROM __drizzle_migrations ORDER BY created_at")
      .all();
    // 已执行历史必须是发布清单的完整前缀。仅比较最新时间会漏掉历史 SQL 被改写的情况。
    for (const [index, row] of applied.entries()) {
      const file = files[index];
      if (file?.folderMillis !== row.created_at || file.hash !== row.hash) {
        throw new Error(
          `已应用的迁移版本 ${row.created_at} 与发布清单不一致。`,
        );
      }
    }
  }

  // Drizzle 在同一事务内执行待应用的 SQL 并登记历史，失败时一起回滚。
  try {
    migrate(db, config);
  } catch (error) {
    // 启动日志记录本次发布的目标版本和失败原因，保留原始异常供排查。
    const reason = error instanceof Error ? error.message : "未知错误";
    throw new Error(`迁移至发布版本 ${previousVersion} 失败：${reason}`, {
      cause: error,
    });
  }
}
