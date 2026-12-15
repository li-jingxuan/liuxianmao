## 安装 React 编辑器 {#install}

示例需要 React 19 和 React DOM 19。先[从源码打包](#pack)同版本的 Core 和 React 编辑器，将两个 `.tgz` 文件复制到应用的 `package.json` 所在目录，在该目录一起安装。

```sh
npm install ./liuxianmao-lxm-editor-1.0.1.tgz \
  ./liuxianmao-lxm-editor-react-1.0.1.tgz
```

`@liuxianmao/lxm-editor-react` 依赖同版本的 Core，也从包根入口导出 Core 的命令和类型。

## 挂载编辑器 {#mount}

在客户端组件中导入样式，给容器明确的高度。用 `useState` 保存会话，让组件重新渲染时继续使用同一份曲谱和历史。

```tsx App.tsx
"use client";
import { useState } from "react";
import { createEditorSession, LxmEditor } from "@liuxianmao/lxm-editor-react";
import "@liuxianmao/lxm-editor-react/styles.css";

export default function App() {
  const [session] = useState(() => createEditorSession());
  return (
    <div style={{ height: "100dvh" }}>
      <LxmEditor session={session} />
    </div>
  );
}
```

挂载 `App` 后点击「导入曲谱」，选择 [理想.lxm](/docs/ideal.lxm)，核对曲名后点击「打开曲谱」。也可以点击「新建曲谱」，创建一份四小节的空谱。

## 读取与订阅会话 {#session}

`session.getDocument()` 返回已提交的文档快照，空会话返回 `null`。用 `session.replaceDocument(input)` [切换曲谱](/docs/api/session)，用 `session.on('change', listener)` [订阅变更并保存](/docs/api/events)。

需要扩展工作区时，可以[自定义工具栏](/docs/api/toolbar)、[在工作区外导入文件或同时编辑多份曲谱](/docs/api/files)，也可以[配置导航、静态资源和 Electron 宿主](/docs/api/host)。

## 从源码打包 {#pack}

准备 Git、pnpm 9.15.9 和 Node.js 22.12 或更高版本。在应用目录之外检出 [1.0.1 对应的源码](https://github.com/li-jingxuan/liuxianmao/tree/701eafb3c83ce5f7ab57589033bbdb54828f5985)。先打包 Core，再打包 React 编辑器。后者需要仓库中的和弦库和音源。

```sh
git clone --no-checkout https://github.com/li-jingxuan/liuxianmao.git
cd liuxianmao
git checkout --detach 701eafb3c83ce5f7ab57589033bbdb54828f5985
pnpm install --frozen-lockfile
pnpm --dir packages/lxm-editor pack
pnpm --dir packages/lxm-editor-react pack
```

两个安装包分别生成在 `packages/lxm-editor` 和 `packages/lxm-editor-react`。回到应用目录，按[安装步骤](#install)使用这两个本地包。若使用 [React 示例项目](https://github.com/li-jingxuan/liuxianmao/tree/701eafb3c83ce5f7ab57589033bbdb54828f5985/skills/lxm-editor/examples/react)，也请先在示例目录安装这两个本地包，再运行 `npm run dev`。
