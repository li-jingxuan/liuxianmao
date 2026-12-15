## 接入示例 {#example}

将 `Workspace.tsx` 放在 [React 快速接入](/docs/api/react) 的 `App.tsx` 旁。在 `App.tsx` 中添加 `import { Workspace } from "./Workspace"`，保留会话和样式导入，把 `App` 返回的整个容器替换为 `<Workspace session={session} />`。将示例中的 `/` 和 `/learn` 改为站内实际地址。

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

`homeHref` 和 `learningHref` 分别指定首页和学习入口，默认使用普通链接。接入框架路由时，用 `renderLink` 渲染链接，用 `onNavigate(href)` 处理菜单操作或离开确认后的跳转。用户在离开确认框中选择放弃修改时，应用可在 `onDiscard` 中重置会话。

### resources {#resources}

省略 `resources` 时，和弦库和吉他采样随应用打包，使用时按需加载。`styles.css` 已包含谱面字体和默认工具栏图标。

自行部署资源时，给 `LxmEditor` 传入 `resources` 属性，使用与页面同源的目录。

- `basePath` 设置共同前缀。例如传入 `"/music"` 后，和弦库从 `/music/assets/chords/` 加载，音源从 `/music/assets/audio/meta-steel-guitar-v1/` 加载。站点根目录用空字符串表示。
- `chordCatalogDirectory` 单独指定和弦库目录，覆盖共同前缀。目录中需要 `manifest.json` 和清单引用的版本文件。
- `audioDirectory` 单独指定采样目录，覆盖共同前缀。目录中需要 `manifest.json` 和 `ogg/`，可另提供 `m4a/` 作为 AAC 备用音源。

### host: EditorHost {#electron}

在 Electron 渲染进程中挂载 `<LxmEditor session={session} host={host} />`。通过 preload 脚本桥接 `EditorHost` 接口，由主进程处理系统对话框、文件读写和打印。

- `onAction` 订阅菜单和窗口操作，返回取消订阅函数。收到 `close` 时，等待编辑器调用 `resolveClose(allow)` 再决定是否关闭窗口。
- `openScore` 成功时返回 `{ status: "ok", value: { id, name, bytes } }`，其中 `bytes` 为 `ArrayBuffer`。`saveScore` 收到 `fileId` 时写入对应文件，未提供时打开保存对话框。
- `writeOutput` 用于写入导出文件，`print` 用于打印。文件或打印操作取消时返回 `{ status: "cancelled" }`，失败时返回 `{ status: "error", message }`。

完整接口见 [EditorHost 类型定义](https://github.com/li-jingxuan/liuxianmao/blob/701eafb3c83ce5f7ab57589033bbdb54828f5985/packages/lxm-editor-react/src/editor-host.ts) 和 [Electron 接入示例](https://github.com/li-jingxuan/liuxianmao/blob/701eafb3c83ce5f7ab57589033bbdb54828f5985/apps/desktop/src/renderer/main.tsx)。
