# 桌面谱库与离线编辑

## 从谱库进入工作台

Electron 启动后显示本机谱库。新建曲谱时复用共享表单，确认后将同一会话交给编辑器，保留调性、拍号和调弦。用户也可打开已有条目或导入 `.lxm`。导入经过预览与确认后登记曲谱摘要，包括曲名、编配、调性、拍号和小节数。[谱库界面](../../../apps/desktop/src/renderer/LibraryScreen.tsx) · [条目与摘要字段](../../../apps/desktop/src/electron/library-types.cts)

## 库内保存与外部文件

本机谱库以 IndexedDB 保存索引和库内曲谱。索引还支持引用外部 `.lxm` 路径。用户可修改库内显示名，或从谱库移除条目。库内保存和向外部导出副本是两个操作，导出副本后可继续编辑原库内曲谱。[本地存储](../../../apps/desktop/src/electron/library-storage.cts) · [索引](../../../apps/desktop/src/electron/library-index.cts) · [库内曲谱与外部文件回归](../../../apps/desktop/tests/library.browser.mjs)

工作台通过桌面宿主打开、保存、导出、打印或处理窗口关闭。「返回谱库」结束当前编辑会话。保存时从同一份待写入快照提取摘要，索引登记失败会显示「重试登记」，成功后刷新谱库。[桌面工作台](../../../apps/desktop/src/renderer/main.tsx) · [原生桥接](../../../apps/desktop/src/electron/preload.cts) · [工作台回归](../../../apps/desktop/tests/workspace.browser.mjs)
