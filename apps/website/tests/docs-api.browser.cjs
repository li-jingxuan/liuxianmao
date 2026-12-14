/* eslint-disable @typescript-eslint/no-require-imports -- 独立运行，沿用手册验收的 Playwright 环境。 */
/* global require, process, window, document, navigator, console */
// 启动 Website 并打开《理想》预览，设置 PLAYWRIGHT_MODULE 后运行 node apps/website/tests/docs-api.browser.cjs。
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.WEBSITE_URL || "http://localhost:3000";

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      permissions: ["clipboard-read", "clipboard-write"],
    });
    page.setDefaultTimeout(10000);
    const errors = [];
    const requests = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("request", (request) => requests.push(request.url()));
    // 观察真实 Web Audio 上下文，切页后新卡片的按钮状态无法证明旧采样已停止。
    await page.addInitScript(() => {
      window.contexts = [];
      window.AudioContext = class extends window.AudioContext {
        constructor(...args) {
          super(...args);
          window.contexts.push(this);
        }
      };
    });
    const button = (name) => page.getByRole("button", { name, exact: true });
    const nav = (name) => page.getByRole("navigation", { name });
    await page.goto(base + "/docs/api/core");
    const play = button("试听《理想》第一小节");
    await play.waitFor();
    assert.ok(
      !requests.some(
        (url) => url.includes("ideal.lxm") || url.includes("search-index"),
      ),
    );
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("link", { name: "下载完整曲谱《理想》.lxm" }).click(),
    ]);
    assert.equal(download.suggestedFilename(), "理想.lxm");
    assert.deepEqual(
      JSON.parse(readFileSync(await download.path(), "utf8")),
      require("../../../packages/lxm-editor/example/ideal-score.lxm.json"),
    );
    await play.click();
    await button("暂停试听").waitFor();
    const progress = () =>
      parseFloat(
        document
          .querySelector('[style*="--progress"]')
          .style.getPropertyValue("--progress"),
      );
    await page.waitForFunction(() => {
      const score = document.querySelector('[style*="--column"]');
      return score && parseFloat(score.style.getPropertyValue("--column")) > 37;
    });
    await button("暂停试听").click();
    await button("继续试听").waitFor();
    const stopped = await page.evaluate(progress);
    assert.ok(stopped > 0 && stopped < 100);
    await button("继续试听").click();
    await button("暂停试听").waitFor();
    assert.ok((await page.evaluate(progress)) >= stopped);
    await play.waitFor();
    assert.equal(await page.evaluate(progress), 0);
    assert.ok(requests.some((url) => /\/audio\/.*\.(ogg|m4a)/.test(url)));
    await play.click();
    await button("暂停试听").waitFor();
    await nav("接入方式").getByText("React 编辑器").click();
    await button("复制App.tsx").waitFor();
    await page.waitForFunction(
      () =>
        window.contexts.length &&
        window.contexts.every((context) => context.state === "closed"),
    );
    await button("复制App.tsx").click();
    await page.getByText("已复制").waitFor();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      (await page.locator("pre code.language-tsx").textContent()).trimEnd(),
    );
    await page.keyboard.press("/");
    const search = page.getByRole("searchbox", { name: "搜索文档或 API" });
    assert.ok(await search.evaluate((el) => el === document.activeElement));
    await search.fill("loadDocument");
    await nav("文档目录")
      .locator('a[href$="document#load-document"]')
      .waitFor();
    await search.press("Enter");
    await page.waitForURL("**/api/document#load-document");
    await nav("本页目录")
      .locator('a[href="#load-document"][aria-current]')
      .waitFor();
    await nav("本页目录").locator('a[href="#save"]').click();
    await page.reload();
    await nav("本页目录").locator('a[href="#save"][aria-current]').waitFor();
    await page.keyboard.press("Control+k");
    await page.getByRole("searchbox", { name: "搜索词" }).fill("Skills 接入");
    await page.locator('dialog a[href$="/api/skills"]').click();
    await page.waitForURL("**/api/skills");
    await page
      .locator('article a[href$="/tree/main/skills/lxm-editor"]')
      .waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "《理想》下载、暂停、续播、重播、切页释放音源、代码复制、两种搜索和章节定位通过",
    );
  } finally {
    await browser.close();
  }
})();
