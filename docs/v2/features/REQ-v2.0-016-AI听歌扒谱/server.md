# REQ-v2.0-016 听歌扒谱服务端方案

[017 操作映射与音乐规则](README.md) · [转换编排与全局模型并发](20261223_转换编排与全局模型并发技术方案.md) · [数据表、文件与事务](data.md) · [012 图片识谱方案](../REQ-v2.0-012-AI图片识谱持久化任务队列与并发控制/technical-design.md)

**小林只想扒 01:00–01:30 这段副歌。** 他确认后，浏览器把 2 分钟的完整 MP3 上传给六线猫。六线猫切出这 30 秒，经全局队列发给第三方 AI 识别，再核对结果、合谱。收到任务号后可以关页，回来按原号取谱。换指法、试听、另存 `.lxm` 都在本机免费完成。后台确定使用 LangGraph JS + SQLite，尚未实施。

**先受理，再看进度。** POST 返回 202 后，任务独立运行，受理起最多 **60 分钟**。官网单独订阅阶段；收到成功通知再按号取谱。收起侧栏、断网、关页都不会取消已受理的单。

## 一、官网需要调用什么

按 **HTTP 方法 + 路径模板** 计，音频共 **5 项操作、3 种路径**。原方案把集合和单条合用一个 GET，按 017 的[操作对照](README.md#操作数据和异常)拆开，另增阶段订阅。登录沿用官网，不计入音频接口。

| 用途       | 何时用                                                                      | HTTP 方法与完整路径                              |
| ---------- | --------------------------------------------------------------------------- | ------------------------------------------------ |
| 集合       | 登录、打开记录、查额度与策略、刷新后找活动任务；只读摘要                    | `GET /api/audio-recognition/jobs`                |
| 提交       | 完整 MP3 和确认信息；事务提交即返回 202、任务摘要与额度                     | `POST /api/audio-recognition/jobs`               |
| 订阅       | 受理后或恢复时，首帧给当前进度，后推阶段变化和终态                          | `GET /api/audio-recognition/jobs/{jobId}/events` |
| 单条       | 按原号确认受理、断线找回、查失败原因；可取的成功单同时带结果包              | `GET /api/audio-recognition/jobs/{jobId}`        |
| 取消或删除 | 必传 `?ifState=active` 取消或 `?ifState=finished` 删除；成功 204 后刷新集合 | `DELETE /api/audio-recognition/jobs/{jobId}`     |

集合返回 `quota/jobs/nextCursor/policy`。首页优先放唯一活动任务，其余按受理时间及内部 ID 倒序，每页共至多 20 条，`?cursor=…` 只续历史。显示活动任务和结束未满 7 天的未删除记录。单条返回 `quota/job`，不依赖列表分页。除 SSE 和 204 外沿用[普通 JSON 响应](../../../../apps/server/src/middleware.ts#L96)。各操作均校验登录与归属，返回 `X-Request-Id`，禁缓存。

### 为什么独立订阅

旧稿每 5 秒查一次，像[原型](../REQ-v2.0-017-AI听歌扒谱前端/prototype/review.js#L256)中相邻的短阶段可能在两次查询间完成；若跑满一小时，单页约查 720 次。切走停查还会让任务记录与侧栏失去共同的进度来源。单条查询适合恢复当前状态，实时更新交给 SSE。只保证追到最新状态，不承诺看全断线期间的动画。

| 方式                         | 对 017 的影响                                                                                                                   |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| POST 上传后直接流式返回      | 能复用图片的提交模式，但刷新后不能靠重传 MP3 恢复读流，仍需受理凭据和独立找回路径。长连接与上传共用一次响应也增加受理不明的处理 |
| **异步 POST + 独立 GET SSE** | 202 清楚划分可离开时点。服务器单向推阶段，页面按号重订，上传、订阅与主动取消各自独立                                            |
| WebSocket                    | 能双向通信。这里只需服务器通知；确认取消和删除已有带条件的 HTTP 操作，试听与编配在本机，无需新增双向消息、应答和代理升级流程    |

**统一字段，避免前端猜状态。**

- `quota` 返回北京时间当天的 `limitSeconds/usedSeconds/reservedSeconds/remainingSeconds` 和下次零点 `resetAt`。可用值已扣除预占和已用。单条 `job.seconds/billing` 归受理日。跨日、重新可见、删除后刷新集合；按账号和请求代次丢弃迟到快照，不能把旧单秒数加回今天。显示活动任务与判断今天余额分开。
- 列表项、POST 成功和详情共用摘要：`jobId/status/createdAt/deadlineAt/seconds/billing/range`。`range` 为原曲绝对毫秒 `[startMs,endMs)`，整首也返回。排队和运行返回 `stages`，仅运行有 `stage`；终态有 `finishedAt`，失败或超时有 `errorCode`。成功有 `expiresAt`，列表按服务端时间派生 `expired`。历史用提交时间和区间辨识，不带文件名或公开链接。
- `policy` 给出当前说明和限制。按[017 上传确认框](../REQ-v2.0-017-AI听歌扒谱前端/prototype/review.js#L233)，用户确认发送范围和用量，可返回修改。所有新识别都要经过第三方 AI，无需再选处理方。真实渠道尚未验证，未就绪时禁止提交，服务端对新单返回 503 `AUDIO_CHANNEL_UNAVAILABLE`，仍可查询和删除旧单。

### 跟着一首歌走一遍

下面假设渠道已通过验证，用一段**虚构的 120 秒录音**演示。数字、返回值和音符都是算例。示例省略完整音符数组和 `.lxm` 文本。

**1. 打开面板。** 已登录的官网调用 `GET /api/audio-recognition/jobs`。假设今日剩余 600 秒。用户选原曲 60 至 90 秒，页面显示本次预计占用 30 秒、处理方、文件上传范围和删除时间。基础四项保持智能选调、保留原曲音高、初级、默认生成内容，不要求用户填调号。

```json
{
  "code": 0,
  "data": {
    "quota": {
      "limitSeconds": 600,
      "usedSeconds": 0,
      "remainingSeconds": 600,
      "reservedSeconds": 0,
      "resetAt": "2026-12-19T16:00:00Z"
    },
    "jobs": [],
    "nextCursor": null,
    "policy": {
      "canSubmit": true,
      "notice": "完整 MP3 将上传到六线猫。六线猫会分段发送音频给第三方 AI 识别：选整首就发整首，选片段只发所选片段。任务结束时六线猫立即清理原音，任务记录自结束保留 7 天。出谱后 24 小时内可取谱，也可提前删除。",
      "maxAudioBytes": 31457280,
      "maxDurationSeconds": 600
    }
  },
  "msg": ""
}
```

`canSubmit` 由服务端按当前模型、地址和音频适配器是否已验证可用推导，不设人工开关。未就绪时为 `false`，原任务仍能查看。用量另看 `quota`。`notice` 中期限由同一套服务端常量生成，实际取件看 `expiresAt`。原音摘要只用于本机重选核对，页面在重新关联入口说明。

**2. 提交。** 浏览器在发请求前生成随机 UUID，按当前账号暂存为 `jobId`。`POST /api/audio-recognition/jobs` 使用 `multipart/form-data`，一个 `audio` 文件字段和一个 `request` JSON 文本字段。会话用现有 Cookie，客户端不提交账号 ID。下面是 `request` 的值。

```json
{
  "jobId": "ab147231-d27d-4dd2-8991-3fd8a74162ba",
  "consent": { "accepted": true },
  "maxSeconds": 30,
  "range": { "startMs": 60000, "endMs": 90000 }
}
```

`range` 省略表示整首。`maxSeconds` 是用户确认的预计秒数上限。页面展示 `policy.notice`、选区、用量和结算条件，确认框默认不勾。只有主动勾选才传 `consent.accepted=true`。新单未确认、越界、超出确认秒数或私加渠道、听写参数均返回 422，不预占。勾选“歌词”只影响本机排谱。

**处理方式变更时。** 确认前用现有 GET 刷新说明，变更文件、范围、用量或说明均须重勾。单靠确认值无法识别旧页面；若以后改变范围或用途，须先按[旧单处置规则](data.md#2-提交时要确认什么)停止旧提交格式、要求刷新，不能只替换文案。

服务端验证上传、授权与额度，保存文件并在事务里登记任务，返回 HTTP 202。此时可关闭网页，**30 秒只是预占**。

```json
{
  "code": 0,
  "data": {
    "job": {
      "jobId": "ab147231-d27d-4dd2-8991-3fd8a74162ba",
      "status": "queued",
      "createdAt": "2026-12-19T02:00:00Z",
      "deadlineAt": "2026-12-19T03:00:00Z",
      "range": { "startMs": 60000, "endMs": 90000 },
      "seconds": 30,
      "stages": [
        { "id": "queued", "label": "正在准备" },
        { "id": "analyzing", "label": "分析调性和节拍" },
        { "id": "recognizing", "label": "识别主旋律" },
        { "id": "building", "label": "生成吉他谱" },
        { "id": "validating", "label": "校验谱面与试听" }
      ],
      "billing": "reserved"
    },
    "quota": {
      "limitSeconds": 600,
      "usedSeconds": 0,
      "remainingSeconds": 570,
      "reservedSeconds": 30,
      "resetAt": "2026-12-19T16:00:00Z"
    }
  },
  "msg": ""
}
```

**3. 看进度。** 202 后用带会话的 `fetch` 打开 `GET /api/audio-recognition/jobs/ab147231-d27d-4dd2-8991-3fd8a74162ba/events`，请求 `Accept: text/event-stream`。校验 200、媒体类型和响应体后交给官网 `readSse`。首次和重连都先取最新进度，正常连接不再定时查详情。

按 [017 节点展示](../REQ-v2.0-017-AI听歌扒谱前端/prototype/review.js#L359)，服务端从实际工作流生成有序 `stages`。排队定位 `queued`，运行定位 `stage`，前面的标完成，后面的标待办。首版采用[五步](../REQ-v2.0-017-AI听歌扒谱前端/prototype/review.js#L53)；[三步用例](../REQ-v2.0-017-AI听歌扒谱前端/prototype/review.browser.mjs#L584)“正在准备 → 分析音频 → 整理谱面”验证渲染可变。`current`、`delay`、扫光和百分比都不进入协议。

| 017 进度         | `status`         | `stage`       | 展示依据                                                |
| ---------------- | ---------------- | ------------- | ------------------------------------------------------- |
| 上传中           | 尚无受理确认     | 无            | 本机传输状态，禁止根据字节数推断预占                    |
| 正在准备         | `queued`         | 无            | 已预占，可后台处理；包括重启后重新排队                  |
| 分析调性和节拍   | `running`        | `analyzing`   | 处理授权选区，准备窗口计划                              |
| 识别主旋律       | `running`        | `recognizing` | 等待名额、听音、拼接和复核都在该阶段                    |
| 生成吉他谱       | `running`        | `building`    | 已核对分段覆盖，生成原调基础谱                          |
| 校验谱面与试听   | `running`        | `validating`  | 回读并校验播放计划；全部窗完成也不能提前报成功          |
| 已出谱或结束原因 | 见第三节四种终态 | 无            | 以发布事务为准。断网、已过期、正在取消均不写入 `status` |

### 事件契约与断线找回

响应为 `text/event-stream; charset=utf-8`，`Cache-Control: no-store, no-transform`、`X-Accel-Buffering: no`。每条消息空行结束，`data` 是单行 JSON，直接读事件字段。以下为同一单的一次连接；任务时长、选区和额度已由 202 或 GET 给出，不在流里重复传谱或余额。

```text
event: snapshot
data: {"seq":1,"jobId":"ab147231-d27d-4dd2-8991-3fd8a74162ba","status":"queued","billing":"reserved","stages":[{"id":"queued","label":"正在准备"},{"id":"analyzing","label":"分析调性和节拍"},{"id":"recognizing","label":"识别主旋律"},{"id":"building","label":"生成吉他谱"},{"id":"validating","label":"校验谱面与试听"}]}

event: stage
data: {"seq":2,"jobId":"ab147231-d27d-4dd2-8991-3fd8a74162ba","status":"running","stage":"analyzing","billing":"reserved"}

event: stage
data: {"seq":3,"jobId":"ab147231-d27d-4dd2-8991-3fd8a74162ba","status":"running","stage":"recognizing","billing":"reserved"}

: heartbeat

event: stage
data: {"seq":4,"jobId":"ab147231-d27d-4dd2-8991-3fd8a74162ba","status":"running","stage":"building","billing":"reserved"}

event: stage
data: {"seq":5,"jobId":"ab147231-d27d-4dd2-8991-3fd8a74162ba","status":"running","stage":"validating","billing":"reserved"}

event: terminal
data: {"seq":6,"jobId":"ab147231-d27d-4dd2-8991-3fd8a74162ba","status":"succeeded","billing":"charged","finishedAt":"2026-12-19T02:02:00Z","expiresAt":"2026-12-20T02:02:00Z"}

```

- **首帧与并发。** 鉴权、查本人任务后，按内部任务 ID 注册进程内监听，再读已提交行发 `snapshot`。用同一条串行发送队列处理通知，首帧期间有变更就再读，心跳时也顺带核对漏通知。活动快照含完整步骤，若已在运行还带 `stage`；若已结束则首帧直接携带上述终态字段，省略步骤并结束流。这样覆盖 202 到订阅之间已完成、查完详情到重订之间又推进的情况。
- **只推提交过的变化。** `stage` 指向首帧步骤中的唯一 ID。每条连接的 `seq` 从 1 连续递增，心跳不计数。页面以账号会话、任务号、当前连接代次隔离响应；同连接旧序号丢弃，跳号、非法状态、未知步骤或帧截断时停流查单。同一阶段重复不重播动画；重启重新排队以新快照为准。关闭旧流后串行 GET，再建立新流，不跨连接比较序号。列表迟到不能覆盖订阅中的当前行，终态后丢弃旧进度。无需持久化事件或依赖 `Last-Event-ID`。
- **结束。** `terminal` 由终态事务提交触发，发完关流。成功按号 GET 一次拿成品及最新余额，已由恢复查询取得则复用。`failed`、`timed_out` 带 `billing: released`、`finishedAt`、`errorCode`，如 `AUDIO_TIMEOUT`，查详情显示原因。取消成功同时撤权，原流直接关闭，发起页按 DELETE 结果刷新集合，其他页按号查到 410 后刷新集合。`cancelled` 只留在任务表。丢终帧也按查单结果处理，不以断流判成功或失败。
- **断线。** 缓存最后进度并标“暂时查不到进度”。联网、点重新查询或无终态断流时按原号 GET；仍活动才重订。连续失败按 1、2、4 秒递增，最多间隔 30 秒，仅前台单路重试；流持续不可用时每 30 秒用同一单条 GET 兜底并尝试恢复，恢复即停兜底。到截止只查最终裁决，不由页面自行退款。刷新或重新登录先读集合，原号已知则查单，未找回不自动重传。
- **访问与错误。** 每次订阅重新校验 Cookie、来源、`user_id + job_id`。开流前走 HTTP：401 停止并要求登录，403 拒绝来源，404 未知或非本人，410 已移除或取件过期，429/503 退避。开流后每次发数据或心跳前复查会话与访问权，失效或撤权即停发关流；异常关流后由 GET 区分上述情况。退出或换账号立即清订阅、重试、本机文件及草稿，旧回包失效。流内不传原音、文件路径、模型原文、检查点或下载凭据。

**4. 取谱。** `GET /api/audio-recognition/jobs/ab147231-d27d-4dd2-8991-3fd8a74162ba` 成功详情节选：

```json
{
  "code": 0,
  "data": {
    "job": {
      "jobId": "ab147231-d27d-4dd2-8991-3fd8a74162ba",
      "status": "succeeded",
      "createdAt": "2026-12-19T02:00:00Z",
      "deadlineAt": "2026-12-19T03:00:00Z",
      "finishedAt": "2026-12-19T02:02:00Z",
      "range": { "startMs": 60000, "endMs": 90000 },
      "seconds": 30,
      "billing": "charged",
      "expiresAt": "2026-12-20T02:02:00Z",
      "result": {
        "analysis": {
          "schemaVersion": 1
        },
        "baseLxmText": "（此处省略完整的 Schema 8 JSON 文本）",
        "bindings": [
          {
            "noteId": "n1",
            "measure": 1,
            "tick": 0,
            "tabNoteId": "t1",
            "numberedItemId": "i1"
          }
        ],
        "issues": [],
        "compilerVersion": "demo-1"
      }
    },
    "quota": {
      "limitSeconds": 600,
      "usedSeconds": 30,
      "remainingSeconds": 570,
      "reservedSeconds": 0,
      "resetAt": "2026-12-19T16:00:00Z"
    }
  },
  "msg": ""
}
```

**`data.job.result` 只在可取的成功详情里返回。** 真实 `analysis` 含[音符、和声、文件核验摘要与时间锚点](data.md)，`baseLxmText` 为完整 Schema 8 JSON 字符串。`bindings` 将源音连到基础谱，页面从 `issues` 推导疑点、备选与缺层提示。列表、进度和 POST 响应均不带结果包。

**5. 本机出谱。** 用 `decodeScoreFile` 验证并保留只读基础谱。按本页偏好和已确认改音从 `analysis` 重排，用 `serializeScoreFile`、回读和 `createPlaybackPlan` 复检。默认留在侧栏，允许直接取谱。改难度再保存时无新音频请求，余额仍是 570 秒。

**可选操作。** 此时主动删除用 `DELETE /api/audio-recognition/jobs/ab147231-d27d-4dd2-8991-3fd8a74162ba?ifState=finished`。成功后立即不能取件，余额仍为 570 秒。若在发布前用 `?ifState=active` 成功取消，余额恢复到 600 秒。

### 为什么不再拆接口

| 旧稿里的操作                         | 首版去向                                                                                                               |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| 查额、列表与单条                     | 集合给轻量摘要与额度，打开记录不拉整页成品；单条独立鉴权并区分 404、410、503，可取时一次拿回谱和分析。下载复用已取字节 |
| 节点与任务记录当前行                 | 同一账号工作台共用一条活动任务 SSE，切面板不重新订阅。零点更新余额用集合，不增加额度流                                 |
| 预览、改音、改选调、应用或放弃       | 只在本页保存已应用内容和临时草稿，长期保留靠导出 `.lxm`                                                                |
| 取消、删除                           | 一个 DELETE 移除任务。运行中撤销工作，终态撤销内容访问，防并发条件见第三节                                             |
| 重新扒谱                             | 从选歌入口重新选范围、确认并用新号 POST。本机回听不发请求                                                              |
| 分窗、模型重试、合谱、额度结算、清理 | 均在服务端内部运行，浏览器不能逐步调用                                                                                 |

## 二、任务如何在后台完成

音频受理后可以关页。官网只查 `audio_jobs` 和已发布的成品。LangGraph JS 把分段进度存入独立的 `audio-checkpoints.sqlite`。全部分段完成后还要检查并发布基础谱和分析，才可取件。

```mermaid
sequenceDiagram
    participant C as 官网
    participant A as Koa 接口
    participant D as 业务库 audio_jobs
    participant F as 私有文件
    participant W as 执行器与 LangGraph
    participant G as SQLite 进度库
    participant M as 全局模型队列
    participant E as 第三方 AI
    C->>A: GET 查额度与最近任务
    A-->>C: 可用秒数
    C->>A: POST 完整 MP3、任务号、选区和用量确认
    A->>F: 独立暂存并校验上传
    A->>D: 事务内按账号和任务号查重
    alt 编号已受理且原单可查
        A-->>C: 409 提示查原单
        C->>A: 发生编号冲突时 GET 查看原任务
        A-->>C: 原任务状态，不接收本次新文件
    else 编号已受理但原单已删除或过期
        A-->>C: 410 不重新受理
    else 新单的 AI 渠道未就绪
        A-->>C: 503 不受理、不占额
    else 额度不足或上传无效
        A-->>C: 失败原因，不占额
    else 已受理
        A->>D: 同一事务登记任务和预占
        A-->>C: 202、预占、任务号和受理起 60 分钟截止
        C->>A: GET 单任务 events，独立于上传
        A->>D: 注册监听后重读本人进度
        A-->>C: SSE snapshot 最新步骤
        W->>D: 领取，接手次数加一，核对选区
        W->>G: 按内部 id 找最新进度
        W->>F: 核对原音和已有调用记录
        par 后台执行
            loop 所选范围内的每一段
                W->>W: 裁剪音频，核查调用记录和检查点
                alt 本单已保存该段有效的 AI 音频识别结果
                    G-->>W: 复用该段，不重复发送
                else 确认可安全发送
                    W->>F: 先写 calls.jsonl
                    W->>M: 每次调用单独排队
                    M->>E: 发送选区内的这一段音频
                    E-->>M: 识别结果或错误
                    M-->>W: 返回结果或故障
                    W->>F: 记录回执，未知不重发
                else 上次是否执行无法核清且没有可靠结果
                    W->>W: 停止识别，按失败处理
                end
                opt AI 结果校验通过
                    W->>G: 保存节点输出及汇合后的段号
                end
            end
        and 页面独立观察
            W->>D: 按实际节点提交新阶段
            W-->>A: 提交后执行器通知订阅者
            A-->>C: SSE stage 与注释心跳
            opt 用户确认取消
                C->>A: DELETE 条件为 active
                A->>D: 竞争终态，成功则释放并通知中止
                A-->>C: 204 或状态冲突后重查
            end
        end
        alt AI 音频识别覆盖选区且检查通过
            W->>G: 保存拼接分析和复核决定
            W->>F: 建谱，写本次成品并回读
            W->>D: 仅当前接手且仍有效才能发布并结算一次
        else 失败或超时
            W->>D: 仅仍活动时记录原因并释放预占
        else 取消先提交
            W->>W: 丢弃迟到结果并停止派发
        end
        A-->>C: 有权订阅则推终态，取消撤权直接关流
        W->>F: 立即清理原音
        opt 任务已结束且写入已收尾
            W->>G: 删除该线程的快照和节点写入
            W->>F: 清理调用记录和未发布文件
        end
        C->>A: GET 单条取件或刷新集合与余额
        A->>D: 按登录账号查状态、取件权和已发布代次
        opt 成功且仍可取件
            A->>F: 读成品，检查大小和结构
            A->>D: 再次核实取件权
        end
        A-->>C: 基础结果、失败原因或撤权提示
        opt 成功取谱
            C->>C: 仅更新侧栏，按需预览、免费重编配和交付
        end
    end
```

**断线例：识别时关页，回来先看是否已出谱。**

```mermaid
sequenceDiagram
    participant C as 官网
    participant A as Koa
    participant W as 后台任务
    A-->>C: SSE 识别主旋律
    C--xA: 关页或断线，仅释放订阅
    W->>W: 按原截止继续，不等待浏览器
    C->>A: 同账号登录后 GET 集合，按原号 GET 单条
    alt 仍在运行
        A-->>C: 当前阶段与今日余额
        C->>A: GET events 重订
        A-->>C: 最新快照，若已结束直接给终态
        opt 首帧仍在运行且未撤权
            A-->>C: 推后续阶段和终态，关流
        end
        C->>A: GET 单条确认结果，撤权则刷新集合
    else 已经结束
        A-->>C: 可取成品与今日余额，或失败原因、过期或移除提示
    end
    C->>C: 更新任务记录，保留原稿，不重传、不再扣额
```

上传响应丢失先按原号 GET，短暂 404 可能是上传还没完成。保留当前编号并刷新列表，不自动换号或重传。仅在本次上传仍未确认、用户确认继续原提交时，允许手动使用原号和原文件重试；若已有同号记录，后来的上传不会生效。

**编号冲突示例。** 同账号重复 POST 第一节示例中的编号时，即使选区仍是 01:00–01:30，也无法据此确认是同一首歌。只要原单仍可查，就返回 HTTP 409，浏览器通过 GET 单独展示原单，不把新文件或偏好自动关联给它。只有用户明确要求新分析才另行授权并生成新号。

```json
{
  "code": 409,
  "data": { "errorCode": "AUDIO_JOB_EXISTS" },
  "msg": "该编号已有任务，本次上传未受理，请查看原任务。"
}
```

### 执行器与模型边界

1. **接收与解码。** `requireAuth` 先验登录和来源，再用 Busboy 限流落盘。整份 MP3 ≤30 MiB（31,457,280 字节）且有效时长 ≤600 秒，选片段也一样。沿用 1 MiB 表单余量，整个请求体上限 31 MiB（32,505,856 字节）；文件、总字节分别按实收流计数，任一超出即 413，截断不能当成功。只收一个 `audio` 和一个小型 `request`，拒收 URL、伪装和重复字段。用 Zod 严格校验确认和选区；隔离进程限制编码、声道、采样率和探测时限，按有效帧核实填充，时长超限返回 422。无法核实则有界解码计数或拒收，不按 ID3 时长扣额。
2. **启动后台工作。** 单台服务，一个模型出口进程。独占数据目录后迁移业务库，初始化进度库，完成[重启核查](data.md#断电后怎么接手)再就绪。受理时唤醒，周期扫描兜底。初始只领 1 首，按段顺序处理，段内主线、和声可并行。每次接手递增 `run_version`，继续用内部 `id` 作 `thread_id`。Koa 进程协调两库、模型调度和文件发布；受限子进程负责解码、分离和特征计算，不带模型凭据。停机先摘就绪、停领单和派发，等待收尾再关库。遵守[现有 15 秒关闭预算](../../../../apps/server/src/constants.ts)与 Compose 20 秒宽限；停机保留未结束任务的恢复资料。
3. **建立时间轴。** 记录首个有效帧为零点。先裁选区，再估调性、拍点、段落与人声活动。核心窗 30 秒，左右上下文各最多 2 秒。示例 `[60,90)` 只需 1 窗，外缘不向片段外扩。保留绝对音高和原帧时间。选调、难度等本机偏好不进入听音提示。
4. **识别与复核。** 整首分段覆盖全曲，片段只发选区内音频，包括上下文和复核。每段都要拿到本单真实的外部 AI 听音结果。六线猫可辅助找节拍、校正接缝，不能用本地分析或文本推理代替听音。按[调度规则](20261223_转换编排与全局模型并发技术方案.md)沿用 `ai`，所有推理共享 30 个名额，音频最多占 2 个，每次实际调用单独申请，流结束才归还。确认未执行的瞬态失败可补一次；费用不明禁止自动重发。
5. **合并与交付。** 按起音归属合并跨窗延音，保留同音重起。整段主唱漏识、无有效主线、断窗、无法定拍、原调无可弹方案或文件校验失败均不能发布。候选和和弦放入分析，局部疑点记入 `issues`。按默认设置生成原调基础谱，不自动移调或折八度。检查引用、夹位、播放实音及末段。结果包建议上限 16 MiB，含最大 10 MiB 的 `.lxm` 文本，按实际序列化字节检查，不带音频或逐帧特征。

**模型适配器内部约定。** 每次只传去标签的授权窗口、窗内时间单位、待识别层和输出约束。混合方案可附获准的局部候选。设置绝对截止、取消信号与输出上限。响应以 `windowId` 关联，校验正常结束、严格结构、数量、用量和逐音 `0 ≤ startMs < endMs ≤ 窗长`、声部、MIDI 范围和边界延续标记。允许明确的静音或未知区间，拒绝截断和缺窗。将窗内时间加上含上下文的输入起点，换成原曲帧号后再拼接。供应方请求格式以验证结果为准，浏览器拿不到密钥或原始返回。

**资源预算待实测。** 每账号最多 1 个活动任务。先查磁盘余量和在途上限，满载拒收。600 秒整首最多 20 个固定核心窗，每窗一次且上下文取满时首轮 20 次、676 秒；复核、重试共享额外请求数和费用上限。记录排队、执行、峰值内存、临时盘、输入秒数、用量与实际费用。未知费用不能按零估算。先用合成材料压测与图片混发。

### 各种超时分开处理

| 范围             | 时钟和到期动作                                                                                                                                                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 上传与受理前探测 | 独立限制接收总时长、读写空闲和探测耗时，具体预算以弱网和解码压测定。参考图片代理收请求体、向上游写入的空闲限制各 150 秒。未受理就清暂存；受理不明按号查                                                                              |
| **音频任务**     | 受理事务写 `deadlineAt = createdAt + 3,600,000 ms`。排队、解码分析、模型等待和识别、复核、退避重试、合谱、校验、发布及重启恢复全部占用这 60 分钟。心跳、重新领单或查单都不续期。`now >= deadlineAt` 先判超时，释放预占，拒绝迟到发布 |
| 单次模型请求     | 从入队算 `min(入队时刻 + 单次预算, 任务截止 − 发布预留)`，出队复查，预算不足不发送。具体值待渠道验证。单次失败走调用记录规则，不因网页断流重试                                                                                       |
| SSE 与浏览器     | 立即给首帧，其后每 15 秒写 `: heartbeat` 加空行。建连至首帧单独限 60 秒；读流连续 60 秒没有字节则停读查单，收到注释也重置静默计时。数分钟阶段不变但有心跳属正常                                                                      |
| 代理             | 复用现有 3,660,000 ms 开发代理预算，生产订阅路径沿用图片 `proxy_read_timeout 3660s`，后者是两次上游读取的间隔。代理超时只断连接，不裁决业务终态                                                                                      |

## 三、该不该扣额，失败后怎么办

`job.status` 只有六种值。排队 `queued` 和运行 `running` 时预占，成功 `succeeded` 时实扣，失败 `failed`、超时 `timed_out` 或取消 `cancelled` 时释放。校验是运行阶段，过期和删除只影响取件。详见[任务状态图](data.md)。

**原调基础谱与分析同时可取才实扣一次。** 每账号每天 600 秒，北京时间零点重置。按受理日预占选区有效时长，整段向上取整。上下文、复核、重试和可选层不叠加计秒。缺基础谱或分析、原调本身不可弹、发布前校验失败都不能扣。指定指法无解或可选层缺失仍结算，说明冲突、保留基础谱并允许免费换指法。订阅、取谱、校对、移调确认与下载都不计费。

| 情况                                 | 对用户和数据的影响                                                                                                                                                                                                                                    |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 受理前断开、格式不符、登录失效、超额 | 清临时文件，不预占。401 未登录、403 来源无效、413 文件过大、415 格式不支持、422 授权或范围无效、429 超额或积压、503 暂不可用。错误走 `data.errorCode` 和公开 `msg`                                                                                    |
| 已受理后关页、断网或退出             | 任务继续。再登录同一账号按原号或最近记录取回。临时查询失败不取消、不重传                                                                                                                                                                              |
| 同号重发或找回                       | 只按账号和 `jobId` 防止重复受理。同号 POST 无论内容是否相同均返回 409 `AUDIO_JOB_EXISTS`，不再排队、预占或调用模型。本人已删除或取件已过期的记录在保留期内重发或查详情均返回 410。GET、DELETE 查不到本人记录时返回 404                                |
| 主动移除                             | 删除路径用具体任务号代替 `{jobId}`，附 `?ifState=active` 或 `?ifState=finished`，由界面按用户看到的状态选择。前者仅接受排队或运行任务，事务中标 `cancelled`、撤销访问、释放预占，再通知中止。若已发布返回 409，刷新后由用户另行确认是否删除已扣额结果 |
| 已结束后删除                         | `finished` 只允许终态，立即禁止再次读取，异步清成品。原音在任务结束时已清理。成功记录仍计额度，重复删除本人已移除任务返回 204。其他账号或未知号统一 404。已下载的本地文件无法远程撤回                                                                 |
| 识别失败、超时、崩溃                 | 失败和超时释放预占。重启按原线程继续未完步骤。外部调用无法核清且没有可靠结果时失败，报 `AUDIO_CALL_UNKNOWN`，不重发。查询本身成功仍是 HTTP 200，读 `job.status` 和 `job.errorCode`，如 `AUDIO_INCOMPLETE`。终态失败后用户主动重试用新号               |
| 已发布的成品无法取回                 | 缺失、不可读、字节数不符、结构或引用错误时返回 503 `AUDIO_RESULT_UNAVAILABLE` 并告警。相同大小且结构合法的内容变化可能漏检。原音对听仍按 `analysis.source.fileSha256` 在本机核对                                                                      |

**中断和异常的页面处理。**

- 停止上传时中止本机请求。若能确认尚未发送或服务端明确拒收，显示本次上传未占额；若 POST 可能已到达，显示“正在确认受理状态”。按原号 GET，短暂 404 继续退避查单并刷新列表。已确认是本次受理且用户已确认取消，才补发 `DELETE …?ifState=active`。若发生编号冲突或归属不明，先展示原任务，由用户重新确认，不能自动取消原单。若已成功则保留结果。服务端在受理写锁内复查连接和授权，提交后丢包走已受理规则。取消响应丢失可按原条件重试，不自动改为 `finished`。
- 建议用 `data.errorCode` 区分 422 的未确认或估算不足（刷新并重新确认）、429 的余额不足或已有任务或积压（缩短、回当前任务或稍后再试）、409 的同号冲突或状态冲突（查原单），以及 410 `AUDIO_EXPIRED` 与 `AUDIO_REMOVED`（分别提示过期或已移除）。超过防重期记录清除后统一 404。503 `AUDIO_RESULT_UNAVAILABLE` 只重查并告警，不能当作免费失败重做。
- 失败详情如下，本页显示“主旋律不完整，未扣额”，给出重选入口。超时改为 `timed_out/AUDIO_TIMEOUT`。首次确定取消成功才提示未扣额；多端重复 DELETE 的 204 只表示已移除，不能推断此前是否扣额，须刷新集合与余额。失败、超时及已过期记录可从列表确认删除。

```json
{
  "code": 0,
  "data": {
    "job": {
      "jobId": "247c414d-ceac-4b46-8fc5-82b6c9c37772",
      "status": "failed",
      "createdAt": "2026-12-19T03:00:00Z",
      "deadlineAt": "2026-12-19T04:00:00Z",
      "finishedAt": "2026-12-19T03:01:10Z",
      "range": { "startMs": 4000, "endMs": 12000 },
      "seconds": 8,
      "billing": "released",
      "errorCode": "AUDIO_INCOMPLETE"
    },
    "quota": {
      "limitSeconds": 600,
      "usedSeconds": 30,
      "remainingSeconds": 570,
      "reservedSeconds": 0,
      "resetAt": "2026-12-19T16:00:00Z"
    }
  },
  "msg": ""
}
```

**保存与删除。** 六线猫在任务结束时立即清理原音、分离轨、检查点和调用记录。出谱后 24 小时内可取，满 24 小时详情返回 410，列表显示已过期。记录自结束保留 7 天用于计量和防重，主动删除立即隐藏。第三方的实际处理方、地域、留存和删除规则须在开放前核实并如实展示，六线猫的清理期限只适用于自身。取消可停止后续发送，不能撤回已经送达的音频。退出登录或主动删除清理对应页面数据。日志不得包含文件名、歌词、原音、模型原文及路径和查询参数明文。

## 四、落在哪些目录

**本地代码现状。** [服务端依赖](../../../../apps/server/package.json)为 Node 24、Koa、Busboy、Zod、Drizzle 和 better-sqlite3。[启动入口](../../../../apps/server/src/server.ts#L29)创建单进程队列并先迁移后监听。[图片路由](../../../../apps/server/src/image-to-lxmscore/routes.ts#L120)支持 JSON 与 SSE，断连触发中止。[常量](../../../../apps/server/src/image-to-lxmscore/constants.ts)和[队列](../../../../apps/server/src/image-to-lxmscore/model-queue.ts)对应图片整批 60 分钟、心跳 15 秒、全进程 30 个模型名额。图片取件是持链下载，现有图片表不保存可按账号找回的任务结果。[012 记录](../REQ-v2.0-012-AI图片识谱持久化任务队列与并发控制/README.md)为待验收、未部署，本轮未查询线上。

以下为建议落点，新增模块、路由和字段尚未实施。[数据设计第三节](data.md#三文件和只读结果)列出了运行时实际要保存的资料。进度库的 `checkpoints`、`writes` 由保存器维护，不混入业务迁移。

```text
apps/server/
  src/
    server.ts、server-types.ts        组装唯一模型出口、音频执行器，处理启动、停机和清理
    router/index.ts、router/types.ts  挂载音频子路由和注入依赖
    auth/middleware.ts、middleware.ts 复用登录复查与普通 JSON 响应，补 DELETE 来源检查
    cors.ts                          补音频 DELETE 预检；沿用现有服务配置
    model-runtime/                    新增共享模块，迁入图片 FIFO 和总上限
      index.ts、queue.ts              每次实际请求统一调度、取消、截止、计数
      adapters/                       迁入图片模型发送实现；新增获准音频协议适配器
    image-to-lxmscore/                改造现有图片模块，移除业务内队列与外层重复申请
      recognize.ts、review.ts          逐页和复核改调用受控出口，保留原预算与错误语义
      types.ts、routes.ts、constants.ts 调整注入和常量归属，保留业务额度与超时
    db/schema.ts                      新增 audio_jobs，按精简建议共 18 列
    audio-to-lxmscore/                新增
      routes.ts、upload.ts            五项操作、流式限额、授权与媒体检查
      events.ts                      进程内通知、订阅快照、心跳与连接清理
      jobs.ts、store.ts               事务、额度、文件发布和清理
      runner.ts、workflow.ts          领单、LangGraph 节点与汇合、取消、预算及页面进度
      checkpoints.ts                  连接独立进度库，按线程恢复与清理
      calls.ts                        外部调用前后追加 calls.jsonl，重启核查费用
      audio-worker.ts                 隔离计算，工作进程不能直连模型
      analysis.ts                     窗口校验、拼接与覆盖检查
      publish.ts                      生成基础谱、回读和播放校验
  drizzle/                            新增 SQL 与 meta，保留旧迁移
  test/                               新增协议、恢复、混合流量测试，迁移图片队列测试
packages/lxm-editor/src/              建议新增纯编配模块，共用现有 core 和 score-file.ts
packages/lxm-editor-react/src/        017 双入口、借用画布和右栏，复用换谱保护
apps/website/app/editor/              017 注入音频会话，复用登录态
apps/website/lib/audio-recognition/   请求、阶段订阅与找回、原音核验和本页偏好与改音
deploy/aliyun-v2/                     代理路径和独占部署约束，不加音频环境变量
```

### 现有图片链路能复用到哪里

- **官网。** 沿用[会话请求](../../../../apps/website/lib/http/client.ts#L39)、[字节静默和拆帧](../../../../apps/website/lib/http/sse.ts#L8)、[查额日界刷新](../../../../apps/website/lib/score-recognition/workspace.ts#L49)。图片把 [POST 与事件流绑定](../../../../apps/website/lib/score-recognition/api.ts#L70)，[解析器](../../../../apps/website/lib/score-recognition/protocol.ts#L192)按页验收。音频新写阶段校验和断线恢复，使用同源 Cookie，不传图片指纹，不发持链下载地址。
- **Koa。** [主路由](../../../../apps/server/src/router/index.ts)尚未挂音频。[鉴权](../../../../apps/server/src/auth/middleware.ts#L47)和[预检](../../../../apps/server/src/cors.ts#L42)须补 DELETE 的写操作来源检查和方法许可。沿用[流响应头与心跳](../../../../apps/server/src/image-to-lxmscore/routes.ts#L180)、[流跳过 JSON 包装](../../../../apps/server/src/middleware.ts#L105)。图片把[断连](../../../../apps/server/src/image-to-lxmscore/routes.ts#L65)合入[转换信号](../../../../apps/server/src/image-to-lxmscore/routes.ts#L137)，[离开页面](../../../../packages/lxm-editor-react/src/EditorShell/output/use-score-file-flow.ts#L150)也中止转换。音频已经持久受理，若照搬，收起、刷新或一个标签页断线就会中止另一页正在看的任务。
- **资源释放。** [Koa 流](https://github.com/koajs/koa/blob/master/docs/api/response.md#body)只属于该次订阅。终态、主动停读、异常、写阻塞、会话失效和[停机](../../../../apps/server/src/server.ts#L221)统一幂等清心跳、监听和流；慢客户端只保留最新待发状态，持续阻塞则断开。客户端同时取消读者、首帧计时与过期重连。按账号和连接总量限流。订阅不领单、不占模型名额，断连信号绝不传给执行器。
- **开发与生产。** [Next 开发代理](../../../../apps/website/next.config.ts#L18)目前仅转认证和图片，已有 52 MiB 预算；[生产 Nginx](../../../../deploy/aliyun-v2/nginx.conf#L78)的上传与无缓冲规则只匹配图片，音频会落入[网站兜底](../../../../deploy/aliyun-v2/nginx.conf#L123)。两处都须明确转发集合、UUID 单条、UUID/events 到 Koa，保留 Cookie、查询条件、来源和 Accept，覆盖可信转发头；禁缓存、自动重发和记录原始路径。音频 POST 入口限制 31 MiB 并关闭请求缓冲，开发代理上限不得截断合法请求，应用仍独立校验。events 用上游 HTTP/1.1、清 Connection、`proxy_buffering off`、`gzip off`。现有[同步脚本](../../../../scripts/sync-recognition-timeouts.mjs#L25)只匹配图片 Nginx 路径，接入时补音频校验，沿用[时间常量](../../../../apps/server/src/image-to-lxmscore/constants.ts#L11)，不增配置项。

协议依据：[SSE 格式](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)、[Fetch 读流](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch)、[WebSocket](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket)、[开发重写](https://nextjs.org/docs/app/api-reference/config/next-config-js/rewrites)、[代理缓冲与读超时](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_read_timeout)。实际链路须联调。复用[和弦库读取](../../../../apps/server/src/image-to-lxmscore/score/chord-catalog.ts)的数据版本约束，不能把 Node 文件读取和模型密钥打入官网包。

[现有官网工作台](../../../../apps/website/app/editor/editor-workspace.tsx#L34)注入图片能力，[编辑器会话](../../../../packages/lxm-editor-react/src/EditorShell/session/EditorSession.tsx#L43)创建图片批次。音频单设账号会话和预览状态。不得把音频挂到图片批次的 `pagehide` 中止逻辑，也不能因音频允许离开而跳过图片转换、未应用草稿或未保存原谱的离开保护。

## 五、首版实施与验收顺序

1. 离线核对 LangGraph JS、SQLite 保存器和现有依赖的兼容性。用临时库与假节点验证并行恢复、线程清理和 10 分钟输入的存储占用。30 MiB 文件带合法表单能过；文件或请求体各多 1 字节、600 秒多一帧，即使只选 8 秒也拒收。通过后先抽出共享模型队列并回归图片，再接入音频任务、订阅、图和发布。
2. 用假模型走上述 30 秒请求。检查送入模型的实际音频边界，关页后按原号找回，查询、下载和改选调多次，仍只有一条任务、实扣 30 秒。按[数据恢复检查](data.md#五迁移清理与验收)测未就绪拒收、漏发或越界、处理方式切换、同号并发、回包丢失、跨日、发布与取消竞争、检查点中断、截断、计费未知和清理失败。模拟结果只用于测试。
3. 用两账号交叉读删、失效 Cookie、错误来源、变造范围和过期文件验证授权。检查响应与日志不含原音和私有路径，网页取得的基础谱可被官网及桌面导入。未经用户确认不覆盖当前编辑器。
4. 逐项执行[017 合成交互案例](README.md#十一测试验收与决策)与[全局并发验收](20261223_转换编排与全局模型并发技术方案.md)。同时开图片和音频，覆盖隐藏再返回、原号恢复、低余额、取消与发布竞争、带草稿换谱及重新关联错误文件。
5. 分别直连 Koa、经开发代理与生产同款代理，记录客户端各帧到达时间。首帧须立即可读，长阶段每 15 秒收到心跳，不等响应结束；模拟持续无字节 60 秒、半帧、重复、乱序、终帧丢失、授权中途撤销、慢读和双标签关闭一页。验证查单重订、后台继续、终态只取一次、关流后监听和计时器归零。另测受理后第 59 分钟恢复、整 60 分钟排队或发布，均按原截止判定。
6. 最后再做有授权的音乐盲测与成本评估。音频通道、模型精度、计算依赖和基础谱兼容性均未在本轮验证，不能把接口算例当作实歌成绩。
