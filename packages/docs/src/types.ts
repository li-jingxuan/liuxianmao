import type { Components } from "react-markdown";

export interface DocsHeading {
  id: string;
  title: string;
  depth: 2 | 3;
}

export interface DocsSection extends Omit<DocsHeading, "depth"> {
  text: string;
}

export interface ParsedMarkdown {
  source: string;
  headings: DocsHeading[];
  intro: string;
  sections: DocsSection[];
}

export interface MarkdownContentProps {
  markdown: ParsedMarkdown;
  components?: Components;
}
