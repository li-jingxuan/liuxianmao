import type { DocsEntry, DocsGroup } from "../../components/docs/types";

const entries: readonly DocsEntry[] = [
  { slug: "getting-started", group: "help", title: "编辑器快速入门", summary: "新建曲谱、录入 TAB、试听", href: "/docs/help/getting-started" },
  { slug: "score-files", group: "help", title: "曲谱导入与导出", summary: ".lxm 原谱、PNG、A4 打印与 PDF", href: "/docs/help/score-files" },
  { slug: "core", group: "api", title: "JavaScript Core API", summary: "@liuxianmao/lxm-editor", href: "/docs/api/core" },
  { slug: "react", group: "api", title: "React 编辑器 API", summary: "@liuxianmao/lxm-editor-react", href: "/docs/api/react" },
];

export const docsGroups: readonly DocsGroup[] = [
  { id: "help", title: "使用帮助", description: "从新建曲谱到保存、导出和打印。", entries: entries.filter((entry) => entry.group === "help") },
  { id: "api", title: "API 文档", description: "处理 .lxm 曲谱，或把编辑工作区嵌入应用。", entries: entries.filter((entry) => entry.group === "api") },
];

export const docsEntries = entries;
