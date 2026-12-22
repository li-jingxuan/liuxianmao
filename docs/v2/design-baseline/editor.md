# 编辑工作台与谱面交互

## 工作台与会话

Web 编辑器在「导出」右侧复用[官网账号入口（REQ-v2.0-008）](../features/REQ-v2.0-008-登录注册、密码修改功能界面设计与实现/README.md#官网验收)。未登录时可直接写谱。登录后显示用户名或脱敏联系方式，点开可管理账号。编辑会话独立于登录状态，切换身份不重置曲谱和撤销历史。桌面版沿用离线工作台。[BUG-105 交互稿与验收](../features/BUG-105-编辑器显示登录信息/README.md)

Web 写谱开放时，用户可从首页新建、导入或直接进入 `/editor`。桌面用户从[本机谱库](desktop-library.md)进入同一工作台。点选谱面会定位到小节、拍、弦或文字，工具栏与右侧面板据此提供操作。提交编辑后，会话生成新快照并刷新谱面。撤销与重做沿已提交的历史移动。换谱或离开时，先处理未应用草稿，再检查文件保存状态。[工作台模块](../../../packages/lxm-editor-react/src/EditorShell/README.md) · [会话接口](../../../packages/lxm-editor-react/src/editor-session.ts) · [离开与换谱](../../../packages/lxm-editor-react/src/EditorShell/output/use-score-file-flow.ts)

## AI 图片识谱

Web 编辑器左轨的「AI」与「历史」共用 272px 侧栏。切换面板保留已选谱页和识谱进度。成功后先展示曲名、添加到编辑器、下载整谱与下载压缩包。原图默认收起，逐行下载同一份整谱。「建议复核」保留原始条数，同一页和小节中连续拍位的相同提示合并展示。[BUG-112 / BUG-113 验收路径](../features/BUG-112-113-AI图片识谱/README.md)

官网用户登录后才可选图和换图。点击「开始 AI 识谱」或从识谱入口完成登录后，官网读取浏览器指纹并查询额度。账号与浏览器每天各限 30 张，显示较小的余量，按北京时间零点刷新。每批 1–5 张，整谱发布成功才按张扣减。持有效链接可在 30 分钟内免登录下载，不另扣额度。[REQ-v2.0-011 验收路径](../features/REQ-v2.0-011-AI图片识谱登录与每日额度/README.md)

图片识谱新谱的编谱默认为「六线猫 AI」，后续可编辑。成品保留可确认的和弦指法、配套简谱、歌词和演奏技巧。推导图与局部不确定项标注复核位置。整页明确漏层且无法补回时不交付、不扣额，可直接用原图重试。每批最多一次内部复核，不额外扣额。[BUG-114 验收路径](../features/BUG-114-AI图片识谱完整性/acceptance.md#人工验收路径)

从额度预占起，排队、识别、合谱、复核和发布共用 60 分钟。单个服务进程内首轮和复核共用 30 个模型并发名额，内存 FIFO 排队，界面只展示识谱进度。SSE 开流即发心跳，随后每 15 秒一次。意外断流或连续 60 秒未收到数据时提示结果未确认，当前页面保留原图和顺序，由用户决定是否重试。

转换中点击「取消转换」或站内离开须二次确认。选择「继续转换」或「留下」保留连接。切换侧栏或浏览器标签页不会中断转换。刷新和关页使用浏览器原生离开提示，同一文档内跨路径的后退、前进保护依赖 Navigation API。[REQ-v2.0-012 本地验证与验收路径](../features/REQ-v2.0-012-AI图片识谱持久化任务队列与并发控制/acceptance.md)

## TAB、节奏与技巧

单击弦格可输入品位，拖动或按 Shift 可扩展选区。对所选范围套用节奏型时可先预览，再应用到当前谱层。工具栏提供击弦、勾弦和滑音，扫弦与琶音可按弦设置演奏范围。[选区回归](../../../apps/website/tests/req018-range.browser.mjs) · [节奏型测试](../../../apps/website/tests/editor-rhythm-pattern.test.ts) · [技巧工具栏](../../../packages/lxm-editor-react/src/EditorShell/tools/TechniqueToolbar.tsx) · [琶音端点测试](../../../packages/lxm-editor/tests/core/req103-arpeggio-endpoint.test.ts)

## 简谱与歌词

段落侧栏与谱面气泡按所选位置编辑简谱和歌词。简谱可单项或连续录入，并按输入时值替换。歌词连续输入按空格和换行分词，跳过休止位置，应用后按跳转设置定位。各谱层的快捷键与旧版评审记录见 [v1 工作台基线](../../v1/design-baseline/editor.md)。[音乐文字侧栏](../../../packages/lxm-editor-react/src/EditorShell/music-text/MusicTextSidebar.tsx) · [简谱覆盖测试](../../../packages/lxm-editor/tests/core/numbered-sequence-overwrite.test.ts) · [歌词测试](../../../apps/website/tests/lyric-sequence.test.ts)

## 网站示例

《理想》的宣传预览有独立开关。Web 会话初始化和放弃编辑后的重置均直接加载《理想》，按生产环境切换默认样谱的代码仍是注释。调整公开样谱时需同时核对宣传入口和编辑会话。[预览开关](../../../apps/website/lib/site/release.ts) · [网站会话](../../../apps/website/app/website-editor-session.ts)
