## 安装到项目 {#install}

以 Codex 为例，将 `lxm-editor` Skill 安装到项目的 `.agents/skills/` 目录。以下命令只复制与 Core 和 React 编辑器 `1.0.1` 对应的 Skill 目录，遇到同名目录会跳过安装。

在项目根目录使用 Bash 或 Zsh 执行。稀疏检出需要 Git 2.25 或更高版本。

```sh
(
  set -e
  dest=.agents/skills/lxm-editor
  if [ -e "$dest" ] || [ -L "$dest" ]; then
    echo "已有 $dest，跳过安装"
    exit 0
  fi
  src=$(mktemp -d "${TMPDIR:-/tmp}/lxm.XXXXXXXX")
  trap 'rm -rf "$src"' EXIT
  git clone --filter=blob:none --sparse \
    https://github.com/li-jingxuan/liuxianmao.git "$src"
  git -C "$src" checkout --detach 701eafb3c83ce5f7ab57589033bbdb54828f5985
  git -C "$src" sparse-checkout set skills/lxm-editor
  mkdir -p .agents/skills
  cp -R "$src/skills/lxm-editor" .agents/skills/
)
```

如果已经按快速接入指南检出源码，也可将仓库中的 [skills/lxm-editor](https://github.com/li-jingxuan/liuxianmao/tree/main/skills/lxm-editor) 整个文件夹复制到助手的 Skills 目录。确认项目中存在 `.agents/skills/lxm-editor/SKILL.md`。

## 在编码助手中调用 {#invoke}

Skill 提供接入说明和示例。应用还需要安装本地 `.tgz` 包。只读写曲谱时，按 [Core 本地安装指南](/docs/api/core#pack) 操作。要嵌入工作区，按 [React 安装指南](/docs/api/react) 安装两个包。

把 [理想.lxm](/docs/ideal.lxm) 放在项目根目录。在新的 Codex 会话中输入 `$lxm-editor`，选择以下一项任务。

```text 任务一 · 读谱与校验
$lxm-editor 使用项目已安装的 Core 校验理想.lxm，生成播放计划，输出曲名、声音事件数和全曲时长。
```

```text 任务二 · 嵌入编辑器
$lxm-editor 使用项目已安装的编辑器包，在 React 19 页面中嵌入编辑器，支持导入理想.lxm。在本地保存已提交的曲谱，刷新后恢复，读取失败时提示我。
```

## 核对结果 {#verify}

读谱结果应为曲名「理想」、1376 个声音事件、全曲时长约 260.69 秒。接入编辑器后，导入曲谱、修改一拍并提交，再刷新页面，检查修改是否保留。

仓库另附 [Node.js 示例](https://github.com/li-jingxuan/liuxianmao/tree/701eafb3c83ce5f7ab57589033bbdb54828f5985/skills/lxm-editor/examples/core) 和 [React 手动保存示例](https://github.com/li-jingxuan/liuxianmao/tree/701eafb3c83ce5f7ab57589033bbdb54828f5985/skills/lxm-editor/examples/react)。React 示例需要点击「保存本地快照」才会保存修改。
