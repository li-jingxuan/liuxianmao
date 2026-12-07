import type { DocsEntry, DocsGroup } from "../../components/docs/types";

const catalog = [
  {
    id: "help",
    title: "使用帮助",
    description: "从新建曲谱到保存、导出和打印。",
    entries: [
      {
        slug: "getting-started",
        title: "编辑器快速入门",
        summary: "新建曲谱、录入 TAB、试听",
      },
      {
        slug: "score-files",
        title: "曲谱导入与导出",
        summary: ".lxm 原谱、PNG、A4 打印与 PDF",
      },
    ],
  },
  {
    id: "api",
    title: "API 文档",
    description: "处理 .lxm 曲谱，或把编辑工作区嵌入应用。",
    entries: [
      {
        slug: "core",
        title: "JavaScript Core API",
        summary: "@liuxianmao/lxm-editor",
      },
      {
        slug: "react",
        title: "React 编辑器 API",
        summary: "@liuxianmao/lxm-editor-react",
      },
    ],
  },
] as const;

// 概览、正文路径和搜索索引共用目录顺序。链接由分组和 slug 生成，与正文路由保持一致。
export const docsGroups: readonly DocsGroup[] = catalog.map(
  ({ entries, ...group }) => ({
    ...group,
    entries: entries.map((entry) => ({
      ...entry,
      group: group.id,
      href: `/docs/${group.id}/${entry.slug}`,
    })),
  }),
);

export const docsEntries: readonly DocsEntry[] = docsGroups.flatMap(
  ({ entries }) => entries,
);
