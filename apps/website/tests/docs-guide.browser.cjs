/* eslint-disable @typescript-eslint/no-require-imports -- 独立浏览器验收，复用本机 Playwright。 */
/* global process, require, document, window, location, console */
// 先启动当前分支 Website。PLAYWRIGHT_MODULE=/path/to/playwright node apps/website/tests/docs-guide.browser.cjs
const assert = require("node:assert/strict");
const { mkdirSync } = require("node:fs");
const { join } = require("node:path");
const { URL } = require("node:url");
const { setTimeout: delay } = require("node:timers/promises");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.WEBSITE_URL || "http://localhost:3000";
const out = process.env.DOCS_SCREENSHOTS || "/tmp/lxm-docs-guide";
mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400 && response.url().includes("/assets/docs/"))
      errors.push(response.url());
  });
  page.setDefaultTimeout(8000);
  const role = (role, name) => page.getByRole(role, { name, exact: true });
  const menu = role("navigation", "章节目录");
  const input = role("searchbox", "搜索手册");
  const goto = async (path) => {
    const result = await page.goto(base + path, { timeout: 60000 });
    if (result) assert.equal(result.status(), 200, path);
    await page.locator("main").first().waitFor();
  };
  const shot = async (name) => {
    // 隐藏仅开发服务注入的调试按钮。截图前等可见配图解码，避免把浏览器占位框当成最终画面。
    await page.addStyleTag({
      content: "nextjs-portal { display:none!important }",
    });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        [...document.images]
          .filter((img) => {
            const { top, bottom } = img.getBoundingClientRect();
            return top < window.innerHeight && bottom > 0 && img.src;
          })
          .map((img) => img.decode()),
      );
    });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      1440,
      name,
    );
    await page.screenshot({ path: join(out, name + ".png") });
  };
  const anchored = async (id) => {
    await page.waitForFunction((id) => {
      const element = document.getElementById(id);
      if (!element || location.hash !== "#" + encodeURIComponent(id))
        return false;
      const top = element.getBoundingClientRect().top;
      return (
        top >= 70 &&
        top < window.innerHeight &&
        (document.activeElement === element ||
          element.contains(document.activeElement))
      );
    }, id);
  };
  const shortcut = async () => {
    await page.keyboard.press("/");
    await page.waitForFunction(
      () => document.activeElement?.getAttribute("aria-label") === "搜索手册",
    );
  };
  // 路由切换后也应只剩当前页面的数据，避免上一个章节的实体留在 DOM 中。
  const checkPage = async (path) => {
    const url = "https://www.liuxianmao.com" + path;
    const scripts = page.locator('script[type="application/ld+json"]');
    assert.equal(await scripts.count(), 1, path);
    const data = JSON.parse(await scripts.textContent());
    assert.equal(data.url, url);
    assert.equal(data["@id"], url + "#webpage");
    assert.equal(data.name, await page.locator("main h1").innerText());
    assert.equal(
      await page.locator('link[rel="canonical"]').getAttribute("href"),
      url,
    );
  };
  try {
    await goto("/");
    await shot("home");
    await role("link", "文档库").first().click();
    await role("heading", "使用帮助").waitFor();
    await role("heading", "API 文档").waitFor();
    await checkPage("/docs");
    await shot("docs");
    await page.locator('main a[href$="/help/getting-started"]').click();
    await menu.waitFor();
    await checkPage("/docs/help/getting-started");
    assert.equal(await menu.locator("a").count(), 14);
    await shot("start");
    const editor = role("link", "打开编辑器");
    assert.equal(await editor.getAttribute("target"), "_blank");
    assert.equal(
      new URL(await editor.getAttribute("href"), base).href,
      base + "/editor",
    );
    // 从手册新开真实编辑器。编辑选区与播放起点相互独立，必须核对播放中的小节。
    const [workbench] = await Promise.all([
      page.waitForEvent("popup"),
      editor.click(),
    ]);
    const action = (name) => workbench.getByText(name, { exact: true }).first();
    const capture = (name) =>
      workbench.screenshot({ path: join(out, `editor-${name}.png`) });
    await action("试听").waitFor({ timeout: 60000 });
    await workbench.addStyleTag({
      content: "nextjs-portal { display:none!important }",
    });
    await workbench.evaluate(() => document.fonts.ready.then(() => true));
    // 编辑器在浏览器测完字体后重新排谱。等第 9 小节的 TAB 数字落在目标弦格再点。
    await workbench.waitForFunction(() =>
      document.elementFromPoint(570, 558)?.matches("main svg text"),
    );
    await workbench.mouse.click(570, 558);
    await workbench
      .getByText(/第 9 小节/)
      .first()
      .waitFor();
    await capture("select9");
    await action("试听").click();
    await action("从头开始").waitFor();
    assert.equal(
      await workbench.locator("[data-visit-measure]").first().innerText(),
      "1",
    );
    await capture("start");
    const playing = workbench.locator(
      "[aria-current=step] [data-visit-measure]",
    );
    await action("播放").click();
    assert.equal(await playing.innerText(), "1");
    await capture("play1");
    await action("停止").click();
    await action("从头开始").click();
    await workbench
      .getByText("从第 9 小节开始", { exact: true })
      .last()
      .click();
    await action("播放").click();
    assert.equal(await playing.innerText(), "9");
    await capture("play9");
    await action("停止").click();
    await action("退出试听").click();
    await workbench.close();
    console.log("新标签打开《理想》、默认从头开始与第 9 小节实际播放通过");
    await role("button", "收起编辑器基础").click();
    assert.ok(await menu.getByText("右侧编辑面板").isHidden());
    await role("button", "展开编辑器基础").click();
    for (const name of ["files", "tools", "score", "panel"]) {
      const pin = page.locator("#pin-" + name);
      if (name === "tools") await pin.press("Enter");
      else if (name === "score") await pin.press("Space");
      else await pin.click();
      assert.equal(await pin.getAttribute("aria-pressed"), "true");
      assert.equal(
        await page.locator("#workspace [aria-live] a:visible").count(),
        1,
      );
      assert.ok(
        (await role("link", "查看详解 →").getAttribute("href")).endsWith(
          "/basics#" + name,
        ),
      );
    }
    await shot("pin-panel");
    await role("link", "查看详解 →").click();
    await anchored("panel");
    await checkPage("/docs/help/basics");
    await shot("panel");
    await page.goBack();
    await page.locator("#pin-panel[aria-pressed=true]").waitFor();
    const zoom = page.locator("main button[aria-haspopup=dialog]").first();
    await zoom.focus();
    await page.keyboard.press("Space");
    await role("dialog", "查看大图").waitFor();
    await shot("zoom");
    await page.keyboard.press("Escape");
    assert.ok(await zoom.evaluate((el) => el === document.activeElement));
    await shortcut();
    await input.fill("不存在的关键词");
    await page.getByText("没有找到相关内容", { exact: false }).waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await input.inputValue(), "");
    await input.fill("套节奏型");
    await page.keyboard.press("Enter");
    await page.locator("#pin-tools[aria-pressed=true]").waitFor();
    await shortcut();
    await input.fill("原谱在第三拍只弹一次");
    await shot("search");
    await page.keyboard.press("Enter");
    await anchored("rhythm");
    await checkPage("/docs/help/practice");
    await shot("rhythm");
    await page.reload();
    await anchored("rhythm");
    await menu.getByText("复制、新增与删除小节").click();
    await anchored("measures");
    await shot("measures");
    await page.goBack();
    await anchored("rhythm");
    await page.goForward();
    await anchored("measures");
    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight),
    );
    await menu.locator('a[aria-current][href$="#speed"]').waitFor();
    await role("navigation", "翻章")
      .getByText("上一章", { exact: false })
      .click();
    await role("heading", "编辑器基础").waitFor();
    await shot("basics");
    await role("navigation", "翻章")
      .getByText("下一章", { exact: false })
      .click();
    await role("heading", "编辑技巧与设置").waitFor();
    await shot("practice");
    await menu.getByText("快捷键与品位输入").click();
    await anchored("shortcuts");
    await shot("shortcuts");
    console.log("全景、放大、搜索、目录、前进后退、刷新与翻章通过");

    // 延迟上方图片，检查定位不依赖所有资源同时到达，随后验证所有图片和索引目标。
    const sources = new Set();
    const index = await (
      await page.request.get(base + "/docs/search-index")
    ).json();
    // 手册的回归范围是三章和两个 API 入口，详细接口页可独立增加。
    const articles = index.filter(
      ({ href }) =>
        href.startsWith("/docs/help/") ||
        ["/docs/api/core", "/docs/api/react"].includes(href),
    );
    assert.equal(articles.length, 5);
    for (const { href, sections } of articles) {
      await goto(href);
      for (const { id } of sections)
        assert.ok(
          await page.evaluate((id) => !!document.getElementById(id), id),
          href + "#" + id,
        );
      if (!href.includes("/help/")) {
        await checkPage(href);
        continue;
      }
      // 正文链接、上下章、全景详情都应直接指向索引中的文章或章节。
      const links = await page
        .locator("main a")
        .evaluateAll((nodes) => nodes.map((node) => node.href));
      for (const link of links) {
        const target = new URL(link);
        const article = index.find(
          (item) => base + item.href === target.origin + target.pathname,
        );
        assert.ok(article, link);
        if (target.hash)
          assert.ok(
            article.sections.some(
              (item) => item.id === decodeURIComponent(target.hash.slice(1)),
            ),
            link,
          );
      }
      const urls = await page.locator("main img").evaluateAll(async (images) =>
        Promise.all(
          images.map(async (img) => {
            img.loading = "eager";
            await img.decode();
            return img.currentSrc;
          }),
        ),
      );
      urls.forEach((url) => sources.add(url));
    }
    assert.equal(sources.size, 38);
    await page.route("**/assets/docs/guide/*.webp", async (route) => {
      await delay(400);
      await route.continue();
    });
    await goto("/docs/help/practice#speed");
    await anchored("speed");
    const top = await page
      .locator("#speed")
      .evaluate((el) => el.getBoundingClientRect().top);
    await page.locator("main img").evaluateAll((images) =>
      Promise.all(
        images.map((img) => {
          img.loading = "eager";
          return img.decode();
        }),
      ),
    );
    assert.ok(
      Math.abs(
        top -
          (await page
            .locator("#speed")
            .evaluate((el) => el.getBoundingClientRect().top)),
      ) < 4,
    );
    await page.unroute("**/assets/docs/guide/*.webp");
    const old = {
      "new-score": "new-score",
      "workspace-tools": "tools",
      "write-tab": "shortcuts",
      "note-duration": "rest",
      "rhythm-patterns": "rhythm",
      "playing-techniques": "ideal-example",
      "chords-melody-lyrics": "chords-melody-lyrics",
      "play-score": "play",
      "score-files": "files",
      "ideal-example": "ideal-example",
    };
    for (const [before, after] of Object.entries(old)) {
      await goto("/docs/help/getting-started#" + before);
      await anchored(after);
    }
    for (const id of ["", "import-score", "save-score", "export-pages"]) {
      await goto("/docs/help/score-files" + (id ? "#" + id : ""));
      await anchored(id || "files");
      assert.ok(page.url().includes("/basics#"));
      if (!id) await shot("files");
    }
    console.log("三章 38 张图、索引、延迟解码和旧书签通过");

    // 原有文档搜索快捷键在手册也可用，查 API 后再从 API 查图注回到手册。
    await page.keyboard.press("Control+k");
    const globalSearch = role("searchbox", "搜索词");
    await globalSearch.fill("loadDocument");
    await page.locator('dialog li a[href$="core#load-document"]').waitFor();
    await page.keyboard.press("Enter");
    await anchored("load-document");
    await page.locator("article button").first().click();
    await page
      .getByText(/已复制|已选中，请手动复制/)
      .first()
      .waitFor();
    await goto("/docs/api/core");
    await shot("core");
    await page
      .locator('nav[aria-label="文档目录"] a[href$="/api/react"]')
      .click();
    await role("heading", "React 编辑器 API").waitFor();
    await checkPage("/docs/api/react");
    await shot("react");
    await page.keyboard.press("Control+k");
    await globalSearch.fill("原谱在第三拍只弹一次");
    await page.locator('dialog li a[href$="practice#rhythm"]').waitFor();
    await shot("global-search");
    await page.keyboard.press("Enter");
    await anchored("rhythm");
    await page.keyboard.press("Control+k");
    await globalSearch.fill("套节奏型");
    await page.locator('dialog li a[href$="#pin-tools"]').click();
    await page.locator("#pin-tools[aria-pressed=true]").waitFor();
    await goto("/docs/help/basics#play");
    await anchored("play");
    await shot("play");
    await page.goto(base + "/docs/api/missing");
    await role("heading", "找不到这篇文档").waitFor();
    await role("link", "返回文档库").click();
    await role("heading", "文档库").waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "首页、两篇 API、全库搜索、复制与 404 恢复通过",
      browser.version(),
      out,
    );
  } catch (error) {
    console.error(
      page.url(),
      errors,
      await page.evaluate(() => [
        document.activeElement?.outerHTML.slice(0, 150),
        window.scrollY,
      ]),
    );
    await page.screenshot({ path: join(out, "failure.png") });
    throw error;
  } finally {
    await browser.close();
  }
})();
