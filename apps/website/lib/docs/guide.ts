import type { HelpEntry } from "../../components/docs/types";
import type { ParsedMarkdown } from "./markdown";

export interface GuideChapter extends Pick<
  HelpEntry,
  "slug" | "href" | "title"
> {
  intro: string;
  sections: Array<ParsedMarkdown["sections"][number] & { depth: 2 | 3 }>;
}

// 旧锚点与新标题含义不同时在此改名。沿用原名的小标题直接从目录查找，避免维护两份地址表。
const aliases = new Map([
  ["workspace-tools", "tools"],
  ["write-tab", "shortcuts"],
  ["note-duration", "rest"],
  ["rhythm-patterns", "rhythm"],
  ["playing-techniques", "ideal-example"],
  ["play-score", "play"],
  ["score-files", "files"],
]);

export function guideDestination(
  chapters: GuideChapter[],
  fragment: string,
  legacyFiles: boolean,
) {
  const id = aliases.get(fragment) ?? fragment;
  const chapter = chapters.find((item) =>
    item.sections.some((section) => section.id === id),
  );
  if (chapter) return `${chapter.href}#${encodeURIComponent(id)}`;
  // 兼容评审稿分享的章节片段及旧版仅指向文件页、没有片段的链接。
  if (legacyFiles) return "/docs/help/basics#files";
  return chapters.find(
    (item) => item.slug === (id === "start" ? "getting-started" : id),
  )?.href;
}
