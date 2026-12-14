import type { Root } from "hast";
import type { ReactElement } from "react";
import type { ParsedMarkdown } from "../../lib/docs/markdown";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import { remarkSectionIds } from "../../lib/docs/markdown";
import { sitePath } from "../../lib/site-path";
import { DocsCodeBlock } from "./docs-code-block";
import { rehypeGuide } from "./guide-markdown";
import { GuideMap } from "./guide-map";
import { ApiSample } from "./api-sample";

function rehypeImageCaptions() {
  return (tree: Root) => {
    for (const [index, paragraph] of tree.children.entries()) {
      if (paragraph.type !== "element" || paragraph.tagName !== "p") continue;
      if (paragraph.children.length !== 1) continue;

      const [image] = paragraph.children;
      if (image.type !== "element" || image.tagName !== "img") continue;
      const caption = image.properties.title;
      if (typeof caption !== "string" || !caption) continue;

      // 独立图片用 Markdown 图片的 title 生成可见题注，保留原有 alt；行内图片仍使用 title 属性。
      delete image.properties.title;
      tree.children[index] = {
        type: "element",
        tagName: "figure",
        properties: {},
        children: [
          image,
          {
            type: "element",
            tagName: "figcaption",
            properties: {},
            children: [{ type: "text", value: caption }],
          },
        ],
      };
    }
  };
}

function docsUrl(url: string): string | undefined {
  // 先让 ReactMarkdown 拦截不安全协议，再给站内根相对链接和资源加部署前缀。
  // 外部链接、相对地址和章节片段保留原样；被拦截的 URL 不生成空的目标属性。
  const safeUrl = defaultUrlTransform(url);
  if (url && !safeUrl) return undefined;
  return safeUrl.startsWith("/") && !safeUrl.startsWith("//")
    ? sitePath(safeUrl)
    : safeUrl;
}

export function DocsMarkdown({
  markdown,
  guide = false,
  api,
}: {
  markdown: ParsedMarkdown;
  guide?: boolean;
  api?: { showPreview: boolean };
}): ReactElement {
  // 正文由 ReactMarkdown 输出标准 HTML。关闭原始 HTML，正文作者只能通过 Markdown 生成元素。
  return (
    <ReactMarkdown
      components={{
        pre: ({ children }) => <DocsCodeBlock>{children}</DocsCodeBlock>,
        ...(api && {
          pre: ({ node, children }) =>
            node ? <ApiSample node={node} /> : <pre>{children}</pre>,
          a: ({ href, children }) => {
            // 部署关闭谱例预览时，源码构建路径仍带同一份《理想》，不展示会返回 404 的附件。
            if (href === sitePath("/docs/ideal.lxm"))
              return api.showPreview ? (
                <a href={href} download="理想.lxm">
                  {children}
                </a>
              ) : (
                <>
                  <code>理想.lxm</code>（将源码中的{" "}
                  <code>packages/lxm-editor/example/ideal-score.lxm.json</code>{" "}
                  复制并改为此名）
                </>
              );
            return <a href={href}>{children}</a>;
          },
        }),
        ...(guide && {
          code: ({ children }) => <kbd>{children}</kbd>,
          section: ({ id, children }) => (
            <section id={id} tabIndex={-1}>
              {id === "workspace" ? (
                <GuideMap
                  pins={markdown.sections.filter(({ id }) =>
                    id.startsWith("pin-"),
                  )}
                >
                  {children}
                </GuideMap>
              ) : (
                children
              )}
            </section>
          ),
        }),
      }}
      remarkPlugins={[remarkGfm, [remarkSectionIds, markdown.headings]]}
      rehypePlugins={[guide ? rehypeGuide : rehypeImageCaptions]}
      urlTransform={docsUrl}
      skipHtml
    >
      {markdown.source}
    </ReactMarkdown>
  );
}
