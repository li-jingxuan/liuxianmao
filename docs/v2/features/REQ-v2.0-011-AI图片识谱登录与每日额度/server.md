# REQ-v2.0-011 · AI 图片识谱服务端技术方案

**已完成[本次实现范围](#5-本次实现范围)，待验收。** 只新增一个查询剩余张数的 API。现有上传接口接入统一登录鉴权和额度校验。下载沿用 [001 持链下载规则](<../REQ-v2.0-001-增加轻量型 Nodejs 服务/README.md>)。[范围总览](README.md)与[前端方案](frontend.md)同步记录本次边界。

## 1. 业务规则

- 每个账号、每个浏览器环境指纹每天各限 **30 张**。账号换浏览器继续累计，同一浏览器换账号共享指纹额度。两者取较小余量。按北京时间自然日计算，零点恢复。
- 先登录才能选图或换图。每批 1–5 张，按服务端校验通过的实际文件数计算。成功发布可下载的整谱才扣整批张数。上传校验失败、部分页失败、模型异常、超时、发布前取消或保存失败均扣 0。附复核提示的成功结果正常计量。
- 一次提交 5 张有 1 张失败，余额仍为 30。替换坏图后重传全部 5 张，成功后剩 25。主动发起的新转换按本次成功张数扣减，不做图片内容去重。剩 2 张时提交 3 张整批拒绝，不拆谱、不调用模型。
- 取件链接发布起 30 分钟内有效，持链接即可下载，**不要求登录、不校验指纹、不扣额度**。下载、打包 ZIP、预览、打开、重复取件都不触发转换。过期后重新生成整谱属于新转换。

## 2. 接口和鉴权

| 接口                                              | 登录   | 浏览器指纹 | 职责                                                                   |
| ------------------------------------------------- | ------ | ---------- | ---------------------------------------------------------------------- |
| **新增** `GET /api/score-recognition/quota`       | 需要   | 需要       | 无查询参数，返回今天还能转换多少张，只读、不预占。                     |
| **修改** `POST /api/score-recognition`            | 需要   | 需要       | 保留原 `images` 表单和 JSON / SSE 响应，按实际上传张数检查并预占额度。 |
| **保持** `GET /api/score-recognition/files/:file` | 免登录 | 无需       | 凭有效链接下载，原有 404、410 和 30 分钟有效期不变。                   |

### 查询示例

账号今天已成功转换 8 张，浏览器已成功转换 12 张，当前都没有进行中的任务。可用张数为 `min(30 − 8, 30 − 12) = 18`。查询成功返回 HTTP 200，余量为 0 时也返回 200。

```json
{
  "limit": 30,
  "remaining": 18,
  "resetAt": "2026-12-16T16:00:00.000Z"
}
```

`limit` 是每日上限，`remaining` 是扣除已成功和有效预占后的可用张数，`resetAt` 是下一次北京时间零点的 UTC 时间。无需传本批张数，也不返回其他账号的使用情况。前端自行比较已选张数，查询结果只供展示。即使跳过查询直接上传，服务端也执行相同的限额规则。

### 上传与失败处理

上传前通过鉴权。读取图片后，按 `images.length` 复查双侧额度。在 SSE 开始前额度不足返回 HTTP 429，沿用现有错误格式。前端保留图片并刷新额度。

```json
{
  "error": {
    "code": "QUOTA_INSUFFICIENT",
    "message": "本批需要 3 张，当前还可转换 2 张。"
  }
}
```

原上传限制、逐页进度、合谱、复核提示和成功响应不变。SSE 已开启后使用原 `failed` 事件报告确定的失败。**不新增任务查询接口、客户端请求编号、结果轮询或自动重传。** 原方案通过查询参数预判本批余量，通过任务编号找回丢失的结果。现在只查总余量，无法据此判断某一批是否已经成功。

**断线处理。** 服务端在发布前收到断开或取消，释放全部预占。若成功事务已经提交而响应丢失，额度已使用，客户端无法找回未收到的链接。只提示结果未确认并刷新额度，由用户决定是否重试。重试成功会再扣一次对应张数。前端提交中禁用重复点击，服务端不做跨请求去重。

### Koa 统一鉴权中间件

1. 在 `src/auth/middleware.ts` 集中提供 `requireAuth`，按路由挂载。复用 [auth/service.ts](../../../../apps/server/src/auth/service.ts) 的会话校验，登录成功写入 `ctx.state.userId`。不接收前端自报的用户 ID。未登录或会话失效返回 401，非法来源返回 403。先完成鉴权再接收上传。账号接口和识谱接口各自保留原错误体格式。
2. 额度查询、上传和现有需要登录的账号路由复用该中间件。登录、发码、预检、健康检查和持链下载无需登录。退出沿用原清理语义。避免对整个识谱前缀统一拦截。保留服务层在写入前的会话复核，防止上传期间会话过期仍创建新任务。
3. 登录 Cookie 的路径已从 `/api/auth` 扩至 `/api`。登录写入新路径，`/api/auth/me` 验证旧会话后迁移并保持原到期时间。迁移时清旧路径，退出时清两条路径，避免同名 `Set-Cookie` 相互覆盖。生产与本地开发的 Cookie 名称和安全属性沿用现状。
4. 仅识谱查询和上传使用 `X-Recognition-Fingerprint` 请求头。缺失或格式不合法返回 `400 FINGERPRINT_REQUIRED`。只保存按北京时间日期和指纹计算的 HMAC-SHA256 摘要，密钥来自 `RECOGNITION_FINGERPRINT_KEY`，日内重启保持一致。不记录原始指纹、Cookie 和原图。指纹可能变化或碰撞，只作额度维度，身份以登录会话为准。

## 3. 流程图

### 查询和选图

```mermaid
flowchart TD
  A[用户主动使用识谱] --> B{已登录？}
  B -- 否 --> C[原地登录，登录前不能选图]
  C -- 登录成功 --> D[读取环境指纹，查询剩余张数]
  B -- 是 --> D
  D --> E{鉴权和指纹校验通过？}
  E -- 否 --> F[提示登录或重新检查环境]
  E -- 是 --> G[返回两个维度中较小的余量]
  G --> H{已选张数在可用范围内？}
  H -- 否 --> I[调整图片或刷新额度]
  H -- 是 --> J[允许提交]
```

### 上传和结算

```mermaid
flowchart TD
  A[现有上传接口] --> B{统一登录鉴权和指纹校验}
  B -- 未通过 --> C[返回错误，扣 0]
  B -- 通过 --> D[校验图片，得到实际张数 k]
  D -- 校验失败 --> C
  D -- 校验通过 --> E{短事务内两个余量均至少 k？}
  E -- 否 --> F[返回 429，扣 0]
  E -- 是 --> G[插入 pending，暂占 k 张]
  G --> H[识别、合谱、保存文件]
  H -- 失败或发布前取消 --> I[删除本批预占，扣 0]
  H -- 成功 --> J[同一事务登记成品并将预占改为成功]
  J -- 确认回滚 --> I
  J -- 提交成功 --> K[计入 k 张，返回成品链接]
```

## 4. 表设计与事务

复用 `server.sqlite` 和 Drizzle，只增加一张 `recognition_requests`，每个受理批次一行。账号表、会话表和成品表结构不变。失败直接删除预占，不保存任务历史、错误明细、取件地址或成品归属。下载文件清理与当天计数互不影响。

| 字段               | 用途                                                          |
| ------------------ | ------------------------------------------------------------- |
| `id`               | 主键，复用服务端为本次 HTTP 请求生成的 UUID，仅用于定位本行。 |
| `user_id`          | 登录账号，关联 `auth_users.id`。                              |
| `fingerprint_hash` | 当日浏览器指纹摘要，跨账号共用同一算法。                      |
| `page_count`       | 本批实际图片数，1–5。                                         |
| `status`           | `pending` 为暂占，`succeeded` 为已成功。                      |
| `created_at`       | 图片校验通过后创建预占的时间，同时决定归属日期。              |
| `deadline_at`      | 预占截止时间，复用整批 300 秒超时期限。只影响处理中记录。     |

两个时间字段均用 UTC 毫秒时间戳。例如，10:00 创建预占，10:05 截止。到 10:05 仍未成功的记录自动退出可用额度计算。已成功的记录在当天持续计量。按 `created_at` 的时间范围查询，无需额外日期列。

```sql
CREATE TABLE recognition_requests (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES auth_users(id),
  fingerprint_hash TEXT NOT NULL CHECK(length(fingerprint_hash) = 64),
  page_count INTEGER NOT NULL CHECK(page_count BETWEEN 1 AND 5),
  status TEXT NOT NULL CHECK(status IN ('pending', 'succeeded')),
  created_at INTEGER NOT NULL,
  deadline_at INTEGER NOT NULL CHECK(deadline_at > created_at)
);
CREATE INDEX rr_user_time ON recognition_requests(user_id, created_at);
CREATE INDEX rr_fingerprint_time ON recognition_requests(fingerprint_hash, created_at);
```

以下查询统计一个账号当天已用及暂占的总张数。指纹查询将 `user_id = :user` 替换为 `fingerprint_hash = :digest`。两条查询共用同一事务快照。`:start` 和 `:end` 分别是北京时间今天与明天零点。

```sql
SELECT COALESCE(SUM(page_count), 0) AS occupied
FROM recognition_requests
WHERE user_id = :user AND created_at >= :start AND created_at < :end
  AND (status = 'succeeded' OR deadline_at > :now);
```

1. **预占。** GET 只读。POST 使用 `BEGIN IMMEDIATE` 短事务重查可用量 `max(0, 30 − max(账号占用, 指纹占用))`，足够才插入 `pending`。剩 4 张时两批各 3 张并发，只有先取得额度的一批能调用模型。文件和网络操作在事务外执行。
2. **发布。** 文件就绪后，登记成品和更新本批 `status` 在同一事务提交。更新条件为 `id = :id AND status = 'pending' AND deadline_at > :now`，必须恰好更新一行。超时或发布前已取消则回滚。成功后不另扣一次。确认提交后才发送成功事件，回包失败不撤销已发布结果。
3. **释放与清理。** 失败仅删除本批 `pending`，清理未发布文件。异常退出残留的预占到期自动失效，沿用每分钟清理周期删除过期预占和前一天的成功行。跨零点仍有效的 `pending` 保留到结算或超时。23:59 预占、次日 00:01 成功仍归前一天，次日额度不受影响。清理不参与余额恢复的正确性。

## 5. 本次实现范围

### 5.1 服务端与数据库

下表列出实施时需要修改或新增的文件。服务端源码路径相对 `apps/server/src/`。

| 位置                                                                                                                                                                                                                                  | 拟修改内容                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| [认证路由](../../../../apps/server/src/auth/routes.ts)、[认证服务](../../../../apps/server/src/auth/service.ts)、新增 `auth/middleware.ts`                                                                                            | 提取 `requireAuth`，统一会话读取和 401 处理，Cookie 从 `/api/auth` 迁移至 `/api`。沿用原会话有效期和账号接口错误格式。 |
| [数据库定义](../../../../apps/server/src/db/schema.ts)、`apps/server/drizzle/`                                                                                                                                                        | 增量迁移一张表和两个索引，生成快照与迁移日志，不改历史 SQL。                                                           |
| [服务入口](../../../../apps/server/src/server.ts)、[路由依赖](../../../../apps/server/src/router/types.ts)、[识谱依赖](../../../../apps/server/src/image-to-lxmscore/types.ts)、新增 `image-to-lxmscore/quota.ts`                     | 注入现有连接和指纹摘要密钥。集中定义 30 张上限，实现双维度统计、预占、结算、释放。复用已有定时清理。                   |
| [识谱路由](../../../../apps/server/src/image-to-lxmscore/routes.ts)、[识谱流程](../../../../apps/server/src/image-to-lxmscore/recognize.ts)、[成品库](../../../../apps/server/src/image-to-lxmscore/artifacts.ts)及其类型             | 增加一个 GET、改原 POST，JSON 与 SSE 共享收尾。仅调整成品发布事务，下载路由不改。                                      |
| [认证测试](../../../../apps/server/test/auth.test.ts)、[识谱测试](../../../../apps/server/test/score-recognition.test.ts)、[启动测试](../../../../apps/server/test/server.test.ts)、新增 `apps/server/test/recognition-quota.test.ts` | 验证中间件、旧会话迁移、接口响应、额度事务、并发和跨日。使用临时 SQLite 库与模拟模型。                                 |

**中间件挂载范围**

- `GET /api/score-recognition/quota` 和 `POST /api/score-recognition` 先通过 `requireAuth`，再检查指纹。查询响应设置 `Cache-Control: no-store`，避免共享浏览器沿用上一账号的额度。仅 POST 在图片校验通过后进入预占事务。
- `/api/auth/` 下的 `me`、`set-username`、`set-password`、`change-password` 复用登录校验。保留写操作的会话复核。`send-code`、`login` 和 `logout` 沿用原行为，退出仍能清除失效 Cookie。
- 预检、健康检查和 `/api/score-recognition/files/:file` 不挂载登录中间件。仅查额与上传需要指纹，其他账号接口不采集指纹。

### 5.2 配置与代理

| 文件                                                                                                                                                          | 本次改动                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| [服务配置](../../../../apps/server/src/config.ts)、[环境变量示例](../../../../apps/server/.env.example)、[Compose](../../../../deploy/aliyun-v2/compose.yaml) | 为服务端声明、读取并传入 `RECOGNITION_FINGERPRINT_KEY`。示例仅说明用途，真实值不入库、不下发浏览器。每日上限统一由服务端返回。 |
| [CORS](../../../../apps/server/src/cors.ts)                                                                                                                   | 允许现有可信来源在预检中声明 `X-Recognition-Fingerprint`，沿用凭据与来源规则。                                                 |
| [Next 开发代理](../../../../apps/website/next.config.ts)、[Nginx](../../../../deploy/aliyun-v2/nginx.conf)                                                    | 为 `/api/score-recognition/quota` 增加精确转发，透传 Cookie 和指纹头。保留现有上传大小、超时、SSE 禁缓冲与下载路径。           |

实施范围包括仓库内配置和联调验证，线上部署、真实密钥设置及生产库迁移不在本轮评审操作内。官网侧详见[前端实现范围](frontend.md#4-本次实现范围)。

### 5.3 保持不变

保留每批 1–5 张、单实例最多并发两批、300 秒处理时限和 30 分钟成品有效期。模型、合谱、谱文件格式及下载权限保持不变。不新增任务查询、跨请求去重、后台队列、独立计数服务或管理页面。不回填旧成品的额度记录。

## 6. 验收清单

- 访客查额和直接上传均返回 401，登录和发码可正常使用。旧登录会话可迁移，退出后两条路径同步失效。缺失指纹不调用模型。跨端口预检与同源代理均能查额、提交。
- 同账号换浏览器、同浏览器换账号，确认两个 30 张上限分别生效。余 2 张交 3 张被拒，交 2 张成功。查询无副作用，直接上传也无法超额。
- 五页一坏、模型故障、发布前取消、超时、登记失败均释放整批。换图后成功扣 5。余 4 张并发两批各 3 张仅一批获准。按北京时间验证跨日、过期占用和迟到的成功回调。
- JSON 与 SSE 成功均只计一次。模拟提交成功后断线，面板不宣称失败、不自动重传。有效链接在未登录、指纹不可用、额度耗尽时都能重复下载，过期不能下载且不退额度。
- 用临时数据库和模拟模型执行 [认证](../../../../apps/server/test/auth.test.ts)、[识谱](../../../../apps/server/test/score-recognition.test.ts)及新增额度测试。按[迁移检查](../../../../apps/server/src/db/migrate.ts)验证旧库升级和重启。回退包须包含新迁移清单，避免旧包因数据库版本超前而拒绝启动。
