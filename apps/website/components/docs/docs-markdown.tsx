import type { MarkdownContentProps } from "@liuxianmao/docs/render";
import type { ReactElement } from "react";
import { MarkdownContent } from "@liuxianmao/docs/render";
import Image from "next/image";
import Link from "next/link";
import { isValidElement } from "react";
import { sitePath } from "../../lib/site-path";
import { DocsCopyButton } from "./docs-copy-button";
import { codeLanguages, editorPreview } from "./constants";

type CodeProps = { className?: string; children?: string };

const components: NonNullable<MarkdownContentProps["components"]> = {
  a: ({ node: _node, href, children, ...props }) =>
    href?.startsWith("/") && !href.startsWith("//") ? (
      <Link href={href} {...props}>
        {children}
      </Link>
    ) : (
      <a href={href} {...props}>
        {children}
      </a>
    ),
  img: ({ src: imageSource, alt, title }) => {
    // Markdown 图片地址来自已清理的 URL，React 的 img 类型还允许非文本资源。
    const src = typeof imageSource === "string" ? imageSource : undefined;
    if (src === editorPreview.src) {
      return (
        <Image
          src={sitePath(src)}
          alt={alt ?? ""}
          title={title}
          width={editorPreview.width}
          height={editorPreview.height}
          unoptimized
        />
      );
    }
    const url =
      src?.startsWith("/") && !src.startsWith("//") ? sitePath(src) : src;
    // 用户在 Markdown 中可以放其它站内或外部图片，只有已有尺寸的素材使用 next/image。
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={alt ?? ""} title={title} loading="lazy" />;
  },
  pre: ({ children }) => {
    if (!isValidElement<CodeProps>(children) || children.type !== "code")
      return <pre>{children}</pre>;
    // Markdown 转换为围栏代码块时会附加一个换行。显示和复制使用相同文本，保留原有空行。
    const content = (children.props.children ?? "").replace(/\n$/, "");
    const language = (children.props.className ?? "").replace(/^language-/, "");
    return (
      <div className="code-block">
        <div className="code-head">
          <span>{codeLanguages[language] ?? (language || "代码")}</span>
          <DocsCopyButton text={content} />
        </div>
        <pre tabIndex={0}>
          <code className={language ? `language-${language}` : undefined}>
            {content}
          </code>
        </pre>
      </div>
    );
  },
  table: ({ node: _node, ...props }) => (
    <div
      className="table-scroll"
      tabIndex={0}
      role="region"
      aria-label="文档表格"
    >
      <table {...props} />
    </div>
  ),
  th: ({ node: _node, ...props }) => <th scope="col" {...props} />,
};

export function DocsMarkdown({
  markdown,
}: Pick<MarkdownContentProps, "markdown">): ReactElement {
  // 网站的链接、图片与代码块覆盖规则由服务端传入正文组件；复制按钮单独在客户端交互。
  return <MarkdownContent markdown={markdown} components={components} />;
}
