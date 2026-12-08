# REQ-v2.0-004 轻量服务器基础框架

飞书 v2.0 表第 5 行要求基于 **Node.js 24、Koa 3、SQLite 和 Drizzle ORM** 构建轻量服务器基础框架。服务以 TypeScript 单进程运行，支持独立启动、健康检查、数据库持久化和优雅关闭。 [飞书需求行](https://pcnhehlhivqu.feishu.cn/wiki/UEivw1G7Liuaqnk20d1cqCoxnHb?sheet=YI8cBH&range=A5:J5)

## 服务包与启动入口

服务位于独立工作区包 `apps/server`（`@liuxianmao/server`），使用 Node `24.x`、pnpm 9.15.9 和 TypeScript 严格检查，按 Node ESM 编译到 `dist/`。根锁文件记录依赖版本。 [服务包配置](../../../../apps/server/package.json) · [工作区配置](../../../../pnpm-workspace.yaml)

### 目录结构与职责

`apps/server/` 的首版源码由启动入口、配置、路由、公共中间件和数据库模块组成。

```text
apps/server/
├── package.json              # 声明服务依赖、Node 版本及开发、测试、构建和启动脚本
├── tsconfig.json             # 配置服务端类型检查及 src/ 到 dist/ 的编译
├── drizzle.config.ts         # 为开发期生成迁移指定 schema 入口和输出目录
├── drizzle/                  # 版本化 SQL 与迁移元数据，随源码提交、随服务发布
├── src/
│   ├── server.ts             # 组装应用，直接运行时负责启动和停机
│   ├── config.ts             # 解析并校验 PORT 和 DATA_DIR，确定监听地址和数据路径
│   ├── middleware.ts         # 请求 ID 与访问日志、统一错误响应
│   ├── router/
│   │   └── index.ts          # 注册 /healthz、/readyz 和 /api/test
│   └── db/
│       ├── connection.ts     # 打开、配置和关闭进程持有的 SQLite 连接
│       ├── schema.ts         # 迁移生成入口，首版可为空
│       └── migrate.ts        # 检查数据库版本并在监听端口前应用待执行的迁移
├── test/                     # 覆盖请求与错误响应、真实临时库迁移、进程启动及停机
└── dist/                     # 构建产物，启动入口为 dist/server.js
```

`server.ts` 是唯一启动入口。`createApp()` 接收数据库和就绪状态，装配中间件和探针。HTTP 测试导入工厂后可直接使用 `app.callback()`，导入本身没有启动副作用。直接运行入口时，服务准备数据目录、打开数据库、完成迁移后才监听端口，停机时先排空请求再关闭数据库。

**运行时数据**位于 `DATA_DIR`。开发默认使用 `apps/server/.data/`，生产使用持久卷 `/var/lib/liuxianmao/`。这些文件由服务运行时创建，不进入 Git。

```text
DATA_DIR/
└── server.sqlite             # 服务数据库，SQLite 在同目录按需创建 -wal 和 -shm 文件
```

### 配置与本地启动

004 首版只读取下列两个环境变量。新增环境变量前，先确认使用场景、默认行为和部署影响。

| 变量       | 默认值                      | 校验与部署约定                                                                    |
| ---------- | --------------------------- | --------------------------------------------------------------------------------- |
| `PORT`     | `3100`                      | 可覆盖监听端口，须为 1–65535 的整数。部署覆盖时，容器端口映射和探针地址同步调整。 |
| `DATA_DIR` | 开发用 `apps/server/.data/` | 相对路径以服务包目录为基准。容器启动时须显式传入可读写的绝对挂载路径。            |

本地启动绑定 `127.0.0.1`，容器用 `node dist/server.js --container` 启动并绑定 `0.0.0.0`。日志级别固定为 `info`。测试通过入参提供临时数据目录和应用配置。

在仓库根目录使用 Node 24 与 pnpm 9.15.9。`dev` 监听源码变化并重新启动，启动时会应用已提交的迁移。`build` 使用 `tsc`，发布包包含 `dist/` 和 `drizzle/`。`start` 由 Node 执行 `dist/server.js`。迁移和数据路径以服务包目录为基准。

```sh
pnpm --filter @liuxianmao/server install --frozen-lockfile
pnpm --filter @liuxianmao/server dev
# 在另一终端检查
curl -fsS http://127.0.0.1:3100/readyz
curl -fsS http://127.0.0.1:3100/api/test
```

`GET /api/test` 返回 `200 {"message":"ok"}` 和 `X-Request-Id`，用于验证服务的路由与中间件。 [路由入口](../../../../apps/server/src/router/index.ts)

## 首版中间件

首版只引入一个第三方中间件包 `@koa/router`。三个 GET 路由集中注册在 `src/router/index.ts`，`server.ts` 使用 `router.routes()` 分发请求，使用 `router.allowedMethods()` 处理 `OPTIONS` 和不允许的请求方法。统一错误响应保留 `405` 的 `Allow` 响应头。 [Koa Router 文档](https://github.com/koajs/router#routerallowedmethods)

- **CORS 暂缓。** 两个探针供进程监控使用，当前没有浏览器跨来源调用场景。出现此类调用时，再确认允许的来源和启用范围。
- **JSON 请求体解析暂缓。** 当前路由均为 `GET`，无需读取请求体。Koa 可以把响应对象序列化为 JSON。后续确需接收 JSON 请求时，再按路由挂载 `@koa/bodyparser` 并指定类型和字节上限。 [Koa 响应文档](https://github.com/koajs/koa/blob/v3.3.0/docs/api/response.md) · [Koa Body Parser 文档](https://github.com/koajs/bodyparser#options)

`middleware.ts` 自行实现两项公共行为。注册顺序为请求 ID 与访问日志 → 统一错误响应 → 路由 → 方法检查。

1. **请求 ID 与访问日志。** 生成请求 ID，写入 `ctx.state` 和响应头 `X-Request-Id`。响应完成或连接提前关闭时只记录一条结构化访问日志，含方法、路由模板、状态、耗时、结束原因和请求 ID。未匹配路径用固定占位符，提前断连单独标记。
2. **统一错误响应。** 等路由和方法检查结束后，统一格式化 `404` 和 `405`。已知异常映射为公开状态、错误码和提示，未知异常返回 `500 INTERNAL_ERROR`。响应头已发送时记录异常并结束流。日志只保留脱敏后的错误信息，排除查询串、请求体、凭据和本地文件路径。

## SQLite 连接、迁移与持久化

- **连接。** 拟用 `better-sqlite3` 与 `drizzle-orm/better-sqlite3`，一个服务进程持有一个连接。实施时锁定支持 Node 24 和生产 CPU 架构的驱动版本，在与运行环境一致的 Linux 镜像安装原生模块，并以打开临时库和执行查询验证二进制可加载。`drizzle-kit` 为开发依赖，生产镜像只需运行时迁移器和迁移文件。
- **存储。** 数据库固定为 `DATA_DIR/server.sqlite`。初始化时检查 `PRAGMA journal_mode=WAL` 返回 `wal`，逐连接启用 `foreign_keys=ON`，设置 `busy_timeout=1000` 毫秒。整个数据目录挂载到同一台宿主机的本地持久卷，涵盖数据库、`-wal` 和 `-shm`。单实例独占该卷，发布时先停旧实例再启新实例。
- **并发。** WAL 允许其他读连接在写事务期间读取已提交数据，写事务仍串行。同步驱动会占用事件循环，因此每次事务只包含有界 SQL 操作。HTTP 请求遇到锁等待耗尽时映射为 `503` 并记录 `SQLITE_BUSY`。
- **版本迁移。** 修改 schema 后用 `pnpm --filter @liuxianmao/server exec drizzle-kit generate` 生成 SQL 与元数据，评审并随代码一起交付。启动时由唯一实例在监听前按顺序执行未应用版本，以 Drizzle 迁移记录判定进度。首版可只包含迁移目录和空迁移清单，用测试表验证迁移和升级。发布检查核对历史迁移未被改写，并拒绝启动数据库版本高于本发布物的实例。迁移失败记录版本与原因，关闭连接并非零退出。
- **备份恢复。** 升级前停止接流、完成在途写入并关闭连接，对数据库做一致性备份。迁移失败时，用备份副本验证旧版本能启动且持久数据完整，再切换服务。验收使用真实文件库，覆盖容器重建后数据可读。

## 健康、就绪与优雅关闭

`GET /healthz` 固定返回 `200 {"status":"ok"}`，用于检查进程能否响应。`GET /readyz` 在迁移完成、服务处于接流状态且数据库轻量查询成功时返回 `200 {"status":"ready"}`，其余可响应情形返回 `503 {"status":"unavailable"}`。启动准备期端口尚未监听。探针返回 `Cache-Control: no-store`，只在服务内网或回环地址开放。

首次收到 `SIGTERM` 或 `SIGINT` 时标记退出，先撤销就绪，再调用 HTTP server 的 `close()` 停止接收连接。等待在途请求结束，关闭数据库连接后退出。拟设 15 秒退出期限，超时切断剩余连接，记录强制退出并以非零状态终止。重复信号共用同一关闭过程，部署侧终止宽限期应长于进程期限。

## 仓库部署接点

`server.Dockerfile` 在 Node 24 Bookworm slim 中安装依赖、构建和检查 SQLite 原生模块。运行镜像包含编译产物、迁移和生产依赖，使用 `node` 用户启动。Compose 将 `server` 配置为独立的可选服务，宿主机端口映射为 `127.0.0.1:3100:3100`，健康检查请求 `/readyz`，停止宽限期为 20 秒。部署前由宿主机预建 `/var/lib/liuxianmao`，授权给镜像内的 `node` 用户（UID/GID 1000），用于挂载 `DATA_DIR`。 [服务镜像](../../../../deploy/aliyun-v2/server.Dockerfile) · [Compose](../../../../deploy/aliyun-v2/compose.yaml)

Woodpecker 的 `server-checks` 使用 Node 24 和独立的依赖安装目录，运行服务包类型检查、构建与验收测试。 [CI 配置](../../../../.woodpecker.yaml)

## 验收场景

| 场景         | 验收结果                                                                                                                                                                                                    |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 从空目录启动 | Node 24 下执行服务包的 `type-check`、`test`、`build` 和 `start`，能加载驱动、生成数据库并通过两个探针。覆盖默认端口和 `PORT` 覆盖，校验非法端口、容器缺少绝对数据路径、不可写目录及损坏迁移均导致非零退出。 |
| 升级和重启   | 从带记录的旧版临时库升级两次，历史数据保留、每次迁移只记一次。高于程序的库版本拒绝接流。使用同一卷重新创建服务后，数据库可读。                                                                              |
| 事务和并发   | 用第二个连接持有写锁，验证有界等待和 `503`；释放锁后写入恢复。事务中途抛错整笔回滚，验证外键约束生效。                                                                                                      |
| HTTP 和日志  | 验证未知路径返回 404，向探针发送不允许的方法返回 405 和 `Allow`。在测试应用中装配相同中间件，触发受控异常、未知异常和连接中断，按请求 ID 核对响应与结束日志，确认日志无请求体、凭据或本地文件路径。         |
| 停机和就绪   | 用子进程运行服务，保留一个慢请求并发出终止信号。验证撤销就绪、停止接流、短请求能排空、超时连接会断开，重启后可打开同一数据库。                                                                              |
