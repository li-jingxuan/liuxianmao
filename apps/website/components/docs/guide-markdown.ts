import type { Element, ElementContent, Root } from "hast";
import styles from "./guide.module.scss";

function block(
  tagName: string,
  children: ElementContent[],
  className?: string,
): Element {
  return {
    type: "element",
    tagName,
    properties: className ? { className: [className] } : {},
    children,
  };
}

function figures(paragraph: Element): Element {
  // 同段两张图并排，尺寸取自图片地址末尾的 #宽x高。提前占位，深链不因上方图片延迟解码而漂移。
  const nodes = paragraph.children.filter(
    (node) => node.type !== "text" || node.value.trim(),
  );
  if (
    !nodes.length ||
    !nodes.every(
      (node): node is Element =>
        node.type === "element" && node.tagName === "img",
    )
  )
    return paragraph;
  const images = nodes.map((image) => {
    const source = String(image.properties.src);
    const [url, size] = source.split("#");
    if (!/^\d+x\d+$/.test(size))
      throw new Error(`手册配图需要标明尺寸：${source}`);
    const [width, height] = size.split("x").map(Number);
    const caption = image.properties.title;
    delete image.properties.title;
    Object.assign(image.properties, {
      src: url,
      width,
      height,
      loading: caption ? "lazy" : "eager",
    });
    const button = block("button", [image], styles.zoom);
    Object.assign(button.properties, {
      type: "button",
      ariaLabel: `放大查看${image.properties.alt}`,
      ariaHasPopup: "dialog",
    });
    if (!caption) return button;
    const figure = block("figure", [
      button,
      block("figcaption", [{ type: "text", value: String(caption) }]),
    ]);
    figure.properties.style = `width:${width}px`;
    return figure;
  });
  return images.length === 1 ? images[0] : block("div", images, styles.pair);
}

function layout(node: Element): Element {
  if (node.tagName === "p") return figures(node);
  if (node.tagName !== "blockquote") return node;
  // 引用块首段为图片时，保留旁边的步骤、列表和小标题。普通引用沿用提示样式。
  const children = node.children
    .filter((child): child is Element => child.type === "element")
    .map(layout);
  if (children[0]?.tagName === "figure")
    return block(
      "div",
      [children[0], block("div", children.slice(1))],
      styles.beside,
    );
  return block("aside", children);
}

export function rehypeGuide() {
  return (tree: Root) => {
    const output: Element[] = [];
    let section: Element | undefined;
    for (const node of tree.children) {
      if (node.type !== "element") continue;
      if (node.tagName === "h2") {
        const { id } = node.properties;
        // 目录定位到整节；全景没有可见二级标题，四个三级标题由交互图注按选中状态呈现。
        section = block("section", id === "workspace" ? [] : [node]);
        section.properties = { id, tabIndex: -1 };
        node.properties = {};
        output.push(section);
      } else if (!section) {
        node.properties.className = [styles.intro];
        output.push(node);
      } else if (
        section.properties.id !== "workspace" ||
        !section.children.length
      ) {
        section.children.push(layout(node));
      }
    }
    tree.children = output;
  };
}
