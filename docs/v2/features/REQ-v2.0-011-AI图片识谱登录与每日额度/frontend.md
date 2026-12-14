# REQ-v2.0-011 · AI 图片识谱前端技术方案

[v1 工作台基线](../../../v1/design-baseline/editor.md) · [v2 工作台基线](../../design-baseline/editor.md) · [交互稿](prototype/index.html) · [服务端第三版](server.md) · [专题入口](README.md)

**已完成[本次实现范围](#4-本次实现范围)，待验收。** 每个账号、每个浏览器环境指纹每天各限 30 张，整批成功发布时按实际图片数扣减。下载继续凭有效链接。问号提示支持鼠标悬停、键盘聚焦及 Esc 关闭。用尽时显示「今日可用次数已用完，次日 0 点刷新」。

## 1. 用户操作

沿用 40px 左轨、272px 识谱栏、独立滚动区和固定操作区。标题 16px，正文 13px，辅助说明 12px。白底、深色标题 `#202838`、辅助色 `#536479`、主按钮 `#285eac`，成功 `#126147`、异常 `#8b382a` 均配文字。顶部保留收起入口。普通编辑、导入、试听、导出和桌面离线能力保持原状。

| 场景                             | 第三版交互                                                                                                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 访客                             | 「登录后体验」打开 440px 官网账号弹窗。登录前不挂载选择、替换图片的文件控件。关窗后焦点回入口，成功后原地查额度。                                                              |
| 已登录首次使用                   | 编辑器默认展开侧栏。用户看到环境指纹用途提示，点击「开始 AI 识谱」才读取指纹。从识谱入口登录后直接查额。                                                                       |
| 选图与排序                       | 沿用 1–5 页、拖动或键盘换序。底部显示「今日剩余 18 / 30 张」「本批 3 张，成功后扣 3 张」。说明账号与浏览器分别限额、北京时间零点重置、失败不扣。                               |
| 余量不足                         | 余 2 选 3 时提示「本批需要 3 张，当前还可转换 2 张」，禁用提交。允许移除、调整和刷新额度，保留原图及顺序。可用量包括其他任务的临时占用，显示重置时间，不断言今天一定无法继续。 |
| 转换中                           | 锁定重复提交，保留逐页进度和取消。暂占期间显示「可用张数待更新」。不在本地直接减余额。                                                                                         |
| 确认失败                         | 提示「本批未扣额度」。坏页可原位替换，调整后整批重提。技术失败可用原图重试。保留返回调整和放弃本批操作。                                                                       |
| 断线、代理超时、取消后未收到终态 | 显示「未收到最终结果。若已生成曲谱，本次已计入额度，重新转换成功会再次扣减。」保留原图，提供「刷新额度」和手动重试，不自动上传。刷新只更新余额。                               |
| 转换成功                         | 保留复核提示、逐行下载、ZIP 和添加到编辑器。最后一批已用完额度时仍可操作当前结果。已有下载链接 30 分钟内可重复使用。                                                           |
| 会话失效或环境异常               | 401 提示原地登录。原账号恢复后可继续处理本批图片，明确退出或换号时清空旧批次。无法获取指纹时提示「重新检查」，查额失败提示重试，不能将网络错误显示成剩余 0 张。                |

登录弹窗复用官网焦点管理。Esc 只关闭顶层弹窗。输入时阻止编辑器快捷键干扰。提示采用 `role=status` 或 `aria-live=polite`。保留 [009 的换谱与导出保护](<../REQ-v2.0-009-Agent 能力图片转为 LXM 实现/README.md>)。

## 2. 状态归属

1. **官网负责登录和指纹。** [EditorWorkspace](../../../../apps/website/app/editor/editor-workspace.tsx) 与顶栏 [AccountControls](../../../../apps/website/components/marketing/account/account-entry.tsx) 共用[账号会话](../../../../apps/website/components/marketing/account/use-account-session.ts)与[登录弹窗](../../../../apps/website/components/marketing/account/auth-dialog.tsx)。登录依据是服务端响应，恢复提示仅决定是否调用 `/api/auth/me`。跨标签身份变更和往返缓存恢复时暂停入口，重新确认身份，丢弃上一账号的响应。
2. **指纹按需读取。** 官网本地打包 `@fingerprintjs/fingerprintjs`，用户主动使用识谱后才动态导入。调用 `load({monitoring:false})`，只取 `visitorId`，仅在会话内复用。禁止写本地存储、日志或分析事件。用途说明包含共用浏览器可能共享额度。指纹故障阻止新提交，不影响已签发的下载链接。
3. **共享编辑器管理批次。** [会话](../../../../packages/lxm-editor-react/src/EditorShell/session/EditorSession.tsx)按[宿主对象](../../../../apps/website/lib/score-recognition/workspace.ts)引用管理批次，同一账号保持引用稳定。按[批次](../../../../packages/lxm-editor-react/src/EditorShell/recognition/batch.ts)与[面板](../../../../packages/lxm-editor-react/src/EditorShell/recognition/recognition-panel.tsx)现有机制处理换图、排序、取消和清理。登录或额度刷新不重建编辑器。明确退出、换号、离开时中断旧请求并释放旧对象 URL，保留编辑中的曲谱和历史。

## 3. 接口

[官网识谱客户端](../../../../apps/website/lib/score-recognition/api.ts)复用 [request](../../../../apps/website/lib/http/client.ts) 的凭据、地址限制与取消信号。沿用 [protocol](../../../../apps/website/lib/score-recognition/protocol.ts) 的逐字段校验、页号范围、取件路径检查和可选 `reviews`。只有查额和上传带 `X-Recognition-Fingerprint`。

- `GET /api/score-recognition/quota` 无查询参数。读取 `{limit, remaining, resetAt}`。首次启用、提交结束、429、断线恢复、跨日和手动刷新时查额，合并同一会话的并发查询。选图、排序、删除时直接比较当前张数与 `remaining`，无需按张数另发请求。
- `POST /api/score-recognition` 保留原 `FormData`、多个 `images` 和 SSE。401 恢复登录，400 `FINGERPRINT_REQUIRED` 重新检查，429 `QUOTA_INSUFFICIENT` 保留图片并刷新额度。无客户端任务编号，不查询任务状态。
- `GET /api/score-recognition/files/:file` 保持现状，免登录、免指纹。取件网络失败优先重试下载，404、410 按原过期流程提示用户。重新生成曲谱是一次新的上传。

## 4. 本次实现范围

| 位置                                                                                                                                                                                                                                                                            | 本次改动                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 官网 [工作台](../../../../apps/website/app/editor/editor-workspace.tsx)、[账号入口](../../../../apps/website/components/marketing/account/account-entry.tsx)和[会话](../../../../apps/website/components/marketing/account/use-account-session.ts)                              | 顶栏与识谱栏共用账号状态和登录弹窗。识谱入口登录成功后原地查额，取消返回入口。换号时丢弃旧响应并清理旧批次。                           |
| [官网依赖](../../../../apps/website/package.json)、`pnpm-lock.yaml`、新增 `apps/website/lib/score-recognition/fingerprint.ts`                                                                                                                                                   | 仅官网引入 FingerprintJS，按需加载。指纹保留在内存中，失败允许重试。共享编辑器与桌面端不引入依赖。                                     |
| 官网识谱 [api.ts](../../../../apps/website/lib/score-recognition/api.ts)、[protocol.ts](../../../../apps/website/lib/score-recognition/protocol.ts)、[types.ts](../../../../apps/website/lib/score-recognition/types.ts)                                                        | 新增查额并校验响应，原上传带指纹头。区分登录失效、指纹不可用、额度不足、转换明确失败和未收到终态。沿用现有下载与 SSE 解析。            |
| 共享编辑器 [宿主接口](../../../../packages/lxm-editor-react/src/score-recognition.ts)、[EditorSession](../../../../packages/lxm-editor-react/src/EditorShell/session/EditorSession.tsx)、[batch.ts](../../../../packages/lxm-editor-react/src/EditorShell/recognition/batch.ts) | 通过可选接口接收登录状态、可用张数及操作回调。提交前检查本批张数，提交中防重复点击，失败或断线后保留原图和顺序。未接入的宿主行为不变。 |
| [识谱面板](../../../../packages/lxm-editor-react/src/EditorShell/recognition/recognition-panel.tsx)与[样式](../../../../packages/lxm-editor-react/src/EditorShell/recognition/recognition.module.scss)                                                                          | 沿用已通过的布局。访客先登录，按张显示余额与本批用量，余量不足禁用提交。断线后提供刷新额度和手动重试。已生成结果仍可下载。             |

复用现有账号表单、公共 HTTP 客户端和成品处理流程。不重设计顶栏或编辑器，不新增任务列表、查询结果入口、自动重传或图片内容去重。原型保留评审版本，实施验收以本方案和[服务端接口](server.md#2-接口和鉴权)为准。

## 5. 验收清单

以下均为实施后要补充或回归的测试。原型的 [Chrome 检查脚本](prototype/review.browser.mjs)仅验证原版布局与流程。

| 定向测试                                                                                                                                          | 通过条件                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| [账号联调](../../../../apps/website/tests/auth-integration.browser.mjs)、[识谱浏览器测试](../../../../apps/website/tests/recognition.browser.mjs) | 访客不能选图、换图。普通写谱不请求指纹。登录后原地查额，取消登录不改变曲谱。旧会话迁移和跨标签换号后余额不串号。验证 Next 同源和本地跨端口调用。 |
| [识谱协议](../../../../apps/website/tests/score-recognition.test.ts)                                                                              | 查额不带查询参数，只有查额与上传带指纹。正确处理 401、400、429、跨日刷新和网络异常，查询失败不显示为余额耗尽。                                   |
| [批次](../../../../apps/website/tests/recognition-batch.test.ts)、[面板](../../../../apps/website/tests/recognition-panel.test.tsx)               | 剩 2 张选 3 张不提交，移除 1 张后可提交。5 张中 1 张失败可原位替换并整批重试。重复点击只发一次，断线不自动重传，也不宣称未扣额。                 |
| [识谱浏览器测试](../../../../apps/website/tests/recognition.browser.mjs)、[曲谱文件流程](../../../../apps/website/tests/score-file-flow.test.tsx) | 在 1440px 及以上视口验证剩余额度、提示和操作区。用完最后一张仍可下载、打包或打开成品。匿名持链下载有效，保留换谱确认与导出保护。                 |
