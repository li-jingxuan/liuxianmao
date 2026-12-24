# REQ-v2.0-001 图片识谱 API：从六线谱图片生成 `.lxm`

前端上传一张六线谱图片。后端调用支持图片输入的 LLM，提取谱面内容，写成六线猫编辑器可打开的 `.lxm`，生成成功后直接返回下载链接。多张连续谱页沿用同一个接口，一次最多 5 张，按上传顺序合成一份曲谱。

本专题交付识谱后端。服务运行于 004 提供的 `apps/server`，识谱路由、模型调用、曲谱校验和临时文件归 001。官网编辑器接线属于 002。 [004 基础框架](../REQ-v2.0-004-轻量服务器基础框架/README.md) · [002 设计稿](<../REQ-v2.0-002-支持传入图片六线谱，翻译成 .lxm 曲谱/prototype/index.html>) · [飞书需求](https://pcnhehlhivqu.feishu.cn/wiki/UEivw1G7Liuaqnk20d1cqCoxnHb?sheet=YI8cBH&range=A2:J3)

## 首版范围

首版先跑通上传 1–5 张谱图、逐页识别、按顺序合成一份 `.lxm`、在编辑器中打开和凭链接下载。官网用 SSE 看进度，命令行用 JSON 联调。基本检查覆盖图片格式和大小、请求超时以及成品能否导入。每页调用模型一次，失败时告诉用户是哪一页出了问题，换图后重新提交整批。

自动纠错、细粒度配额、复杂跨页衔接和异常退出后的孤立文件扫描留待后续。遇到无法合并的谱页时返回错误，整批通过检查后才提供下载链接。

## 目录结构与职责

识谱代码位于 `apps/server/src/image-to-lxmscore/`，沿用 004 的服务入口、路由和数据库。

```text
仓库根目录/
└── apps/server/
    ├── .env                          # 本地运行配置，包含 PORT、DATA_DIR、API_KEY 和 MODEL
    ├── src/
    │   ├── server.ts                 # 启动服务，停机时取消正在处理的识谱请求
    │   ├── config.ts                 # 读取端口、数据目录和模型名，提供默认模型
    │   ├── constants.ts              # 服务清理周期与停机时限
    │   ├── logger.ts                 # 设置 Pino 文件日志和开发终端日志
    │   ├── middleware.ts             # 给请求分配 ID，记录结果和耗时
    │   ├── router/
    │   │   └── index.ts              # 注册识谱接口和已有的健康检查接口
    │   ├── db/
    │   │   └── schema.ts             # 定义数据库里记录生成文件的表
    │   └── image-to-lxmscore/
    │       ├── constants.ts          # 识谱路由前缀、取件路由和下载地址前缀
    │       ├── routes.ts             # 处理识谱和下载请求，向前端发送进度或结果
    │       ├── upload.ts             # 限制上传大小和页数，按顺序编号并检查签名、元数据和动画标记
    │       ├── quota.ts              # 查询和预占额度，确定处理截止时间，结算或释放预占
    │       ├── recognize.ts          # 并行识别各页，按上传顺序合成整谱并保存
    │       ├── types.ts              # 上传图片、识谱进度、结果和路由依赖的共用类型
    │       ├── model/
    │       │   ├── index.ts          # 调用视觉模型，取回单页谱面数据
    │       │   ├── schema.ts         # 用 Zod 校验模型输出
    │       │   └── types.ts          # 从校验规则推导谱页、小节和节拍类型
    │       ├── score/
    │       │   ├── build.ts          # 把多页合成一份 .lxm，检查文件能否导入编辑器
    │       │   └── repair.ts         # 处理重复弦、未知品位和琶音缺起音，标出需复核的内容
    │       └── artifacts/
    │           ├── index.ts          # 保存文件、按链接查找文件、清理过期文件
    │           └── types.ts          # 定义成品存储接口和下载信息
    ├── drizzle/                      # 新增文件记录表所需的数据库变更
    └── test/
        └── score-recognition.test.ts # 用模拟模型测试上传、进度和下载
```

官网用 SSE 看逐页进度，命令行用 JSON 一次拿到结果。两种方式走同一套识谱流程。测试可以用模拟结果代替真实模型调用，曲谱文件沿用现有 Core 的校验能力。 [Core 公共入口](../../../../packages/lxm-editor/src/public.ts)

[识谱流程](../../../../apps/server/src/image-to-lxmscore/recognize.ts)按上传顺序收集[单页识别结果](../../../../apps/server/src/image-to-lxmscore/model/types.ts)，交给[合谱入口](../../../../apps/server/src/image-to-lxmscore/score/build.ts)生成整谱。成功响应复用[成品存储接口](../../../../apps/server/src/image-to-lxmscore/artifacts/types.ts)的下载信息。曲谱类型沿用 Core 的 `ILXMDocument`，数据库连接类型 `ServerDatabase` 由 `db/connection.ts` 提供。

识谱文件由服务存放在 `DATA_DIR` 下。本地默认是 `apps/server/.data/`，生产使用容器挂载的数据卷。

```text
DATA_DIR/
├── server.sqlite                     # 数据库，记录文件名、大小和过期时间等
├── logs/
│   └── server.log                    # 服务和 HTTP 请求日志，每行一条 JSON
└── img-to-lxm/                        # 服务的私有文件目录
    ├── tmp/                          # 暂存通过预检、等待发布的 .lxm 文件
    └── files/                        # 保存可下载的 .lxm 文件
```

## 第一个业务接口

**`POST /api/score-recognition`**。输入为 `multipart/form-data`，唯一业务字段 `images` 是上传的文件，可重复。传一张即识别一张。传多张时，服务以 multipart 中的文件顺序分配页号，从 1 开始。命令行联调使用 JSON 响应，官网编辑器首发使用同一路径的 SSE 响应。

自 [REQ-v2.0-011](../REQ-v2.0-011-AI图片识谱登录与每日额度/README.md) 起，上传和 `GET /api/score-recognition/quota` 均要求登录并携带 `X-Recognition-Fingerprint`。常规启动和容器需配置 `RECOGNITION_FINGERPRINT_KEY`。仅 `--dev` 缺省时在数据目录中[生成并复用本地密钥](../BUG-107-本地识谱查额返回503/README.md)。从仓库根运行 `node apps/website/tests/auth-integration.browser.mjs --dev-proxy --recognition` 可在本地验证登录、查额、上传、SSE 和下载。持有效链接下载免登录，不计入额度。

服务在本次请求内完成模型调用与文件生成。JSON 模式下，整谱通过导入预检且可下载后才响应 `200 OK`。下例是 JSON 的 `data` 字段，也是 SSE 的 `completed` 事件数据。`fileName` 是建议的下载文件名，`expiresAt` 为 UTC 过期时刻，`downloadUrl` 是可直接拼接官网 origin 使用的同源 URL。调用方无需申请任务、轮询状态或另行申请下载地址。

```json
{
  "fileName": "跳转练习.lxm",
  "downloadUrl": "/api/score-recognition/files/9a8adf7e13b23988bd25cb6ce8056f61.lxm",
  "expiresAt": "2026-12-08T10:30:00Z",
  "pageCount": 2
}
```

BUG-104 合谱时如有局部补全，JSON 成功结果和 SSE `completed` 都会附上 `reviews` 数组。每项的 `pageNumber` 为上传页号，`measureNumber` 为合并后的整谱小节号，可选的 `beatNumber` 为小节内节拍序号，均从 1 开始。`message` 说明实际处理方式和核对内容。无复核项时省略该字段。清单仅用于本次转换结果，不写入 `.lxm`。

持有链接即可在有效期内重复下载相同字节。命令行可用 `curl -OJ` 加上带 origin 的下载地址。Koa 按链接中的随机 ID 查找产物并校验有效期，返回 `application/json; charset=utf-8`、`Content-Disposition: attachment`（含文件名）和 `Cache-Control: private, no-store`。服务访问日志使用下载路由模板，Nginx 在取件路径关闭日志输出。

**与 002 联调的边界。** 官网编辑器通过 `fetch` 提交同一个 `POST`，携带 `Accept: text/event-stream` 并读取 SSE 响应流。`page` 事件含 `pageNumber` 和阶段（`recognizing`、`converting`、`succeeded`、`failed`），失败页附原因。整批成功后发送 `completed`，字段与 JSON 成功响应一致。入流前的请求错误返回 HTTP 错误，入流后的整批失败发送 `failed`，数据使用下文的错误体。每条完整响应流只发送一个终态事件。行末下载、整谱预览和 ZIP 均使用同一链接，前端打包与编辑器接线留在 002。

### 失败和时限

每批接受 1–5 张静态 PNG、JPEG 或 WebP，每张最多 10 MiB 和 2500 万像素，含上传表单的请求体最多 52 MiB。[上传校验](../../../../apps/server/src/image-to-lxmscore/upload.ts)逐页核对文件签名、Sharp 元数据中的格式和尺寸，并检查帧数和动画标记。服务保留原始字节，不展开整张图的像素，因此部分像素数据损坏的图片可能通过校验。模型报告非六线谱、裁切严重或无法辨认时，服务返回页号和原因。用户可以换图后重新提交整批。

下例为已入流的 SSE `failed` 事件。普通 JSON 和入流前失败由[中间件](../../../../apps/server/src/middleware.ts)统一封装，HTTP 状态写入 `code`，错误码、提示和问题页分别在 `data.errorCode`、`msg` 和可选的 `data.pages` 中。

```json
{
  "error": {
    "code": "UNRECOGNIZABLE_PAGES",
    "message": "请替换以下谱页后重新提交。",
    "pages": [
      {
        "pageNumber": 2,
        "code": "UNREADABLE_TAB",
        "message": "第 2 页的弦线被裁切。"
      }
    ]
  }
}
```

| HTTP 状态             | 调用方可依赖的语义                                                                                                         |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `400` / `413` / `415` | 缺图或页数超限、文件或请求体过大、格式不支持、元数据无效、动图或像素超限。可定位的错误附 1 起始页号                        |
| `422`                 | `UNRECOGNIZABLE_PAGES` 附问题页列表。图像属于六线谱但候选整谱未通过校验时返回 `INVALID_SCORE`，只在可确定来源时附页号      |
| `429`                 | 本批所需张数超过当前可用额度，返回 `QUOTA_INSUFFICIENT`。                                                                  |
| `503`                 | 服务正在停止，或登录验证、额度、模型服务不可用。                                                                           |
| `502` / `504`         | 模型拒答、响应缺失或供应商故障返回 `MODEL_UNAVAILABLE`，超过总期限返回 `RECOGNITION_TIMEOUT`。前端可区分服务故障和图像问题 |
| 下载 `404` / `410`    | ID 无效或产物不存在时返回 `404`。产物已过期且元数据仍在时返回 `410`，清理记录后返回 `404`                                  |

服务实例不设固定的并发批数上限。整批图片通过校验后，服务复核会话，按账号和指纹[预占本批额度](../../../../apps/server/src/image-to-lxmscore/quota.ts)。预占成功后，同批最多 5 页并行调用模型，每页一次。SSE 按实际进度反馈，问题页清单和整谱都按上传顺序排列。图片问题会集中反馈，模型调用故障会立即取消同批其余在途调用。

[REQ-v2.0-012（待验收）](../REQ-v2.0-012-AI图片识谱持久化任务队列与并发控制/technical-design.md#连接与计时)将整批时限统一为从预占起 60 分钟，覆盖排队、识别、合谱、AI 复核和发布。同一进程内，JSON 与 SSE 入口的首轮和复核共用 30 个模型并发名额，超出时按内存 FIFO 排队。SSE 开流即发送心跳，随后每 15 秒一次。本地用 Postman 测试 JSON 时，Request Timeout 还应留出上传和传输时间。

客户端断开、处理超时或服务停机时，取消正在处理的识谱并清理暂存。POST 由用户主动重新提交，供应商可能对已接收的调用计费。有效链接的 GET 可以重试。

## LLM 如何识谱并写出文件

| 阶段              | 谁执行               | 输入、输出及失败边界                                                                                                              |
| ----------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| 1. 接收与编号     | Koa 路由             | 接收 `images`，按上传顺序编号，检查图片格式、大小和像素数。整批校验通过后才预占额度。                                             |
| 2. 看图并提取谱面 | `gpt-6.2-astra`      | 每页发送一次图片和识谱指令，返回 `tab`、`not_tab` 或 `unreadable`。谱页结果包含曲名、调弦、拍号和分小节的弦号、品位、时值等数据。 |
| 3. 检查识别结果   | 识谱代码             | 用 Zod 检查返回数据，再检查弦号、品位和小节节奏。失败时报告问题页。                                                               |
| 4. 生成 `.lxm`    | 曲谱 Core + 识谱代码 | 按提交顺序生成一份 `ILXMDocument`。遇到无法判断的小节衔接或演奏跳转时返回错误。                                                   |
| 5. 验证并交付     | 服务端               | 将结果写成 UTF-8 `lxm-tab-score` v8。对最终文件执行与编辑器等价的导入预检，通过后保存并返回 `downloadUrl`。                       |

模型只返回识别结果，文件名、文档 ID、文件路径和下载链接由服务生成。成品沿用现有曲谱 Core 的加载和校验能力，用同一批样本确认服务端生成的文件能通过编辑器的 `inspectScoreFile`。 [Core 公共入口](../../../../packages/lxm-editor/src/public.ts) · [现有文件预检](../../../../packages/lxm-editor-react/src/EditorShell/output/score-file.ts) · [曲谱文件基线](../../design-baseline/score-files.md)

六线谱上明确标出的 H 击弦、波浪箭头琶音和延音短横随谱面转录。合谱将模型给出的节拍位置转换为编辑器的音符或节拍引用。同一小节的六线谱和对齐的简谱或五线谱都明确写出两拍时，可以用 2/4 保留原时值。能定位到小节的校验失败会在 `error.pages` 中同时给出页号和小节原因。

**BUG-104 局部补全规则**

- 琶音弦区间内缺起音时，在未占用弦上补 `x`。试听由编辑器按当前和弦指法解析，没有可用指法时需人工补充。已有起音的琶音保持原弹法，延音不覆盖。只有延音且无可补弦时保留标记并提示核对。
- 弦号明确但品位不明或越界时用 `x` 占位。合并同拍重复弦和重复技巧，纠正倒序弦区间。击弦条件不足时保留音符并提示补标。
- 普通小节时值不足时按编辑器的拍界规则在末尾补休止，合法弱起和短尾不补。无法定位弦或拍、时值超出小节、跨页信息冲突或最终导入校验失败时仍拒绝交付，避免截断原谱。

## Agent 编排选型

**首版用 Vercel AI SDK Core 调用 Krill Code 的 OpenAI 官渠，默认模型为 `gpt-6.2-astra`。** 在 [model/index.ts](../../../../apps/server/src/image-to-lxmscore/model/index.ts) 用 `@ai-sdk/openai` 的 `createOpenAI` 指定 Krill 的 `baseURL` 和服务端 `API_KEY`，通过 `.responses(modelId)` 使用 `MODEL` 配置的模型。`generateText` 发送图片和识谱指令，`Output.object({ schema })` 读取结构化谱面数据，`maxRetries: 0` 使首版每页只调用一次。 [Krill 调用教程](https://www.krill-code.com/app/tutorial?channel=Openai+%E5%AE%98%E6%B8%A0&client=api-code) · [Krill 官渠状态](https://www.krill-code.com/status) · [AI SDK OpenAI 接入](https://ai-sdk.dev/providers/ai-sdk-providers/openai)

官渠 Base URL 为账户所选线路加 `/codex/v1`，例如国内极速线路的 `https://api-slb.kbsfdxc.net/codex/v1`。API 代码教程展示 Chat Completions，同一官渠的 Pi 教程也列出 Responses。识谱计划走 `POST <baseURL>/responses`。真实联调先用一张授权样图验证该线路能同时接收图片并返回符合 Zod 规则的数据。 [Krill 调用教程](https://www.krill-code.com/app/tutorial?channel=Openai+%E5%AE%98%E6%B8%A0&client=api-code)

| 候选               | 用于本需求的做法                                                                              | 何时值得采用                                                                                                                                                                                         |
| ------------------ | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vercel AI SDK Core | `generateText` 配合图片、Zod schema 和 `abortSignal`                                          | 首版采用。可直接在现有 Koa 服务中调用，并通过自定义地址接入 Krill。 [调用参数](https://ai-sdk.dev/docs/reference/ai-sdk-core/generate-text)                                                          |
| LangChain JS       | 多模态消息配合 `model.withStructuredOutput(schema).invoke(...)`，可直接调用，不必引入工具循环 | 若后续已有 LangChain 模型集成或需复用其链路，此方案也能实现相同契约。具体 provider 的图片及结构化能力仍需实测。[模型接口](https://docs.langchain.com/oss/javascript/langchain/models)                |
| LangGraph JS       | `StateGraph` 的节点承载识别、验证与修复，条件边决定继续或终止                                 | 若明确需要中断后恢复、人工复核或长时多分支流程，再考虑图状态、检查点和恢复测试的额外成本。[工作流与 Agent](https://docs.langchain.com/oss/javascript/langgraph/workflows-agents)                     |
| 供应商原生 SDK     | 例如 OpenAI `responses.parse()` 配合 `input_image` 和 Zod 输出约束                            | 供应商已锁定时直接集成最短，跨供应商则需要自行统一图片、错误与响应格式。[Node SDK](https://github.com/openai/openai-node) · [结构化输出](https://platform.openai.com/docs/guides/structured-outputs) |

先用固定图片和模拟模型跑通从上传到下载，再用真实模型检查转录质量和耗时。

## 运行配置与官网接入

本地从 `apps/server/.env` 加载运行时配置。`PORT` 和 `DATA_DIR` 沿用 004。`API_BASE_URL` 指定模型基础地址，默认 `https://api2.yoshub.com/v1`；`API_KEY` 填写对应密钥。`MODEL` 指定支持图片输入和结构化输出的模型，默认 `gpt-6.3-astra`。地址和模型名省略或留空时使用默认值，修改后重启服务生效。本地省略 `API_KEY` 时仍可检查基础服务，识谱请求返回 `503 MODEL_UNAVAILABLE`。容器启动须提供非空密钥，密钥只在运行时注入 `server`。测试使用模拟模型。 [004 配置与部署](../REQ-v2.0-004-轻量服务器基础框架/README.md#配置与本地启动)

官网的 Nginx 将 `/api/score-recognition` 和 `/api/score-recognition/files/` 转发到宿主机回环 `127.0.0.1:3100`。上传、SSE 和取件共用官网 HTTPS 地址。代理请求体上限为 52 MiB，识谱路径禁用上传与响应缓冲。[REQ-v2.0-012](../REQ-v2.0-012-AI图片识谱持久化任务队列与并发控制/technical-design.md#官网共享编辑器与代理)已将仓库内识谱上传路径的 `proxy_read_timeout` 设为 61 分钟，仅做静态检查，未部署。 [004 部署接点](../REQ-v2.0-004-轻量服务器基础框架/README.md#仓库部署接点)

### 服务日志

服务启动时创建 `DATA_DIR/logs/`。现有 Koa 中间件负责收集请求信息，和服务启动、停机、识谱错误共用一个 `pino` 实例，逐行追加 JSON 到 `DATA_DIR/logs/server.log`。沿用 `X-Request-Id` 关联请求和错误。 [Pino 文件输出](https://github.com/pinojs/pino/blob/main/docs/api.md#pinodestinationopts--destination)

请求结束或断开时记录一次，字段包括请求 ID、方法、路由模板、状态和耗时。错误记录阶段和错误码。密钥、请求头和请求体、谱图、模型原始输出及完整下载链接均从日志中排除。首版用一个日志文件，轮转和集中采集留待后续。

本地 `dev` 启用 `koa-logger`，在终端查看请求进入和结束。通过自定义输出展示请求方法、响应状态和耗时，省略原始 URL。这些终端记录只写到控制台，文件日志仍由 Pino 统一写入。 [koa-logger 文档](https://github.com/koajs/logger#use-custom-transporter)

## 存储、回收及验收

### 产物表 `img_to_lxm_artifacts`

在 `apps/server/src/db/schema.ts` 用 Drizzle 声明，由 004 的迁移流程写入 `DATA_DIR/server.sqlite`。每次识谱成功发布一份 `.lxm` 时写入一条记录。

| 字段         | SQLite 类型与约束                                  | 用途                                                                            |
| ------------ | -------------------------------------------------- | ------------------------------------------------------------------------------- |
| `id`         | `TEXT PRIMARY KEY NOT NULL`                        | 服务端生成的高熵随机 ID，作为下载 URL 标识和磁盘文件名的一部分。                |
| `file_name`  | `TEXT NOT NULL`                                    | 净化后的显示文件名，用于成功响应和下载的 `Content-Disposition`。                |
| `size_bytes` | `INTEGER NOT NULL CHECK (size_bytes > 0)`          | 通过预检并落盘的 `.lxm` 字节数。                                                |
| `created_at` | `INTEGER NOT NULL`                                 | 产物发布时间，使用 Unix 毫秒。                                                  |
| `expires_at` | `INTEGER NOT NULL CHECK (expires_at > created_at)` | 到期时间，使用 Unix 毫秒，首版建议为发布后 30 分钟。API 将其格式化为 UTC 时间。 |

磁盘路径固定为 `DATA_DIR/img-to-lxm/files/<id>.lxm`，由服务端校验 ID 格式后拼出。下载按主键查询并校验 `expires_at`，有效期内可凭同一链接重复取件。为 `expires_at` 建索引，供定时回收分批查询。

### 发布与回收

通过预检的 `.lxm` 先写入同一数据卷的 `DATA_DIR/img-to-lxm/tmp/`，原子更名到 `files/` 后写入元数据。数据库提交成功后才返回链接，登记失败时删除刚写入的成品。原图和识别片段仅在请求期间留在内存中。

链接在发布后 30 分钟到期。服务启动时和运行中每分钟回收过期成品，先删文件，再删对应记录。文件已不存在时可直接清理记录，删除遇到其他错误时留给下一次重试。

### 验收场景

| 验收输入或操作                       | 通过条件                                                                                                                                             |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| 一张清晰六线谱                       | 使用真实模型识别，返回可用链接，下载的 `.lxm` 能在编辑器打开。                                                                                       |
| 五张连续谱页                         | 通过官网 HTTPS 上传后收到逐页 SSE，按上传顺序合成一份整谱，通过 `completed` 返回下载链接。第六页在调用模型前拒绝。                                   |
| 中间页为简谱、裁切严重或模型结果无效 | JSON 或 SSE 错误能指出问题页或曲谱错误。替换图片并重提后可得到完整整谱。                                                                             |
| 超时、断连或写库失败                 | 请求结束时清理暂存，产物登记成功后才返回链接。                                                                                                       |
| 用另一浏览器打开下载链接             | 有效期内可取回同一份文件，过期后无法下载。                                                                                                           |
| 检查服务日志                         | 每个 HTTP 请求在 `DATA_DIR/logs/server.log` 里只有一条访问记录，错误可按请求 ID 找到。`dev` 终端可看到请求进入和结束，终端和文件均排除完整下载链接。 |

`pnpm exec turbo run test --filter=@liuxianmao/server` 使用模拟模型验收上传、SSE、编辑器预检、下载和回收。真实联调使用 Krill 验证一页和五页的转录质量与耗时，再通过官网入口联调 002。
