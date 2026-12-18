## 接入示例 {#example}

将 `Open.tsx` 放在 [React 快速接入](/docs/api/react) 的 `App.tsx` 旁。在 `App.tsx` 中添加 `import { Open } from "./Open"`，在工作区外渲染 `<Open session={session} />`，与 `LxmEditor` 共享同一个会话。

点击外部按钮「导入曲谱」，选择 [理想.lxm](/docs/ideal.lxm)，核对预览后点击「打开曲谱」。工作区应显示刚导入的曲谱。

```tsx Open.tsx
import {
  LxmEditorFileActions,
  type EditorSession,
} from "@liuxianmao/lxm-editor-react";

export function Open({ session }: { session: EditorSession }) {
  return (
    <LxmEditorFileActions session={session}>
      {({ importScore, notice }) => (
        <>
          <button type="button" onClick={(e) => importScore(e.currentTarget)}>
            导入曲谱
          </button>
          {notice && <p role="status">{notice}</p>}
        </>
      )}
    </LxmEditorFileActions>
  );
}
```

### LxmEditorFileActions {#file-actions}

调用 `newScore` 或 `importScore` 打开内置面板，将触发按钮的 `event.currentTarget` 传给它。面板或换谱确认框打开时，`fileDialogOpen` 为 `true`，应用可暂停背景操作。`notice` 包含可向用户展示的提示。

`onReplacement` 只在新建或导入成功后触发。若从首页跳转到编辑页，请把会话保存在两个页面共用的父组件中，避免跳转后丢失刚打开的曲谱。

### importScore(trigger) {#import}

内置导入一次接受一个 UTF-8 编码的 `.lxm` 文件，最大 10 MiB。导入时会将 Schema 4–7 迁移到 Schema 8，检查文档结构和排版完整性，保留原文件。编辑器仅支持单轨曲谱，并按以下方式检查曲谱规模。

- 至少 1 小节，最多 1,000 小节。
- TAB 拍点和简谱事件合计最多 20,000 个。
- 轨道技巧、简谱记号以及 TAB 和简谱中的连音组合计最多 20,000 项。

自行读取文件时，可从 React 包导入 `decodeScoreFile`，传入 `await file.arrayBuffer()`。结果的 `ok` 为 `true` 时，将 `document` 传给 `session.replaceDocument`，否则读取 `errors`。直接调用 `replaceDocument` 需要提供 Schema 8 文档。

### createEditorSession() {#multi}

同时挂载两个工作区时，分别调用 `createEditorSession()`，将不同的会话传给各自的 `LxmEditor`。这样文档、选区、历史和剪贴板各自独立，样式只需导入一次。[双会话示例](https://github.com/li-jingxuan/liuxianmao/tree/701eafb3c83ce5f7ab57589033bbdb54828f5985/skills/lxm-editor/examples/react)
