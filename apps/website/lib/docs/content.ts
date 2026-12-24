// @env node
import type { DocsEntry } from "../../components/docs/types";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import { parseMarkdown } from "./markdown";

// 正文从网站的 data/docs 读取。分组和文件名由文档目录提供，不直接使用 URL 片段。
export const readDoc = cache(
  async (entry: DocsEntry): Promise<ReturnType<typeof parseMarkdown>> => {
    const source = await readFile(
      path.join(process.cwd(), "data", "docs", entry.group, `${entry.slug}.md`),
      "utf8",
    );
    return parseMarkdown(source);
  },
);
