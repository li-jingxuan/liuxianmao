import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DocsMarkdown } from "../components/docs/docs-markdown";
import { docsEntries } from "../lib/docs/catalog";
import { parseMarkdown } from "../lib/docs/markdown";
import { apiJsonLd, docsSeo } from "../lib/docs/seo";
import { siteUrls, websiteRef } from "../lib/site-seo";
import {
  findSearchResults,
  prepareSearchCorpus,
} from "../lib/docs/search-results";

const root = join(import.meta.dirname, "..");
const articles = docsEntries
  .filter((entry) => entry.group === "api")
  .map((entry) => {
    const source = readFileSync(
      join(root, "data/docs/api", `${entry.slug}.md`),
      "utf8",
    );
    return { ...entry, ...parseMarkdown(source) };
  });

describe("官网 API 文档", () => {
  it("各页搜索和分享文案独立，面包屑和引用指向对应的接入页和官方文档", () => {
    expect(articles).toHaveLength(14);
    for (const field of ["seoTitle", "seoDescription"] as const) {
      expect(new Set(articles.map((entry) => entry[field])).size).toBe(
        articles.length,
      );
    }
    for (const entry of articles) {
      const { metadata } = docsSeo(entry);
      const page = apiJsonLd(entry, entry.headings);
      const url = new URL(entry.href, siteUrls.home).href;
      const title = entry.seoTitle;
      const description = entry.seoDescription;
      expect(description).toContain("六线猫");
      expect(description).not.toBe(entry.summary);
      expect(metadata).toMatchObject({
        title: { absolute: title },
        description,
        alternates: { canonical: url },
        openGraph: { type: "article", title, description, url },
        twitter: { card: "summary", title, description },
      });
      const parent = entry.referenceFor;
      expect(
        page.breadcrumb.itemListElement.map((crumb) => crumb.item),
      ).toEqual([
        siteUrls.docs,
        ...(parent ? [`${siteUrls.docs}/api/${parent}`] : []),
        url,
      ]);
      expect(page).toMatchObject({
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        name: entry.title,
        url,
        description,
        isPartOf: websiteRef,
        mainEntity: {
          "@type": parent ? "APIReference" : "TechArticle",
          headline: title,
          description,
          mainEntityOfPage: { "@id": `${url}#webpage` },
        },
      });
      const topic = parent ?? entry.slug;
      const source =
        topic === "skills"
          ? "tree/main/skills/lxm-editor"
          : topic === "react"
            ? "blob/main/packages/lxm-editor-react/README.md"
            : "blob/main/packages/lxm-editor/docs/api-v1.md";
      expect(page.mainEntity.citation).toBe(
        `https://github.com/li-jingxuan/liuxianmao/${source}`,
      );
      expect(page.mainEntity.hasPart.map((part) => part.url)).toEqual(
        entry.sections.map((section) => `${url}#${section.id}`),
      );
    }
  });

  it("目录与搜索可以直达接口，保留快速接入页的原有锚点", () => {
    const corpus = prepareSearchCorpus(
      articles.map((article) => ({ ...article, text: article.intro })),
    );
    expect(findSearchResults(corpus, "loadDocument")[0].href).toBe(
      "/docs/api/document#load-document",
    );
    const targets = new Set(
      articles.flatMap(({ href, sections }) => [
        href,
        ...sections.map((s) => `${href}#${s.id}`),
      ]),
    );
    for (const href of [
      "core#install",
      "core#load-document",
      "core#public-api",
      "react#install",
      "react#mount",
      "react#session",
      "skills",
    ]) {
      expect(targets.has(`/docs/api/${href}`), href).toBe(true);
    }
    for (const article of articles) {
      for (const [, href] of article.source.matchAll(
        /\]\((\/docs\/api\/[^)]+|#[^)]+)\)/g,
      )) {
        expect(
          targets.has(href.startsWith("#") ? article.href + href : href),
          href,
        ).toBe(true);
      }
    }
  });

  it("关闭下载时仍能找到同一份源码谱例", () => {
    for (const article of articles) {
      const html = renderToStaticMarkup(
        <DocsMarkdown markdown={article} api={{ showPreview: false }} />,
      );
      expect(html).not.toContain("/docs/ideal.lxm");
      if (article.source.includes("/docs/ideal.lxm"))
        expect(html).toContain("ideal-score.lxm.json");
    }
  });

  it("逐个运行正文里的 Core 脚本，检查读谱、历史、命中、分页和播放结果", () => {
    // 在 website 内运行独立 ESM 文件，和接入方一样只解析包的公开入口。
    const cwd = mkdtempSync(join(root, ".docs-api-"));
    try {
      copyFileSync(
        join(root, "../../packages/lxm-editor/example/ideal-score.lxm.json"),
        join(cwd, "理想.lxm"),
      );
      for (const article of articles) {
        for (const [, name, code] of article.source.matchAll(
          /```js ([a-z]+\.mjs)\n([\s\S]*?)\n```/g,
        )) {
          writeFileSync(join(cwd, name), code);
        }
      }
      const expected = {
        demo: "理想 1376",
        document: "理想",
        commands: "true 800",
        history: "true 800\n撤销 799\n重做 800",
        layout: "true 1",
        scene: "23 4",
        playback: "58 1376 260.69\n10",
      };
      for (const [script, result] of Object.entries(expected)) {
        const output = execFileSync(process.execPath, [`${script}.mjs`], {
          cwd,
          encoding: "utf8",
        });
        expect(output.trim(), script).toBe(result);
      }
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });
});
