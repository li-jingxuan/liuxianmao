# REQ-v2.0-012 技术方案

[需求说明](README.md) · [验收清单](acceptance.md) · [识谱路由](../../../../apps/server/src/image-to-lxmscore/routes.ts) · [官网请求层](../../../../apps/website/lib/score-recognition/api.ts)

**待验收，未部署。** 已完成前后端实现和本地联调。详见[文件级改动范围](#文件级改动范围)与[本地验证及限制](acceptance.md#本地验证与限制)。

## 连接与计时

官网继续向 `POST /api/score-recognition` 提交有序的 `images`，请求 `text/event-stream`。沿用登录、指纹、上传校验和[额度预占](../../../../apps/server/src/image-to-lxmscore/quota.ts)。校验失败沿用 HTTP 错误。预占成功后立即建立 SSE，先开始发送数据再等待模型名额。

本方案所有常量统一定义在 [apps/server/src/image-to-lxmscore/constants.ts](../../../../apps/server/src/image-to-lxmscore/constants.ts)。

| 参数                                       | 仓库配置 | 计时或计数规则                                                      |
| ------------------------------------------ | -------- | ------------------------------------------------------------------- |
| 整批时限 `recognitionTimeoutMs`            | 60 分钟  | 从预占时刻起计算，排队、识别、合谱、AI 复核和发布共用同一截止时刻。 |
| SSE 心跳间隔 `recognitionHeartbeatMs`      | 15 秒    | 开流即发送，排队和无页进度时定时发送。                              |
| 前端静默阈值 `recognitionSilenceTimeoutMs` | 60 秒    | 从开始读取 SSE 响应体起计时，收到任意非空数据块即重新计时。         |
| 代理超时 `recognitionProxyTimeoutMs`       | 61 分钟  | 为最后的成功或失败事件留出传输余量，不延长业务时限。                |
| 单进程模型并发 `maxModelConcurrency`       | 30       | 同一进程内所有入口、用户和批次的首轮识别与 AI 复核合计在途请求数。  |

服务端将预占截止时刻传给调度、识别和发布流程。每次出队、开始复核和提交发布前均检查剩余时间。例如排队已用 45 分钟，后续所有步骤最多还可用 15 分钟。达到截止时刻立即停止，禁止新调用和迟到发布。心跳和进度均不延长整批时限。

## 内存 FIFO 与模型调用

1. 当前单进程服务只建一个内存 FIFO 队列。[首轮识别](../../../../apps/server/src/image-to-lxmscore/recognize.ts)按页申请名额，[AI 复核](../../../../apps/server/src/image-to-lxmscore/review.ts)按调用申请名额。兼容 JSON 入口也走同一队列。名额空出时依次调度最早入队且仍有效的请求。
2. 底层调用结束后在 `finally` 中归还名额。上层超时而底层仍在执行时不得提前补位。首轮释放名额后再合谱，按原页序合并结果。每批按需复核最多一次，复核重新排到队尾。复核排队和调用合计最多 90 秒，至少为发布预留 10 秒。入队前或出队时可用预算不足 15 秒则跳过复核。局部超时沿用首轮结果继续完整性检查，整批超时禁止发布。
3. 断线、取消或整批超时时移除本批等待项，通知在途调用中止，丢弃迟到结果。进程退出后队列随之消失，不恢复未完成转换。多进程各建一份队列无法保证全局上限，当前方案限单进程部署。

## SSE 与页面行为

- 服务端开流即写入 `: heartbeat` 注释，随后每 15 秒发送一次。业务事件保持 `page`、`completed`、`failed`。当前服务端不单独发送排队事件，前端可兼容此类扩展数据，不展示也不计入页进度。
- [官网协议层](../../../../apps/website/lib/score-recognition/protocol.ts)将静默阈值传给 [SSE 读取器](../../../../apps/website/lib/http/sse.ts)。读取器在解码前按非空字节块刷新计时，注释、未拼完的字符和扩展事件均有效。连续 60 秒无数据、读取报错或未收到终态就断流，均结束等待，提示结果未确认并保留原图和顺序。已有终态后的正常关流不报异常。结束时清理计时器与监听，忽略迟到消息。
- 点击「取消转换」后，选择「继续转换」或按 Escape 保留当前连接。选择「确认取消」只中止仍在转换的批次。确认期间若先收到终态，关闭取消对话框并保留结果。
- 站内离开先检查草稿。曲谱待导出时，在原导出框中一并提示转换会中断。仅有转换需要保护时，弹出「确认离开编辑器？」并默认聚焦「留下」。确认离开才中止仍在运行的转换。工作区内换谱、切换侧栏或浏览器标签页不触发中止。
- 同一文档内跨路径的后退和前进通过 Navigation API 拦截可取消的历史遍历，确认后按目标条目继续。刷新与关页使用浏览器允许的 `beforeunload` 提示，实际离开触发 `pagehide` 时中止转换。刷新或关闭后不恢复原图。

## 数据库表

**沿用现有两张业务表，不新增表、字段、索引、约束或迁移，不回填历史数据。** 账号、额度和成品共用 [SQLite 连接](../../../../apps/server/src/db/connection.ts)，数据库为 `DATA_DIR/server.sqlite`，启用 WAL 和外键检查。以下按 [Drizzle 定义](../../../../apps/server/src/db/schema.ts) 和现有 SQL 迁移列出物理列名。两表所有列均为 `NOT NULL`，时间均为 Unix 毫秒，列出的普通索引均非唯一。

### `recognition_requests` 额度预占与结算

[迁移 0002](../../../../apps/server/drizzle/0002_recognition_requests.sql) · [额度逻辑](../../../../apps/server/src/image-to-lxmscore/quota.ts) · [每日额度规则](../REQ-v2.0-011-AI图片识谱登录与每日额度/server.md)

| 字段               | SQLite 类型 | 约束与用途                                                                                                                    |
| ------------------ | ----------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `id`               | `TEXT`      | `PRIMARY KEY`。[请求中间件](../../../../apps/server/src/middleware.ts)生成的请求 UUID，每批预占一行。                         |
| `user_id`          | `TEXT`      | 外键指向 `auth_users.id`，`ON UPDATE NO ACTION`、`ON DELETE NO ACTION`。                                                      |
| `fingerprint_hash` | `TEXT`      | `rr_hash_length` 检查 `length(fingerprint_hash) = 64`。按北京时间当日零点时间戳和规范化指纹计算 HMAC-SHA256，存十六进制摘要。 |
| `page_count`       | `INTEGER`   | `rr_page_count` 检查 `page_count BETWEEN 1 AND 5`，计入本批实际上传张数。                                                     |
| `status`           | `TEXT`      | `rr_status` 检查 `status IN ('pending', 'succeeded')`，分别表示额度预占和已结算。                                             |
| `created_at`       | `INTEGER`   | 预占时刻，决定额度归属日。                                                                                                    |
| `deadline_at`      | `INTEGER`   | `rr_deadline` 检查 `deadline_at > created_at`，限制待结算预占的有效期。                                                       |

`rr_user_time(user_id, created_at)` 和 `rr_fingerprint_time(fingerprint_hash, created_at)` 分别支持按账号和浏览器指纹统计当日用量。`pending` 无法区分排队、识别、合谱或复核。

### `img_to_lxm_artifacts` 成品下载元数据

[迁移 0000](../../../../apps/server/drizzle/0000_image_to_lxm_artifacts.sql) · [成品发布、取件与清理](../../../../apps/server/src/image-to-lxmscore/artifacts/index.ts)

| 字段         | SQLite 类型 | 约束与用途                                                                                                     |
| ------------ | ----------- | -------------------------------------------------------------------------------------------------------------- |
| `id`         | `TEXT`      | `PRIMARY KEY`。发布时独立生成 16 个随机字节，编码为 32 位小写十六进制字符串，供下载路径和磁盘文件名使用。      |
| `file_name`  | `TEXT`      | 清理后的下载附件名，含 `.lxm` 扩展名。                                                                         |
| `size_bytes` | `INTEGER`   | `img_to_lxm_artifacts_size_positive` 检查 `size_bytes > 0`，记录整谱文件字节数。                               |
| `created_at` | `INTEGER`   | 发布事务中登记成品的时刻。                                                                                     |
| `expires_at` | `INTEGER`   | `img_to_lxm_artifacts_expires_after_creation` 检查 `expires_at > created_at`。沿用发布起 30 分钟的取件有效期。 |

索引 `img_to_lxm_artifacts_expires_at_idx(expires_at)` 支持过期扫描。该表无外键，也无账号或请求编号列。两表的 `id` 独立生成，服务端仅在发布调用中持有本批 `requestId` 和成品 `id`，不保存映射。无法根据账号或请求编号找回下载地址。文件字节保存在 `DATA_DIR/img-to-lxm/files/<id>.lxm`，持有效链接可免登录取件。

### 登录表只读依赖

沿用[迁移 0001](../../../../apps/server/drizzle/0001_auth.sql)、[鉴权中间件](../../../../apps/server/src/auth/middleware.ts)和[会话读取](../../../../apps/server/src/auth/service.ts)。查额和上传入口按 `auth_sessions.token_hash` 匹配令牌摘要，要求 `expires_at > now`，通过 `auth_sessions.user_id = auth_users.id` 读取账号。上传校验后在预占事务内复核同一令牌和账号。识谱流程不写这两张表，不读写 `auth_verification_requests`。

### 从预占到清理

1. **查额与预占。** 查额只读。在 `BEGIN IMMEDIATE` 预占事务内复核登录和余额。按北京时间当日的 `created_at` 分别求账号、指纹的已成功和未过期预占张数，取较大的已用量计算剩余额度。每日各限 30 张，与模型并发上限独立。余额不足整批拒绝，否则插入 `pending`，设置 `deadline_at = created_at + 3,600,000` 毫秒。
2. **排队与执行。** 预占提交后再进入内存 FIFO。排队、模型调用和写文件期间不持有该事务。出队、复核、心跳均不更新预占，也不延长截止时间。到期即不再统计该预占，无需等待清理。
3. **发布与结算。** 在 `DATA_DIR/img-to-lxm/tmp/` 写完整成品并同卷改名至 `files/`。写盘前、改名前后均检查中止信号与绝对截止时刻。在同一 `IMMEDIATE` 事务中插入成品元数据，调用 `settleRecognition` 按请求 `id`、`status = 'pending'` 和 `deadline_at > now` 更新为 `succeeded`。提交前再次检查中止信号与绝对截止时刻，即使定时器尚未触发，到期也回滚。插入或更新未恰好影响一行同样回滚。文件系统操作不受 SQLite 回滚保护，失败时另行尝试删除本次文件。
4. **断线与失败。** 发布前检测到断线、失败、取消或超时，路由收尾时仅删除本请求仍为 `pending` 的行。进程异常退出或释放失败时，残留预占到期后退出统计。发布已提交但响应丢失时，保留成品和已结算额度。前端只能刷新余额、提示结果未确认并保留原图。手动重试属于新请求，成功会再次计量。
5. **跨日与到期。** [服务入口](../../../../apps/server/src/server.ts)启动时清理一次，随后按[进程清理周期](../../../../apps/server/src/constants.ts)每分钟触发。额度清理删除 `deadline_at <= now` 的预占和 `created_at` 早于北京时间当日零点的成功行。跨零点仍有效的预占可继续结算，归原预占日，不占新一天额度。成品按自身 `expires_at` 独立清理，过期未清理时取件返回 410，先删文件再删记录，记录删除后返回 404。文件已不存在可继续删记录，其他删文件错误保留记录待下轮重试。按记录扫描无法覆盖进程异常退出留下的无记录文件。

**非持久化边界。** 原图仅在当前页面和服务端请求内存中使用。等待顺序、模型名额、页结果、复核中间数据和 SSE 进度不写入数据库或任务文件。服务重启不恢复转换。现有查额和下载接口保持原用途，不新增查询接口、转换状态表、任务历史、轮询或自动重传。

## 文件级改动范围

下表按实际改动列出新增、修改和直接复用的文件。

### 服务端

| 文件                                                                                                                                                                                      | 变更 | 职责                                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | --------------------------------------------------------------------------------------------------------------- |
| [识谱常量](../../../../apps/server/src/image-to-lxmscore/constants.ts)                                                                                                                    | 修改 | 统一定义整批时限、心跳、静默阈值、代理超时、复核预算、每日额度及共享并发上限。                                  |
| [服务入口](../../../../apps/server/src/server.ts)、[server-types.ts](../../../../apps/server/src/server-types.ts)、[识谱依赖类型](../../../../apps/server/src/image-to-lxmscore/types.ts) | 修改 | 服务入口创建并注入进程共享的 `ModelQueue`。`AppOptions` 排除调用方自行传入队列，同进程的多个 Koa 应用共用名额。 |
| [model-queue.ts](../../../../apps/server/src/image-to-lxmscore/model-queue.ts)                                                                                                            | 新增 | 以 `Set` 维护 FIFO，出队和模型返回时检查时限，取消时移除等待项。底层调用结束才归还名额。                        |
| [识谱路由](../../../../apps/server/src/image-to-lxmscore/routes.ts)                                                                                                                       | 修改 | 预占后立即开始 SSE，发送心跳，处理断连和整批超时，终态清理监听与定时器。                                        |
| [首轮与合谱](../../../../apps/server/src/image-to-lxmscore/recognize.ts)、[定向复核](../../../../apps/server/src/image-to-lxmscore/review.ts)                                             | 修改 | 两处模型调用都由调度器包裹。复核排队占用现有局部预算，整批截止优先。外层 `Promise.race` 不提前归还名额。        |
| [上传](../../../../apps/server/src/image-to-lxmscore/upload.ts)、[模型适配器](../../../../apps/server/src/image-to-lxmscore/model/index.ts)                                               | 复用 | 保留上传限制、内存读图、底层中止信号和禁用自动重试的设置。                                                      |
| [额度](../../../../apps/server/src/image-to-lxmscore/quota.ts)                                                                                                                            | 修改 | 从统一常量读取时限、每日上限和北京时间偏移，预占确定整批唯一截止时间。                                          |
| [成品接口](../../../../apps/server/src/image-to-lxmscore/artifacts/types.ts)、[成品存储](../../../../apps/server/src/image-to-lxmscore/artifacts/index.ts)                                | 修改 | `publish` 接收绝对截止时间，写盘前、改名前后和结算后提交前复核时限，超时回滚。                                  |

### 官网、共享编辑器与代理

| 文件                                                                                                                                                                                          | 变更 | 职责                                                                                                                                                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [请求层](../../../../apps/website/lib/score-recognition/api.ts)、[识谱协议](../../../../apps/website/lib/score-recognition/protocol.ts)、[SSE 读取](../../../../apps/website/lib/http/sse.ts) | 修改 | 从读流开始计时，按收到的非空数据块刷新，覆盖注释心跳和未拼完的事件。区分静默超时、意外断流和主动中止，公共读取器保持其他调用兼容。                      |
| [识谱工作区](../../../../apps/website/lib/score-recognition/workspace.ts)                                                                                                                     | 复用 | 将网络异常和未收到终态映射到 `RESULT_UNKNOWN`，刷新余额，不自动重传。                                                                                   |
| [batch.ts](../../../../packages/lxm-editor-react/src/EditorShell/recognition/batch.ts)、[识谱面板](../../../../packages/lxm-editor-react/src/EditorShell/recognition/recognition-panel.tsx)   | 修改 | 增加取消确认，`cancelConversion` 只处理 `running` 批次，保留原图和顺序，避免误清已到达的结果。                                                          |
| [官网编辑器入口](../../../../apps/website/app/editor/editor-workspace.tsx)、[编辑器会话](../../../../packages/lxm-editor-react/src/EditorShell/session/EditorSession.tsx)                     | 复用 | 沿用宿主导航、工作区批次和卸载时的取消逻辑，切换侧栏保留请求。                                                                                          |
| [编辑器外壳](../../../../packages/lxm-editor-react/src/EditorShell/index.tsx)、[文件与离开流程](../../../../packages/lxm-editor-react/src/EditorShell/output/use-score-file-flow.ts)          | 修改 | 订阅转换状态，处理站内跳转、历史遍历、`beforeunload` 和 `pagehide`，保留已有草稿及导出保护。                                                            |
| [ScoreFilePanels.tsx](../../../../packages/lxm-editor-react/src/EditorShell/output/ScoreFilePanels.tsx)                                                                                       | 修改 | 按需展示独立离开确认或在导出框中说明中断后果，换谱时不提示中断。                                                                                        |
| [官网常量](../../../../apps/website/lib/score-recognition/constants.ts)、[Next 开发代理](../../../../apps/website/next.config.ts)、[Nginx 生产代理](../../../../deploy/aliyun-v2/nginx.conf)  | 修改 | 官网静默阈值为 `60_000` 毫秒，Next `proxyTimeout` 为 `3_660_000` 毫秒，Nginx 识谱上传路径 `proxy_read_timeout` 为 `3660s`，保持 `proxy_buffering off`。 |
| [sync-recognition-timeouts.mjs](../../../../scripts/sync-recognition-timeouts.mjs)                                                                                                            | 新增 | 从服务端常量同步上述三项静态配置。`--check` 只校验差异，目标不唯一时拒绝写入。                                                                          |

[官网镜像](../../../../deploy/aliyun-v2/website/Dockerfile)独立构建，不复制服务端源码。调整源常量后，在完整仓库根目录用 Node 24 运行 `node scripts/sync-recognition-timeouts.mjs`，再加 `--check` 核对。官网、开发代理和 Nginx 运行时均不导入服务端模块。Nginx 读超时约束相邻两次上游读取间隔，整批上限仍由服务端执行。

### 针对性测试与范围外事项

| 文件                                                                                                                                                                                                            | 变更 | 覆盖内容                                                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | -------------------------------------------------------------------------------------------------------- |
| [recognition-queue.test.ts](../../../../apps/server/test/recognition-queue.test.ts)                                                                                                                             | 新增 | 30 个名额、FIFO 补位、等候中取消、底层忽略中止与迟到结果。                                               |
| [额度测试](../../../../apps/server/test/recognition-quota.test.ts)、[复核测试](../../../../apps/server/test/recognition-review.test.ts)、[识谱路由测试](../../../../apps/server/test/score-recognition.test.ts) | 修改 | 更新原时限断言，覆盖跨日、复核共享名额、JSON 与 SSE 混合并发、心跳、截止时刻、断线和发布回滚。           |
| [SSE 测试](../../../../apps/website/tests/sse.test.ts)、[官网识谱测试](../../../../apps/website/tests/score-recognition.test.ts)                                                                                | 修改 | 验证首帧前静默、分块与心跳刷新计时、无终态关流、正常结束清理及开发代理配置。                             |
| [工作区测试](../../../../apps/website/tests/recognition-workspace.test.ts)、[离开流程测试](../../../../apps/website/tests/score-file-flow.test.tsx)                                                             | 修改 | 验证静默超时后的结果未确认、额度刷新、禁止自动重传和转换离开保护。                                       |
| [批次测试](../../../../apps/website/tests/recognition-batch.test.ts)、[面板测试](../../../../apps/website/tests/recognition-panel.test.tsx)                                                                     | 复用 | 回归批次状态、进度和面板操作。                                                                           |
| [浏览器识谱用例](../../../../apps/website/tests/recognition.browser.mjs)、[Koa 联调](../../../../apps/website/tests/recognition-integration.mjs)                                                                | 修改 | 验证离开与留下、刷新与关闭、侧栏切换、取消、断流保图和排队信息隐藏。用真实流测量直连及开发代理心跳间隔。 |

**范围外。** 不修改数据库定义、[迁移执行器](../../../../apps/server/src/db/migrate.ts)、既有迁移、登录机制、每日额度、取件有效期、模型提示词、曲谱格式或桌面端行为。不引入跨进程调度、后台恢复或配套基础设施。
