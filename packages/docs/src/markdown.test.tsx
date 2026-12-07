import { MarkdownContent } from "@liuxianmao/docs/render";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseMarkdown } from "./markdown";

describe("parseMarkdown", () => {
  it("keeps authored links stable and shares ids with the index and rendered article", () => {
    const result = parseMarkdown(`简介

## load-document

### 读取 \`loadDocument\` {#load-document}

\`loadDocument\` 会校验曲谱。

## load-document`);

    expect(result.headings.map((heading) => heading.id)).toEqual([
      "load-document-1",
      "load-document",
      "load-document-2",
    ]);
    expect(result.intro).toBe("简介");
    expect(result.sections[1]).toEqual({
      id: "load-document",
      title: "读取 loadDocument",
      text: "loadDocument 会校验曲谱。",
    });
    const html = renderToStaticMarkup(<MarkdownContent markdown={result} />);
    expect(html).toContain(
      '<h3 id="load-document" tabindex="-1">读取 <code>loadDocument</code></h3>',
    );
    for (const { id } of result.headings) expect(html).toContain(`id="${id}"`);
    expect(html).not.toContain("{#load-document}");
  });

  it("keeps generated footnote links intact and strips unsafe Markdown URLs", () => {
    const result =
      parseMarkdown(`说明[^ref] [无效链接](javascript:alert%281%29) [联系](xmpp:docs@example.org)

> ### 引用内标题

## 正文章节 {#body}

[^ref]: 脚注`);
    const html = renderToStaticMarkup(<MarkdownContent markdown={result} />);
    expect(result.headings.map(({ id }) => id)).toEqual(["body"]);
    expect(html).toContain("<h3>引用内标题</h3>");
    for (const id of ["user-content-fn-ref", "user-content-fnref-ref"]) {
      expect(html).toContain(`href="#${id}"`);
      expect(html).toContain(`id="${id}"`);
    }
    expect(html).toContain('<a href="xmpp:docs@example.org">联系</a>');
    expect(html).toContain("<a>无效链接</a>");
  });

  it("renders GFM, captioned images and custom components while dropping raw HTML", () => {
    const result = parseMarkdown(`<script>rawBlock()</script>

简介 <b>文字</b> ~~过时~~

![图](/docs/image.png "题注")

行内 ![图](/docs/inline.png "提示")

| 名称 |
| --- |
| 曲谱 |`);
    const html = renderToStaticMarkup(
      <MarkdownContent
        markdown={result}
        components={{ th: ({ children }) => <th scope="col">{children}</th> }}
      />,
    );
    expect(html).toContain('<p class="lede">简介 文字 <del>过时</del></p>');
    expect(html).not.toContain("rawBlock");
    expect(html).toContain(
      '<figure><img src="/docs/image.png" alt="图"/><figcaption>题注</figcaption></figure>',
    );
    expect(html).toContain(
      '<p>行内 <img src="/docs/inline.png" alt="图" title="提示"/></p>',
    );
    expect(html).toContain('<th scope="col">名称</th>');
  });
});
