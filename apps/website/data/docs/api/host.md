## 接入示例 {#example}

在[快速接入](/docs/api/react)中导入 `Workspace`，用 `<Workspace session={session} />` 替换原来的编辑器，并把路径改为站内实际地址。保留样式导入。

```tsx Workspace.tsx
import { LxmEditor, type EditorSession } from "@liuxianmao/lxm-editor-react";

export function Workspace({ session }: { session: EditorSession }) {
  return (
    <div style={{ height: "100dvh" }}>
      <LxmEditor
        session={session}
        navigation={{ homeHref: "/", learningHref: "/learn" }}
      />
    </div>
  );
}
```

### navigation {#navigation}

`homeHref` 和 `learningHref` 启用入口。使用框架路由时可传 `renderLink` 和 `onNavigate`，放弃编辑后可通过 `onDiscard` 重置会话。

### resources {#resources}

默认资源随打包器加载。`basePath` 配置共同前缀。`chordCatalogDirectory` 和 `audioDirectory` 可以分别指定同源目录，需保留各自的 `manifest.json` 和引用资源。`styles.css` 已包含谱面字体和默认工具栏图标。

### host: EditorHost {#electron}

Electron 渲染进程挂载相同组件。通过 preload 桥接 `onAction`、`openScore` 和 `saveScore`，主进程负责系统对话框、文件读写和打印。取消操作时返回 `cancelled` 状态。[Electron 接入示例](https://github.com/li-jingxuan/liuxianmao/blob/main/apps/desktop/src/renderer/main.tsx)
