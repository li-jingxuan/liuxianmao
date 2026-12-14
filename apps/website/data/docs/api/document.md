## 接入示例 {#example}

[构建 Core](/docs/api/core) 后，把 [理想.lxm](/docs/ideal.lxm) 与脚本放到 `packages/lxm-editor`，运行 `node document.mjs`。示例在内存中回读，保留原文件。

```js document.mjs
import { readFile } from "node:fs/promises";
import { loadDocument } from "@liuxianmao/lxm-editor";

const text = await readFile("理想.lxm", "utf8");
const result = loadDocument(text);
if (!result.ok) throw new Error(result.errors.join("\n"));
const saved = JSON.stringify(result.document);
const reopened = loadDocument(saved);
if (!reopened.ok) throw new Error(reopened.errors.join("\n"));
console.log(reopened.document.score.title);
```

### loadDocument(json: string) {#load-document}

校验 JSON 语法、Schema 8 结构和字段之间的关系。成功返回 `{ ok: true, document }`，失败返回 `{ ok: false, errors: string[] }`。例如传入 `"{"` 会得到「JSON 格式错误」。

### upgradeDocumentToCurrent(value) {#upgrade}

旧版 Schema 4–7 需先用 `JSON.parse` 解析为对象，再显式迁移。捕获解析异常，检查迁移结果的 `ok`。迁移失败时保留原文件。包版本与曲谱格式版本各自独立。

### LXMDocumentSchema.safeParse(value) {#validate}

已有对象时先检查结构。成功后把 `data` 交给 `validateDocumentSemantics`，检查 ID、调弦、歌词、时间线和技巧引用。结构问题见 `error.issues`，语义问题见 `issues`。

### createTuningPreset(preset) {#tuning}

创建独立的调弦快照，按第 1 弦至第 6 弦排列。内置 `standard`、`dropD`、`halfStepDown`、`openG` 和 `dadgad`。

### JSON.stringify(document) {#save}

保存 `ILXMDocument` 整份快照，包含 `schema`、`schemaVersion`、`documentRevision` 和 `score`。文件选择、字节限制、写入和覆盖确认由应用处理。
