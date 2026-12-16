# 在与运行镜像相同的 Linux 环境构建 SQLite 原生模块，预编译包不可用时可从源码构建。
FROM node:24-bookworm-slim AS build
WORKDIR /workspace
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/* \
    && npm install --global pnpm@9.15.9
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/server/ apps/server/
# 独立构建服务端也需要本次发布对应的和弦库，构建脚本只将清单和指定版本装入 dist。
COPY apps/website/public/assets/chords/ apps/website/public/assets/chords/
# Core 构建需要工作区的 TypeScript 和 ESLint 配置。先生成 Core 的 ESM 入口，再编译服务。
# 按包的 files 清单收集产物和迁移，开发工具和 koa-logger 留在构建阶段。
COPY packages/lxm-editor/ packages/lxm-editor/
COPY packages/tsconfig/ packages/tsconfig/
COPY packages/eslint-config/ packages/eslint-config/
RUN pnpm --filter @liuxianmao/server... install --frozen-lockfile \
    && pnpm --filter @liuxianmao/lxm-editor build \
    && pnpm --filter @liuxianmao/server build \
    && pnpm --filter @liuxianmao/server --prod deploy /opt/server

FROM node:24-bookworm-slim
WORKDIR /opt/server
ENV NODE_ENV=production
COPY --from=build /opt/server/ ./
USER node
# 在最终镜像中离线校验随包发布的和弦清单、版本及完整指法，防止部署时丢件。
# 同时加载已编译的服务和 Core、用 sharp 处理一像素图片，并把迁移跑在内存 SQLite 上。
# 这些检查无需 API_KEY，也不会写入将来挂载的 DATA_DIR。
RUN node --input-type=module -e '\
    import "./dist/server.js"; \
    import "@liuxianmao/lxm-editor"; \
    import "pino"; \
    import sharp from "sharp"; \
    import Database from "better-sqlite3"; \
    import { drizzle } from "drizzle-orm/better-sqlite3"; \
    import { readMigrationFiles } from "drizzle-orm/migrator"; \
    import { runMigrations } from "./dist/db/migrate.js"; \
    import { verifyChordCatalog } from "./dist/image-to-lxmscore/score/chord-catalog.js"; \
    verifyChordCatalog(); \
    await sharp(Buffer.from([0, 0, 0]), { raw: { width: 1, height: 1, channels: 3 } }).png().toBuffer(); \
    if (!readMigrationFiles({ migrationsFolder: "drizzle" }).length) throw new Error("缺少 SQLite 迁移"); \
    const sqlite = new Database(":memory:"); \
    try { runMigrations({ sqlite, db: drizzle(sqlite) }); } finally { sqlite.close(); }'
EXPOSE 3100
# 让 Node 直接接收容器停止信号，并在关闭 SQLite 前排空 HTTP 请求。
CMD ["node", "dist/server.js", "--container"]
