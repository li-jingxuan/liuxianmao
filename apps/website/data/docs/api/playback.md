## 接入示例 {#example}

按 [Core 快速接入](/docs/api/core) 准备 [理想.lxm](/docs/ideal.lxm)。在同一目录运行 `node playback.mjs`，先输出全曲的速度、声音事件数和时长（秒），再输出首次播放第一小节时的声音事件数。

```js playback.mjs
import { readFile } from "node:fs/promises";
import * as lxm from "@liuxianmao/lxm-editor";

const result = lxm.loadDocument(await readFile("理想.lxm", "utf8"));
if (!result.ok) throw new Error(result.errors.join("\n"));
const plan = lxm.createPlaybackPlan(result.document);
const seconds = lxm.playbackTicksToSeconds(plan.durationTicks, plan.bpm);
console.log(plan.bpm, plan.sounds.length, seconds.toFixed(2));
console.log(plan.sounds.filter((s) => s.visitIndex === 0).length);
```

> 预期输出 `58 1376 260.69` 和 `10`

### createPlaybackPlan(source, options?) {#plan}

传入整份文档时使用第一条轨道，也可以直接传入一条轨道。计划按吉他 TAB 生成声音事件，简谱声部不会单独发声。应用负责调度音源和同步游标。

- `bpm` 表示每分钟的四分音符数。传入有限数值时限制在 20–300。省略时使用文档的 `tempoBpm`。直接传入轨道或文档未设速度时，默认值为 90。
- `startMeasureId` 指定起播小节。该小节在播放路线中多次出现时，从首次出现处开始，将起点移到 tick 0。传入不存在的 ID 时从谱首开始。

结果中的 `visits` 按演奏顺序列出经过的小节，`beats` 记录拍点，`sounds` 记录声音事件，`durationTicks` 表示总时长。可从 `warnings` 中读取警告代码 `code` 和相关小节 `measureIds`。

### getPlaybackBeatAtTick(plan, tick) {#tick}

按 `[startTick, endTick)` 定位当前拍点，包括无声拍。没有对应拍点时返回 `undefined`。反复展开后，同一个小节可能播放多次，可用 `visitIndex` 区分。指定起播小节后，首次播放的索引可从 `plan.visits[0]?.visitIndex` 读取，不一定为 0。

### playbackTicksToSeconds(ticks, bpm) {#seconds}

一个四分音符等于 960 ticks。将 `plan.durationTicks` 和 `plan.bpm` 传入即可得到总秒数。跟踪播放位置时，用 `playbackSecondsToTicks(elapsedSeconds, plan.bpm)` 将已播放的秒数换算成 tick，再调用 `getPlaybackBeatAtTick`。两种换算都需要有效的正 BPM。
