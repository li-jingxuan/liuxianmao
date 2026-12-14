## 安装到项目 {#install}

以 Codex 为例，在项目根目录使用 Bash 或 Zsh 执行。已有同名目录时保留原文件。稀疏检出需要 Git 2.25 或更高版本。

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
  git clone --depth 1 --branch main --filter=blob:none --sparse \
    https://github.com/li-jingxuan/liuxianmao.git "$src"
  git -C "$src" sparse-checkout set skills/lxm-editor
  mkdir -p .agents/skills
  cp -R "$src/skills/lxm-editor" .agents/skills/
)
```

也可以将 [skills/lxm-editor](https://github.com/li-jingxuan/liuxianmao/tree/main/skills/lxm-editor) 整个文件夹复制到助手的 Skills 目录。

## 在编码助手中调用 {#invoke}

按 [Core](/docs/api/core#pack) 或 [React](/docs/api/react) 指南安装项目依赖，把 [理想.lxm](/docs/ideal.lxm) 放到项目根目录。在新会话中输入 `$lxm-editor` 并描述任务。

```text 任务一 · 读谱与校验
$lxm-editor 校验理想.lxm，生成播放计划，输出曲名、声音事件数和全曲时长。
```

```text 任务二 · 嵌入编辑器
$lxm-editor 在 React 19 页面中嵌入编辑器，支持导入理想.lxm。在本地保存已提交的曲谱，刷新后恢复，读取失败时提示我。
```

## 核对结果 {#verify}

读谱应得到「理想」、1376 个声音事件、168 秒。接入编辑器后，导入曲谱、改动一拍再刷新，确认修改保留。仓库另附 [Node.js 示例](https://github.com/li-jingxuan/liuxianmao/tree/main/skills/lxm-editor/examples/core)和 [React 手动保存示例](https://github.com/li-jingxuan/liuxianmao/tree/main/skills/lxm-editor/examples/react)。
