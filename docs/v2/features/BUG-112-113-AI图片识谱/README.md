# BUG-112 / BUG-113 · AI 图片识谱侧栏

[v1 工作台基线](../../v1/design-baseline/editor.md#工作台与会话) · [v2 识谱基线](../../design-baseline/editor.md#ai-图片识谱) · [整谱取件和换谱保护](<../REQ-v2.0-009-Agent 能力图片转为 LXM 实现/README.md>) · [登录与额度](../REQ-v2.0-011-AI图片识谱登录与每日额度/README.md)

**Web 编辑器已实现。** 从官网 `/editor` 左轨打开「AI 图片识谱」或「操作历史」。[识谱面板](../../../../packages/lxm-editor-react/src/EditorShell/recognition/recognition-panel.tsx)与[操作历史](../../../../packages/lxm-editor-react/src/EditorShell/workspace/EditorHistoryPanel.tsx)共用左侧空间，未接入识谱的桌面工作台保留原入口。

离线交互稿可直接查看 [首次进入](prototype/index.html#guest)、[识谱成功](prototype/index.html#result) 或 [展开复核](prototype/index.html#review)。底栏可切换 10 个场景。工具栏、谱面和属性区取自本地 `/editor`，仅作背景。登录、查额、识别、预览和下载均为模拟，不会读取个人文件、采集指纹或替换当前谱。

## [BUG-112](https://pcnhehlhivqu.feishu.cn/wiki/UEivw1G7Liuaqnk20d1cqCoxnHb?sheet=0d8c47&range=A113:K113) · 突出 AI 图片识谱

首屏标题选用 B「图片转曲谱 / 交给 AI 就好」。说明用「上传同一首歌的 1–5 张六线谱图片，生成的曲谱可以直接编辑或下载。」选图时再解释连续谱页和排序。

保留 40px 左轨和 272px 侧栏。收起时星标和 AI 字样仍可见。展开后用扫描线分隔原图与可编辑的品位。登录后进入选图，选图后让出插图空间，优先展示谱页顺序和提交按钮。识谱中按实际已识别页数显示进度，后页可以先完成，列表顺序保持不变。

第二版将「AI」和「历史」统一为 34 × 44px 的入口，图标在上，标签在下，选中时使用浅蓝底与左侧短线。首屏插图底色渐淡至白色。可切换到[操作历史](prototype/index.html#history)查看本次编辑的时间线，试用撤销、重做和撤回到某一步。切回识谱后保留谱页顺序与进度。历史记录使用示例数据，操作仅改变原型中的时间线。

访客登录或已登录用户主动开始后才查额。继续沿用每批 1–5 张、整谱成功后按张扣减、每日 30 张的规则。保留独立滚动、固定操作区、键盘排序、原位换图与收起后保留批次。正式实现沿用现有异常处理，未收到最终结果时不得承诺未扣额度或自动重试。

## [BUG-113](https://pcnhehlhivqu.feishu.cn/wiki/UEivw1G7Liuaqnk20d1cqCoxnHb?sheet=0d8c47&range=A114:K114) · 简化成功页

- 顶部只显示曲名和「2 页已合成整谱」。删除成功页的上传说明、格式限制、逐页成功标记和重复的扣量提示。
- 主操作「添加到编辑器」先进入现有预览。保留换谱确认、草稿保护和新谱待导出状态。「下载整谱」保存 `.lxm`，「下载压缩包」内含一份整谱。链接有效期 30 分钟。
- 「建议复核」不影响打开或下载。无提示时隐藏，1–2 项默认展开，更多默认收起。原图和逐行下载收在「原图」下，每行明确标明「下载整谱」。底部留余量、本次用量与「新转换任务」。
- 复核位置按原图页码和整谱小节号展示。仅当页码、小节、处理信息完全相同且拍位连续时合并展示，计数仍按原始条目计算。示例将 5 项显示为 3 组。不同弦、品位或原因分开显示，缺拍位时省略拍号，未知文案保留原文。

## 编辑器验收路径

1. 在 `/editor` 检查首屏标题和插图渐变，收起后通过左轨重开。选图后调整顺序，提交期间切换历史再回来，检查进度和顺序。编辑谱面后在历史里试用撤销、重做和撤回到此步。
2. 在[成功页](../../../../packages/lxm-editor-react/src/EditorShell/recognition/RecognitionOutcome.tsx)查看曲名、完成状态和下载入口。展开原图，确认每行都下载同一份整谱。存在复核提示时按页、小节和拍位核对原图。示例和真实结果都不承诺所有问题已修复。
3. 点击「添加到编辑器」查看预览，取消时保留当前谱。确认换谱后原图恢复收起，有效期内仍可展开下载。过期后检查保留的原图和顺序，重提成功将再次计入额度。

[浏览器回归](../../../../apps/website/tests/recognition.browser.mjs)在本地官网模拟账号和识谱接口，可设置 `LXM_EDITOR_URL` 指向本机 `/editor`。[联调脚本](../../../../apps/website/tests/auth-integration.browser.mjs)用 `--dev-proxy --recognition` 检查登录、真实进度流、计量与下载，使用临时数据库和替代模型。

## 离线交互稿验证

在 1440×768、1440×900、1680×1050 检查 10 个场景。进入「排序」后用 ↑ ↓ 调整页序，收起并重开侧栏，提交后查看整谱和复核列表。再从「异常页」换图，从「额度不足」移除一页，检查按钮状态。底栏直达的「识谱中」停留在示例进度，手动提交会自动演示到完成。

用 Chrome 和 Playwright 运行 [原型检查](prototype/review.browser.mjs)。在本目录执行 `node prototype/review.browser.mjs`，可用 `LXM_PLAYWRIGHT_MODULE` 指定本机 `playwright/index.mjs` 的绝对路径，可选首个参数为截图目录。
