import type { ParsedMarkdown } from "./types";
import GithubSlugger, { slug } from "github-slugger";
import { toString } from "mdast-util-to-string";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { isSectionHeading, takeExplicitId } from "./headings";

export type { DocsHeading, DocsSection } from "./types";

const markdown = unified().use(remarkParse).use(remarkGfm).freeze();

export function parseMarkdown(source: string): ParsedMarkdown {
  const tree = markdown.parse(source);
  const headings: ParsedMarkdown["headings"] = [];
  const sections: ParsedMarkdown["sections"] = [];
  const intro: string[] = [];
  const reservedIds = new Set<string>();
  const authoredIds = new Map<number, string>();
  const slugger = new GithubSlugger();

  // 先保留显式锚点，确保修改章节标题或插入同名小节时，已发布的链接仍可直达。
  for (const [index, node] of tree.children.entries()) {
    if (!isSectionHeading(node)) continue;
    const id = takeExplicitId(node);
    if (!id) continue;
    if (reservedIds.has(id)) throw new Error(`Markdown 章节锚点重复：${id}`);
    reservedIds.add(id);
    authoredIds.set(index, id);
  }

  for (const [index, node] of tree.children.entries()) {
    if (isSectionHeading(node)) {
      const title = toString(node);
      let id = authoredIds.get(index);
      if (!id) {
        const base = slug(title) || "section";
        id = slugger.slug(base);
        while (reservedIds.has(id)) id = slugger.slug(base);
        reservedIds.add(id);
      }
      headings.push({ id, title, depth: node.depth });
      sections.push({ id, title, text: "" });
      continue;
    }
    const text = toString(node).trim();
    if (!text) continue;
    const section = sections.at(-1);
    if (section) section.text = [section.text, text].filter(Boolean).join("\n");
    else intro.push(text);
  }

  return { source, headings, intro: intro.join("\n"), sections };
}
