## 安装 React 编辑器 {#install}

在已有 React 19 和 React DOM 19 的项目中，将同版本的 Core 和 React 候选包放到项目根目录，一起安装。没有安装包时，先[从源码打包](#pack)。

```sh
npm install ./liuxianmao-lxm-editor-1.0.0.tgz \
  ./liuxianmao-lxm-editor-react-1.0.0.tgz
```

## 挂载编辑器 {#mount}

在客户端组件中创建一次会话，导入样式，并给容器明确的高度。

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

渲染 `App` 后点击「导入曲谱」，选择 [理想.lxm](/docs/ideal.lxm)，核对曲名后点击「打开曲谱」。也可以直接新建空谱。

## 读取与订阅会话 {#session}

`session.getDocument()` 返回已提交的文档，空会话返回 `null`。用 `session.replaceDocument(input)` [切换曲谱](/docs/api/session)，用 `session.on('change', listener)` [订阅和保存](/docs/api/events)。

## 从源码打包 {#pack}

在应用目录之外准备 Git、Node.js 22.12+ 和 pnpm 9.15.9。保留仓库中的和弦库和音源，React 打包时需要这些资源。

```sh
git clone --depth 1 https://github.com/li-jingxuan/liuxianmao.git
cd liuxianmao && pnpm install
pnpm --dir packages/lxm-editor pack
pnpm --dir packages/lxm-editor-react pack
```

将两个包目录中生成的 `.tgz` 文件复制到项目根目录，按实际版本替换[安装命令](#install)中的文件名。也可参考 [React 示例项目](https://github.com/li-jingxuan/liuxianmao/tree/main/skills/lxm-editor/examples/react)。
