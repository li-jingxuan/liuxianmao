## 接入示例 {#example}

按[快速接入](/docs/api/core)准备 [理想.lxm](/docs/ideal.lxm)，运行 `node playback.mjs`。程序先输出整谱速度、事件数和秒数，再输出第一小节的事件数。

```js playback.mjs
import { readFile } from "node:fs/promises";
import * as lxm from "@liuxianmao/lxm-editor";

const result = lxm.loadDocument(await readFile("理想.lxm", "utf8"));
if (!result.ok) throw new Error(result.errors.join("\n"));
const plan = lxm.createPlaybackPlan(result.document);
const seconds = lxm.playbackTicksToSeconds(plan.durationTicks, plan.bpm);
console.log(plan.bpm, plan.sounds.length, seconds);
console.log(plan.sounds.filter((s) => s.visitIndex === 0).length);
```

> 预期输出 `90 1376 168` 和 `10`

### createPlaybackPlan(source, options?) {#plan}

传入整份曲谱时使用首轨，也可直接传入一条轨道。`bpm` 限制在 20–300，未指定时取曲谱速度，缺省为 90。`startMeasureId` 指定起播小节。结果含 `beats`、`sounds`、`visits`、`durationTicks` 和 `warnings`。应用负责调度音源。

### getPlaybackBeatAtTick(plan, tick) {#tick}

按左闭右开区间定位拍点，包括无声拍。时间线之外返回 `undefined`。反复展开后，同一小节可能有多个 `visitIndex`。

### playbackTicksToSeconds(ticks, bpm) {#seconds}

一个四分音符等于 960 ticks。反向换算可用 `playbackSecondsToTicks`。两种换算都需要有效的正 BPM。
