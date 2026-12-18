import type { Heading, Root, RootContent } from "mdast";
import GithubSlugger, { slug } from "github-slugger";
import { toString } from "mdast-util-to-string";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";

export interface DocsHeading {
  id: string;
  title: string;
  depth: 2 | 3;
}

export interface ParsedMarkdown {
  source: string;
  headings: DocsHeading[];
  intro: string;
  sections: Array<{ id: string; title: string; text: string }>;
}

const explicitHeadingId = /\s+\{#([a-z][a-z\d-]*)\}$/;
const markdown = unified().use(remarkParse).use(remarkGfm).freeze();

function isSectionHeading(
  node: RootContent,
): node is Heading & { depth: 2 | 3 } {
  return node.type === "heading" && (node.depth === 2 || node.depth === 3);
}

// 只识别标题末尾普通文本中的锚点。行内代码里的 {#id} 应按原文显示。
function takeExplicitId(heading: Heading): string | undefined {
  const tail = heading.children.at(-1);
  if (tail?.type !== "text") return;
  const anchor = tail.value.match(explicitHeadingId);
  if (!anchor) return;
  tail.value = tail.value.slice(0, -anchor[0].length);
  return anchor[1];
}

// 图片的标题会作为图注展示。递归收集并排截图、引用块内的图注，让两种搜索都能命中。
function captions(node: RootContent): string[] {
  if (node.type === "image" && node.title) return [node.title];
  return "children" in node ? node.children.flatMap(captions) : [];
}

function searchText(node: RootContent): string {
  // 搜索摘要没有表格边框。相邻单元格直接拼接会把「0 到 9」和「0 为空弦」误读成「0 到 90」。
  // 仅在单元格与块级内容之间分隔，保留同一段内链接、加粗文字和行内代码的原有连续性。
  switch (node.type) {
    case "tableRow":
      return node.children.map((cell) => toString(cell)).join(" · ");
    case "table":
    case "list":
    case "listItem":
    case "blockquote":
      return node.children.map(searchText).join("\n");
    default:
      return toString(node);
  }
}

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
    const text = [searchText(node), ...captions(node)].join("\n").trim();
    if (!text) continue;
    const section = sections.at(-1);
    if (section) section.text = [section.text, text].filter(Boolean).join("\n");
    else intro.push(text);
  }

  return { source, headings, intro: intro.join("\n"), sections };
}

export function remarkSectionIds(headings: readonly DocsHeading[]) {
  return (tree: Root) => {
    // 使用索引分配的 ID，保证目录和搜索都指向同一标题。引用块和脚注内的标题不占用索引。
    // tabindex 允许目录和搜索将键盘焦点移至章节，同时不会在正常 Tab 导航中增加停靠点。
    let index = 0;
    for (const node of tree.children) {
      if (!isSectionHeading(node)) continue;
      takeExplicitId(node);
      node.data = {
        ...node.data,
        hProperties: { id: headings[index++].id, tabIndex: -1 },
      };
    }
  };
}
