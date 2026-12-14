## 从源码构建 Core {#install}

准备 Git、Node.js 22.12+ 和 pnpm 9.15.9。示例已用 [GitHub 源码 1.0.0](https://github.com/li-jingxuan/liuxianmao/tree/c09b713a369caaf4eb1fccc2781436a96940581e) 验证。

```sh
git clone --depth 1 https://github.com/li-jingxuan/liuxianmao.git
cd liuxianmao && pnpm install
cd packages/lxm-editor && pnpm build
```

## 读取曲谱并生成播放计划 {#load-document}

在 `packages/lxm-editor` 中保存 [理想.lxm](/docs/ideal.lxm) 和 `demo.mjs`，运行 `node demo.mjs`。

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

`loadDocument` 校验整份文档。1376 是全曲展开反复后的声音事件数。首小节试听只播放其中 10 个声音事件。

## 常用 API {#public-api}

- [读写与校验](/docs/api/document)　读取 Schema 8 文档，迁移旧谱并保存。
- [编辑命令](/docs/api/commands)　用 `applyScoreCommand` 在指定弦上写入品位。
- [撤销与重做](/docs/api/history)　在编辑前后切换文档快照。
- [布局与命中](/docs/api/layout)　用 `buildLayout` 和 `hitTestLayout` 定位点击。
- [绘制与分页](/docs/api/scene)　用 `buildScoreScene` 生成图元并按 A4 分页。
- [播放计划](/docs/api/playback)　用 `createPlaybackPlan` 计算时长，定位拍点。

## 在自己的项目中安装 {#pack}

在 `packages/lxm-editor` 运行 `pnpm pack`，把生成的 `.tgz` 复制到项目根目录。以 1.0.0 为例，运行以下命令。请按实际版本替换文件名。

```sh
npm install ./liuxianmao-lxm-editor-1.0.0.tgz
```
