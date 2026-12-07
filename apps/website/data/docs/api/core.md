用 JavaScript 读取和校验 `.lxm`、提交编辑命令，或以布局和播放计划搭建自有谱面。

## 安装候选包 {#install}

1.0 正式版尚未发布到公共 npm 注册表。拿到候选包后，把它放入仓库外的空目录运行以下命令。建议使用 Node.js 22 或更新版本。

```sh
npm init -y
npm install --omit=dev ./liuxianmao-lxm-editor-1.0.0.tgz
```

## 读取与校验曲谱 {#load-document}

`loadDocument` 接收 `.lxm` 的 UTF-8 JSON 文本，执行版本检查、结构和语义校验。

```ts
import { loadDocument } from "@liuxianmao/lxm-editor";

const result = loadDocument(jsonText);
if (result.ok) {
  console.log(result.document.score.title);
} else {
  console.error(result.errors);
}
```

> Core 的包版本与曲谱 Schema 独立。常规加载要求 Schema 8。已解析的 Schema 4–7 曲谱可通过 `upgradeDocumentToCurrent` 显式升级。

## 常用 API {#public-api}

| 名称 | 用途 |
| --- | --- |
| `applyScoreCommand` | 提交编辑命令，例如用 `LXMScoreCommandEnum.SetNote` 写入 TAB 品位。 |
| `buildLayout`、`hitTestLayout` | 生成谱面布局，定位点击命中的拍点与弦号。 |
| `buildScoreScene` | 获取绘制谱面所需图元。 |
| `createPlaybackPlan` | 生成播放时间线，由宿主调度声音。 |
