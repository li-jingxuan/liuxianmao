## 接入示例 {#example}

把[编辑命令示例](/docs/api/commands)保存为 `commands.mjs`，与 [理想.lxm](/docs/ideal.lxm) 放在同一目录。运行 `node history.mjs`，观察修订号在编辑、撤销、重做时的变化。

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

### createDocumentHistory() {#create-history}

每个会话独立初始化 `past` 和 `future` 队列。历史最多保留 100 项。切换文档时使用 `reset` 清空历史。

### transitionDocumentHistory(history, action) {#transition}

`commit` 追加旧文档并清空重做队列。`undo` 恢复 `past[keepCount]`，`redo` 恢复 `future[0]`。转换函数只返回历史，应用需要同时切换当前文档。按钮应在对应队列为空时禁用。
