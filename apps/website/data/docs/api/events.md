## 接入示例 {#example}

在[快速接入](/docs/api/react)的 `App` 中导入 `useDraft`，创建空会话后调用 `useDraft(session)`。导入 [理想.lxm](/docs/ideal.lxm) 并编辑一拍，刷新检查恢复结果。此例只保存当前浏览器里最近的一份曲谱。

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

读取最近一次提交的快照，空会话返回 `null`。未提交的界面草稿不会写入快照。文档、事件和结果都应按不可变数据使用。

### session.on('change', listener) {#change}

事件包含 `document`、`reason` 和 `effects`。`reason` 为 `command`、`undo`、`redo` 或 `replace`。仅改变选区不会触发。多实例应使用不同的存储键。

### session.on('error', listener) {#error}

监听会话错误，读取 `message`。两类订阅都返回取消订阅函数。初始错误通过工厂参数 `onError` 接收。
