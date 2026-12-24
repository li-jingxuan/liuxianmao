## 接入示例 {#example}

按 [Core 快速接入](/docs/api/core) 准备 [理想.lxm](/docs/ideal.lxm)。将 `commands.mjs` 保存在同一目录，运行 `node commands.mjs`，在首拍第 1 弦写入第 3 品。脚本只更新内存中的快照。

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

预期输出 `true 800`，表示曲谱有改动，新快照的修订号为 800。脚本导出的 `score` 和 `edit` 可用于[撤销与重做示例](/docs/api/history)。

### getFirstTabCellReference(document) {#target}

按轨道顺序查找首个拍点，返回 `trackId`、`measureId`、`beatId` 和弦号 `string: 1`。该弦上可以没有音符。所有轨道都没有拍点时返回 `null`。按点击位置编辑时改用 [hitTestLayout](/docs/api/layout#hit)。

### applyScoreCommand(document, command) {#apply}

将当前快照和一条命令传给 Core，先检查结果的 `ok`，成功后再判断 `changed`。

- `ok: false` 时保留原快照，根据 `code` 处理错误，用 `message` 提示用户。
- `ok: true, changed: false` 表示命令成功，内容没有变化，无需写入历史。
- `ok: true, changed: true` 时把编辑前的快照记入历史，用结果中的 `document` 更新曲谱并重新排版。可选的 `effects` 会列出记号移除、节奏变化等影响。

预览时记下 `documentRevision`，提交时将它作为 `expectedRevision` 传入。以 `SetNote` 为例，修订号不匹配会返回 `STALE_NUMBERED_PLAN`。此时应从最新快照重新定位目标并预览。

### LXMScoreCommandEnum {#types}

用 `type` 选择 TAB、时值、小节、歌词、和弦或技巧命令。各命令所需的 ID 和参数见 `ILXMScoreCommand`。`SetNote` 的 `fret` 接受 0–24 的整数、弹奏标记 `"x"` 或延音 `"-"`，其中 `0` 表示空弦。试听时，`"x"` 从当前和弦指法中查找该弦的品位。

独立简谱声部使用 `ILXMNumberedVoiceCommand`。若返回 `NUMBERED_IMPACT_REQUIRED`，根据 `removedMarkIds` 和 `changedMarkIds` 展示受影响的记号。用户确认后，将对应 ID 分别填入 `confirmedRemovedMarkIds` 和 `confirmedChangedMarkIds`，沿用预览时的修订号重新提交。
