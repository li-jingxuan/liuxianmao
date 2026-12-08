import { defineConfig } from "drizzle-kit";

/**
 * 供服务包的迁移生成命令读取。schema 指向运行时共用的表定义入口，out 存放需随代码提交的
 * SQL 和元数据。生成迁移不依赖 DATA_DIR，运行时由服务入口打开目标数据库并应用迁移。
 */
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
});
