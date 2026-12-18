/* eslint-disable @typescript-eslint/no-require-imports -- 与手册验收共用本地 Chrome 和 Playwright。 */
/* global require, process, console, document, getComputedStyle */
const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.WEBSITE_URL || "http://localhost:3000";

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    });
    const index = await (
      await page.request.get(base + "/docs/search-index")
    ).json();
    assert.ok(index.length);
    // 从正式目录覆盖概览、手册和所有 API 页面。只约束阅读区和目录，保留代码、按键和图注的独立字号。
    for (const path of ["/docs", ...index.map(({ href }) => href)]) {
      const response = await page.goto(base + path);
      assert.equal(response.status(), 200, path);
      const errors = await page.evaluate(() => {
        const issues = [];
        function check(selector, size) {
          for (const node of document.querySelectorAll(selector)) {
            const actual = getComputedStyle(node).fontSize;
            if (actual !== size)
              issues.push(
                `${selector} ${node.textContent.slice(0, 18)} ${actual}`,
              );
          }
        }
        check("main h1", "26px");
        check(
          "main section[id] > h2, main section[aria-labelledby] > h2, article h2",
          "20px",
        );
        check("main p:not(blockquote p), main td, main li", "14px");
        check(
          'aside h2, nav[aria-label="章节目录"] a:not([href*="#"])',
          "16px",
        );
        check(
          'nav[aria-label="章节目录"] a[href*="#"], nav[aria-label="文档目录"] a:not(h2 a), nav[aria-label="本页目录"] a',
          "14px",
        );
        // 代码块可以独立横向滚动，正文、表格与目录本身不能被撑出容器。
        for (const node of document.querySelectorAll(
          "html, main, article, main table, nav",
        )) {
          if (node.scrollWidth > node.clientWidth + 1)
            issues.push(`${node.tagName} 横向溢出`);
        }
        return issues;
      });
      assert.deepEqual(errors, [], path + " " + errors.join("，"));
    }
    console.log(
      `概览与 ${index.length} 篇正文的标题、正文、目录字号及横向布局通过`,
    );
  } finally {
    await browser.close();
  }
})();
