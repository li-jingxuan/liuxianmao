## 接入示例 {#example}

按 [React 快速接入](/docs/api/react) 安装依赖，用下面的组件替换 `App`。如果已读取 [理想.lxm](/docs/ideal.lxm)，将 UTF-8 解码后的文本作为 `initial` 属性传入。也可以省略 `initial`，挂载后从工作区导入曲谱。

```tsx App.tsx
"use client";
import { useState } from "react";
import { createEditorSession, LxmEditor } from "@liuxianmao/lxm-editor-react";
import "@liuxianmao/lxm-editor-react/styles.css";

export default function App({ initial }: { initial?: string }) {
  const [session] = useState(() =>
    createEditorSession(initial, {
      onError: ({ message }) => console.error(message),
    }),
  );
  return (
    <div style={{ height: "100dvh" }}>
      <LxmEditor session={session} />
    </div>
  );
}
```

### createEditorSession(input?, options?) {#create-session}

省略 `input` 时创建空会话。传入 JSON 文本或文档对象时，要求 Schema 8、单轨且至少包含一个小节。旧谱可通过[内置导入面板](/docs/api/files#import)迁移。初始加载失败时会话保持为空，`options.onError` 接收包含 `message` 的错误事件。

### LxmEditor {#editor}

给容器明确的高度，并在组件重新渲染时保持 `session` 引用稳定。使用 Next.js 时，在客户端组件内创建会话。若编辑器占满整个窗口，传入 `fullPage`，保留 `styles.css` 并额外导入 `@liuxianmao/lxm-editor-react/page.css`。

### session.replaceDocument(input) {#replace}

示例只在初始化时读取 `initial`。异步获取曲谱或切换文件时，调用 `session.replaceDocument(input)`，输入要求与创建会话时相同。换谱前先保存需要保留的修改。

成功时 `ok` 为 `true`，会话清空原选区、剪贴板和历史，并发出 `reason` 为 `replace` 的[变更事件](/docs/api/events#change)。校验失败时 `ok` 为 `false`，原文档和历史保持不变，可从 `errors` 读取原因。

### session.execute(command) {#execute}

同步执行一条 [Core 编辑命令](/docs/api/commands#apply)。空会话返回 `null`，有文档时先检查结果的 `ok`，成功后再看 `changed`。会话自动记录实际修改，调用 `session.undo()` 和 `session.redo()` 即可撤销和重做。

工作区内的自定义按钮请使用[工具栏提供的 `execute`](/docs/api/toolbar#tool-command)，以便在提交前检查草稿并等待用户确认。
