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
│   ├── logger.ts             # 将日志写入文件，设置开发终端输出
│   ├── router/
│   │   └── index.ts          # 注册 /healthz、/readyz 和 /api/test
│   └── db/
│       ├── connection.ts     # 打开、配置和关闭进程持有的 SQLite 连接
│       ├── schema.ts         # 定义识谱产物记录表，供迁移工具生成 SQL
│       └── migrate.ts        # 检查数据库版本并在监听端口前应用待执行的迁移
├── test/                     # 覆盖请求与错误响应、真实临时库迁移、进程启动及停机
└── dist/                     # 构建产物，启动入口为 dist/server.js
```

`server.ts` 是唯一启动入口。`createApp()` 接收数据库和就绪状态，装配中间件和探针。HTTP 测试导入工厂后可直接使用 `app.callback()`，导入本身没有启动副作用。直接运行入口时，服务准备数据目录、打开数据库、完成迁移后才监听端口，停机时先排空请求再关闭数据库。

**运行时数据**位于 `DATA_DIR`。开发默认使用 `apps/server/.data/`，生产使用持久卷 `/var/lib/liuxianmao/`。这些文件由服务运行时创建，不进入 Git。

```text
DATA_DIR/
├── server.sqlite             # 服务数据库，SQLite 在同目录按需创建 -wal 和 -shm 文件
└── logs/
    └── server.log            # Pino 写入的服务和访问日志
```

### 配置与本地启动

本地 `dev` 和 `start` 从 `apps/server/.env` 加载配置，已导出的进程环境优先。导入 `createApp()` 的测试使用显式入参，部署容器从 Compose 接收环境变量。`.env` 排除在 Git 和镜像构建上下文之外。 [启动脚本](../../../../apps/server/package.json) · [Git 排除项](../../../../.gitignore) · [镜像构建排除项](../../../../.dockerignore)

| 变量           | 默认值                       | 校验与部署约定                                                                     |
| -------------- | ---------------------------- | ---------------------------------------------------------------------------------- |
| `PORT`         | `3100`                       | 须为 1–65535 的整数。容器监听和探针跟随该值，Nginx 始终转发到宿主机回环的 `3100`。 |
| `DATA_DIR`     | 开发用 `apps/server/.data/`  | 本地相对路径以 `apps/server` 为基准。容器需显式传入可读写的绝对挂载路径。          |
| `API_KEY`      | 无                           | 容器启动和本地真实模型联调需要非空值。本地可省略以单独验收基础框架。               |
| `API_BASE_URL` | `https://api2.yoshub.com/v1` | 模型服务基础地址，不含 `/responses`。留空或省略时使用默认值。                      |
| `MODEL`        | `gpt-6.3-astra`              | 识谱模型，留空或省略时使用默认值。                                                 |

本地只验收基础框架时，可省略 `apps/server/.env` 并使用默认值。需要显式设置时，在该文件填写 `PORT=3100` 和 `DATA_DIR=.data`。真实识谱联调另行填入 `API_KEY`，仅由服务端模型适配器读取。 [001 运行配置](<../REQ-v2.0-001-增加轻量型 Nodejs 服务/README.md#运行配置与官网接入>)

本地启动绑定 `127.0.0.1`，容器用 `node dist/server.js --container` 启动并绑定 `0.0.0.0`。日志级别固定为 `info`。测试通过入参提供临时数据目录和应用配置。

在仓库根目录使用 Node 24 与 pnpm 9.15.9。`dev` 监听源码变化并重新启动，启动时会应用已提交的迁移。`build` 使用 `tsc`，发布包包含 `dist/` 和 `drizzle/`。`start` 由 Node 执行 `dist/server.js`。迁移和数据路径以服务包目录为基准。

```sh
pnpm install --frozen-lockfile
pnpm exec turbo run dev --filter=@liuxianmao/server
# 在另一终端检查
curl -fsS http://127.0.0.1:3100/readyz
curl -fsS http://127.0.0.1:3100/api/test
```

`GET /api/test` 返回 `200 {"message":"ok"}` 和 `X-Request-Id`，用于验证服务的路由与中间件。 [路由入口](../../../../apps/server/src/router/index.ts)

## 首版中间件

当前框架使用 `@koa/router`。三个 GET 路由集中注册在 `src/router/index.ts`，`server.ts` 使用 `router.routes()` 分发请求，使用 `router.allowedMethods()` 处理 `OPTIONS` 和不允许的请求方法。统一错误响应保留 `405` 的 `Allow` 响应头。 [Koa Router 文档](https://github.com/koajs/router#routerallowedmethods)

- **跨域请求。** [CORS 中间件](../../../../apps/server/src/cors.ts)仅处理 `/api/`，支持带 Cookie 的 GET、POST 和 JSON 请求预检。生产仅允许 `https://www.liuxianmao.com`，`--dev` 下仅允许本机回环来源。探针不开放跨域读取。
- **上传表单。** 识谱路由直接读取 `multipart/form-data`，其他基础路由无需解析请求体。 [001 API](<../REQ-v2.0-001-增加轻量型 Nodejs 服务/README.md#第一个业务接口>)

`middleware.ts` 自行实现两项公共行为。注册顺序为请求 ID 与访问日志 → 统一错误响应 → CORS → 路由 → 方法检查。

1. **请求 ID 与访问日志。** 生成请求 ID，写入 `ctx.state` 和响应头 `X-Request-Id`。响应完成或连接提前关闭时只记录一条结构化访问日志，含方法、路由模板、状态、耗时、结束原因和请求 ID。未匹配路径用固定占位符，提前断连单独标记。
2. **统一错误响应。** 等路由和方法检查结束后，统一格式化 `404` 和 `405`。已知异常映射为公开状态、错误码和提示，未知异常返回 `500 INTERNAL_ERROR`。响应头已发送时记录异常并结束流。日志只保留脱敏后的错误信息，排除查询串、请求体、凭据和本地文件路径。

现有中间件收集请求信息，使用 `pino` 将访问日志和服务日志统一写到 `DATA_DIR/logs/server.log`。继续用 `X-Request-Id` 关联访问日志和错误。本地 `dev` 通过 `koa-logger` 在终端显示请求进入和结束。 [001 服务日志](<../REQ-v2.0-001-增加轻量型 Nodejs 服务/README.md#服务日志>)

## SQLite 连接、迁移与持久化

- **连接。** 拟用 `better-sqlite3` 与 `drizzle-orm/better-sqlite3`，一个服务进程持有一个连接。实施时锁定支持 Node 24 和生产 CPU 架构的驱动版本，在与运行环境一致的 Linux 镜像安装原生模块，并以打开临时库和执行查询验证二进制可加载。`drizzle-kit` 为开发依赖，生产镜像只需运行时迁移器和迁移文件。
- **存储。** 数据库固定为 `DATA_DIR/server.sqlite`。初始化时检查 `PRAGMA journal_mode=WAL` 返回 `wal`，逐连接启用 `foreign_keys=ON`，设置 `busy_timeout=1000` 毫秒。整个数据目录挂载到同一台宿主机的本地持久卷，涵盖数据库、`-wal` 和 `-shm`。单实例独占该卷，发布时先停旧实例再启新实例。
- **并发。** WAL 允许其他读连接在写事务期间读取已提交数据，写事务仍串行。同步驱动会占用事件循环，因此每次事务只包含有界 SQL 操作。HTTP 请求遇到锁等待耗尽时映射为 `503` 并记录 `SQLITE_BUSY`。
- **版本迁移。** 修改 schema 后用 `pnpm --filter @liuxianmao/server exec drizzle-kit generate` 生成 SQL 与元数据，评审并随代码一起交付。启动时由唯一实例在监听前按顺序执行未应用版本，以 Drizzle 迁移记录判定进度。首版可只包含迁移目录和空迁移清单，用测试表验证迁移和升级。发布检查核对历史迁移未被改写，并拒绝启动数据库版本高于本发布物的实例。迁移失败记录版本与原因，关闭连接并非零退出。
- **备份恢复。** 升级前停止接流、完成在途写入并关闭连接，对数据库做一致性备份。迁移失败时，用备份副本验证旧版本能启动且持久数据完整，再切换服务。验收使用真实文件库，覆盖容器重建后数据可读。

## 健康、就绪与优雅关闭

`GET /healthz` 固定返回 `200 {"status":"ok"}`，用于检查进程能否响应。`GET /readyz` 在迁移完成、服务处于接流状态且数据库轻量查询成功时返回 `200 {"status":"ready"}`，其余可响应情形返回 `503 {"status":"unavailable"}`。启动准备期端口尚未监听。探针返回 `Cache-Control: no-store`，只在服务内网或回环地址开放。

首次收到 `SIGTERM` 或 `SIGINT` 时标记退出，先撤销就绪，再调用 HTTP server 的 `close()` 停止接收连接。001 接入时，在撤销就绪后立即通知识谱适配器取消在途调用并清理暂存。HTTP 请求排空后关闭数据库连接。退出期限为 15 秒，超时切断剩余连接，记录强制退出并以非零状态终止。重复信号共用同一关闭过程，部署侧终止宽限期应长于进程期限。

## 仓库部署接点

`server/Dockerfile` 在 Node 24 Bookworm slim 中构建服务，并检查 SQLite 和图片解码能否在运行镜像中加载。运行镜像包含编译产物、迁移和生产依赖，使用 `node` 用户启动。Compose 将 `server` 发布到宿主机回环端口 `3100`，通过容器内 `/readyz` 检查就绪，停止宽限期为 20 秒。部署前由宿主机预建 `/var/lib/liuxianmao`，授权给镜像内的 `node` 用户（UID/GID 1000），用于挂载 `DATA_DIR`。 [服务镜像](../../../../deploy/aliyun-v2/server/Dockerfile) · [Compose](../../../../deploy/aliyun-v2/compose.yaml)

[阿里云发布脚本](../../../../deploy/aliyun-v2/README.md) 可选择 `website`、`server` 或 `all`，只等待本次发布的服务就绪。Compose 从部署仓库根 `.env` 或进程环境读取配置，并在 `server.environment` 注入 `PORT`、`DATA_DIR`、`API_KEY`、`API_BASE_URL` 和 `MODEL`。`DATA_DIR` 默认是 `/var/lib/liuxianmao`，覆盖时同一个绝对路径用作宿主机目录和容器挂载目标。密钥仅随 `server` 启动注入。Nginx 将识谱和取件路径转发到 `server` 的宿主机回环端口，通用入口继续转发到 Next.js。 [部署脚本](../../../../deploy/aliyun-v2/deploy.sh) · [Nginx](../../../../deploy/aliyun-v2/nginx.conf) · [001 代理约定](<../REQ-v2.0-001-增加轻量型 Nodejs 服务/README.md#运行配置与官网接入>)

服务镜像单独构建曲谱 Core 和服务端，无需官网源码。发布镜像需验证可加载 Core 和 SQLite 驱动，并携带 001 的数据库迁移。

## 验收场景

| 场景         | 验收结果                                                                                                                                                                                                    |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 从空目录启动 | Node 24 下执行服务包的 `type-check`、`test`、`build` 和 `start`，能加载驱动、生成数据库并通过两个探针。覆盖默认端口和 `PORT` 覆盖，校验非法端口、容器缺少绝对数据路径、不可写目录及损坏迁移均导致非零退出。 |
| 升级和重启   | 从带记录的旧版临时库升级两次，历史数据保留、每次迁移只记一次。高于程序的库版本拒绝接流。使用同一卷重新创建服务后，数据库可读。                                                                              |
| 事务和并发   | 用第二个连接持有写锁，验证有界等待和 `503`；释放锁后写入恢复。事务中途抛错整笔回滚，验证外键约束生效。                                                                                                      |
| HTTP 和日志  | 验证未知路径返回 404，向探针发送不允许的方法返回 405 和 `Allow`。在测试应用中装配相同中间件，触发受控异常、未知异常和连接中断，按请求 ID 核对响应与结束日志，确认日志无请求体、凭据或本地文件路径。         |
| 停机和就绪   | 用子进程运行服务，保留一个慢请求并发出终止信号。验证撤销就绪、停止接流、短请求能排空、超时连接会断开，重启后可打开同一数据库。                                                                              |
| 001 配置接入 | 从 `apps/server/.env` 覆盖本地端口与数据目录，验证进程环境优先及缺少 `.env` 时基础框架可启动。启用真实适配器时缺少密钥须在接流前报错。通过 Compose 覆盖端口后，容器探针和官网转发均可用。                   |
