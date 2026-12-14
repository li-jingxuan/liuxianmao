## 接入示例 {#example}

在[快速接入](/docs/api/react)的 `App` 中导入 `Tools`，用 `<Tools session={session} />` 替换原来的编辑器。保留样式导入。

```tsx Tools.tsx
import { LxmEditor, type EditorSession } from "@liuxianmao/lxm-editor-react";

export function Tools({ session }: { session: EditorSession }) {
  return (
    <div style={{ height: "100dvh" }}>
      <LxmEditor
        session={session}
        toolbar={({ undo, redo, canUndo, canRedo, blocked, readOnly }) => (
          <>
            <button
              type="button"
              disabled={blocked || readOnly || !canUndo}
              onClick={() => undo()}
            >
              撤销
            </button>
            <button
              type="button"
              disabled={blocked || readOnly || !canRedo}
              onClick={() => redo()}
            >
              重做
            </button>
          </>
        )}
      />
    </div>
  );
}
```

### toolbar(state) {#state}

渲染函数可读取 `document`、`selection`、`rhythm`、`readOnly`、`blocked`、`canUndo` 和 `canRedo`。根据保护状态禁用按钮。用 `toggleSidebar` 切换侧栏。

### state.execute(command) {#tool-command}

等待草稿保护和结构影响确认，返回 `Promise<boolean>`。成功提交或无需改动时为 `true`，受阻、取消或失败时为 `false`。
