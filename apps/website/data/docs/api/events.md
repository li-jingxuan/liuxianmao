## 接入示例 {#example}

将 `useDraft.tsx` 放在 [React 快速接入](/docs/api/react) 的 `App.tsx` 旁。在 `App.tsx` 中添加 `import { useDraft } from "./useDraft"`，在 `App` 函数内创建会话的 `useState` 之后调用 `useDraft(session)`。

导入 [理想.lxm](/docs/ideal.lxm)，修改一拍并提交，刷新页面后检查修改是否保留。示例用 `localStorage` 保存当前站点最近一次提交的曲谱。

```tsx useDraft.tsx
import { useEffect } from "react";
import type { EditorSession } from "@liuxianmao/lxm-editor-react";

export function useDraft(session: EditorSession) {
  useEffect(() => {
    const key = "lxm:last-score";
    try {
      const saved = localStorage.getItem(key);
      if (saved && !session.getDocument()) {
        const result = session.replaceDocument(saved);
        if (!result.ok) console.error(result.errors);
      }
    } catch (error) {
      console.error("读取失败", error);
    }
    return session.on("change", ({ document }) => {
      try {
        localStorage.setItem(key, JSON.stringify(document));
      } catch (error) {
        console.error("保存失败", error);
      }
    });
  }, [session]);
}
```

### session.getDocument() {#get-document}

读取最近一次提交的快照，空会话返回 `null`。示例只在会话为空时恢复本地曲谱，避免覆盖初始文档。未提交的界面草稿和撤销历史都不会写入快照。请将文档、事件和命令结果视为只读数据。

### session.on('change', listener) {#change}

事件包含当前快照 `document`、变更原因 `reason` 和影响列表 `effects`。仅改变选区不会触发 `change`，执行成功但内容未变的命令也不会触发。

- `command` 表示命令实际修改了曲谱，事件还包含对应的 `command`。
- `undo` 和 `redo` 表示会话已撤销或重做一次编辑。
- `replace` 表示换谱成功，包括内置的新建和导入操作。

示例将取消订阅函数作为 `useEffect` 的清理函数返回。多个工作区或标签页使用同一个存储键会相互覆盖，需要分别保存时请按曲谱或工作区分配键名。

### session.on('error', listener) {#error}

在监听器中读取 `message`。两类订阅都返回取消订阅函数。要接收初始文档的校验错误，请在创建会话时传入 `onError`。

浏览器可能禁止访问本地存储，也可能因配额不足而无法保存。示例在 `try` 和 `catch` 中处理这些读写错误。实际应用应向用户提示失败，并提供导出 `.lxm` 文件的入口。
