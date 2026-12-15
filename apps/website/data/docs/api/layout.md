## 接入示例 {#example}

按 [Core 快速接入](/docs/api/core) 准备 [理想.lxm](/docs/ideal.lxm)。在同一目录运行 `node layout.mjs`，先定位首拍第 1 弦的光标，再用光标中心的坐标反查拍点和弦号。

```js layout.mjs
import { readFile } from "node:fs/promises";
import * as lxm from "@liuxianmao/lxm-editor";

const result = lxm.loadDocument(await readFile("理想.lxm", "utf8"));
if (!result.ok) throw new Error(result.errors.join("\n"));
const score = result.document;
const layout = lxm.buildLayout(score, { systemWidth: 800 });
const cell = lxm.getFirstTabCellReference(score);
if (!cell) throw new Error("找不到弦格");
const caret = lxm.layoutTabCellCaret(layout, cell);
if (!caret) throw new Error("无法定位光标");
const hit = lxm.hitTestLayout(layout, {
  x: caret.x + caret.width / 2,
  y: caret.y + caret.height / 2,
});
console.log(hit?.beatId === cell.beatId, hit?.string);
```

预期输出 `true 1`，表示命中的是原拍点的第 1 弦。

### buildLayout(document, options?) {#build-layout}

按首条轨道排版，返回谱行、小节位置、总尺寸和命中索引。`systemWidth` 是谱行的逻辑宽度，默认值为 600。单个小节过宽时，布局可能超出这个宽度。

`purpose` 默认为 `"presentation"`，适合成品谱。编辑视图可传 `"editing"`，用 `editingTailWidth` 在谱尾留出空间。曲谱内容或行宽改变后，重新生成布局，让绘制和命中使用同一份坐标。

### hitTestLayout(layout, point) {#hit}

传入谱面逻辑坐标 `{ x, y }`。命中 TAB 时返回 `trackId`、`systemIndex`、`measureId`、`beatId` 和 `string`，未命中返回 `null`。查找歌词或和弦用 `hitTestMusicText`，查找简谱用 `hitTestNumbered`。

在 SVG 中处理点击时，先用 `svg.getScreenCTM()` 取得矩阵 `matrix`。若为 `null`，跳过本次命中。否则用 `new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())` 将视口坐标转为谱面坐标。

### layoutTabCellCaret(layout, cell) {#caret}

按轨道、小节、拍点的稳定 ID 和弦号定位光标。成功时可读取 `x`、`y`、`width` 和 `height`。目标不在当前布局中时返回 `null`，由应用清除选区或重新选择目标。
