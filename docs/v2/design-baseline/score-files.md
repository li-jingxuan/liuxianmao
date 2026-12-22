# 曲谱文件、成品与试听

## 新建与导入

首页与工作台可新建曲谱，也可选择 `.lxm` 导入。导入入口读取 UTF-8 JSON，按 `lxm-tab-score` 标识和 schema 版本解析。当前格式为 v8，支持从 v4–v7 升级。文件读写共用 10 MiB、1,000 小节、20,000 拍等规模限制，调弦按六弦吉他校验。通过结构、语义与排版检查后展示预览，确认后切换会话。桌面还会[登记到本机谱库](desktop-library.md)。[文件编解码与预算](../../../packages/lxm-editor-react/src/EditorShell/output/score-file.ts) · [版本与格式](../../../packages/lxm-editor/src/core/constants.ts) · [升级与校验](../../../packages/lxm-editor/src/core/document/loader.ts) · [结构定义](../../../packages/lxm-editor/src/core/document/schema.ts)

## 保存与成品输出

Web 导出 `.lxm` 后更新文件保存基线。换谱或离开时，未应用草稿优先提示，仍有待导出的曲谱修改时再提示保存。桌面通过宿主保存库内曲谱或绑定的文件。[文件流程](../../../packages/lxm-editor-react/src/EditorShell/output/use-score-file-flow.ts) · [宿主契约](../../../packages/lxm-editor-react/src/editor-host.ts)

官网离开编辑器时，若 AI 图片识谱正在转换且曲谱待导出，原导出确认框同时说明离开会中断转换。仅转换需要保护时提供「留下」和「确认离开」，默认焦点在「留下」。在当前工作区换谱不会中断转换。[REQ-v2.0-012 离开确认](../features/REQ-v2.0-012-AI图片识谱持久化任务队列与并发控制/technical-design.md#sse-与页面行为)

图片和打印均使用已提交的乐谱、A4 分页与已应用的全谱水印。用户可下载单页 PNG 或多页 ZIP，通过打印界面可另存 PDF。生成成品后乐谱的待保存状态仍然有效。水印试排与历史成品规格见 [v1 文件基线](../../v1/design-baseline/score-files.md#a4-图片和打印)。[输出模块](../../../packages/lxm-editor-react/src/EditorShell/output/) · [成品数据测试](../../../apps/website/tests/score-presentation.test.ts)

## 试听与跟拍

耳机按钮进入试听，从谱首或选中的 TAB 小节起播。Core 根据速度、反复房子和跳转记号展开演奏顺序，保留每次经过的小节与拍的标识。React 播放器据此调度 Web Audio，同步显示播放位置。试听期间谱面只读，节拍器也可独立使用。[播放计划](../../../packages/lxm-editor/src/core/playback/plan.ts) · [试听与节拍器](../../../packages/lxm-editor-react/src/EditorShell/playback/) · [反复房子测试](../../../packages/lxm-editor/tests/core/req106-repeat-endings.test.ts)

单小节重复保留内容快照。源小节修改后，失去等价关系的目标可展开为普通小节，保留原演奏内容。[重复小节实现](../../../packages/lxm-editor/src/core/document/measure-repeat.ts) · [快照回归](../../../packages/lxm-editor/tests/core/req108-measure-repeat.test.ts)
