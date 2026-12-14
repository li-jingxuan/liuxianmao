## 接入示例 {#example}

按[快速接入](/docs/api/core)准备 [理想.lxm](/docs/ideal.lxm)。在同一目录运行 `node commands.mjs`，给首拍第 1 弦加上第 3 品。脚本只改内存中的快照。

```js commands.mjs
import { readFile } from "node:fs/promises";
import * as lxm from "@liuxianmao/lxm-editor";

const result = lxm.loadDocument(await readFile("理想.lxm", "utf8"));
if (!result.ok) throw new Error(result.errors.join("\n"));
const score = result.document;
const cell = lxm.getFirstTabCellReference(score);
if (!cell) throw new Error("没有可编辑的拍点");
const edit = lxm.applyScoreCommand(score, {
  type: lxm.LXMScoreCommandEnum.SetNote,
  ...cell,
  fret: 3,
  expectedRevision: score.documentRevision,
});
if (!edit.ok) throw new Error(edit.message);
console.log(edit.changed, edit.document.documentRevision);
export { score, edit };
```

### getFirstTabCellReference(document) {#target}

取得轨道、小节和拍点的稳定 ID 以及弦号。首个可编辑位置可以是空弦格。按点击位置编辑时改用 [hitTestLayout](/docs/api/layout#hit)。

### applyScoreCommand(document, command) {#apply}

先检查 `ok`，失败时保留原快照，读取 `code` 和 `message`。成功后仅在 `changed` 为真时记录旧快照、更新文档并重排。后续命令使用新快照的 `documentRevision`。过期预览需重新计算，涉及覆盖或删除记号时请用户确认。

### LXMScoreCommandEnum {#types}

按类型传入所需 ID 和参数，可编辑 TAB、时值、小节、歌词、和弦和技巧。`SetNote` 的 `fret` 接受 0–24 的整数、`x` 或 `-`。独立简谱声部使用 `ILXMNumberedVoiceCommand`。
