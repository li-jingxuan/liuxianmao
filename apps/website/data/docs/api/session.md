## 接入示例 {#example}

按 [React 快速接入](/docs/api/react)安装依赖和样式。用下面的组件替换 `App`，输入为 [理想.lxm](/docs/ideal.lxm) 的 UTF-8 文本。也可以不传初始值，从工作区导入。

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

省略 `input` 时创建空会话。传入 JSON 文本或文档对象时，要求 Schema 8、单轨且至少一个小节。初始加载失败时会话保持为空，`onError` 接收错误。

### LxmEditor {#editor}

传入稳定的 `session`，给容器明确的高度。整页模式可传 `fullPage` 并导入 `@liuxianmao/lxm-editor-react/page.css`。Next.js 中请在客户端组件内创建会话。

### session.replaceDocument(input) {#replace}

初始值只在创建时读取。挂载后用此方法换谱，成功后清空选区、剪贴板和历史。失败时保留原文档和历史，错误来自返回值的 `errors`。

### session.execute(command) {#execute}

同步执行 Core 命令，空会话返回 `null`。用 `session.undo()` 和 `session.redo()` 切换快照。自定义工具栏内请调用工具栏提供的 `execute`。
