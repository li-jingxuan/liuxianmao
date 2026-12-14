# REQ-v2.0-009 Agent 能力图片转为 LXM 实现

**官网前端已接入，待验收。** 在 `/editor` 左栏「AI 图片识谱」选择同一首曲子的 1–5 张连续谱页，按阅读顺序提交。转换完成后可以下载整谱、下载 ZIP 或预览后打开。打开后顶栏显示「待导出」，首次从编辑器导出需要确认下载。本地验证使用模拟模型，线上 HTTPS 和真实模型待验收。 [飞书需求](https://pcnhehlhivqu.feishu.cn/wiki/UEivw1G7Liuaqnk20d1cqCoxnHb?sheet=YI8cBH&range=A10:K10) · [002 可点击原型](<../REQ-v2.0-002-支持传入图片六线谱，翻译成 .lxm 曲谱/prototype/index.html>) · [002 交互规格](<../REQ-v2.0-002-支持传入图片六线谱，翻译成 .lxm 曲谱/README.md>) · [001 接口方案](<../REQ-v2.0-001-增加轻量型 Nodejs 服务/README.md>)

## 原型复查

保留左轨「AI 图片识谱」在「操作历史」上方、同曲连续谱页排序、异常页原位替换、整批重提、行末下载和同排「下载全部」「添加到编辑器」。在 1440px 视口，展开识谱后 40px 左轨与 272px 面板各占一列，中央谱面随宽度缩放，右侧编辑属性保持可见。002 的离线原型已验证排序、下载 ZIP、预览取消和确认换谱。本次对照源码复查实际接入方式。 [编辑器基线](../../design-baseline/editor.md) · [曲谱文件基线](../../design-baseline/score-files.md) · [原型脚本](<../REQ-v2.0-002-支持传入图片六线谱，翻译成 .lxm 曲谱/prototype/agent.js>)

| 交互                       | 接入真实 API 后的表现                                                                                                                                                                                                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 选择图片                   | 文件选择提示静态 PNG、JPEG、WebP，最多 5 张，每张 10 MiB。新增超限时保留可加入的图片并明确提示哪些未加入。提交前可删除、拖动或用键盘调整页序。                                                                                                                                 |
| 逐页进度                   | `recognizing` 显示「识别中」，`converting` 显示「已识别，待合谱」。服务保存整谱后逐页发出 `succeeded`，前端收到 `completed` 后将所有页显示为「转换成功」。混批失败时已识别页可保留「已识别，待合谱」，批次提示「请处理异常页后重新提交」，下载和打开入口仅在有可取成品时显示。 |
| 原位替换                   | 本地校验通过后更新原位置的文件和缩略图，显示「已替换，待重试」。异常页处理完后按当前页序重新提交全部图片，识谱服务再检查新图。模型故障或整批超时提供原图重试入口。                                                                                                             |
| 行末「下载」与「下载全部」 | 每个行末下载同一份合并 `.lxm`。前端用同一份成品字节生成 ZIP，包内只放该 `.lxm` 一次。结果标题旁提示「各页下载同一份整谱」，ZIP 操作保留原型文案。                                                                                                                              |
| 过期后重新提交             | 成品链接从发布起有效 30 分钟。到期时停用当前结果操作，保留浏览器内的图片和页序。用户点击「重新提交图片」即可重跑本批。主动点击「＋ 新转换任务」时清空当前批次。                                                                                                                |
| 预览与打开                 | 使用真实 `.lxm` 预览元数据。确认后复用正式编辑器的换谱保护，再在当前会话打开曲谱。取消回到触发按钮。                                                                                                                                                                           |

### GPT-6.3 Astra 二次评审

**六项问题已在原型与官网中处理。** GPT-6.3 Astra 复查时发现，第 2 页自动展开原因后，直接按下第 3 页的替换按钮会让第 2 页失焦收起。按钮在松开前上移 56px，首次点击无法打开文件选择器。两端均保留展开状态，直到用户显式收起或处理该页。回归用真实点击等待 `filechooser`，并验证成功后推进时钟 31 分钟，过期入口消失，已解码的候选谱仍可确认。 [原型交互](<../REQ-v2.0-002-支持传入图片六线谱，翻译成 .lxm 曲谱/prototype/agent.js>) · [原型样式](<../REQ-v2.0-002-支持传入图片六线谱，翻译成 .lxm 曲谱/prototype/prototype.css>) · [回归脚本](<../REQ-v2.0-002-支持传入图片六线谱，翻译成 .lxm 曲谱/prototype/recognition.browser.mjs>)

**异常恢复与状态**

1. 混批失败后可以「返回调整谱页」，移除、排序或补图。移除时提醒检查谱页连续性。点击「放弃本批」并确认后清空。
2. 过期后点「重新提交图片」直接重跑，保留原图和用户调整后的页序。
3. 混批中的有效页显示「已识别，待合谱」。换图后显示「已替换，待重试」，整批重提后再校验图片内容。

**可用性调整**

- 失败原因在对应行内展开。将原第 4 页移至第 3 页后，展开第 3 页原因仍可点击第 2 页「替换图片」。
- 文件名最多显示两行，悬停可查看全名。一次添加 6 张长文件名图片时，固定提交区显示「有 1 张未加入」，可展开核对文件名和原因。
- 结果区突出「下载全部」与「添加到编辑器」，说明 ZIP 仅包含一份整谱。「＋ 新转换任务」改为次级操作。

## 前端接入

官网账号和图片识谱复用[公共 HTTP 模块](../../../../apps/website/lib/http/client.ts)。识谱使用批次的取消信号，保留原始响应流。[SSE 读取器](../../../../apps/website/lib/http/sse.ts)按空行组装事件，[识谱协议](../../../../apps/website/lib/score-recognition/protocol.ts)校验页号、终态和取件信息。[浏览器下载工具](../../../../packages/lxm-editor-react/src/EditorShell/output/download.ts)供面板和编辑器导出共用，下载确认和保存状态仍归编辑器文件流程管理。

- **官网注入识谱服务。** [EditorWorkspace](../../../../apps/website/app/editor/editor-workspace.tsx) 把 [webRecognition](../../../../apps/website/lib/score-recognition/api.ts) 传给 `LxmEditor` 的可选属性 `scoreRecognition`。宿主实现 [ScoreRecognition](../../../../packages/lxm-editor-react/src/score-recognition.ts) 约定的上传及进度、取消、取件和副本保存。未提供该属性时不显示入口，也没有识谱请求。
- **共享编辑器管理交互。** [面板](../../../../packages/lxm-editor-react/src/EditorShell/recognition/recognition-panel.tsx) 负责选图、排序、原位换图和预览交接。[批次](../../../../packages/lxm-editor-react/src/EditorShell/recognition/batch.ts) 管理进度、失败合并、过期、取件和 ZIP。由 [EditorSession](../../../../packages/lxm-editor-react/src/EditorShell/session/EditorSession.tsx) 持有批次，换谱只重建下方编辑区，成品仍可下载。切换宿主能力对象、切换会话句柄或卸载工作台时清空旧批次。
- **左栏与现有布局协作。** 把识谱入口接到现有 `EditorHistoryRail` 所在左轨，同一时刻仅打开一个左侧面板。识谱在 `desktop` 档即占列，历史沿用其宽度分档。首开默认展开识谱，Esc 收起当前面板并回焦对应轨道按钮。模态弹窗优先响应 Esc。增补工作区浮层协调，处理右侧属性栏、背景焦点隔离和回焦。用 `aria-live` 宣告批次状态和失败摘要，排序柄及行末原因可键盘操作。 [工作台](../../../../packages/lxm-editor-react/src/EditorShell/index.tsx) · [面板轨道](../../../../packages/lxm-editor-react/src/EditorShell/workspace/EditorHistoryPanel.tsx) · [宽度分档](../../../../packages/lxm-editor-react/src/EditorShell/workspace/use-editor-host-width.ts) · [浮层协调](../../../../packages/lxm-editor-react/src/EditorShell/workspace/use-workspace-overlays.ts)
- **谱面适应宽度。** 面板展开后按中央列宽度缩放标准纸张，最高 125%。收起后恢复默认倍率。用户主动选定的倍率持续到换谱或重新选择「适应宽度」。打印、导出和曲谱数据不随视图缩放变化。 [谱面视图](../../../../packages/lxm-editor-react/src/EditorShell/score/use-score-view.ts)
- **回复排版。** 服务提供结构化进度与结果，共享面板用 React 渲染原型中的段落、强调、行内代码和谱页列表。文件名、曲名和服务返回的错误原因均作为纯文本插入。 [事件类型](../../../../apps/server/src/image-to-lxmscore/types.ts)

### 桌面端接入边界

**本次仅官网启用。** Windows 和 macOS 共用 [Electron 工作台](../../../../apps/desktop/src/renderer/main.tsx) 和 [打包配置](../../../../apps/desktop/electron-builder.yml)。两端可复用同一套面板、批次和一次 Electron 适配。现有桌面应用保留离线行为。

| 环节         | 后续接入桌面时需要的工作                                                                                                                                                                                                                                                                                                                      |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 界面与状态   | 共享组件已就绪。完成下列适配后，渲染进程为 `LxmEditor` 传入稳定的 `scoreRecognition={desktopRecognition}` 即可显示入口。                                                                                                                                                                                                                      |
| 在线识谱     | 安装包从 `app://editor/` 加载，页面只访问本地资源。桌面可通过预加载桥接，由主进程向官网识谱服务提交、转发进度、取消和取件。仅在用户明确提交时上传所选图片，断网时保留本机写谱和谱库能力。 [页面加载与联网限制](../../../../apps/desktop/src/electron/renderer-protocol.cts) · [预加载桥接](../../../../apps/desktop/src/electron/preload.cts) |
| 导出副本     | 桌面禁用浏览器下载。`.lxm` 可复用 `exportScore`，ZIP 可复用 `writeOutput`，由系统保存对话框选择位置。导出识谱成品不改变当前谱的保存状态。 [宿主文件接口](../../../../packages/lxm-editor-react/src/editor-host.ts)                                                                                                                            |
| 在编辑器打开 | 当前原生导入从文件选择器取得预览文件。需补充从识谱字节创建候选谱的入口。建议沿用本机导入规则，确认换谱并通过旧谱保护之后，才登记独立谱库条目并绑定新谱。取消、登记失败或预览失效都保留原会话。 [桌面导入与登记](../../../../apps/desktop/src/electron/editor-host.cts) · [谱库基线](../../design-baseline/desktop-library.md)                 |

当前 `openRecognizedScore` 遇到原生文件宿主时会提前返回。后续适配必须接通候选登记，防止未保存的结果被当成已入库文件。桌面类型检查和构建已通过，未打包或实机测试安装包。

## 批次与请求

1. **选图。** 每行保存稳定 ID、`File`、缩略图和本页状态，显示页号由当前数组顺序计算。选择和替换时先查页数、字节数和能在浏览器识别的常见图片类型。完整解码、动画检测及 2500 万像素上限以服务端为准。使用浏览器提供的 `File` 原图，替换、删除、清空或离开工作台时释放对应对象 URL。 [上传校验](../../../../apps/server/src/image-to-lxmscore/upload.ts) · [接口限制](../../../../apps/server/src/image-to-lxmscore/constants.ts)
2. **提交。** 冻结本次 `pageNumber → 行 ID` 快照，按显示顺序将文件重复追加到 `FormData` 的 `images` 字段。`fetch` 向同源 `POST /api/score-recognition` 发送 `Accept: text/event-stream`，由浏览器生成 multipart 边界。请求体上限 52 MiB，单服务实例最多两批。当前批忙碌时锁定提交、排序和替换。上传校验期间显示「正在上传并检查图片」，首个页事件到达后切换到识别状态。服务在上传校验完成后计 300 秒，覆盖识别、合谱和保存。 [路由](../../../../apps/server/src/image-to-lxmscore/routes.ts) · [逐页识别与合谱](../../../../apps/server/src/image-to-lxmscore/recognize.ts)
3. **读流。** 先检查 HTTP 状态和 `Content-Type`。流开始前的非 2xx 优先读取 JSON `error`，代理返回 HTML 或空体时按 HTTP 状态给出简短提示。成功响应使用流式 UTF-8 解码和 SSE 事件边界，处理跨块字符、CRLF、多行 `data:` 和注释行。校验已知事件的数据结构、提交快照内的页号及终态 `pageCount`。只有有效的 `completed` 才启用成果操作。`failed` 始终使整批失败，缺终态的 EOF 或畸形事件进入连接或响应异常。常规 JSON 成功响应供命令行联调用。 [事件结构](../../../../apps/server/src/image-to-lxmscore/types.ts) · [SSE 路由](../../../../apps/server/src/image-to-lxmscore/routes.ts)
4. **取消与重试。** 处理中点击「取消转换」通过 `AbortController` 终止当前请求，保留原图和顺序。切到历史或折叠面板时继续读流，卸载工作台时终止请求。批次逐次核对 `AbortSignal`，忽略已取消或已经结束的请求推送的迟到事件。用户可主动重提。服务检测到断连后释放名额并尝试取消上游。 [取消与释放逻辑](../../../../apps/server/src/image-to-lxmscore/routes.ts)

每次提交时将各行重置为「等待中」。整批失败后停止进行中的提示，已知坏页保留原因，尚未处理的页显示「未识别」。对标记为坏页的文件，替换通过本地检查或移除后即可解除该页的重提限制。技术故障直接提供重试按钮，由下一次提交刷新所有页的进度。

### 错误与恢复动作

| 来源                                                                                           | 恢复动作                                                                                                                                                                                                              |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HTTP `400` / `413` / `415`                                                                     | 页数超限或缺图提示补齐 1–5 张。`IMAGE_TOO_LARGE`、`UNSUPPORTED_IMAGE_TYPE`、`ANIMATED_IMAGE`、`INVALID_IMAGE` 等可定位到已提交页的错误标在对应行。HTTP `413` 代理空体提示上传超过服务限制。请求格式异常提供重新提交。 |
| `UNRECOGNIZABLE_PAGES` 或带可修复页信息的 `INVALID_SCORE`                                      | 将 `error.pages` 合入已收到的页事件，保留有效异常标签和文字原因。`NOT_TAB`、`UNREADABLE_TAB` 及可定位的 `INVALID_SCORE` 提供换图或移除。没有页号的合谱错误提示检查是否为同曲连续谱页，并允许重新选图或重试。          |
| `SERVER_BUSY`、`SERVER_STOPPING`、`MODEL_UNAVAILABLE`、`RECOGNITION_TIMEOUT`、`INTERNAL_ERROR` | 保留图片，按原因显示「服务繁忙」「识谱服务暂不可用」「整批识谱超时」或通用失败提示。`MODEL_UNAVAILABLE` 即使带页号也提示重试整批。若此前已有确定的坏页，可继续处理这些页。                                            |
| 网络中断、代理 `502` / `504`、SSE 缺终态或事件格式错误                                         | 提示当前批次未收到完整结果，保留已选图片供用户重试。                                                                                                                                                                  |
| 取件 `410` 或预期取件路径返回 `404`                                                            | 当前产物不可取用。保留页序并提示重新提交。取件遇到网络故障或服务错误时可在有效期内重试 GET。                                                                                                                          |

## 下载、预览与换谱

- **统一取件。** 完成状态保存 `fileName`、`downloadUrl`、`expiresAt`、`pageCount`。按本地时钟定时过期，取件前后都复核时间。官网仅接受预期同源路径，禁用缓存和重定向。行下载用 Blob 保存 `.lxm`，共享包使用 `fflate` 将原始字节写入唯一的 ZIP 条目。取件期间锁定其他成果操作。过期或新任务使旧回调失效。链接和原图仅在当前工作台内存保存，含取件凭证的地址避免出现在日志与埋点中。 [取件与有效期](../../../../apps/server/src/image-to-lxmscore/artifacts.ts) · [共享包依赖](../../../../packages/lxm-editor-react/package.json)
- **统一导入预览。** 扩展现有 `ScoreImportModal` 与 `ScoreFilePanels`，为共享工作台增加从异步文件读取函数打开预览的入口。点击「添加到编辑器」时记录 `captureEditorVersion`，读取字节并复用 Core `decodeScoreFile`。展示真实标题、音轨、小节数、调号、拍号、速度、格式版本及当前谱名，默认聚焦「取消」。读取失败或文件校验失败提示用户，当前谱继续可编辑。取件时有效并已成功解码的候选谱可在当前预览中继续确认，服务器链接到期停止后续取件。 [既有预览](../../../../packages/lxm-editor-react/src/EditorShell/output/ScoreImportModal.tsx) · [文件面板](../../../../packages/lxm-editor-react/src/EditorShell/output/ScoreFilePanels.tsx) · [Core 文件校验](../../../../packages/lxm-editor/src/score-file.ts)
- **统一换谱保护。** 「确认打开」复用 `requestReplacement` 的预览版本核对和旧谱保护。预览或确认期间当前谱版本发生变化时，请求重新打开预览。先处理未应用草稿，再处理待导出改动。取消换谱时保留当前会话及其编辑历史。成功打开后重建编辑区，焦点到新谱标题。 [换谱保护](../../../../packages/lxm-editor-react/src/EditorShell/output/use-score-file-flow.ts) · [会话版本检查](../../../../packages/lxm-editor-react/src/EditorShell/session/editor-session-version.ts)

**识谱结果的导出保护。** 从识谱面板打开的曲谱可能没有本地副本，按新谱建立「待导出」状态。普通本地导入保持 `imported`。面板下载、成品过期、新任务、放弃本批均不改变编辑器保存状态。即使没有编辑，换谱或站内离开前也要提供「继续编辑」「不导出并继续」和「导出 .lxm」。刷新和关页只支持浏览器的 `beforeunload` 提示。

现有官网文件流程在发起下载时记录导出基线。识谱结果首次导出需要延后这一动作，记录下载时的文档和会话版本，用户明确确认已下载后再核对快照并记录基线。取消或快照已变时继续保护当前谱。换谱后新谱独立进入「待导出」。未来桌面端若已成功入库，可建立已保存基线。 [文件状态判定](../../../../packages/lxm-editor-react/src/stores/editor-store.ts) · [文件状态回归](../../../../apps/website/tests/score-file-flow.test.tsx)

## 联调与部署

1. 开发页使用 `http://localhost:3000` 时默认跨端口直连 `http://localhost:3100`。同源模拟测试使用 `http://127.0.0.1:3000/editor`，无需模型配置。同源模式下 [Next](../../../../apps/website/next.config.ts) 将两个识谱路径代理到 `127.0.0.1:3100`，上限为 52 MiB 和 360 秒。上传和取件始终使用同一个 API 地址。
2. 生产环境沿用官网编辑器发布开关 `LXM_WEBSITE_WEB_EDITOR=1`。仓库中的 [Nginx 识谱代理](../../../../deploy/aliyun-v2/nginx.conf) 已将识谱上传路径的 `proxy_read_timeout` 从 150 秒调至 360 秒，让无心跳的 SSE 有时间返回 [300 秒应用超时](../../../../apps/server/src/image-to-lxmscore/constants.ts)。尚未部署或修改线上服务。发布时按 [部署步骤](../../../../deploy/aliyun-v2/README.md) 核对代理及真实 Krill 新线路。

## 验收清单

| 场景              | 预期表现                                                                                                                                                          |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1440 × 900 工作台 | 左轨顺序正确，识谱展开后独占一列，中央谱面与属性栏可用。切到历史再返回保留进度，Esc 和排序柄按键回焦正确。                                                        |
| 上传边界与页序    | 用 1 页和 5 页成功样本验证。超过 5 页、格式不支持、动画、坏图或超限时看到对应提示。拖动或键盘排序后，上传页序和成品小节顺序一致。                                 |
| 混批失败与换图    | 第 2、4 页各有可读原因，整批暂缓交付。原位替换后显示待重试，完整重传的页数和顺序正确。换入仍不合格的图片，服务重提时再次定位该页。                                |
| 请求与终态        | 覆盖入流前 JSON 错误、SSE `failed`、连接提前结束及跨块 UTF-8。重复提交被拦截，取消后可重试，旧事件无法改变新批次。验证 300 秒整批超时经代理可见。                 |
| 成品下载与过期    | 任两行下载的文件字节相同，ZIP 内仅有一份同名同字节 `.lxm`。有效期内可再次取件。验证 `410`、清理后 `404`、本地到期后重提。                                         |
| 导入保护          | 预览显示真实字段。取消、Esc、预览期间变更当前谱、存在未应用草稿和存在待导出修改各走原有保护。确认打开后谱面、标题、焦点正确，结果仍可下载。新任务仅清空识谱批次。 |
| 真实识谱          | 用一页和同曲五页经官网 HTTPS 完成上传、进度、取件和导入。人工比对小节顺序、品位、时值及跨页衔接，确认产物和原图清理符合 API 约定。                                |

## 本地验收记录

- 首次接入时官网 101 个测试文件共 984 项通过，[服务端识谱](../../../../apps/server/test/score-recognition.test.ts) 8 项通过。公共模块拆分后重新验证了 [HTTP](../../../../apps/website/tests/http.test.ts) 3 项、[SSE](../../../../apps/website/tests/sse.test.ts) 2 项、[同源客户端](../../../../apps/website/tests/score-recognition.test.ts) 40 项、[批次](../../../../apps/website/tests/recognition-batch.test.ts) 16 项和[文件流程](../../../../apps/website/tests/score-file-flow.test.tsx) 22 项。
- 用官网客户端连接本地 Koa、临时数据库及成品库，只替换模型。1 页和 5 页均完成上传、逐页进度、合谱、取件及 Core 解码，品位按页序排列。开发代理另实测上传校验 `415` 与取件 `404`。
- [官网浏览器脚本](../../../../apps/website/tests/recognition.browser.mjs) 用 Chrome 1440 × 900 在本地开发版和生产构建验证布局、缩放、拖动、换图、取消、完整重提、超限与放弃。两行下载一致，ZIP 内唯一文件与样件逐字节一致。确认打开后检查标题焦点、换谱保护、过期重提和首次导出确认。脚本只访问本地页面，拦截上传与取件。运行时设置 `LXM_EDITOR_URL` 为本地 `/editor` 地址，必要时用 `LXM_PLAYWRIGHT_MODULE` 指定 Playwright 入口，再执行 `node apps/website/tests/recognition.browser.mjs`。
- 官网、共享包和桌面端类型检查通过。共享包、桌面端及 `next build --webpack` 构建通过。`pnpm --dir apps/website build` 的前置和弦目录校验仍因仓库已有 JSON 排版差异失败。临时目录重新生成后对比，目录、清单和审核文件的解析内容均一致，未改动和弦资源。

## 上线前验收

- 按新版 002 原型评审异常恢复、处理进度和成品操作，以及识谱结果首次导出时的下载确认。
- 官网发布需确认新 Krill 线路、线上识谱路由和代理时限。实测完成后补入本专题的验收记录。
