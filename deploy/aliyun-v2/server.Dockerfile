# 在与运行镜像相同的 Linux 环境构建 SQLite 原生模块，预编译包不可用时可从源码构建。
FROM node:24-bookworm-slim AS build
WORKDIR /workspace
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/* \
    && npm install --global pnpm@9.15.9
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/server/ apps/server/
# 依据锁文件构建独立发布目录。构建时就检查迁移清单和 SQLite 原生模块能否随产物加载。
RUN pnpm --filter @liuxianmao/server install --frozen-lockfile \
    && pnpm --filter @liuxianmao/server build \
    && pnpm --filter @liuxianmao/server --prod deploy /opt/server \
    && test -f /opt/server/drizzle/meta/_journal.json \
    && cd /opt/server \
    && node --input-type=module -e 'import Database from "better-sqlite3"; const db = new Database(":memory:"); db.prepare("SELECT 1").get(); db.close()'

FROM node:24-bookworm-slim
WORKDIR /opt/server
COPY --from=build /opt/server/ ./
USER node
EXPOSE 3100
# 让 Node 直接接收容器停止信号，并在关闭 SQLite 前排空 HTTP 请求。
CMD ["node", "dist/server.js", "--container"]
