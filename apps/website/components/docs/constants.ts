import type { CopyStatus } from "./types";

export const editorPreview = { src: "/assets/marketing/editor-920.webp", width: 920, height: 495 } as const;

export const codeLanguages: Readonly<Record<string, string>> = {
  sh: "Shell",
  bash: "Shell",
  ts: "TypeScript",
  tsx: "TSX",
  js: "JavaScript",
  jsx: "JSX",
};

export const copyStatusLabels: Record<CopyStatus, string> = {
  ready: "复制代码",
  copied: "已复制",
  selected: "已选中，请手动复制",
  failed: "无法复制，请手动选择",
};

export const searchDialogId = "docs-search-dialog";
export const searchTriggerSelector = "[data-docs-search-trigger]";
