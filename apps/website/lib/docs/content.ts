// @env node
import type { DocsEntry } from "../../components/docs/types";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseMarkdown } from "@liuxianmao/docs/markdown";
import { cache } from "react";

// 只允许由目录选出的文章进入文件读取函数，URL 片段不会直接拼到文件路径。
export const readDoc = cache(async (entry: DocsEntry): Promise<ReturnType<typeof parseMarkdown>> => {
  const source = await readFile(path.join(process.cwd(), "content", "docs", entry.group, `${entry.slug}.md`), "utf8");
  return parseMarkdown(source);
});
