## 接入示例 {#example}

[构建 Core](/docs/api/core) 后，把 [理想.lxm](/docs/ideal.lxm) 和 `document.mjs` 放到 `packages/lxm-editor`，运行 `node document.mjs`。脚本读取曲谱，将校验通过的文档转成 JSON 文本，再从这段文本加载曲谱。终端应输出曲名 `理想`，原文件保持不变。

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

传入 UTF-8 解码后的 JSON 文本。函数依次校验 JSON 语法、Schema 8 结构和字段之间的关系。成功返回 `{ ok: true, document }`，失败返回 `{ ok: false, errors: string[] }`。例如传入 `"{"` 会得到「JSON 格式错误」。

### upgradeDocumentToCurrent(value) {#upgrade}

`loadDocument` 不会自动升级旧谱。升级入口只接受 Schema 4–7 的文档对象。先用 `JSON.parse` 解析文本并捕获解析异常，再将对象传给 `upgradeDocumentToCurrent`。

迁移后会重新执行 Schema 8 校验。`ok` 为 `true` 时从 `document` 读取新快照，为 `false` 时查看 `errors` 并保留原文件。已经是 Schema 8 的文本直接交给 `loadDocument`。

### LXMDocumentSchema.safeParse(value) {#validate}

已有 Schema 8 对象时，分两步检查。

1. 调用 `LXMDocumentSchema.safeParse(value)` 校验结构。若 `success` 为 `false`，从 `error.issues` 读取字段路径和错误消息。
2. 将成功结果的 `data` 传给 `validateDocumentSemantics`，检查 ID、调弦、歌词、时间线和技巧引用。若 `ok` 为 `false`，`issues` 中每项都含 `code`、`path` 和 `message`。

### createTuningPreset(preset) {#tuning}

传入 `standard`、`dropD`、`halfStepDown`、`openG` 或 `dadgad`，得到独立的调弦快照。`strings` 按第 1 弦至第 6 弦排列，每项包含弦号 `index`、音名 `pitch` 和 MIDI 音高 `midi`。

### JSON.stringify(document) {#save}

将整份 `ILXMDocument` 序列化，保留 `schema`、`schemaVersion`、`documentRevision` 和 `score`。其中 `schemaVersion` 是曲谱格式版本，`documentRevision` 是当前快照的修订号，两者都与安装包版本无关。

应用负责选择文件、检查大小、确认覆盖并将文本按 UTF-8 写入 `.lxm` 文件。使用 React 工作区时可直接使用[内置文件导入](/docs/api/files#import)。
