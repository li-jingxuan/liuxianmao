# REQ-v2.0-016 任务、额度与分析数据

[先看服务端交互与时序](server.md) · [功能与音乐规则](README.md)

**首版建议，待评审。** 一首歌的一次提交只写一条任务记录。这条记录同时回答谁提交、进度如何、占多少秒、能否取件。数据库不存音频，也不为每个音符、窗口、编配版本或下载另建表。

## 一、现有项目能复用什么

已核对[数据库连接](../../../../apps/server/src/db/connection.ts)、[表定义](../../../../apps/server/src/db/schema.ts)、[图片查额](../../../../apps/server/src/image-to-lxmscore/quota.ts)和[成品发布](../../../../apps/server/src/image-to-lxmscore/artifacts/index.ts)。现有 `DATA_DIR/server.sqlite` 使用 better-sqlite3、Drizzle、WAL、外键检查和 1 秒锁等待。`auth_users.id` 是文本主键。图片表 `recognition_requests` 限 1–5 张且只有 `pending`、`succeeded`，`img_to_lxm_artifacts` 的随机文件号不关联账号，持链可取 30 分钟。这两张表保持原义。音频采用同一个库和连接，新建 `audio_jobs`。

```mermaid
flowchart LR
    U["auth_users 账号"] -->|一个账号多次提交| J["audio_jobs 任务和额度"]
    J -->|按内部 id 定位| D["私有任务目录"]
    D --> I["原音和窗口检查点，结束即清理"]
    D --> R["发布结果包，成功后保留 24 小时"]
    R --> A["只读分析 analysis"]
    R --> L["基础谱 baseLxmText"]
    A --> B["浏览器本机编配与校对"]
    L --> B
    B --> F["导出当前版本 .lxm"]
```

只有第一条连线是数据库外键。其余是文件归属和数据流向。服务端保存一个只读结果包，浏览器可据此派生多份谱。

## 二、唯一新增表 `audio_jobs`

沿用 `sqliteTable`、`text`、`integer`、`check` 和 `index`，TypeScript 属性采用驼峰，表内列名用下划线。下列 `?` 表示可空，其余 `NOT NULL`。时间戳都是 Unix 毫秒，API 中的日期转成 UTC ISO 字符串。枚举除类型声明外还要写 SQLite `CHECK`。

| 物理列                               | SQLite 类型     | 约束及用途                                                                                                                         |
| ------------------------------------ | --------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `id`                                 | TEXT            | 服务端随机 UUID，主键。只作私有目录名和内部关联，不接受客户端路径                                                                  |
| `user_id`                            | TEXT            | 外键 `auth_users(id)`，更新和删除 `NO ACTION`，注销账号须先按保留政策清理关联任务                                                  |
| `job_id`                             | TEXT            | 页面提交前生成的 UUID，即 API 的 `jobId`。与 `user_id` 组成唯一键，既是找回号也是幂等键                                            |
| `request_hash`                       | TEXT?           | SHA-256，64 个十六进制字符。对文件摘要、规范化帧范围、听写开关、处理路线、授权版本和确认秒数按固定顺序编码后计算。删除或过期后清空 |
| `consent_version`、`processing`      | TEXT            | 已同意的政策版本、获准的处理路线标识。`local` 限自管处理，外发须匹配明确批准的渠道版本。受理时刻记录此次确认                       |
| `transcribe_lyrics`                  | INTEGER         | `0` 或 `1`，默认 `0`。不存用户自带歌词                                                                                             |
| `sample_rate`、`valid_frames`        | INTEGER         | 正整数，源采样率和有效帧总数。约束 `valid_frames ≤ 360 × sample_rate`                                                              |
| `start_frame`、`end_frame`           | INTEGER         | `0 ≤ start_frame < end_frame ≤ valid_frames`，半开区间，记录原曲位置                                                               |
| `seconds`                            | INTEGER         | `1…360`，等于整数除法 `(end_frame - start_frame + sample_rate - 1) / sample_rate`。按整段取整一次                                  |
| `status`                             | TEXT            | `queued`、`running`、`succeeded`、`failed`、`timed_out`、`cancelled` 六选一                                                        |
| `stage`                              | TEXT?           | 仅 `running` 时非空，取 `analyzing`、`recognizing`、`building`、`validating`。每个阶段都共用任务截止时间                           |
| `total_windows`、`completed_windows` | INTEGER         | 受理时设总数 `ceil(seconds / 30)`，范围 1–12，完成数默认 0，`0 ≤ completed_windows ≤ total_windows`。成功必须全部完成              |
| `run_version`                        | INTEGER         | 默认 0，每次领取或重新接管递增。阶段更新、失败和发布均需匹配运行代次，防迟到写回                                                   |
| `error_code`                         | TEXT?           | `failed`、`timed_out` 时填公开错误码，其他状态为空，不保存供应方报错正文                                                           |
| `created_at`、`deadline_at`          | INTEGER         | 受理和总截止，`deadline_at > created_at`。按 `created_at` 算北京自然日                                                             |
| `finished_at`                        | INTEGER?        | 仅终态非空，且不早于受理。成功发布时间即成功终态时刻                                                                               |
| `expires_at`                         | INTEGER?        | 仅成功时设置，等于 `finished_at + 86400000`。主动删除不修改历史结算                                                                |
| `deleted_at`                         | INTEGER?        | 用户移除时刻，非空则必须是终态。立即隐藏列表记录并拒绝读取内容                                                                     |
| `result_bytes`、`result_sha256`      | INTEGER?、TEXT? | 发布时同时写入包大小与 64 位十六进制摘要，限制 `1…16777216` 字节。非成功时均为空，删除或过期清理后允许同时为空                     |

**索引。** `UNIQUE(user_id, job_id)` 支持同号提交和本人取件。`(user_id, created_at, id)` 支持当日计量与最近记录游标。`(status, created_at, id)` 支持先进先出领取。`(expires_at)`、`(finished_at)` 分别扫描过期结果和待清理的最小记录。首版建议每账号最多一项未结束任务，可增加 `UNIQUE(user_id) WHERE status IN ('queued','running')`，受理前先将该账号到期任务转入 `timed_out`。同号重放优先于活动数限制。

**从状态算额度。** 不另存可漂移的余额或扣费标志。沿用图片的北京时间日界和写锁内复查登录方式，建议音频仅按账号、以秒为单位独立限额，具体日上限待评审。图片仍按账号和指纹双维度计张。受理日范围内，`reservedSeconds` 为未过截止的排队及运行秒数，已扣为全部 `succeeded` 秒数，**包含已删除和已过取件期的成功行**。`remainingSeconds = max(0, 当日上限 − 预占 − 已扣)`。跨日不搬迁旧任务。到期先落终态再返回任务详情，额度统计即使清理延迟也排除逾期预占。

| 数据库状态                         | 对外 `billing` | 能否返回结果                           |
| ---------------------------------- | -------------- | -------------------------------------- |
| `queued`、`running`                | `reserved`     | 否，仅进度                             |
| `succeeded`                        | `charged`      | 本人、未删除、未过期、校验通过时可以   |
| `failed`、`timed_out`、`cancelled` | `released`     | 否，失败与超时可查原因，主动取消后隐藏 |

## 三、文件和只读结果

```text
DATA_DIR/
  server.sqlite
  audio-to-lxm/
    tmp/<uploadId>/source.part         未受理上传，独占写入
    jobs/<id>/source.mp3               受理后使用的只读输入
    jobs/<id>/work/plan.json           算法与参数版本、帧范围、窗口计划
    jobs/<id>/work/calls.jsonl         在途调用与结束标志、用量，无请求正文
    jobs/<id>/work/windows/0001.json   已校验的原声候选，原子替换
    jobs/<id>/result-<runVersion>.json 本次发布包，只有数据库指向的代次可读
```

服务端生成 `uploadId` 与内部 `id`，目录 0700、文件 0600，放在非静态的受控加密卷。禁用公共 URL 和跨账号复用。工作文件同目录写临时名、校验、刷盘并原子改名，必要时同步父目录。`calls.jsonl` 只记窗号、调用标识、尝试序号、预留费用上界、状态和可核对的实际用量，发送前先持久化意图。窗口文件包含计划版本和范围，恢复时按计划重新验证。首版单执行器串行写，不为细粒度进度引入第二张表。

### 和服务端算例对应的 `analysis` 核心字段

以下是 `jobId=ab147231-d27d-4dd2-8991-3fd8a74162ba` 的**合成节选**。仅展示首拍，完整结果必须覆盖所选 30 秒。源录音假定为 44,100 Hz、120 秒。起点 60 秒为第 2,646,000 帧，末端 90 秒为第 3,969,000 帧。一个 120 BPM 的四分音符长 22,050 帧。

```json
{
  "schemaVersion": 1,
  "analysisId": "ab147231-d27d-4dd2-8991-3fd8a74162ba",
  "source": {
    "sampleRate": 44100,
    "validFrames": 5292000,
    "startFrame": 2646000,
    "endFrame": 3969000
  },
  "layers": {
    "melody": "available",
    "chords": "available",
    "syllables": "notRequested"
  },
  "sections": [
    { "id": "s1", "startFrame": 2646000, "endFrame": 3969000, "role": "verse" }
  ],
  "keyRegions": [
    {
      "startFrame": 2646000,
      "endFrame": 3969000,
      "tonic": "D",
      "mode": "major",
      "oneMidi": 62
    }
  ],
  "anchors": [
    { "frame": 2646000, "quarter": 0, "meter": [4, 4], "bpm": 120 },
    { "frame": 2668050, "quarter": 1, "meter": [4, 4], "bpm": 120 }
  ],
  "melody": [
    {
      "noteId": "n1",
      "startFrame": 2646000,
      "endFrame": 2668050,
      "voice": "lead",
      "soundingMidi": 62
    }
  ],
  "chords": [
    {
      "startFrame": 2646000,
      "endFrame": 2668050,
      "root": "D",
      "quality": "major",
      "bass": "D"
    }
  ],
  "syllables": []
}
```

结果文件的根对象就是成功详情的 `job.result`。`analysis` 为上面的事件数据，`baseLxmText` 为完整 UTF-8 `.lxm` 文本，`compilerVersion` 标识编配规则和和弦库版本，`issues` 为带原声帧范围的待校项。`needsReview` 由待校项推导。`analysis.schemaVersion=1` 与 `.lxm` 的 Schema 8 独立。首版一单一份不可变分析，`analysisId` 在本账号内等于 `jobId`。浏览器不支持该分析版本时仍可下载基础谱，并提示升级后再改编。

**不入库的内容。** 原始文件名、标签、原音、分离轨、逐帧频谱、模型原文和授权文本均不写表或日志。AI 听写获准后仅将必要字词和时码放入有期限的结果文件。用户自带歌词、原曲纠正、`revision`、`baseRevision`、手改锁和编配偏好留在本机页面。重复取谱只读同一结果，改变夹位不改变数据库、文件或 `analysisId`。

## 四、状态、事务与恢复

```mermaid
stateDiagram-v2
    [*] --> queued
    queued --> running : 领取
    queued --> cancelled : 主动移除
    queued --> timed_out : 超过截止
    running --> queued : 重启后确认可续跑
    running --> succeeded : 发布与结算
    running --> failed : 无法交付
    running --> timed_out : 超过截止
    running --> cancelled : 主动移除
```

删除与过期只控制取件，不能把 `succeeded` 改成 `cancelled`。终态不再自动变为新任务。执行器不跨进程部署，重启接管的前提是旧进程已退出。

1. **受理。** 校验、解码探测和文件摘要均在事务外完成。选区起点向上、终点向下取整到帧，整首取全部有效帧。拒绝空选区、越界或超过 `maxSeconds` 的请求。把输入持久化至随机内部目录，再用同一 SQLite 连接的 `transaction(...).immediate` 取得写锁，调用 `recheckAuth`，先按账号和 `job_id` 查重，再检查额度和活动数并插入 `queued`。同号已删除或过期返回 410，否则同摘要返回 200 和原任务摘要，异内容返回 409。重放、冲突或回滚只清本次新建目录。新任务提交后才发 202。去重持续到终态后 7 天，客户端不得把旧号用于新提交。
2. **领取与处理。** 短事务按受理时间领取未截止的 `queued`，条件更新为 `running`，设 `stage=analyzing`，`run_version + 1`，受影响行数必须为 1。其后工作进程的写入检查状态、代次、未删除和截止时间。每窗先写文件后更新进度，文件校验优先于计数。模型请求、文件读写、解码和布局不得在 SQLite 写事务中等待。
3. **发布。** 把通过回读检查的结果写入当前代次文件。短事务以 `id`、`status='running'`、`run_version`、`deleted_at IS NULL`、`deadline_at > now` 为条件，写入 `succeeded`、结束与过期时间、结果字节和摘要并清空阶段。更新一行即发布和实扣同时完成。未命中就丢弃未发布文件，不能仅凭文件存在补扣。成功后 GET 核对归属、时间、代次、大小和摘要再交付。已发布文件意外缺失时返回 503 `AUDIO_RESULT_UNAVAILABLE` 并告警，走故障补偿核查，禁止静默重新计费。
4. **取消与删除。** 要求 `ifState`，缺失或非法返回 422。写锁内复查本人，先处理超期。`active` 仅接受排队或运行，写 `cancelled`、`finished_at`、`deleted_at` 并清除阶段及请求摘要。先提交再通知执行器终止。`finished` 只改终态的删除时间与清理字段，保留已扣秒数。已移除返回 204，状态不符返回 409 让页面重新确认。所有失败和超时更新均写对应终态、结束时间、公开错误码并清空阶段。
5. **恢复。** 启动先终结超期任务，再检查未结束行。核对原音、计划版本、预算和窗口文件。调用意图已写但无确定回执时先向供应方查询或凭其幂等保证恢复，无法确认则转 `failed`，错误码 `AUDIO_CALL_UNKNOWN`，用户额度释放，上游潜在费用单列。已计费但结果无法恢复时也不自动重发。确认安全后，原 `running` 行清空阶段、按有效窗口重算进度并转回 `queued`，保留原截止时间。再次领取后只续未完成工作，窗已齐就重建并复检基础谱。缺输入且无法重建、计划不兼容或超预算则失败。

### 同一个示例的记录变化

| 时点                          | 任务行                           | 额度与文件                                                     |
| ----------------------------- | -------------------------------- | -------------------------------------------------------------- |
| 受理 30 秒片段                | `queued`，`seconds=30`，完成 0/1 | 预占 30，剩 570，原音已落盘                                    |
| 执行器领取                    | `running`，`run_version=1`       | 完成 1/1 后回读基础谱，预占仍为 30                             |
| 2026-12-19 02:02 UTC 发布     | `succeeded`，次日同一时刻过期    | 预占归零，实扣 30，剩 570，回收工作目录和原音                  |
| 换 C 指法夹 2、试听、下载两次 | 状态、代次、分析 ID 均不变       | 本机从实音 62 重算，新增占额为 0                               |
| 主动删成品或到期              | `succeeded` 保持，撤销内容访问   | 清结果，受理日仍扣 30。另一条分支若发布前取消则释放 30，剩 600 |

## 五、迁移、清理与验收

- **新增迁移。** 现有 [Drizzle 配置](../../../../apps/server/drizzle.config.ts)从 `src/db/schema.ts` 生成 SQL 与 `drizzle/meta`。当前最新为 [0002](../../../../apps/server/drizzle/0002_recognition_requests.sql)，实施时按最新序号追加，不修改历史 SQL，不回填图片数据。[启动迁移](../../../../apps/server/src/db/migrate.ts)会校验历史前缀、时间和哈希。旧包遇到更高版本数据库可能拒绝启动，回退优先关音频入口并用含同一迁移清单的兼容包，先备份再作恢复演练。
- **清理。** 沿用[启动及每分钟巡检](../../../../apps/server/src/constants.ts)。任务结束立即安排清理输入、工作目录和未发布代次。过期或删除立即禁止 GET 取件，后台删除结果后清大小、摘要及请求哈希。先撤权，物理删除失败则重试并告警。按 `finished_at` 满 7 天且文件已清才删除最小记录。未受理临时目录和无数据库引用的孤儿目录须超过上传、发布宽限期且无活跃写入才清，防止误删在途文件。工作目录排除在常规备份外，备份中的必要记录另定保留与清理策略。
- **故障验收。** 用临时数据库和合成输入分别在落盘后入库前、预占后回包前、发模型后写回前、窗口落盘后计数前、结果落盘后发布前、提交成功后断网等点中止。重启后逐一核对行数、代次、调用次数、可读文件与余额。再测同号并发、跨日、他人读删、重复取消、清理重试与旧库升级。要求无重复计量、无跨账号取件、无缺窗假成功且图片查额与取件行为不变。
