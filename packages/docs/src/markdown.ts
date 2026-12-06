import type { Element, Root } from "hast";
import type { ParsedMarkdown } from "./types";
import GithubSlugger, { slug } from "github-slugger";
import { defaultSchema, sanitize } from "hast-util-sanitize";
import { toString } from "mdast-util-to-string";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { explicitHeadingId } from "./constants";

export type { DocsHeading, DocsSection } from "./types";

const markdown = unified().use(remarkParse).use(remarkGfm).use(remarkRehype).freeze();

function formatBody(body: Root, headings: ParsedMarkdown["headings"]): Root {
  let headingIndex = 0;
  let isFirstElement = true;
  for (const [index, node] of body.children.entries()) {
    if (node.type !== "element") continue;
    if (node.tagName === "h2" || node.tagName === "h3") {
      const heading = headings[headingIndex++];
      node.properties.id = heading.id;
      node.properties.tabIndex = -1;
    }
    if (node.tagName === "p") {
      const [image] = node.children;
      if (node.children.length === 1 && image.type === "element" && image.tagName === "img") {
        // 独立图片段可用标准 Markdown 图片 title 写题注，行内图片仍留在段落里。
        const caption = image.properties.title;
        const figure: Element = { type: "element", tagName: "figure", properties: {}, children: [image] };
        if (typeof caption === "string" && caption) {
          delete image.properties.title;
          figure.children.push({ type: "element", tagName: "figcaption", properties: {}, children: [{ type: "text", value: caption }] });
        }
        body.children[index] = figure;
      } else if (isFirstElement) {
        node.properties.className = ["lede"];
      }
    }
    isFirstElement = false;
  }
  return body;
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
    if (node.type !== "heading" || (node.depth !== 2 && node.depth !== 3)) continue;
    const tail = node.children.at(-1);
    if (tail?.type !== "text") continue;
    const anchor = tail.value.match(explicitHeadingId);
    if (!anchor) continue;
    const [suffix, id] = anchor;
    if (reservedIds.has(id)) throw new Error(`Markdown 章节锚点重复：${id}`);
    reservedIds.add(id);
    authoredIds.set(index, id);
    tail.value = tail.value.slice(0, -suffix.length);
  }

  for (const [index, node] of tree.children.entries()) {
    if (node.type === "heading" && (node.depth === 2 || node.depth === 3)) {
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

  // 正文、目录和搜索来自同一棵树。remark-rehype 默认丢弃原始 HTML，并给脚注 ID 加前缀。
  // 清理属性和链接时保留这些生成的 ID，否则脚注引用和返回链接会失效。
  const cleanBody = sanitize(markdown.runSync(tree), { ...defaultSchema, clobber: [] });
  if (cleanBody.type !== "root") throw new Error("Markdown 转换未生成文档根节点");
  const body = formatBody(cleanBody, headings);
  return { body, headings, intro: intro.join("\n"), sections };
}
