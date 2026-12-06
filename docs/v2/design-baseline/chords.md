# 和弦与指法

## 从单拍到谱面

在 TAB 中选一拍，通过工具栏、谱面气泡或侧栏编辑该拍的和弦。气泡与侧栏共用名称和指法草稿，同拍换弦可继续编辑。选用指法后点击「应用」写入谱面，已提交的删除可撤销。[编辑目标](../../../packages/lxm-editor-react/src/EditorShell/chords/editor-chord-target.ts) · [草稿会话](../../../packages/lxm-editor-react/src/EditorShell/chords/chord-edit-session.ts) · [选择与应用回归](../../../apps/website/tests/req032-036-chords.browser.mjs) · [删除回归](../../../apps/website/tests/chord-delete.browser.mjs)

## 常用和弦与自定义指法

「常用和弦」按曲谱调性提供快捷卡，也可打开和弦库，按名称、根音或类型筛选。非标准调弦下，系统指法可作为自定义起点。指板可设置按点、横按、空弦、不弹与指号，并可另存到本地「我的指法」。「完成编辑」将结果带回当前拍的草稿。[推荐入口](../../../packages/lxm-editor-react/src/EditorShell/chords/ChordPresetControls.tsx) · [和弦库测试](../../../apps/website/tests/chord-library.test.tsx) · [指板编辑](../../../packages/lxm-editor-react/src/EditorShell/chords/ChordDiagramEditorModal.tsx) · [指法收藏](../../../packages/lxm-editor-react/src/EditorShell/chords/chord-preferences.ts)

侧栏的「仅名称」「名称与指法」切换全谱显示，保留原指法、当前草稿与历史。图片和打印沿用这一视图设置。旧版推荐标题、目录试弹和辅助技术走查的历史记录见 [v1 和弦基线](../../v1/design-baseline/chords.md)。[全谱显示测试](../../../apps/website/tests/bug033-chord-display.test.tsx) · [显示与输出回归](../../../apps/website/tests/bug031-033.browser.mjs)
