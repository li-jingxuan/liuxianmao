import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DocsMarkdown } from "../components/docs/docs-markdown";
import { docsEntries } from "../lib/docs/catalog";
import { parseMarkdown } from "../lib/docs/markdown";

afterEach(() => vi.unstubAllEnvs());

describe("DocsMarkdown", () => {
  it.each(docsEntries)(
    "$href 的正文没有未解析的加粗标记或章节锚点",
    (entry) => {
      // 中文标点紧挨结束星号时，后续汉字可能让整段强调被解析为普通文本。
      // 检查真实正文的渲染结果，跳过示例代码和按键中的字面量，避免误报幂运算等合法用法。
      const path = join(
        import.meta.dirname,
        "../data/docs",
        entry.group,
        `${entry.slug}.md`,
      );
      const html = renderToStaticMarkup(
        <DocsMarkdown
          markdown={parseMarkdown(readFileSync(path, "utf8"))}
          guide={entry.group === "help"}
          api={entry.group === "api" ? { showPreview: true } : undefined}
        />,
      );
      const prose = html.replace(/<(code|kbd)\b[^>]*>[\s\S]*?<\/\1>/g, "");
      expect(prose).not.toMatch(/\*\*|\{#[a-z][\w-]*\}/);
    },
  );

  it("搜索摘要分隔表格列和列表项，保留段落内的连续文本", () => {
    const { sections } = parseMarkdown(`## 常用按键

| 按键 | 说明 |
| --- | --- |
| \`0\` 到 \`9\` | 0 为空弦 |

> - **按下**方向键
> - 查看[选区](#selection)`);
    expect(sections[0].text).toBe(
      "按键 · 说明\n0 到 9 · 0 为空弦\n按下方向键\n查看选区",
    );
  });

  it("keeps authored links stable and shares ids with the index and rendered article", () => {
    const result = parseMarkdown(`简介

## load-document

### 读取 \`loadDocument\` {#load-document}

\`loadDocument\` 会校验曲谱。

## load-document

## 快速入门

### 标题中的 \`{#literal}\``);

    expect(result.headings.map((heading) => heading.id)).toEqual([
      "load-document-1",
      "load-document",
      "load-document-2",
      "快速入门",
      "标题中的-literal",
    ]);
    expect(result.intro).toBe("简介");
    expect(result.sections[1]).toEqual({
      id: "load-document",
      title: "读取 loadDocument",
      text: "loadDocument 会校验曲谱。",
    });
    const html = renderToStaticMarkup(<DocsMarkdown markdown={result} />);
    expect(html).toContain(
      '<h3 id="load-document" tabindex="-1">读取 <code>loadDocument</code></h3>',
    );
    for (const { id } of result.headings) expect(html).toContain(`id="${id}"`);
    expect(html).not.toContain("{#load-document}");
    expect(html).toContain('<h2 id="快速入门" tabindex="-1">快速入门</h2>');
    expect(html).toContain("<code>{#literal}</code>");
  });

  it("keeps generated footnote links intact and strips unsafe Markdown URLs", () => {
    const result =
      parseMarkdown(`说明[^ref] [无效链接](javascript:alert%281%29) [联系](xmpp:docs@example.org)

> ### 引用内标题

## 正文章节 {#body}

[^ref]: 脚注`);
    const html = renderToStaticMarkup(<DocsMarkdown markdown={result} />);
    expect(result.headings.map(({ id }) => id)).toEqual(["body"]);
    expect(html).toContain("<h3>引用内标题</h3>");
    for (const id of ["user-content-fn-ref", "user-content-fnref-ref"]) {
      expect(html).toContain(`href="#${id}"`);
      expect(html).toContain(`id="${id}"`);
    }
    expect(html).toContain('<a href="xmpp:docs@example.org">联系</a>');
    expect(html).toContain("<a>无效链接</a>");
  });

  it("renders GFM, captions and native HTML elements while dropping raw HTML", () => {
    const result = parseMarkdown(`<script>rawBlock()</script>

简介 <b>文字</b> ~~过时~~

![图](/docs/image.png "题注")

行内 ![图](/docs/inline.png "提示")

\`\`\`sh
echo hello
\`\`\`

| 名称 |
| --- |
| 曲谱 |`);
    const html = renderToStaticMarkup(<DocsMarkdown markdown={result} />);
    expect(html).toContain("<p>简介 文字 <del>过时</del></p>");
    expect(html).not.toContain("rawBlock");
    expect(html).toContain(
      '<figure><img src="/docs/image.png" alt="图"/><figcaption>题注</figcaption></figure>',
    );
    expect(html).toContain(
      '<p>行内 <img src="/docs/inline.png" alt="图" title="提示"/></p>',
    );
    expect(html).toContain("<table><thead><tr><th>名称</th></tr></thead>");
    expect(html).toContain(
      '<button type="button"><span aria-live="polite">复制代码</span></button>',
    );
    expect(html).toContain(
      '<pre><code class="language-sh">echo hello\n</code></pre>',
    );
  });

  it("prefixes site URLs under a base path and preserves external and fragment links", () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/app/liuxianmao");
    const result = parseMarkdown(`[站内](/docs/api/core#install)
[站外](//example.com/docs)
[相对](./core)
[章节](#%E7%AB%A0%E8%8A%82)

![谱例](/assets/score.webp)
![无效图片](data:image/png;base64,AAAA)`);
    const html = renderToStaticMarkup(<DocsMarkdown markdown={result} />);
    expect(html).toContain('href="/app/liuxianmao/docs/api/core#install"');
    expect(html).toContain('href="//example.com/docs"');
    expect(html).toContain('href="./core"');
    expect(html).toContain('href="#%E7%AB%A0%E8%8A%82"');
    expect(html).toContain(
      '<img src="/app/liuxianmao/assets/score.webp" alt="谱例"/>',
    );
    expect(html).toContain('<img alt="无效图片"/>');
  });

  it("rejects duplicate explicit heading ids", () => {
    expect(() =>
      parseMarkdown("## 第一节 {#same}\n\n### 第二节 {#same}"),
    ).toThrow("Markdown 章节锚点重复：same");
  });
});
