# 编辑工作台与谱面交互

## 工作台与会话

首页的[官网账号入口（REQ-v2.0-008）](../features/REQ-v2.0-008-登录注册、密码修改功能界面设计与实现/README.md#官网验收)不影响写谱权限。匿名用户也可进入已开放的编辑器，编辑会话与账号登录会话相互独立。

Web 写谱开放时，用户可从首页新建、导入或直接进入 `/editor`。桌面用户从[本机谱库](desktop-library.md)进入同一工作台。点选谱面会定位到小节、拍、弦或文字，工具栏与右侧面板据此提供操作。提交编辑后，会话生成新快照并刷新谱面。撤销与重做沿已提交的历史移动。换谱或离开时，先处理未应用草稿，再检查文件保存状态。[工作台模块](../../../packages/lxm-editor-react/src/EditorShell/README.md) · [会话接口](../../../packages/lxm-editor-react/src/editor-session.ts) · [离开与换谱](../../../packages/lxm-editor-react/src/EditorShell/output/use-score-file-flow.ts)

## TAB、节奏与技巧

单击弦格可输入品位，拖动或按 Shift 可扩展选区。对所选范围套用节奏型时可先预览，再应用到当前谱层。工具栏提供击弦、勾弦和滑音，扫弦与琶音可按弦设置演奏范围。[选区回归](../../../apps/website/tests/req018-range.browser.mjs) · [节奏型测试](../../../apps/website/tests/editor-rhythm-pattern.test.ts) · [技巧工具栏](../../../packages/lxm-editor-react/src/EditorShell/tools/TechniqueToolbar.tsx) · [琶音端点测试](../../../packages/lxm-editor/tests/core/req103-arpeggio-endpoint.test.ts)

## 简谱与歌词

段落侧栏与谱面气泡按所选位置编辑简谱和歌词。简谱可单项或连续录入，并按输入时值替换。歌词连续输入按空格和换行分词，跳过休止位置，应用后按跳转设置定位。各谱层的快捷键与旧版评审记录见 [v1 工作台基线](../../v1/design-baseline/editor.md)。[音乐文字侧栏](../../../packages/lxm-editor-react/src/EditorShell/music-text/MusicTextSidebar.tsx) · [简谱覆盖测试](../../../packages/lxm-editor/tests/core/numbered-sequence-overwrite.test.ts) · [歌词测试](../../../apps/website/tests/lyric-sequence.test.ts)

## 网站示例

《理想》的宣传预览有独立开关。Web 会话初始化和放弃编辑后的重置均直接加载《理想》，按生产环境切换默认样谱的代码仍是注释。调整公开样谱时需同时核对宣传入口和编辑会话。[预览开关](../../../apps/website/lib/site/release.ts) · [网站会话](../../../apps/website/app/website-editor-session.ts)
