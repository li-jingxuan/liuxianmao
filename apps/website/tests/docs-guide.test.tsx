import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi, afterEach } from "vitest";
import { DocsMarkdown } from "../components/docs/docs-markdown";
import { JsonLd } from "../components/seo/json-ld";
import { docsSeo } from "../lib/docs/seo";
import { siteUrls, websiteRef } from "../lib/site-seo";
import { docsEntries } from "../lib/docs/catalog";
import { guideDestination } from "../lib/docs/guide";
import { parseMarkdown } from "../lib/docs/markdown";
import {
  findSearchResults,
  prepareSearchCorpus,
} from "../lib/docs/search-results";

const root = join(import.meta.dirname, "..");
const entries = docsEntries.filter((entry) => entry.group === "help");
const chapters = entries.map((entry) => {
  const markdown = parseMarkdown(
    readFileSync(join(root, "data/docs/help", entry.slug + ".md"), "utf8"),
  );
  return {
    ...entry,
    markdown,
    intro: markdown.intro,
    sections: markdown.sections.map((section, i) => ({
      ...section,
      depth: markdown.headings[i].depth,
    })),
  };
});

afterEach(() => vi.unstubAllEnvs());

describe("使用帮助", () => {
  it("每页只有一套搜索与分享文案，结构化数据名称沿用可见标题", () => {
    const pages = [docsSeo(), ...entries.map((entry) => docsSeo(entry))];
    expect(new Set(pages.map((page) => page.jsonLd.description)).size).toBe(4);
    expect(
      new Set(pages.map((page) => page.metadata.openGraph?.title)).size,
    ).toBe(4);
    for (const [i, { metadata, jsonLd }] of pages.entries()) {
      const entry = entries[i - 1];
      const url = entry
        ? new URL(entry.href, siteUrls.home).href
        : siteUrls.docs;
      const title = entry?.seoTitle ?? "文档库 | 六线猫";
      // 完整文案由浏览器回归核对，这里检查摘要单独展示时能识别产品和概览的两个入口。
      const description = jsonLd.description;
      expect(description).toContain("六线猫");
      if (entry) {
        expect(title).not.toBe(entry.title);
        expect(description).toBe(entry.seoDescription);
        expect(description).not.toBe(entry.summary);
      } else {
        expect(description).toContain("在线吉他谱编辑器");
        expect(description).toContain("API");
      }
      expect(metadata.title).toEqual({ absolute: title });
      expect(metadata.description).toBe(description);
      expect(metadata.alternates?.canonical).toBe(url);
      expect(metadata.openGraph).toEqual({
        title,
        description,
        url,
        type: "website",
      });
      expect(jsonLd).toEqual({
        "@context": "https://schema.org",
        "@type": entry ? "WebPage" : "CollectionPage",
        "@id": url + "#webpage",
        url,
        name: entry?.title ?? "文档库",
        description,
        inLanguage: "zh-CN",
        isPartOf: websiteRef,
      });
    }
    const data = docsSeo({
      ...entries[0],
      seoDescription: "谱例</script><script>",
    }).jsonLd;
    const html = renderToStaticMarkup(<JsonLd data={data} />);
    const content = html.match(
      /^<script type="application\/ld\+json">([^<]+)<\/script>$/,
    )?.[1];
    expect(JSON.parse(content!)).toEqual(data);
  });

  it("静态站点地图只含原有三页、文档概览和目录中每一章的规范地址", () => {
    const xml = readFileSync(join(root, "public/sitemap.xml"), "utf8");
    const urls = Array.from(
      xml.matchAll(/<loc>([^<]+)<\/loc>/g),
      (match) => match[1],
    );
    expect(urls).toEqual([
      siteUrls.home,
      siteUrls.download,
      siteUrls.editor,
      siteUrls.docs,
      ...docsEntries.map((entry) => new URL(entry.href, siteUrls.home).href),
    ]);
    expect(new Set(urls).size).toBe(urls.length);
  });

  it("无脚本首屏直接输出四段 Markdown 说明和四条详解链接，每个定位 ID 唯一", () => {
    const { markdown, sections } = chapters[0];
    const html = renderToStaticMarkup(
      <DocsMarkdown markdown={markdown} guide />,
    );
    for (const { id, title, text } of sections.filter((section) =>
      section.id.startsWith("pin-"),
    )) {
      expect(html.split(`id="${id}"`)).toHaveLength(2);
      expect(html).toContain(`<strong>${title}</strong><span>${text}</span>`);
      expect(html).toContain(`href="/docs/help/basics#${id.slice(4)}"`);
    }
    expect(html).not.toContain(" hidden=");
  });

  it("五处答案首段可检索，导入上限只在导入段维护", () => {
    for (const [id, terms] of Object.entries({
      "first-note": ["G", "第 2 弦 · 第 3 品", "试听 → 播放", "曲首"],
      "save-score": ["六线猫专用谱(.lxm)", "文件 → 导入曲谱", "打开曲谱"],
      "export-pages": [
        "A4",
        "ZIP",
        "100 页",
        "打开打印窗口",
        "系统支持",
        "PDF",
      ],
      rhythm: ["第三拍", "两个八分", "应用节奏型", "后半拍", "一拍"],
      speed: ["临时调速", "70 BPM", "恢复", "退出试听", "曲谱速度", ".lxm"],
    })) {
      const first = chapters
        .flatMap((ch) => ch.sections)
        .find((section) => section.id === id)
        ?.text.split("\n")[0];
      for (const term of terms) expect(first, id).toContain(term);
    }
    expect(chapters[1].markdown.source).toContain(
      "(/docs/help/basics#import-score)",
    );
    expect(
      chapters
        .map((ch) => ch.markdown.source)
        .join("\n")
        .match(/10 MiB/g),
    ).toHaveLength(1);
  });
  it("三章正文、图注和全景按钮与索引能一一对应，图片可在部署前缀下加载", () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/prefix");
    expect(entries.map((entry) => entry.slug)).toEqual([
      "getting-started",
      "basics",
      "practice",
    ]);
    const ids = new Set<string>();
    const hashes = new Set<string>();
    let figures = 0;
    for (const { markdown, sections } of chapters) {
      const html = renderToStaticMarkup(
        <DocsMarkdown markdown={markdown} guide />,
      );
      for (const { id } of sections) {
        expect(ids.has(id)).toBe(false);
        ids.add(id);
        expect(html).toContain(`id="${id}"`);
      }
      for (const [, src] of html.matchAll(
        /<img [^>]*src="\/prefix(\/assets\/docs\/guide\/[^"#]+)"/g,
      )) {
        const file = readFileSync(join(root, "public", src));
        hashes.add(createHash("sha256").update(file).digest("hex"));
      }
      expect(html.match(/aria-haspopup="dialog"/g)?.length).toBe(
        html.match(/<img /g)?.length,
      );
      for (const [, caption] of html.matchAll(
        /<figcaption>([^<]+)<\/figcaption>/g,
      )) {
        expect(sections.some(({ text }) => text.includes(caption))).toBe(true);
        figures++;
      }
      expect(html).not.toContain("{#");
    }
    // 首音图在两章中各出现一次，另有一张交互全景图使用动态说明。
    expect(hashes.size).toBe(38);
    expect(figures).toBe(38);
    const pins = [...ids].filter((id) => id.startsWith("pin-"));
    expect(pins).toEqual(["pin-files", "pin-tools", "pin-score", "pin-panel"]);
    for (const pin of pins) expect(ids.has(pin.slice(4))).toBe(true);
  });

  it("两篇旧文章的全部公开锚点仍有目标", () => {
    const targets = {
      "new-score": "basics#new-score",
      "workspace-tools": "basics#tools",
      "write-tab": "practice#shortcuts",
      "note-duration": "practice#rest",
      "rhythm-patterns": "practice#rhythm",
      "playing-techniques": "practice#ideal-example",
      "chords-melody-lyrics": "basics#chords-melody-lyrics",
      "play-score": "basics#play",
      "score-files": "basics#files",
      "ideal-example": "practice#ideal-example",
      "import-score": "basics#import-score",
      "save-score": "basics#save-score",
      "export-pages": "basics#export-pages",
    };
    for (const [id, path] of Object.entries(targets))
      expect(guideDestination(chapters, id, false)).toBe(`/docs/help/${path}`);
    expect(guideDestination(chapters, "", true)).toBe(
      "/docs/help/basics#files",
    );
    expect(guideDestination(chapters, "", false)).toBeUndefined();
  });

  it("全库搜索可命中全景图注、步骤图注和原谱导入限制", () => {
    const corpus = prepareSearchCorpus(
      chapters.map((item) => ({
        ...item,
        group: "使用帮助",
        text: item.intro,
      })),
    );
    for (const [term, expected] of [
      ["套节奏型", "getting-started#pin-tools"],
      ["原谱在第三拍只弹一次", "practice#rhythm"],
      ["10 MiB", "basics#import-score"],
    ]) {
      expect(findSearchResults(corpus, term)[0]?.href).toBe(
        `/docs/help/${expected}`,
      );
    }
    expect(chapters[1].markdown.source).toContain(
      "进入试听后，在「播放起点」中选「从第 9 小节开始」",
    );
  });
});
