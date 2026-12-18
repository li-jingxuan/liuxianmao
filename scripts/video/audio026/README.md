# REQ-026《理想》音乐与同步表

在仓库根目录运行。`scripts/video` 需要已按锁文件装好依赖，并有 Remotion 的 Chromium。请使用带 `ebur128`、`flac` 和 `s24le` 的完整 FFmpeg，若已经在 PATH 中可省去 `export`。

```sh
export FFMPEG=/path/to/ffmpeg
node scripts/video/audio026/render.mjs
node scripts/video/audio026/check.mjs
```

单独运行 `node scripts/video/audio026/plan.mjs` 可以先生成 `src/req026/score.json`。完整渲染会同时生成这份表、`public/req026/ideal.flac` 和本目录的 `proof.json`。路径均相对于 `scripts/video`。验收脚本只读，可独立重跑。

## 剪辑与同步

- 直接读取 `packages/lxm-editor/example/ideal-score.lxm.json`，以 58 BPM 调用产品播放规划器，取最前面 26 次完整小节访问。它们恰好对应书写小节 1 至 26。第 17、18、19、20 小节分别从第 1986、2110、2234、2359 帧开始。
- 从第 0 帧以原速、单位增益播放，整片为 3228 帧，30 fps。每拍 960 tick，4/4，按绝对 tick 计算音频采样点和视频帧，视频末端四舍五入产生的约 13.8 ms 由尾响填充。无需调整音乐速度，也无需重复淡出。
- `measure` 是从 1 开始的书写小节号。`frame` 是从 0 开始的全片绝对帧。`beats` 保留全部 TAB 拍点，包括休止和连线；`tick` 是拍点在小节内的位置。一个拍点可对应多根弦，琶音和扫弦保留引擎给出的弦间时差。

## 复现和验收

实测环境为 macOS arm64、Node 24.14.1、Remotion 4.0.550、Chrome Headless Shell 158.0.8127.2-remotion-v3、FFmpeg 7.1。`CHROME` 可指定浏览器可执行文件。不同平台、浏览器的 Ogg 解码及浮点计算可能造成最低有效位变化。以上环境连续三次渲染的 FLAC SHA-256 均为 `5f0a04b0de4ab3e180532c750093011ec1ce944bd306ba9415b55242bd0517b0`。

`proof.json` 记录原谱文件、引擎实际创建的声部与起止采样点、交付文件解码后的双声道交错 24 位 PCM 的 SHA-256。`check.mjs` 从原谱的弦、品和和弦指法重新核验 364 个声部，检查 319 个 TAB 拍点，并对交付波形测量起音、收尾、左右声道相关性、七组重复起音的时差、综合响度和真峰值。
