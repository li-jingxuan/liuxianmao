## 从源码构建 Core {#install}

本例从 [Core 1.0.1 源码](https://github.com/li-jingxuan/liuxianmao/tree/701eafb3c83ce5f7ab57589033bbdb54828f5985/packages/lxm-editor) 构建 `@liuxianmao/lxm-editor`，无需从 npm 下载这个包。

准备 Git、pnpm 9.15.9 和 Node.js 22.12 或更高版本。在工作目录中运行以下命令，检出示例对应的提交并构建 Core。

```sh
git clone --no-checkout https://github.com/li-jingxuan/liuxianmao.git
cd liuxianmao
git checkout --detach 701eafb3c83ce5f7ab57589033bbdb54828f5985
pnpm install --frozen-lockfile
cd packages/lxm-editor
pnpm build
```

## 读取曲谱并生成播放计划 {#load-document}

将 [理想.lxm](/docs/ideal.lxm) 和下面的 `demo.mjs` 保存在 `packages/lxm-editor` 中，在该目录运行 `node demo.mjs`。后续 Core 示例也在这个目录运行。

```js demo.mjs
import { readFile } from "node:fs/promises";
import * as lxm from "@liuxianmao/lxm-editor";

const text = await readFile("理想.lxm", "utf8");
const result = lxm.loadDocument(text);
if (!result.ok) throw new Error(result.errors.join("\n"));
const plan = lxm.createPlaybackPlan(result.document);
console.log(result.document.score.title, plan.sounds.length);
```

> 预期输出 `理想 1376`

`.lxm` 文件保存的是 UTF-8 编码的 JSON。`loadDocument` 校验整份文档，`createPlaybackPlan` 展开反复后得到 1376 个声音事件，其中第一小节首次播放时有 10 个。脚本只生成计划，播放声音需要应用调度音源。

## 常用 API {#public-api}

- [读写与校验](/docs/api/document) 读取 Schema 8 文档，迁移旧谱并保存。
- [编辑命令](/docs/api/commands) 用 `applyScoreCommand` 在指定弦上写入品位。
- [撤销与重做](/docs/api/history) 在编辑前后切换文档快照。
- [布局与命中](/docs/api/layout) 用 `buildLayout` 和 `hitTestLayout` 定位点击的拍点和弦号。
- [绘制与分页](/docs/api/scene) 用 `buildScoreScene` 生成图元，用 `paginateLayout` 按 A4 分页。
- [播放计划](/docs/api/playback) 用 `createPlaybackPlan` 计算时长，定位拍点。

## 在自己的项目中安装 {#pack}

在 `packages/lxm-editor` 运行 `pnpm pack`，将生成的 `.tgz` 文件复制到应用的 `package.json` 所在目录，切换到该目录后安装。

```sh
npm install ./liuxianmao-lxm-editor-1.0.1.tgz
```

安装后可在应用目录直接运行上面的示例。Core 从包根入口提供 ESM 命名导出和 TypeScript 类型声明。完整签名和示例见 [Core 1.0.1 API 手册](https://github.com/li-jingxuan/liuxianmao/blob/701eafb3c83ce5f7ab57589033bbdb54828f5985/packages/lxm-editor/docs/api-v1.md)。
