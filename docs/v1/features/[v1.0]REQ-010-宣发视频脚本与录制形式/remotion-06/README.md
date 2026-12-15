# 六线猫《理想》宣传片 · Remotion 06

**[B 站横版 MP4](liuxianmao.mp4)**　96 秒 · 1920 × 1080 · 30 fps · 2880 帧 · 中文字幕，无旁白

本版沿用 [05 版分镜](../storyboard-05.md) 的原谱与改编对听设计。[B 站参考片](https://www.bilibili.com/video/BV1yq4y1B7vn/) 仅供剪辑参考，未使用其素材。

《理想》在六线猫中实机改编、导出并重新导入。编辑器各操作状态、官网、桌面下载页和 GitHub 均为实机截图。鼠标为后期添加，播放标记按浏览器实测拍点和曲谱 tick 重绘。木吉他由项目试听引擎离线生成，加入少量合成打击乐，混音后保存为 [FLAC](../../../../../scripts/video/public/ideal.flac)。

**公开发布前，请确认《理想》的词曲及编配使用许可。**

## 对拍检查

| 帧号（从 0 起） | 画面与声音                                               |
| --------------- | -------------------------------------------------------- |
| 0 / 80 / 130    | A 原谱起奏 / B 改编起奏 / 第三拍后半拍新增的二弦三品响起 |
| 560–799         | G → C → Asus2 连播                                       |
| 1200–1319       | 第 9 小节，60 BPM                                        |
| 1360–1679       | 第 9–12 小节，90 BPM                                     |
| 2640–2719       | 重听 B 改编                                              |
| 2720–2879       | 品牌尾板                                                 |

## 本地预览与渲染

[scripts/video](../../../../../scripts/video/) 是独立 npm 工程。从仓库根目录进入，按需运行 [package.json](../../../../../scripts/video/package.json) 中的命令。

```sh
cd scripts/video
npm ci           # 按锁文件安装依赖
npm run studio   # 打开 Remotion Studio 预览，按 Ctrl+C 退出
npm run check    # TypeScript 类型检查
npm run render   # 渲染 Ideal 合成
```

默认输出到 `scripts/video/out/liuxianmao.mp4`。交付时将该文件复制到本目录，保留文件名 `liuxianmao.mp4`。
