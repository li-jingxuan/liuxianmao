/* eslint-disable @typescript-eslint/no-require-imports -- 复用本机 Playwright，独立执行五问验收。 */
/* global process, require, document, window, Event, console */
const assert = require("node:assert/strict");
const { Buffer } = require("node:buffer");
const { unzipSync } = require("fflate");
const { mkdirSync, readFileSync } = require("node:fs");
const { join } = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.WEBSITE_URL || "http://localhost:3000";
const out = join(
  process.env.DOCS_SCREENSHOTS || "/tmp/lxm-docs-guide",
  "editor",
);
mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  page.setDefaultTimeout(9000);
  const button = (name, root = page) =>
    root.getByRole("button", { name, exact: true });
  const click = async (group, name) => {
    await button(group).click();
    await page.getByRole("menuitem", { name, exact: true }).click();
  };
  const shot = (name) =>
    page.screenshot({ path: join(out, name + ".png"), animations: "disabled" });
  const download = async (control) => {
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      control.click(),
    ]);
    return {
      name: file.suggestedFilename(),
      buffer: readFileSync(await file.path()),
    };
  };
  const save = async () => {
    await click("导出", "六线猫专用谱(.lxm)");
    const file = await download(button("导出六线猫专用谱(.lxm)"));
    assert.match(file.name, /^理想_\d{6}\.lxm$/);
    return file;
  };
  const listen = button("木吉他试听");
  const exit = button("退出试听");
  const tempo = page.getByRole("spinbutton", {
    name: "速度，每分钟四分音符数",
  });
  try {
    // 只截住系统打印入口，仍实际走 A4 排版、打开打印窗口按钮和 Chrome 打印媒体输出。
    await page.addInitScript(() => {
      window.print = () => {
        window.printRequested = true;
        window.dispatchEvent(new Event("afterprint"));
      };
    });
    await page.goto(base + "/editor", { timeout: 60000 });
    await page.addStyleTag({
      content: "nextjs-portal{display:none!important}",
    });
    // 编辑器测完字体才落到最终弦格位置。点击屏幕上的数字，不直接修改编辑器内部状态。
    await page.waitForFunction(
      () =>
        document.elementFromPoint(196, 347)?.textContent === "3" &&
        document.elementFromPoint(271, 347)?.textContent === "0",
    );
    await page.mouse.click(196, 347);
    await page.getByText("第 2 弦 · 第 3 品", { exact: true }).waitFor();
    await shot("first-note");
    await listen.click();
    await button("播放").click();
    assert.equal(
      await page
        .locator("[aria-current=step] [data-visit-measure]")
        .innerText(),
      "1",
    );
    await shot("play");
    await button("停止").click();
    assert.equal(await tempo.inputValue(), "90");
    await tempo.fill("70");
    await button("播放").click();
    await page.locator("[aria-current=step]").first().waitFor();
    assert.equal(
      await page.getByRole("slider", { name: "临时调速" }).inputValue(),
      "70",
    );
    await shot("slow");
    await button("恢复曲谱速度").click();
    assert.equal(await tempo.inputValue(), "90");
    await tempo.fill("70");
    await exit.click();
    await listen.click();
    assert.equal(await tempo.inputValue(), "90");
    await exit.click();
    console.log("首音、曲首播放、临时 70 BPM、恢复与退出重置通过");

    await page.mouse.click(271, 347);
    await page.locator('[data-tool-trigger="beat"]').click();
    const panel = page
      .getByLabel("节奏型", { exact: true })
      .filter({ has: page.locator('[data-rhythm-template="eighths"]') });
    await panel.getByText("普通节奏型", { exact: true }).click();
    await panel.locator('[data-rhythm-template="eighths"]').click();
    await panel
      .getByText("第 1 小节 · 第 3 拍 · 两个八分", { exact: true })
      .waitFor();
    await shot("rhythm");
    await button("应用节奏型", panel).click();
    await panel.waitFor({ state: "hidden" });
    // 第三拍与第四拍之间新生成的空格居中。用谱面数字的实际位置适应应用模板后的重排。
    const half = await page.locator("main svg text").evaluateAll((nodes) => {
      const notes = nodes
        .map((node) => ({
          text: node.textContent,
          box: node.getBoundingClientRect(),
        }))
        .filter(
          ({ box }) => box.x < 325 && box.x > 225 && box.y > 339 && box.y < 357,
        );
      const zero = notes.find((note) => note.text === "0").box;
      const two = notes.find((note) => note.text === "2").box;
      return {
        x: (zero.x + two.x + zero.width) / 2,
        y: zero.y + zero.height / 2,
      };
    });
    await page.mouse.click(half.x, half.y);
    await page.keyboard.press("3");
    await page.getByText("第 2 弦 · 第 3 品", { exact: true }).waitFor();
    await shot("filled");
    await page.getByRole("tab", { name: "歌曲", exact: true }).click();
    await page.getByLabel("曲谱速度", { exact: true }).fill("70");
    await button("应用演奏设置").click();
    await shot("settings");
    // 从实际下载的曲谱核对两个八分、品位和速度，随后把同一份字节交给导入预览。
    const file = await save();
    const { score } = JSON.parse(file.buffer.toString());
    assert.equal(score.tempoBpm, 70);
    const beats = score.tracks[0].measures[0].beats.slice(7, 9);
    assert.deepEqual(
      beats.map((beat) => [
        beat.rhythm.base,
        beat.notes.find((note) => note.string === 2)?.fret,
      ]),
      [
        ["eighth", 0],
        ["eighth", 3],
      ],
    );
    await click("文件", "导入曲谱");
    const importer = page.getByRole("dialog", { name: "导入曲谱" });
    await importer
      .locator("input[type=file]")
      .setInputFiles({ ...file, mimeType: "application/json" });
    await importer.getByText("理想", { exact: true }).waitFor();
    await shot("import");
    await button("打开曲谱", importer).click();
    await page.getByText("与导入文件一致", { exact: true }).waitFor();
    await listen.click();
    assert.equal(await tempo.inputValue(), "70");
    await shot("reopened");
    await exit.click();
    console.log("第三拍两个八分 0、3，.lxm 导出、重新导入后 70 BPM 通过");

    await click("导出", "图片(.png)");
    const preview = page
      .getByRole("dialog")
      .filter({ has: page.locator("[data-image-export-status]") });
    await button("生成全部图片", preview).click();
    const zip = preview.getByRole("link", { name: "下载图片包", exact: true });
    await zip.waitFor({ timeout: 60000 });
    await shot("zip");
    const archive = await download(zip);
    assert.match(archive.name, /\.zip$/);
    const images = Object.entries(unzipSync(archive.buffer));
    assert.ok(images.length > 1);
    for (const [name, bytes] of images) {
      assert.match(name, /\.png$/);
      const png = Buffer.from(bytes);
      assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
      assert.equal(png.readUInt32BE(16), 2480);
      assert.equal(png.readUInt32BE(20), 3508);
    }
    await button("关闭预览", preview).click();
    await preview.waitFor({ state: "hidden" });
    await click("导出", "打印");
    await button("打开打印窗口", preview).click();
    await page.waitForFunction(() => window.printRequested);
    await shot("print");
    const pdf = (
      await page.pdf({ preferCSSPageSize: true, printBackground: true })
    ).toString("latin1");
    assert.match(pdf, /^%PDF-/);
    assert.match(pdf, /\/MediaBox \[0 0 59[45](?:\.\d+)? 84[12](?:\.\d+)?\]/);
    assert.equal(pdf.match(/\/Type \/Page\b/g)?.length, images.length);
    console.log(
      "多页 ZIP 解压、2480 × 3508 PNG、打印调用与 Chrome A4 PDF 通过",
      images.length,
      "页",
    );
  } catch (error) {
    console.error((await page.locator("body").innerText()).slice(-500));
    await shot("failure");
    throw error;
  } finally {
    await browser.close();
  }
})();
