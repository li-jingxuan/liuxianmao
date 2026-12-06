import type { DocsHeading } from "@liuxianmao/docs/markdown";
import type { ReactNode } from "react";

export type { DocsHeading } from "@liuxianmao/docs/markdown";

export interface DocsEntry {
  slug: string;
  group: "help" | "api";
  title: string;
  summary: string;
  href: string;
}

export interface DocsGroup {
  id: DocsEntry["group"];
  title: string;
  description: string;
  entries: readonly DocsEntry[];
}

export interface DocsReaderProps {
  groups: readonly DocsGroup[];
  entry: DocsEntry;
  headings: readonly DocsHeading[];
  children: ReactNode;
}

export type CopyStatus = "ready" | "copied" | "selected" | "failed";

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

export type SearchIndexState = { status: "loading" | "error" } | { status: "ready"; entries: DocsSearchIndex };

export interface DocsSearchDialogProps {
  id: string;
  index: Promise<DocsSearchIndex>;
  originPath: string;
  onClose: (href: string | null) => void;
}

export interface DocsSearchContext {
  openSearch: (trigger: HTMLElement | null) => void;
  isOpen: boolean;
  failed: boolean;
}

export interface SearchSession {
  Dialog: typeof import("./DocsSearchDialog").DocsSearchDialog;
  index: Promise<DocsSearchIndex>;
  origin: HTMLElement | null;
  originPath: string;
}
