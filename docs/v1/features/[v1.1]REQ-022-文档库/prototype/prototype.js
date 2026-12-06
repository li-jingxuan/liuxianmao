const docsRoot = "/docs";
const groups = [
  { id: "help", title: "使用帮助", icon: "book", description: "从新建曲谱到保存、导出和打印。" },
  { id: "api", title: "API 文档", icon: "code", description: "处理 .lxm 曲谱，或把编辑工作区嵌入应用。" },
];
const documents = [
  { id: "getting-started", group: "help", title: "编辑器快速入门", summary: "新建曲谱、录入 TAB、试听" },
  { id: "score-files", group: "help", title: "曲谱导入与导出", summary: ".lxm 原谱、PNG、A4 打印与 PDF" },
  { id: "core", group: "api", title: "JavaScript Core API", summary: "@liuxianmao/lxm-editor", package: true },
  { id: "react", group: "api", title: "React 编辑器 API", summary: "@liuxianmao/lxm-editor-react", package: true },
];

const main = document.querySelector("main");
const dialog = document.querySelector("#search");
const query = document.querySelector("#query");
const clearSearch = document.querySelector("[data-clear-search]");
const results = document.querySelector("#search-results");
const status = document.querySelector("#search-status");
const shortKey = /Mac/.test(navigator.platform) ? "⌘ K" : "Ctrl K";
let searchTrigger;
let searchDestination;
let currentPath;
let headings = [];

const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const pathFor = (entry) => `${docsRoot}/${entry.group}/${entry.id}`;
const template = (id) => document.getElementById(id).content;
const trigger = (withShortcut) => `<button class="search-trigger" type="button" data-search>${icon("search")}<span>搜索文档</span>${withShortcut ? `<kbd aria-hidden="true">${shortKey}</kbd>` : ""}</button>`;

function renderOverview() {
  main.append(template("overview").cloneNode(true));
  main.querySelector("[data-shortcut]").textContent = shortKey;
  main.querySelector("#catalog").innerHTML = groups.map((group) => `
    <section aria-labelledby="${group.id}">
      <h2 id="${group.id}" tabindex="-1">${icon(group.icon)}${group.title}</h2>
      <p>${group.description}</p>
      <ul>${documents.filter((entry) => entry.group === group.id).map((entry) => `
        <li><a href="#${pathFor(entry)}"><span><span class="entry-name">${entry.title}</span><span class="entry-meta">${entry.summary}</span></span>${icon("next")}</a></li>
      `).join("")}</ul>
    </section>`).join("");
}

function renderArticle(entry) {
  const group = groups.find((group) => group.id === entry.group);
  const siblings = documents.filter((other) => other.group === group.id);
  const index = siblings.indexOf(entry);
  const previous = siblings[index - 1];
  const next = siblings[index + 1];
  main.innerHTML = `
    <div class="wrap reader">
      <aside class="sidebar">
        <a class="sidebar-home" href="#${docsRoot}">文档库概览</a>
        ${trigger(true)}
        <nav aria-label="文档目录">${groups.map((section) => `
          <div class="sidebar-group">
            <h2>${section.title}</h2>
            <ul>${documents.filter((doc) => doc.group === section.id).map((doc) => `
              <li><a href="#${pathFor(doc)}"${doc === entry ? ' aria-current="page"' : ""}>${doc.title}</a></li>`).join("")}</ul>
          </div>`).join("")}</nav>
      </aside>
      <article class="article">
        <nav class="breadcrumbs" aria-label="面包屑"><ol>
          <li><a href="#${docsRoot}">文档库</a></li>
          <li>${icon("next")}<a href="#${docsRoot}#${group.id}">${group.title}</a></li>
        </ol></nav>
        <h1 tabindex="-1">${entry.title}</h1>
        ${entry.package ? `<code class="package">${entry.summary}</code>` : ""}
        <div class="prose"></div>
        <nav class="doc-neighbors" aria-label="前后文档">
          ${previous ? `<a href="#${pathFor(previous)}"><span>上一篇</span>${previous.title}</a>` : ""}
          ${next ? `<a class="next-doc" href="#${pathFor(next)}"><span>下一篇</span>${next.title}</a>` : ""}
        </nav>
      </article>
      <nav class="toc" aria-label="本页目录"><h2>本页目录</h2><ul></ul></nav>
    </div>`;
  const prose = main.querySelector(".prose");
  prose.append(template(entry.id).cloneNode(true));
  headings = [...prose.querySelectorAll("h2[id], h3[id]")];
  for (const heading of headings) heading.tabIndex = -1;
  main.querySelector(".toc ul").innerHTML = headings.map((heading) => `
    <li><a href="#${pathFor(entry)}#${heading.id}">${heading.textContent}</a></li>`).join("");
  for (const table of prose.querySelectorAll("table")) {
    // 表格保留原生语义，滚动区单独获得焦点，让键盘也能查看超过正文宽度的列。
    const frame = document.createElement("div");
    frame.className = "table-scroll";
    frame.tabIndex = 0;
    frame.setAttribute("role", "region");
    frame.setAttribute("aria-label", table.caption?.textContent || "文档表格");
    table.replaceWith(frame);
    frame.append(table);
  }
  for (const block of prose.querySelectorAll("pre[data-lang]")) {
    const frame = document.createElement("div");
    frame.className = "code-block";
    frame.innerHTML = `<div class="code-head"><span>${block.dataset.lang}</span><button class="copy" type="button" data-copy>${icon("copy")}<span>复制代码</span></button></div>`;
    block.replaceWith(frame);
    frame.append(block);
  }
}

function renderMissing() {
  main.innerHTML = `<div class="wrap missing">
    <h1 tabindex="-1">找不到这篇文档</h1>
    <p>链接可能已更改。你可以返回文档库，或搜索文档标题与关键词。</p>
    <div class="recovery"><a href="#${docsRoot}">返回文档库</a>${trigger(false)}</div>
  </div>`;
}

function setActiveSection(id) {
  for (const link of main.querySelectorAll(".toc a")) {
    if (link.getAttribute("href") === `#${currentPath}#${id}`) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}

function navigate(moveFocus) {
  // 文件直接打开时用第一段 hash 保存文档路径，第二段保存章节。章节跳转复用已渲染的正文。
  const [path = docsRoot, section] = location.hash.slice(1).split("#");
  const dest = path || docsRoot;
  const entry = documents.find((doc) => pathFor(doc) === dest);
  if (currentPath !== dest) {
    currentPath = dest;
    headings = [];
    main.replaceChildren();
    if (dest === docsRoot) renderOverview();
    else if (entry) renderArticle(entry);
    else renderMissing();
    document.title = `${entry?.title ?? (dest === docsRoot ? "文档库" : "找不到文档")} | 六线猫`;
  }
  const sectionTarget = section ? main.querySelector(`#${CSS.escape(section)}`) : null;
  if (sectionTarget) {
    if (moveFocus) sectionTarget.focus({ preventScroll: true });
    sectionTarget.scrollIntoView();
    setActiveSection(sectionTarget.id);
  } else {
    if (moveFocus) main.querySelector("h1").focus({ preventScroll: true });
    window.scrollTo(0, 0);
    setActiveSection();
  }
}

// 点击章节时保留该章节的当前态。用户继续滚动后，再按接近顶栏的标题更新高亮，不改写历史记录。
let lockedScroll;
function followScroll() {
  if (!headings.length || window.scrollY === lockedScroll) return;
  lockedScroll = undefined;
  const maxScroll = document.documentElement.scrollHeight - document.documentElement.clientHeight;
  // 末节较短时，滚到底也可能无法将标题推到顶栏下方。此时目录应高亮用户正在阅读的末节。
  const atBottom = maxScroll > 0 && window.scrollY >= maxScroll - 1;
  const active = atBottom ? headings.at(-1) : headings.findLast((heading) => heading.getBoundingClientRect().top <= 118);
  setActiveSection(active?.id);
}
function route(moveFocus) {
  navigate(moveFocus);
  lockedScroll = window.scrollY;
}
history.scrollRestoration = "manual";
window.addEventListener("hashchange", () => route(true));
window.addEventListener("scroll", followScroll, { passive: true });
// 深链接首次加载时等图片尺寸稳定后重新对齐，避免模板中的插图把目标标题往下推。
route(false);
window.addEventListener("load", () => {
  if (location.hash.slice(1).includes("#")) route(false);
}, { once: true });

// 对每篇文档的标题和每个章节分别建索引。搜索结果链接可直接定位到命中章节。
const searchDocs = documents.map((entry) => {
  const group = groups.find((section) => section.id === entry.group).title;
  const base = { title: entry.title, detail: group, href: `#${pathFor(entry)}`, text: `${entry.title} ${group}${entry.package ? ` ${entry.summary}` : ""}` };
  const sections = [...template(entry.id).querySelectorAll("h2[id]")].map((heading) => {
    const text = [heading.textContent];
    let element = heading.nextElementSibling;
    while (element && element.tagName !== "H2") {
      text.push(element.textContent.trim());
      element = element.nextElementSibling;
    }
    return { title: heading.textContent, detail: `${group} / ${entry.title}`, href: `${base.href}#${heading.id}`, text: `${base.text} ${text.join(" ")}` };
  });
  return { base, sections };
});

function updateResults() {
  const term = query.value.trim().toLowerCase();
  const words = term.split(/\s+/);
  clearSearch.hidden = query.value.length === 0;
  const suggestions = searchDocs.map(({ base }) => base);
  const matches = term ? searchDocs.flatMap(({ base, sections }) => {
    if (words.every((word) => base.text.toLowerCase().includes(word))) return [base];
    return sections.filter((section) => words.every((word) => section.text.toLowerCase().includes(word)));
  }) : suggestions;

  status.textContent = term ? (matches.length ? `找到 ${matches.length} 个结果` : "没有匹配的文档") : "浏览文档";
  results.innerHTML = matches.length ? `<ul>${matches.map((match) => `
    <li><a href="${match.href}"><strong>${match.title}</strong><span>${match.detail}</span></a></li>`).join("")}</ul>`
    : "<p>试试更短的关键词，或清空搜索词浏览全部文档。</p>";
}

function openSearch(triggerElement) {
  if (dialog.open) return;
  searchTrigger = triggerElement;
  searchDestination = null;
  query.value = "";
  updateResults();
  dialog.showModal();
  query.focus();
}

query.addEventListener("input", updateResults);
dialog.querySelector("[data-close-search]").addEventListener("click", () => dialog.close());
clearSearch.addEventListener("click", () => {
  query.value = "";
  updateResults();
  query.focus();
});
dialog.addEventListener("close", () => {
  if (searchDestination) {
    const hash = searchDestination;
    searchDestination = null;
    if (location.hash === hash) route(true);
    else location.hash = hash;
  } else if (searchTrigger?.isConnected) {
    searchTrigger.focus();
  }
});
results.addEventListener("click", (event) => {
  const link = event.target.closest("a");
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  searchDestination = link.getAttribute("href");
  dialog.close();
});
dialog.addEventListener("keydown", (event) => {
  if (event.isComposing) return;
  if (event.key === "Escape") {
    event.preventDefault();
    dialog.close();
    return;
  }
  const links = [...results.querySelectorAll("a")];
  if (!links.length) return;
  const index = links.indexOf(document.activeElement);
  if (event.key === "Enter" && document.activeElement === query) {
    event.preventDefault();
    links[0].click();
  }
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    const forward = event.key === "ArrowDown";
    event.preventDefault();
    if (index < 0) links[forward ? 0 : links.length - 1].focus();
    else if (index + (forward ? 1 : -1) === (forward ? links.length : -1)) query.focus();
    else links[index + (forward ? 1 : -1)].focus();
  }
});
document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "k") {
    event.preventDefault();
    openSearch(document.activeElement === document.body ? main.querySelector("[data-search]") : document.activeElement);
  }
});

async function copyCode(button) {
  const code = button.closest(".code-block").querySelector("code");
  const selection = window.getSelection();
  let copied = false;
  try {
    await navigator.clipboard.writeText(code.textContent);
    copied = true;
  } catch {
    // 本地文件可能拿不到 Clipboard 权限，保留代码选区供用户手动复制，并提供旧接口回退。
    const range = document.createRange();
    range.selectNodeContents(code);
    selection.removeAllRanges();
    selection.addRange(range);
    try { copied = document.execCommand("copy"); } catch { copied = false; }
    if (copied) selection.removeAllRanges();
  }
  const message = copied ? "已复制" : `已选中，按 ${shortKey.startsWith("⌘") ? "⌘ C" : "Ctrl C"} 复制`;
  button.querySelector("span").textContent = message;
  document.querySelector("#copy-status").textContent = message;
  clearTimeout(button.copyReset);
  button.copyReset = setTimeout(() => { button.querySelector("span").textContent = "复制代码"; }, 2400);
}

document.addEventListener("click", (event) => {
  const skip = event.target.closest(".skip");
  if (skip) {
    event.preventDefault();
    const target = main.querySelector("h1");
    target.focus({ preventScroll: true });
    target.scrollIntoView();
    return;
  }
  const searchButton = event.target.closest("[data-search]");
  if (searchButton) openSearch(searchButton);
  const copyButton = event.target.closest("[data-copy]");
  if (copyButton) void copyCode(copyButton);
  const sameRoute = event.target.closest('a[href^="#/docs"]');
  if (sameRoute?.getAttribute("href") === location.hash && !event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    // 再次点击当前章节也应能回到该标题，此时浏览器不会触发 hashchange。
    event.preventDefault();
    route(true);
  }
});
