在 React 19 应用中嵌入带工具栏、属性侧栏、试听和 `.lxm` 导入导出的编辑工作区。

## 安装候选包 {#install}

1.0 正式版尚未发布到公共 npm 注册表。在已有 React 19 和 React DOM 19 的项目中，安装同版本的 Core 与 React 候选包。

```sh
npm install ./liuxianmao-lxm-editor-1.0.0.tgz ./liuxianmao-lxm-editor-react-1.0.0.tgz
```

## 挂载编辑器 {#mount}

使用 `createEditorSession` 创建会话，传给 `LxmEditor`。嵌入时给容器一个明确的高度。在 Next.js 中，把挂载编辑器的代码放在 Client Component。

```tsx
"use client";

import { useState } from "react";
import { createEditorSession, LxmEditor } from "@liuxianmao/lxm-editor-react";
import "@liuxianmao/lxm-editor-react/styles.css";

export function ScoreWorkspace() {
  const [session] = useState(() => createEditorSession());
  return (
    <div style={{ height: "100dvh", minHeight: 0 }}>
      <LxmEditor session={session} />
    </div>
  );
}
```

## 读取与订阅会话 {#session}

| 名称 | 用途 |
| --- | --- |
| `session.getDocument()` | 读取已提交的曲谱快照。空会话返回 `null`。 |
| `session.replaceDocument(input)` | 切换曲谱。失败时保留当前曲谱和历史。 |
| `session.on("change", listener)` | 订阅已提交的编辑、撤销、重做或换谱。返回取消订阅函数。 |

要自行绘制谱面或直接提交底层编辑命令，可查看 [JavaScript Core API](/docs/api/core)。
