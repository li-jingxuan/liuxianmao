interface EntryFields {
  slug: string;
  title: string;
  summary: string;
  href: string;
  // 目录使用短标题和摘要。每篇文档另提供完整的搜索标题和描述。
  seoTitle: string;
  seoDescription: string;
}

export interface HelpEntry extends EntryFields {
  group: "help";
}

// 接口参考按包分组，快速接入和 Skills 是独立入口。三处导航和全库搜索共用同一条目。
export interface ApiEntry extends EntryFields {
  group: "api";
  referenceFor?: "core" | "react";
}
export type DocsEntry = HelpEntry | ApiEntry;

export interface DocsGroup {
  id: DocsEntry["group"];
  title: string;
  description: string;
  entries: readonly DocsEntry[];
}

export type DocsSearchIndex = Array<{
  href: string;
  title: string;
  group: string;
  summary: string;
  text: string;
  sections: Array<{ id: string; title: string; text: string }>;
}>;

export interface SearchResult {
  href: string;
  title: string;
  detail: string;
}

export interface SearchableDocument {
  result: SearchResult;
  titleText: string;
  metadataText: string;
  introText: string;
  sections: Array<{
    result: SearchResult;
    headingText: string;
    bodyText: string;
  }>;
}

export type SearchCorpus = readonly SearchableDocument[];

export type SearchIndexState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; corpus: SearchCorpus };

export interface DocsSearchDialogProps {
  id: string;
  corpus: Promise<SearchCorpus>;
  onClose: (href: string | null) => void;
}

export interface DocsSearchContext {
  loadCorpus: () => Promise<SearchCorpus>;
  openSearch: (trigger: HTMLElement | null) => void;
  isOpen: boolean;
  failed: boolean;
}

export interface SearchRequest {
  origin: HTMLElement | null;
  originPath: string;
}

export interface SearchSession {
  request: SearchRequest;
  Dialog: typeof import("./docs-search-dialog").DocsSearchDialog;
  corpus: Promise<SearchCorpus>;
}
