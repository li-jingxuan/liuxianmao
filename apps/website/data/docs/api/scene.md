## 接入示例 {#example}

按 [Core 快速接入](/docs/api/core) 准备 [理想.lxm](/docs/ideal.lxm)。在同一目录运行 `node scene.mjs`，用 A4 纸的可用宽度排版，再从同一份布局生成场景和分页结果。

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

预期输出 `23 4`，即 23 行谱面，共 4 页。示例使用默认的文字尺寸估算，换用实际字体测量后，断行和页数可能变化。

### buildScoreScene(layout) {#score-scene}

先绘制 `header` 中的谱首图元，再逐行绘制 `systems` 中各行的 `items`。按数组顺序处理 `kind` 为 `line`、`circle`、`rect`、`path`、`polygon` 或 `text` 的图元。应用负责加载字体、绘制图元和叠加选区或光标。

### collectMusicTextMeasureRequests(document) {#measure-text}

需要按实际字体排版时，在 `buildLayout` 之前收集测量请求。按每个请求指定的字体、字号、字重和对齐方式测量文本，以 `key` 为键、`{ x, y, width, height }` 为值组成对象，传给布局选项 `musicTextMetrics`。若指定了 `showChordDiagrams`，收集请求时也要将同一个值作为第二个参数传入。

### paginateLayout(layout, options?) {#paginate}

默认按 A4 纸分页，每行谱面完整放入一页。分页只平移已有谱行，因此应先在 `buildLayout` 中将 `systemWidth` 设为纸张扣除左右边距后的宽度。

- `ok: true` 时，逐页读取 `pages`。按每页 `systems` 中的 `systemIndex` 找到对应谱行，再按 `translateX` 和 `translateY` 平移。首页谱首使用 `scoreHeaderTranslation`。
- `ok: false` 时，`pages` 为空。检查 `diagnostics` 中的 `code` 和 `measureIds`。例如 `system-too-wide` 表示谱行超出页面可用宽度。
- 纸张配置无效时会抛出 `RangeError`。边距、页脚高度和行距须非负，扣除边距和页脚后的可用宽高须大于零。
