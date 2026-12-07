import type { Element, Root } from "hast";
import type { Root as MarkdownRoot } from "mdast";
import type { DocsHeading } from "./types";
import { defaultSchema, sanitize } from "hast-util-sanitize";
import { isSectionHeading, takeExplicitId } from "./headings";

export function remarkSectionIds(
  headings: readonly DocsHeading[],
): (tree: MarkdownRoot) => void {
  return (tree: MarkdownRoot) => {
    // 直接采用索引分配的 ID。只遍历根级章节，引用块内的标题和后续生成的脚注不会占用索引。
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

export function rehypeDocsBody(): (tree: Root) => Root {
  return (tree) => {
    // 清理原始 HTML 节点及不允许的属性和协议。脚注已有 user-content- 前缀，再加一次会破坏往返链接。
    const body = sanitize(tree, { ...defaultSchema, clobber: [] });
    if (body.type !== "root") throw new Error("Markdown 转换未生成文档根节点");
    let isFirstElement = true;
    for (const [index, node] of body.children.entries()) {
      if (node.type !== "element") continue;
      if (node.tagName === "p") {
        const [image] = node.children;
        if (
          node.children.length === 1 &&
          image.type === "element" &&
          image.tagName === "img"
        ) {
          // 独立图片段可用标准 Markdown 图片 title 写题注，行内图片仍留在段落里。
          const caption = image.properties.title;
          const figure: Element = {
            type: "element",
            tagName: "figure",
            properties: {},
            children: [image],
          };
          if (typeof caption === "string" && caption) {
            delete image.properties.title;
            figure.children.push({
              type: "element",
              tagName: "figcaption",
              properties: {},
              children: [{ type: "text", value: caption }],
            });
          }
          body.children[index] = figure;
        } else if (isFirstElement) {
          node.properties.className = ["lede"];
        }
      }
      isFirstElement = false;
    }
    return body;
  };
}
