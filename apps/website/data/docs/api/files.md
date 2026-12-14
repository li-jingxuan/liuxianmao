## 接入示例 {#example}

在[快速接入](/docs/api/react)的工作区外渲染 `<Open session={session} />`，与工作区共享会话。点击导入，选择 [理想.lxm](/docs/ideal.lxm)。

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

用 `newScore` 或 `importScore` 打开内置面板。`onReplacement` 只在新建或导入成功后触发，适合跳转到编辑页。

### importScore(trigger) {#import}

内置导入支持单个 UTF-8 `.lxm` 文件，最大 10 MiB，最多 1,000 小节、20,000 拍点和 20,000 项技巧。支持迁移 Schema 4–7。直接调用 `replaceDocument` 时需要自行迁移。

### createEditorSession() {#multi}

同时编辑两份曲谱时分别创建会话，独立保存曲谱、历史和剪贴板。样式只需导入一次。[双会话示例](https://github.com/li-jingxuan/liuxianmao/tree/main/skills/lxm-editor/examples/react)
