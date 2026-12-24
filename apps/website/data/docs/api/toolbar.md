## 接入示例 {#example}

将 `Tools.tsx` 放在 [React 快速接入](/docs/api/react) 的 `App.tsx` 旁。在 `App.tsx` 中添加 `import { Tools } from "./Tools"`，保留会话和样式导入，把 `App` 返回的整个容器替换为 `<Tools session={session} />`。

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

导入曲谱并修改一拍，检查「撤销」是否可用。撤销后应能点击「重做」恢复修改。

### toolbar(state) {#state}

`toolbar` 渲染函数替换默认的编辑工具按钮。工作区仍提供属性侧栏、历史、试听和节拍器。

- `document`、`selection`、`rhythm` 分别表示当前文档、TAB 选区和时值，读取前应检查是否为 `null`。
- `readOnly` 表示当前只读。`blocked` 表示编辑操作受限，例如正在编辑文字或有弹窗打开。撤销和重做按钮还需检查 `canUndo` 和 `canRedo`。
- `sidebarCollapsed` 表示侧栏是否收起，调用 `toggleSidebar()` 可切换状态。

### state.execute(command) {#tool-command}

在按钮的点击处理函数中调用 `await state.execute(command)`。工具栏会检查未提交的草稿，必要时等待用户确认对曲谱结构的影响。

返回值为 `Promise<boolean>`。命令已应用或无需修改时得到 `true`，操作受阻、用户取消或执行失败时得到 `false`。若要在曲谱实际变化后保存，请[订阅 `change` 事件](/docs/api/events#change)。
