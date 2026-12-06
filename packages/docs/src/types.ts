import type { Root } from "hast";

export interface DocsHeading {
  id: string;
  title: string;
  depth: 2 | 3;
}

export interface DocsSection extends Omit<DocsHeading, "depth"> {
  text: string;
}

export interface ParsedMarkdown {
  body: Root;
  headings: DocsHeading[];
  intro: string;
  sections: DocsSection[];
}
