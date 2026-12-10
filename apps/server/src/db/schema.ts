import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

/** 识谱产物的下载元数据。文件路径由持有链接的随机 ID 推导，库里只保留下载所需字段。 */
export const imgToLxmArtifacts = sqliteTable(
  "img_to_lxm_artifacts",
  {
    id: text("id").primaryKey().notNull(),
    fileName: text("file_name").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    createdAt: integer("created_at").notNull(),
    expiresAt: integer("expires_at").notNull(),
  },
  (table) => [
    index("img_to_lxm_artifacts_expires_at_idx").on(table.expiresAt),
    check("img_to_lxm_artifacts_size_positive", sql`${table.sizeBytes} > 0`),
    check(
      "img_to_lxm_artifacts_expires_after_creation",
      sql`${table.expiresAt} > ${table.createdAt}`,
    ),
  ],
);
