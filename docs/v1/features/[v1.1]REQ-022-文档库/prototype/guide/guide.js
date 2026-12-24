(() => {
  const chapters = window.chapters || [];
  const regions = window.regions || [];
  const main = document.querySelector("main");
  const nav = document.querySelector(".sidebar > nav");
  const search = document.querySelector("input");
  const matches = document.querySelector(".matches");
  const results = matches.querySelector("nav");
  const dialog = document.querySelector("dialog");
  if (!chapters.length) {
    main.textContent = "未能读取手册内容，请检查同目录的 chapters.js 文件。";
    search.disabled = true;
    return;
  }

  function add(parent, tag, text = "", className = "") {
    const el = document.createElement(tag);
    el.textContent = text;
    el.className = className;
    parent.append(el);
    return el;
  }

  function link(parent, id, title) {
    const a = add(parent, "a", title);
    a.href = "#" + encodeURIComponent(id);
    return a;
  }

  // 目录和搜索共用章节索引。正文来自随手册发布的静态文件，搜索词始终作为文本输出。
  const pages = new Map();
  const entries = [];
  for (const chapter of chapters) {
    const group = add(nav, "div", "", "group");
    const row = add(group, "div", "", "chapter");
    const heading = link(row, chapter.id, chapter.title);
    const toggle = add(row, "button");
    const subs = add(group, "div", "", "subs");
    toggle.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    function expand(open) {
      subs.hidden = !open;
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute(
        "aria-label",
        (open ? "收起" : "展开") + chapter.title,
      );
    }
    expand(true);
    toggle.onclick = () => expand(subs.hidden);
    const page = { chapter, heading, expand };
    pages.set(chapter.id, page);
    entries.push({
      id: chapter.id,
      title: chapter.title,
      text: chapter.intro || "",
    });
    for (const section of chapter.sections) {
      pages.set(section.id, page);
      if (section.title) link(subs, section.id, section.title);
      const template = document.createElement("template");
      template.innerHTML = section.html;
      // 无标题的全景节没有固定正文，按编号分别索引，命中后自动显示对应的图注。
      if (template.content.querySelector("#map")) {
        regions.forEach(({ title, text }, region) => {
          entries.push({ id: section.id, title, text, region });
        });
        continue;
      }
      const text = template.content.textContent.replace(/\s+/g, " ").trim();
      entries.push({
        id: section.id,
        title: section.title || chapter.title,
        text,
      });
    }
    toggle.hidden = !subs.childElementCount;
  }

  // 全景图不缩裁，按钮中心与采集的百分比坐标重合。返回首章时保留上次选中的区域。
  let selection = 0;
  function overview(map) {
    const scene = add(map, "div", "", "scene");
    const img = add(scene, "img");
    img.src = "images/overview.webp";
    img.alt = "《理想》吉他谱编辑器全景";
    const caption = add(map, "div", "", "caption");
    caption.setAttribute("aria-live", "polite");
    const buttons = regions.map(({ x, y, title }, index) => {
      const pin = add(scene, "button", index + 1, "pin");
      pin.style.left = x + "%";
      pin.style.top = y + "%";
      pin.setAttribute("aria-label", `${index + 1} ${title}`);
      pin.title = title;
      pin.onclick = () => select(index);
      return pin;
    });
    function select(index) {
      selection = index;
      buttons.forEach((button, i) =>
        button.setAttribute("aria-pressed", String(i === index)),
      );
      const { title, text, target } = regions[index];
      caption.replaceChildren();
      add(caption, "span", index + 1, "number");
      add(caption, "strong", title);
      add(caption, "span", text);
      link(caption, target, "查看详解 →");
    }
    if (buttons.length) select(selection);
  }

  let current;
  let sections = [];
  function render(page) {
    current?.heading.classList.remove("active");
    current = page;
    page.heading.classList.add("active");
    const { chapter } = page;
    document.title = chapter.title + " · 六线猫使用手册";
    main.replaceChildren();
    add(main, "h1", chapter.title).id = chapter.id;
    if (chapter.intro) add(main, "p", chapter.intro, "intro");
    sections = chapter.sections.map(({ id, title, html }) => {
      const section = add(main, "section");
      section.id = id;
      section.tabIndex = -1;
      if (title) add(section, "h2", title);
      section.insertAdjacentHTML("beforeend", html);
      const map = section.querySelector("#map");
      if (map) overview(map);
      return section;
    });
    for (const image of main.querySelectorAll("img")) {
      image.tabIndex = 0;
      image.setAttribute("role", "button");
      image.setAttribute("aria-label", "放大查看" + image.alt);
      image.onclick = () => {
        const preview = dialog.querySelector("img");
        preview.src = image.src;
        preview.alt = image.alt;
        dialog.showModal();
      };
      image.onkeydown = (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          image.click();
        }
      };
    }
    const pager = add(main, "nav", "", "pager");
    pager.setAttribute("aria-label", "翻章");
    const index = chapters.indexOf(chapter);
    for (const direction of [-1, 1]) {
      const neighbor = chapters[index + direction];
      if (!neighbor) continue;
      const a = link(pager, neighbor.id, "");
      if (direction > 0) a.className = "next";
      add(a, "small", direction < 0 ? "← 上一章" : "下一章 →");
      a.append(neighbor.title);
    }
  }
  dialog.onclick = () => dialog.close();

  // 滚动只改变目录高亮，不往历史记录写入新片段。短小节到达页底时也能高亮。
  function track() {
    const bottom =
      scrollY > 0 &&
      scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    // 多个短节共用页底时，保留主动跳转且仍然可见的目标。
    const focused = sections.find((s) => s === document.activeElement);
    const active =
      bottom && focused && focused.getBoundingClientRect().top >= 70
        ? focused
        : sections
            .filter((s) => bottom || s.getBoundingClientRect().top <= 156)
            .at(-1);
    const item =
      [...nav.querySelectorAll(".subs a")].find(
        (a) => a.hash === "#" + encodeURIComponent(active?.id),
      ) || current.heading;
    if (item.hasAttribute("aria-current")) return;
    nav.querySelector("[aria-current]")?.removeAttribute("aria-current");
    item.setAttribute("aria-current", "location");
    const box = item.getBoundingClientRect();
    const bounds = nav.getBoundingClientRect();
    if (box.height && (box.top < bounds.top || box.bottom > bounds.bottom)) {
      nav.scrollTop += box.top - bounds.top - bounds.height / 3;
    }
  }

  // file:// 使用原生片段历史。跨章时目标尚未挂载，须待上方图片确定高度后再次定位。
  let navigation = 0;
  function route() {
    const version = ++navigation;
    let id;
    try {
      id = decodeURIComponent(location.hash.slice(1));
    } catch {
      id = "";
    }
    const page = pages.get(id) || pages.get(chapters[0].id);
    if (current !== page) render(page);
    page.expand(true);
    const target = sections.find((section) => section.id === id);
    (target || main).focus({ preventScroll: true });
    if (target) {
      target.scrollIntoView();
      const loading = [...main.querySelectorAll("img")].filter(
        (img) => !img.complete,
      );
      if (loading.length) {
        Promise.allSettled(loading.map((img) => img.decode())).then(() => {
          if (version === navigation) {
            target.scrollIntoView();
            track();
          }
        });
      }
    } else window.scrollTo(0, 0);
    track();
  }
  window.addEventListener("hashchange", route);
  window.addEventListener("scroll", track, { passive: true });
  document.addEventListener("click", (event) => {
    const anchor = event.target.closest('a[href^="#"]');
    if (
      !anchor ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    if (anchor.classList.contains("skip")) {
      event.preventDefault();
      main.focus();
      return;
    }
    if (matches.contains(anchor)) clearSearch();
    // 重复选择当前链接时浏览器不会再发 hashchange。
    if (anchor.hash === location.hash) {
      event.preventDefault();
      route();
    }
  });

  // 搜索仅在左栏替换目录，取消查询不会打断正文阅读位置。
  function clearSearch() {
    search.value = "";
    matches.hidden = true;
    nav.hidden = false;
  }
  search.oninput = () => {
    const query = search.value.trim().toLowerCase();
    if (!query) return clearSearch();
    nav.hidden = true;
    matches.hidden = false;
    results.replaceChildren();
    matches.scrollTop = 0;
    for (const { id, title, text, region } of entries) {
      const start = text.toLowerCase().indexOf(query);
      if (start < 0 && !title.toLowerCase().includes(query)) continue;
      const a = link(results, id, "");
      if (region !== undefined) {
        a.onclick = () => {
          selection = region;
          main.querySelectorAll(".pin")[region]?.click();
        };
      }
      add(a, "strong", title);
      const snippet = add(a, "small");
      if (start < 0) snippet.textContent = text.slice(0, 40);
      else {
        const end = start + query.length;
        snippet.append(
          (start > 12 ? "…" : "") + text.slice(Math.max(0, start - 12), start),
        );
        add(snippet, "mark", text.slice(start, end));
        snippet.append(
          text.slice(end, end + 24) + (text.length > end + 24 ? "…" : ""),
        );
      }
    }
    const count = results.childElementCount;
    matches.querySelector("p").textContent = count
      ? `找到 ${count} 条结果`
      : "没有找到相关内容，试试其他关键词。";
  };
  document.addEventListener("keydown", (event) => {
    if (
      dialog.open ||
      event.isComposing ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey
    )
      return;
    if (event.key === "/" && event.target !== search) {
      event.preventDefault();
      search.focus();
    } else if (!matches.hidden && event.key === "Escape") {
      clearSearch();
      search.focus();
    } else if (
      event.target === search &&
      !matches.hidden &&
      event.key === "Enter"
    ) {
      results.firstElementChild?.click();
    }
  });
  route();
})();
