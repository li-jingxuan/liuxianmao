/* eslint-disable @typescript-eslint/no-require-imports -- 使用与手册交互回归相同的本地 Chrome。 */
/* global process, require, console, DOMParser */
const assert = require("node:assert/strict");
const { mkdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.WEBSITE_URL || "http://localhost:3000";
const out = join(process.env.DOCS_SCREENSHOTS || "/tmp/lxm-docs-guide", "html");
mkdirSync(out, { recursive: true });
const origin = "https://www.liuxianmao.com";
const start = "/docs/help/getting-started",
  basics = "/docs/help/basics",
  practice = "/docs/help/practice";
const old = "/docs/help/score-files";
const pages = ["/docs", start, basics, practice];
// 用批准的完整搜索文案核对真实响应，能发现框架追加站名或误用目录短摘要。
const expected = {
  "/docs": [
    "文档库 | 六线猫",
    "六线猫官方文档提供在线吉他谱编辑器教程和 API 接入指南。学习制作六线谱（TAB）、添加和弦与歌词、试听和导出曲谱，或了解如何将编辑器嵌入自己的应用。",
  ],
  [start]: [
    "吉他六线谱入门：选中第一个音并试听｜六线猫使用手册",
    "在六线猫在线吉他谱编辑器中打开《理想》，对照工作台全景认识工具栏和编辑面板。在六线谱（TAB）上找到第 2 弦第 3 品，选中第一个音并试听前奏。",
  ],
  [basics]: [
    "六线谱读谱与编辑：保存原谱、导出图片和打印｜六线猫使用手册",
    "用六线猫编辑吉他六线谱（TAB）、简谱、和弦与歌词，从指定小节开始试听。学习保存和导入 .lxm 原谱、导出 A4 PNG 图片。系统支持时，还可通过打印窗口另存为 PDF。",
  ],
  [practice]: [
    "吉他谱编辑练习：拆分节拍、复制小节与调速｜六线猫使用手册",
    "在六线猫吉他谱编辑器中，用快捷键输入休止符，用「两个八分」节奏型拆拍后补音，练习复制和增删小节。了解如何临时放慢试听速度，或修改曲谱速度（BPM）并导出 .lxm 保存。",
  ],
};
const save = (name, data) =>
  writeFileSync(
    join(out, name),
    typeof data === "string" ? data : JSON.stringify(data, null, 2),
  );

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 1440, height: 900 },
  });
  page.setDefaultTimeout(10000);
  const get = async (path, agent) => {
    const response = await page.request.get(base + path, {
      maxRedirects: 0,
      headers: agent ? { "User-Agent": agent } : {},
    });
    assert.equal(response.status(), 200, `${agent || "GET"} ${path}`);
    assert.doesNotMatch(
      response.headers()["x-robots-tag"] || "",
      /noindex|none|noimageindex/i,
    );
    return response;
  };
  // 直接解析 HTTP 实体，不用 page.content() 或字符串计数。Next 的脚本载荷不能算成正文或 JSON-LD。
  async function inspect(path, name, agent) {
    const response = await get(path, agent);
    const html = await response.text();
    if (name) {
      save(name + ".html", html);
      save(name + ".headers.json", response.headers());
    }
    const result = await page.evaluate((source) => {
      const doc = new DOMParser().parseFromString(source, "text/html");
      const all = (selector) => Array.from(doc.querySelectorAll(selector));
      const one = (selector) => {
        const nodes = all(selector);
        if (nodes.length !== 1)
          throw Error(`${selector} 出现 ${nodes.length} 次`);
        return nodes[0];
      };
      const meta = (key) =>
        one(`meta[${key.startsWith("og:") ? "property" : "name"}="${key}"]`)
          .content;
      const ld = JSON.parse(
        one('script[type="application/ld+json"]').textContent,
      );
      const title = one("title").textContent;
      const url = one('link[rel="canonical"]').href;
      const robots = all('meta[name="robots" i],meta[name="googlebot" i]')
        .map((node) => node.content)
        .join();
      all("script,style,template,noscript,[hidden]").forEach((node) =>
        node.remove(),
      );
      const main = one("main");
      const api = url.startsWith("https://www.liuxianmao.com/docs/api/");
      return {
        title,
        url,
        robots,
        description: meta("description"),
        name: one("h1").textContent,
        ld,
        og: ["title", "description", "url", "type"].map((field) =>
          meta("og:" + field),
        ),
        images: all('meta[property^="og:image"]').length,
        ...(api && {
          sharing: [
            meta("og:locale"),
            meta("og:site_name"),
            meta("og:image"),
            meta("twitter:card"),
            meta("twitter:title"),
            meta("twitter:description"),
            meta("twitter:image"),
          ],
          links: all("a[href]").map((link) => link.getAttribute("href")),
          sections: all("article h2,article h3").map((node) => ({
            id: node.id,
            title: node.textContent.trim(),
          })),
          sample: one("article").querySelector("pre")?.textContent,
        }),
        details: all("#workspace [aria-live] a").map((link) =>
          link.getAttribute("href"),
        ),
        ids: all("main [id]").map((node) => node.id),
        text: main.textContent.trim(),
        sources: all("main img").map((node) => node.getAttribute("src")),
      };
    }, html);
    const pathname = path.split("?")[0];
    const canonicalPath = pathname === old ? basics : pathname;
    const url = origin + canonicalPath;
    const { title, description, name: heading, ld, ids } = result;
    assert.equal(result.url, url);
    assert.doesNotMatch(result.robots, /noindex|none|noimageindex/i);
    assert.ok(heading);
    assert.equal(new Set(ids).size, ids.length);
    const api = canonicalPath.startsWith("/docs/api/");
    assert.deepEqual(result.og, [
      title,
      description,
      url,
      api ? "article" : "website",
    ]);
    const { mainEntity, breadcrumb, ...webPage } = ld;
    assert.deepEqual(webPage, {
      "@context": "https://schema.org",
      "@type": url === origin + "/docs" ? "CollectionPage" : "WebPage",
      "@id": url + "#webpage",
      url,
      name: heading,
      description,
      inLanguage: "zh-CN",
      isPartOf: { "@id": origin + "/#website" },
    });
    if (api) {
      const image = origin + "/assets/brand/liuxianmao-512.png";
      assert.deepEqual(result.sharing, [
        "zh_CN",
        "六线猫",
        image,
        "summary",
        title,
        description,
        image,
      ]);
      assert.ok(result.sample?.trim(), path);
      assert.ok(result.links.includes(mainEntity.citation), path);
      assert.equal(mainEntity.headline, title);
      assert.equal(mainEntity.description, description);
      assert.equal(mainEntity.mainEntityOfPage["@id"], ld["@id"]);
      assert.deepEqual(
        mainEntity.hasPart,
        result.sections.map(({ id, title }) => ({
          "@type": "WebPageElement",
          name: title,
          url: url + "#" + encodeURIComponent(id),
        })),
      );
      assert.equal(breadcrumb["@type"], "BreadcrumbList");
      for (const [i, crumb] of breadcrumb.itemListElement.entries()) {
        assert.equal(crumb.position, i + 1);
        assert.ok(
          crumb.item === url ||
            result.links.includes(crumb.item.slice(origin.length)),
          crumb.item,
        );
      }
    } else {
      assert.equal(result.images, 0);
      assert.deepEqual([title, description], expected[canonicalPath]);
      assert.equal(mainEntity, undefined);
      assert.equal(breadcrumb, undefined);
    }
    return result;
  }
  try {
    const indexResponse = await page.request.get(base + "/docs/search-index");
    assert.equal(indexResponse.status(), 200);
    assert.equal(indexResponse.headers()["x-robots-tag"], "noindex");
    const index = await indexResponse.json();
    const docs = index.filter((entry) => entry.href.includes("/help/"));
    assert.deepEqual(
      docs.map((entry) => entry.href),
      pages.slice(1),
    );
    const records = {};
    const sources = new Set();
    for (const path of [...pages, old]) {
      const name = path.split("/").at(-1);
      const result = await inspect(path, name);
      const entry = docs.find((item) => origin + item.href === result.url);
      if (entry) {
        assert.equal(entry.title, result.name);
        assert.notEqual(entry.summary, result.description);
        assert.ok(entry.text && result.text.includes(entry.text));
        entry.sections.forEach((section) =>
          assert.ok(result.ids.includes(section.id), section.id),
        );
        result.sources.forEach((src) => sources.add(src));
      }
      if (path === start) {
        const pins = entry.sections.filter((s) => s.id.startsWith("pin-"));
        assert.equal(pins.length, 4);
        for (const { text } of pins)
          assert.ok(result.text.includes(text), text);
        assert.deepEqual(
          result.details,
          ["files", "tools", "score", "panel"].map((id) => basics + "#" + id),
        );
      }
      if (path === old) assert.deepEqual(result, records[basics]);
      else
        assert.deepEqual(
          await inspect(path + "?utm_source=local&ref=test", name + "-query"),
          result,
        );
      records[path] = result;
      save(name + ".json", result);
    }
    assert.equal(new Set(pages.map((path) => records[path].title)).size, 4);
    assert.equal(
      new Set(pages.map((path) => records[path].description)).size,
      4,
    );
    assert.equal(sources.size, 38);
    const api = index.filter((entry) => entry.href.startsWith("/docs/api/"));
    assert.equal(api.length, 14);
    const image = await get("/assets/brand/liuxianmao-512.png");
    assert.equal(image.headers()["content-type"], "image/png");
    for (const { href, title, sections } of api) {
      const result = await inspect(href, href.split("/").at(-1));
      assert.equal(result.name, title);
      assert.deepEqual(
        result.sections,
        sections.map(({ id, title }) => ({ id, title })),
      );
      assert.deepEqual(await inspect(href + "?utm_source=test"), result);
      records[href] = result;
    }
    for (const field of ["title", "description"]) {
      assert.equal(
        new Set(index.map(({ href }) => records[href][field])).size,
        index.length,
      );
    }
    console.log(
      "14 篇 API 首份 HTML、代码示例、章节锚点、引用、面包屑与分享卡片通过",
    );
    const missing = await page.request.get(base + "/docs/help/missing");
    assert.equal(missing.status(), 404);
    save("missing.html", await missing.text());
    assert.doesNotMatch(
      await missing.text(),
      /<script type="application\/ld\+json"/,
    );
    save("missing.headers.json", {
      status: missing.status(),
      headers: missing.headers(),
    });
    console.log(
      "首份 HTML、JSON-LD、OG、规范地址、查询参数、旧文件页及 404 通过",
    );

    const robots = await (await get("/robots.txt")).text();
    save("robots.txt", robots);
    assert.match(
      robots,
      /User-agent:\s*\*\s+Allow:\s*\/\s+Sitemap:\s*https:\/\/www\.liuxianmao\.com\/sitemap\.xml\s*$/i,
    );
    const xml = await (await get("/sitemap.xml")).text();
    save("sitemap.xml", xml);
    const urls = await page.evaluate((source) => {
      const doc = new DOMParser().parseFromString(source, "application/xml");
      if (
        doc.querySelector("parsererror") ||
        doc.documentElement.namespaceURI !==
          "http://www.sitemaps.org/schemas/sitemap/0.9"
      )
        throw Error("站点地图 XML 无效");
      return [...doc.querySelectorAll("urlset > url > loc")].map(
        (node) => node.textContent,
      );
    }, xml);
    const paths = [
      "/",
      "/download",
      "/editor",
      ...pages,
      ...api.map(({ href }) => href),
    ];
    assert.deepEqual(
      urls,
      paths.map((path) => origin + path),
    );
    for (const path of paths.slice(0, 3)) {
      const response = await get(path);
      const html = await response.text();
      assert.ok(html.includes(`rel="canonical" href="${origin + path}"`));
      assert.doesNotMatch(
        html,
        /<meta name="robots" content="[^"]*(?:noindex|none)/i,
      );
      if (path === "/") {
        const website = JSON.parse(
          html.match(
            /<script type="application\/ld\+json">([^<]+)<\/script>/,
          )[1],
        );
        assert.equal(website["@type"], "WebSite");
        assert.equal(website["@id"], records[start].ld.isPartOf["@id"]);
      }
    }
    // 只对本地服务更换请求头，核对匿名访问与内容；不访问搜索引擎或正式站。
    const access = [];
    for (const agent of ["Googlebot", "Baiduspider", "OAI-SearchBot"]) {
      for (const path of paths) {
        if (records[path])
          assert.deepEqual(await inspect(path, null, agent), records[path]);
        else await get(path, agent);
      }
      for (const src of sources) {
        assert.match(src, /^\/assets\/docs\/guide\//);
        const image = await get(src, agent);
        assert.match(image.headers()["content-type"], /^image\/webp/);
      }
      access.push({ agent, ok: [...paths, ...sources] });
    }
    save("access.json", access);
    console.log(
      `${paths.length} 条地图地址、首页 WebSite 关联、robots 和三组本地匿名请求（含 38 张图）通过`,
    );

    // 禁用站点脚本，从真实入口点击到三章，验证链接可见且答案在目标标题后的第一段。
    await page.goto(base + "/docs");
    const screenshot = async (name) =>
      page.screenshot({ path: join(out, name + "-no-js.png") });
    await page.locator('main a[href$="/api/core"]').waitFor();
    // BUG-106 同时核对图注和浏览器实际加载的谱图，防止只改曲名或遗漏静态资源。
    const sample = page.locator("main figure");
    assert.equal(
      await sample.locator("figcaption").innerText(),
      "《理想》六线谱选段",
    );
    const tablature = sample.getByRole("img", { name: /《理想》/ });
    assert.equal(
      await tablature.getAttribute("src"),
      "/assets/docs/ideal-tablature.webp",
    );
    await tablature.evaluate((img) => img.decode());
    await screenshot("docs");
    // 从概览进入三条接入路径。通过 HTML 链接和章节片段读到答案，不依赖站内搜索或客户端路由。
    for (const [entry, topic, id, answer] of [
      ["core", "document", "load-document", /Schema 8.*ok: true.*ok: false/],
      [
        "react",
        "events",
        "change",
        /document.*reason.*effects.*仅改变选区不会触发/,
      ],
      ["skills", "skills", "verify", /理想.*1376.*260\.69 秒/],
    ]) {
      await page.locator(`main a[href="/docs/api/${entry}"]`).click();
      if (topic !== entry) {
        await page
          .locator(`article :is(li,p) a[href="/docs/api/${topic}"]`)
          .click();
        await page.locator(`main a[href="#${id}"]`).click();
      } else {
        await page.goto(`${base}/docs/api/${topic}#${id}`);
      }
      await page.waitForURL(`${base}/docs/api/${topic}#${id}`);
      assert.match(
        await page.locator(`article #${id} + p`).innerText(),
        answer,
      );
      await page.goto(base + "/docs");
    }
    console.log("关闭 JS 后从文档库直达 Core、React、Skills 的示例与答案通过");
    await page.locator(`main a[href$="${start}"]`).click();
    const details = page.locator("#workspace [aria-live] a:visible");
    await details.nth(3).waitFor();
    await details.last().scrollIntoViewIfNeeded();
    await screenshot("captions");
    for (const [i, id] of ["files", "tools", "score", "panel"].entries()) {
      await details.nth(i).click();
      await page.waitForURL(base + basics + "#" + id);
      await page.locator("#" + id).waitFor();
      await page.goBack();
    }
    const answer = async (id, pattern) => {
      const paragraph = page.locator(`section#${id} > h2 + p, h3#${id} + p`);
      await paragraph.waitFor();
      assert.match(await paragraph.innerText(), pattern);
      await paragraph.evaluate((el) => el.scrollIntoView({ block: "center" }));
      await screenshot(id);
    };
    await answer("first-note", /第 2 弦 · 第 3 品.*试听 → 播放.*曲首/);
    const next = () =>
      page
        .getByRole("navigation", { name: "翻章" })
        .getByText(/下一章/)
        .click();
    await next();
    await answer("save-score", /六线猫专用谱.*文件 → 导入曲谱.*打开曲谱/);
    await page.locator("#save-score + p a").click();
    await page.waitForURL(base + basics + "#import-score");
    await answer("export-pages", /A4.*ZIP.*100 页.*系统支持.*PDF/);
    await next();
    await answer("rhythm", /第三拍.*两个八分.*应用节奏型.*后半拍.*一拍/);
    await answer("speed", /临时调速.*70 BPM.*恢复.*退出试听.*曲谱速度.*lxm/);
    await page.goto(base + old + "#import-score");
    assert.match(await page.locator("#import-score + p").innerText(), /10 MiB/);
    console.log(
      "关闭 JS 后双入口、全景四段、翻章、五问落点和旧页正文通过",
      browser.version(),
      out,
    );
  } finally {
    await browser.close();
  }
})();
