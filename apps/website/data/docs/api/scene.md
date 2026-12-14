## 接入示例 {#example}

按[快速接入](/docs/api/core)准备 [理想.lxm](/docs/ideal.lxm)，运行 `node scene.mjs` 查看谱行数和 A4 页数。

```js scene.mjs
import { readFile } from "node:fs/promises";
import * as lxm from "@liuxianmao/lxm-editor";

const result = lxm.loadDocument(await readFile("理想.lxm", "utf8"));
if (!result.ok) throw new Error(result.errors.join("\n"));
const layout = lxm.buildLayout(result.document, {
  systemWidth: lxm.A4_CONTENT_WIDTH,
});
const pages = lxm.paginateLayout(layout);
if (!pages.ok) {
  throw new Error(pages.diagnostics.map((item) => item.code).join(", "));
}
const scene = lxm.buildScoreScene(layout);
console.log(scene.systems.length, pages.pages.length);
```

### buildScoreScene(layout) {#score-scene}

返回谱首 `header` 和谱行 `systems`。按顺序绘制 `line`、`circle`、`rect`、`path`、`polygon`、`text` 等图元，最后叠加选区。字体加载和实际渲染由应用完成。

### collectMusicTextMeasureRequests(document) {#measure-text}

使用真实字体时，按请求的 `key` 收集字形尺寸，作为 `musicTextMetrics` 传入布局。省略时使用估算尺寸。

### paginateLayout(layout, options?) {#paginate}

成功后按 `pages` 中的谱行索引和位移摆放场景。无法排入时检查 `diagnostics` 中的问题代码和小节 ID。非法纸张尺寸可能抛出 `RangeError`。
