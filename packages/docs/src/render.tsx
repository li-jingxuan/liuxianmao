import type { ReactElement } from "react";
import type { MarkdownContentProps } from "./types";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { rehypeDocsBody, remarkSectionIds } from "./markdown-plugins";

export type { MarkdownContentProps } from "./types";

export function MarkdownContent({
  markdown,
  components,
}: MarkdownContentProps): ReactElement {
  // 正文在服务端解析，复用索引分配的章节 ID，使目录和搜索结果定位到同一标题。
  return (
    <Markdown
      components={components}
      remarkPlugins={[remarkGfm, [remarkSectionIds, markdown.headings]]}
      rehypePlugins={[rehypeDocsBody]}
      skipHtml
    >
      {markdown.source}
    </Markdown>
  );
}
