import type { Heading, RootContent } from "mdast";
import { explicitHeadingId } from "./constants";

export function isSectionHeading(
  node: RootContent,
): node is Heading & { depth: 2 | 3 } {
  return node.type === "heading" && (node.depth === 2 || node.depth === 3);
}

// 只识别标题末尾普通文本中的锚点。行内代码里的 {#id} 应按原文显示。
export function takeExplicitId(heading: Heading): string | undefined {
  const tail = heading.children.at(-1);
  if (tail?.type !== "text") return;
  const anchor = tail.value.match(explicitHeadingId);
  if (!anchor) return;
  tail.value = tail.value.slice(0, -anchor[0].length);
  return anchor[1];
}
