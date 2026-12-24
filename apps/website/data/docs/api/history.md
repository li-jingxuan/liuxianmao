## 接入示例 {#example}

把[编辑命令示例](/docs/api/commands)保存为 `commands.mjs`，与 `history.mjs` 和 [理想.lxm](/docs/ideal.lxm) 放在同一目录。运行 `node history.mjs`，观察编辑、撤销和重做时的修订号。

```js history.mjs
import { score, edit } from "./commands.mjs";
import {
  createDocumentHistory,
  transitionDocumentHistory,
} from "@liuxianmao/lxm-editor";

let current = score;
let history = createDocumentHistory();
if (edit.changed) {
  history = transitionDocumentHistory(history, {
    type: "commit",
    document: current,
    entry: "写入第 3 品",
  });
  current = edit.document;
  const keepCount = history.past.length - 1;
  const previous = history.past[keepCount];
  history = transitionDocumentHistory(history, {
    type: "undo",
    document: current,
    keepCount,
  });
  current = previous;
  console.log("撤销", current.documentRevision);

  const next = history.future[0];
  history = transitionDocumentHistory(history, {
    type: "redo",
    document: current,
  });
  current = next;
  console.log("重做", current.documentRevision);
}
```

导入 `commands.mjs` 时会先执行编辑，输出 `true 800`。接着输出 `撤销 799` 和 `重做 800`。撤销和重做会恢复快照原有的修订号。

### createDocumentHistory() {#create-history}

每个会话创建一份历史。`past` 按从旧到新的顺序保存可撤销的快照，`future[0]` 是下一步重做的目标。`pastEntries` 和 `futureEntries` 分别保存对应的操作说明等信息。

历史最多保留 100 项。超出上限会丢弃最早的快照和条目，并将 `baselineAdvanced` 设为 `true`。历史与应用共享快照引用，请勿原地修改文档。

### transitionDocumentHistory(history, action) {#transition}

函数只返回更新后的历史。撤销或重做前，先从旧历史取出目标快照，把切换前的当前文档作为 `action.document` 传入，再同步更新历史和当前文档。

- `commit` 记录编辑前的快照和 `entry`，清空重做队列。合并连续编辑时可传 `replaceEntry: true`，只替换最后一条操作说明，保留首次编辑前的快照。
- `undo` 的 `keepCount` 表示撤销后保留的条目数。撤销一步时取 `past.length - 1`，恢复目标为 `past[keepCount]`。
- `redo` 的恢复目标为 `future[0]`。撤销或重做队列为空时，禁用相应按钮。
- 切换曲谱时传 `{ type: "reset" }`，清空历史并重置 `baselineAdvanced`。
