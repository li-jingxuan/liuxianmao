## 接入示例 {#example}

按[快速接入](/docs/api/core)准备 [理想.lxm](/docs/ideal.lxm)，运行 `node layout.mjs`，用第一弦格中心的坐标反查拍点。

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

### buildLayout(document, options?) {#build-layout}

按首条轨道排版。`systemWidth` 默认 600，过宽的小节可能超过该宽度。`purpose` 默认为 `presentation`，编辑视图可传 `editing`。内容或断行改变后重新生成布局。

### hitTestLayout(layout, point) {#hit}

返回 TAB 编辑目标或 `null`。文字对象使用 `hitTestMusicText`。浏览器中先用 SVG 的 `getScreenCTM()` 取得矩阵，非空时用逆矩阵把指针的视口坐标转换为谱面坐标。

### layoutTabCellCaret(layout, cell) {#caret}

用稳定 ID 和弦号重新定位选区，返回光标几何信息。目标不存在时清除原选区，避免沿用旧位置。
