import type { DocsEntry, DocsGroup } from "../../components/docs/types";

// 概览、正文路径和搜索索引共用目录顺序。每条文档都需要独立的搜索文案。
function group<T extends DocsEntry["group"]>(group: {
  id: T;
  title: string;
  description: string;
  entries: Omit<Extract<DocsEntry, { group: T }>, "group" | "href">[];
}) {
  return {
    ...group,
    entries: group.entries.map((entry) => ({
      ...entry,
      group: group.id,
      href: `/docs/${group.id}/${entry.slug}`,
    })),
  };
}

export const docsGroups: readonly DocsGroup[] = [
  group({
    id: "help",
    title: "使用帮助",
    description: "跟着《理想》认识工作台，练习写谱、试听和导出。",
    entries: [
      {
        slug: "getting-started",
        title: "初识六线猫",
        summary: "工作台全景与第一个音",
        seoTitle: "吉他六线谱入门：选中第一个音并试听｜六线猫使用手册",
        seoDescription:
          "在六线猫在线吉他谱编辑器中打开《理想》，对照工作台全景认识工具栏和编辑面板。在六线谱（TAB）上找到第 2 弦第 3 品，选中第一个音并试听前奏。",
      },
      {
        slug: "basics",
        title: "编辑器基础",
        summary: "读谱、选区、试听与曲谱文件",
        seoTitle: "六线谱读谱与编辑：保存原谱、导出图片和打印｜六线猫使用手册",
        seoDescription:
          "用六线猫编辑吉他六线谱（TAB）、简谱、和弦与歌词，从指定小节开始试听。学习保存和导入 .lxm 原谱、导出 A4 PNG 图片。系统支持时，还可通过打印窗口另存为 PDF。",
      },
      {
        slug: "practice",
        title: "编辑技巧与设置",
        summary: "快捷键、节奏型、小节与调速练习",
        seoTitle: "吉他谱编辑练习：拆分节拍、复制小节与调速｜六线猫使用手册",
        seoDescription:
          "在六线猫吉他谱编辑器中，用快捷键输入休止符，用「两个八分」节奏型拆拍后补音，练习复制和增删小节。了解如何临时放慢试听速度，或修改曲谱速度（BPM）并导出 .lxm 保存。",
      },
    ],
  }),
  group({
    id: "api",
    title: "API 文档",
    description: "读写 .lxm 曲谱、嵌入编辑器，或使用 Skills 辅助接入。",
    entries: [
      {
        slug: "core",
        title: "JavaScript Core API",
        summary: "@liuxianmao/lxm-editor",
        seoTitle: "JavaScript Core 快速接入与 .lxm 吉他谱读写｜六线猫 API 文档",
        seoDescription:
          "在 Node.js 中用六线猫 JavaScript Core 读取和校验 .lxm 吉他谱。按示例从源码构建 @liuxianmao/lxm-editor，载入《理想》并生成播放计划。",
      },
      {
        slug: "react",
        title: "React 编辑器 API",
        summary: "@liuxianmao/lxm-editor-react",
        seoTitle: "在 React 19 中嵌入吉他谱编辑器｜六线猫 API 文档",
        seoDescription:
          "在 React 19 应用中嵌入六线猫吉他谱编辑器。按示例安装同版本的 Core 和 React 包，导入样式，创建编辑会话并挂载 LxmEditor，随后导入 .lxm 曲谱。",
      },
      {
        slug: "skills",
        title: "Skills 接入",
        summary: "用 lxm-editor 辅助编程",
        seoTitle: "在 Codex 中安装和使用 lxm-editor Skill｜六线猫 API 文档",
        seoDescription:
          "将六线猫 lxm-editor Skill 安装到项目的 .agents/skills 目录，在 Codex 中调用 $lxm-editor。用《理想》验证读谱结果，或让助手生成 React 编辑器接入代码。",
      },
      {
        slug: "document",
        referenceFor: "core",
        title: "读写与校验",
        summary: "加载 .lxm，校验 Schema，迁移旧谱并保存快照。",
        seoTitle: ".lxm 曲谱读写、Schema 校验与版本迁移｜六线猫 Core API",
        seoDescription:
          "六线猫 Core 的 loadDocument 接收 UTF-8 JSON 文本，校验 Schema 8 曲谱并返回文档或错误列表。Schema 4–7 旧谱需先解析，再用 upgradeDocumentToCurrent 迁移。",
      },
      {
        slug: "commands",
        referenceFor: "core",
        title: "编辑命令",
        summary: "从当前谱面定位拍点，提交品位修改并检查结果。",
        seoTitle: "用 applyScoreCommand 编辑六线谱音符｜六线猫 Core API",
        seoDescription:
          "用六线猫 Core 的 applyScoreCommand 执行 SetNote 命令，在指定拍点和弦上写入品位。提交时传入当前修订号，再根据 ok 和 changed 判断是否更新曲谱。",
      },
      {
        slug: "history",
        referenceFor: "core",
        title: "撤销与重做",
        summary: "记录修改前的快照，在历史队列中恢复文档。",
        seoTitle: "曲谱编辑历史、撤销与重做｜六线猫 Core API",
        seoDescription:
          "六线猫 Core 用 transitionDocumentHistory 更新撤销和重做队列，应用需同步切换当前文档。保存编辑前的快照后，就能撤销和重做品位修改。",
      },
      {
        slug: "layout",
        referenceFor: "core",
        title: "布局与命中",
        summary: "排版六线谱，用逻辑坐标定位拍点和弦号。",
        seoTitle: "用 hitTestLayout 定位六线谱上的拍点与弦号｜六线猫 Core API",
        seoDescription:
          "用六线猫 Core 的 buildLayout 排版吉他六线谱，再用 hitTestLayout 将谱面坐标转换为拍点和弦号。示例通过弦格中心坐标核对光标位置与点击结果。",
      },
      {
        slug: "scene",
        referenceFor: "core",
        title: "绘制与分页",
        summary: "生成谱面图元，按 A4 页面排列完整谱行。",
        seoTitle: "六线谱绘制与 A4 分页｜六线猫 Core API",
        seoDescription:
          "六线猫 Core 用 buildScoreScene 生成谱首和谱行图元，用 paginateLayout 将完整谱行分配到 A4 页面。分页成功时读取页数，失败时查看 diagnostics 中的问题代码。",
      },
      {
        slug: "playback",
        referenceFor: "core",
        title: "播放计划",
        summary: "展开反复，计算总时长和声音事件，跟踪播放位置。",
        seoTitle:
          "用 createPlaybackPlan 计算曲谱时长与播放位置｜六线猫 Core API",
        seoDescription:
          "六线猫 Core 的 createPlaybackPlan 展开反复，生成拍点和声音事件，音源由应用调度。用《理想》演示如何将 ticks 换算为秒，并区分整曲和首小节的事件数。",
      },
      {
        slug: "session",
        referenceFor: "react",
        title: "组件与会话",
        summary: "在 React 应用中创建工作区，载入曲谱并切换文档。",
        seoTitle:
          "LxmEditor 组件与编辑会话 createEditorSession｜六线猫 React API",
        seoDescription:
          "在 React 组件中用 createEditorSession 创建稳定的编辑会话并传给六线猫 LxmEditor。挂载后调用 replaceDocument 切换曲谱，校验失败时保留原文档和历史。",
      },
      {
        slug: "events",
        referenceFor: "react",
        title: "订阅与保存",
        summary: "监听已提交的变更，在浏览器中保存和恢复曲谱。",
        seoTitle: "订阅编辑事件、自动保存与恢复曲谱｜六线猫 React API",
        seoDescription:
          "订阅六线猫 React 编辑会话的 change 事件，将已提交的曲谱保存到 localStorage。示例包含刷新后恢复文档、处理读写错误和组件卸载时取消订阅的代码。",
      },
      {
        slug: "toolbar",
        referenceFor: "react",
        title: "自定义工具栏",
        summary: "替换编辑按钮，保留谱面、属性侧栏和试听。",
        seoTitle: "自定义 LxmEditor 工具栏与撤销按钮｜六线猫 React API",
        seoDescription:
          "通过六线猫 LxmEditor 的 toolbar 属性自定义 React 编辑器工具栏。用撤销和重做按钮演示如何根据只读状态、操作限制和编辑历史启用或禁用控件。",
      },
      {
        slug: "files",
        referenceFor: "react",
        title: "文件与多实例",
        summary: "在工作区之外导入曲谱，管理多个独立会话。",
        seoTitle: "导入 .lxm 文件与管理多个编辑器实例｜六线猫 React API",
        seoDescription:
          "用六线猫 LxmEditorFileActions 在 React 工作区外导入 .lxm 曲谱。单个文件最大 10 MiB，最多 1,000 小节。为多个编辑器分别创建会话，可隔离历史和剪贴板。",
      },
      {
        slug: "host",
        referenceFor: "react",
        title: "资源与桌面端",
        summary: "配置导航、和弦库和音源，接入 Electron 宿主。",
        seoTitle: "配置和弦库、音源与 Electron 桌面端集成｜六线猫 React API",
        seoDescription:
          "六线猫 React 编辑器默认按需加载和弦库与吉他采样。用 navigation 和 resources 配置站内导航与资源路径，或通过 EditorHost 对接 Electron 的文件打开和保存操作。",
      },
    ],
  }),
];

export const docsEntries: readonly DocsEntry[] = docsGroups.flatMap(
  ({ entries }) => entries,
);
