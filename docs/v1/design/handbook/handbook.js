(() => {
  const $ = (selector) => document.querySelector(selector);
  const chapters = window.chapters;
  const main = $("main");
  const nav = $("#contents");
  if (!chapters?.length) {
    main.textContent = "未能加载文档，请检查同目录的 tips.js 和 content.js。";
    return;
  }
  const icon = (path) =>
    `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
  const arrow = icon("M5 12h14m-6-6 6 6-6 6");
  const magnifier = icon("M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5");

  // 图钉与说明共用选中状态。点击编号锁定讲解，悬停可临时查看其他区域，离开后恢复。
  function createMap(map) {
    const atlas = document.createElement("div");
    atlas.className = "atlas";
    atlas.innerHTML = `<div><div class="stage"><img><div class="region"></div></div>
      <button class="enlarge">${magnifier}放大查看《理想》编辑器全景</button></div><div class="legend"></div>`;
    const stage = atlas.querySelector(".stage");
    const image = stage.querySelector("img");
    image.src = map.src;
    image.alt = map.alt;
    atlas.querySelector(".enlarge").onclick = () => preview(image);
    let chosen = 0;
    function highlight(index) {
      const [left, top, width, height] = map.items[index].box;
      stage.querySelector(".region").style.cssText =
        `left:${left}%;top:${top}%;width:${width}%;height:${height}%;`;
      controls.forEach(({ pin, row, button }, i) => {
        pin.setAttribute("aria-pressed", i === index);
        button.setAttribute("aria-pressed", i === index);
        row.classList.toggle("active", i === index);
      });
    }
    const controls = map.items.map(({ label, description, href, x, y }, i) => {
      const pin = document.createElement("button");
      pin.className = "pin";
      pin.textContent = i + 1;
      pin.setAttribute("aria-label", `${i + 1} ${label}`);
      // 贴近截图边缘的锚点仍要有完整的点击范围，矩形则保持原始位置。
      pin.style.left = `clamp(15px,${x}%,100% - 15px)`;
      pin.style.top = `clamp(15px,${y}%,100% - 15px)`;
      stage.append(pin);
      const row = document.createElement("div");
      row.innerHTML = `<button><strong>${i + 1}</strong>${label}</button><a href="${href}" title="查看${label}详情" aria-label="查看${label}详情">${arrow}</a><p>${description}</p>`;
      atlas.querySelector(".legend").append(row);
      const button = row.querySelector("button");
      for (const target of [pin, row]) {
        target.onmouseenter = () => highlight(i);
        target.onmouseleave = () => highlight(chosen);
        target.onclick = () => {
          chosen = i;
          highlight(i);
        };
      }
      return { pin, row, button };
    });
    highlight(chosen);
    return atlas;
  }

  // 目录、正文与检索索引从同一份本地稿件生成。仅正文数据为可信 HTML，搜索词不参与 HTML 拼接。
  const routes = new Map();
  const entries = [];
  const pages = chapters.map((chapter, index) => {
    const group = document.createElement("div");
    group.innerHTML = `<a class="chapter" href="#${chapter.id}"><b>0${index + 1}</b>${chapter.title}</a><div class="entries"></div>`;
    nav.append(group);
    const article = document.createElement("article");
    article.innerHTML = `<h1>${chapter.title}</h1><p class="intro">${chapter.intro}</p>`;
    const page = {
      article,
      chapter,
      link: group.firstElementChild,
      sections: [],
    };
    routes.set(chapter.id, { page });
    for (const section of chapter.sections) {
      const link = document.createElement("a");
      link.href = "#" + section.id;
      link.textContent = section.title;
      group.lastElementChild.append(link);
      const node = document.createElement("section");
      node.tabIndex = -1;
      node.id = section.id;
      if (section.map) node.append(createMap(section.map));
      else node.innerHTML = `<h2>${section.title}</h2>`;
      node.insertAdjacentHTML(
        "beforeend",
        `<div class="prose">${section.html}</div>`,
      );
      article.append(node);
      const entry = {
        page,
        node,
        link,
        title: section.title,
        // 全景图的数字、放大按钮等界面文字不应出现在摘要中，也避免标题被重复朗读。
        text: [
          ...(section.map?.items || []).map(
            (item) => `${item.label} ${item.description}`,
          ),
          ...Array.from(
            node.querySelector(".prose").children,
            (child) => child.textContent,
          ),
        ]
          .join(" ")
          .replace(/\s+/g, " ")
          .trim(),
      };
      page.sections.push(entry);
      entries.push(entry);
      routes.set(section.id, entry);
    }
    const pager = document.createElement("footer");
    pager.className = "pager";
    if (index)
      pager.innerHTML = `<a rel="prev" href="#${chapters[index - 1].id}">${icon("M19 12H5m6-6-6 6 6 6")}<span><small>上一章</small>${chapters[index - 1].title}</span></a>`;
    const next = chapters[index + 1];
    if (next)
      pager.insertAdjacentHTML(
        "beforeend",
        `<a rel="next" href="#${next.id}">${arrow}<span><small>下一章</small>${next.title}</span></a>`,
      );
    article.append(pager);
    return page;
  });

  let activePage, marked;
  function mark(entry) {
    if (!entry || marked === entry) return;
    marked?.link.removeAttribute("aria-current");
    marked = entry;
    entry.link.setAttribute("aria-current", "location");
    const rect = entry.link.getBoundingClientRect();
    if (rect.top < nav.getBoundingClientRect().top || rect.bottom > innerHeight)
      nav.scrollTop += rect.top - innerHeight / 2;
  }
  function track() {
    const list = activePage.sections;
    const atEnd =
      scrollY > 0 &&
      scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    mark(
      atEnd
        ? list.at(-1)
        : list
            .filter((item) => item.node.getBoundingClientRect().top <= 120)
            .at(-1) || list[0],
    );
  }
  // 跨章时只挂载目标文章，避免其他章占据滚动高度。等待前文图片确定尺寸后再校正深链接，
  // 若用户已滚走或切换章节则放弃校正，防止加载完成时抢回阅读位置。
  let navigation = 0;
  function route() {
    const version = ++navigation;
    let id = location.hash.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch {
      /* 非法百分号按原值查找，未命中回首页。 */
    }
    const entry = routes.get(id) || { page: pages[0] };
    const page = entry.page;
    if (activePage !== page) {
      activePage?.link.classList.remove("current");
      page.link.classList.add("current");
      activePage = page;
      main.classList.toggle("overview", page === pages[0]);
      main.replaceChildren(page.article);
      document.title = `${page.chapter.title} · 六线猫文档库`;
    }
    (entry.node || main).focus({ preventScroll: true });
    if (entry.node && entry !== page.sections[0]) {
      entry.node.scrollIntoView();
      const start = scrollY;
      const pending = [...page.article.querySelectorAll("img")].filter(
        (img) =>
          !img.complete &&
          img.compareDocumentPosition(entry.node) &
            Node.DOCUMENT_POSITION_FOLLOWING,
      );
      Promise.allSettled(pending.map((img) => img.decode())).then(() => {
        if (navigation === version && scrollY === start)
          entry.node.scrollIntoView();
      });
    } else scrollTo(0, 0);
    mark(entry.node ? entry : page.sections[0]);
  }
  history.scrollRestoration = "manual";
  addEventListener("hashchange", route);
  addEventListener("scroll", track, { passive: true });
  // 重复点击当前锚点也应能回到该节开头，同时保留新标签页打开链接的浏览器行为。
  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (
      !link ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    if (finder.open) finder.close();
    if (link.hash === location.hash) {
      event.preventDefault();
      route();
    }
  });

  const viewer = $("#viewer");
  const canvas = $(".canvas");
  const large = $(".canvas img");
  const scale = $("#scale");
  function resize(full) {
    canvas.classList.toggle("full", full);
    scale.textContent = full ? "适应窗口" : "放大";
    // 先按宽高比求出适合窗口的宽度，竖向面板截图也能完整展示。再次放大至少显示原始像素。
    const ratio = large.naturalWidth / large.naturalHeight || 1;
    const fit = Math.min(innerWidth * 0.96, (innerHeight * 0.96 - 52) * ratio);
    large.style.width = `${full ? Math.max(fit * 1.65, large.naturalWidth) : fit}px`;
    canvas.scrollTo(
      (canvas.scrollWidth - canvas.clientWidth) / 2,
      (canvas.scrollHeight - canvas.clientHeight) / 2,
    );
  }
  scale.onclick = large.onclick = () =>
    resize(!canvas.classList.contains("full"));
  function preview(image) {
    large.alt = $(".tools span").textContent = image.alt;
    large.onload = () => resize(false);
    large.src = image.src;
    viewer.showModal();
    resize(false);
  }
  main.addEventListener("click", (event) => {
    if (event.target.matches("figure img,.stage img")) preview(event.target);
  });
  for (const { article } of pages)
    for (const img of article.querySelectorAll("figure img")) {
      img.tabIndex = 0;
      img.setAttribute("role", "button");
      img.setAttribute("aria-label", "放大查看" + img.alt);
      img.onkeydown = (event) => {
        if (["Enter", " "].includes(event.key)) {
          event.preventDefault();
          preview(img);
        }
      };
    }

  const finder = $("#finder");
  const field = $(".query input");
  const results = $("#results");
  let selected;
  function select(link) {
    selected?.classList.remove("selected");
    selected = link;
    selected?.classList.add("selected");
  }
  function search() {
    const query = field.value.trim().toLowerCase();
    results.replaceChildren();
    // 「节奏型」「快捷键」也会在前面的认识界面章节出现。优先返回专门讲解它的节，
    // 这样读者回车即可到达教程。相同优先级保持阅读次序，空查询仍按目录浏览。
    const matches = entries
      .map((entry) => {
        const title = entry.title.toLowerCase();
        const hit = entry.text.toLowerCase().indexOf(query);
        let rank = 0;
        if (query && title !== query) {
          if (title.includes(query)) rank = 1;
          else if (entry.page.chapter.title.toLowerCase().includes(query))
            rank = 2;
          else if (hit >= 0) rank = 3;
          else return null;
        }
        return { entry, hit, rank };
      })
      .filter(Boolean)
      .sort((a, b) => a.rank - b.rank);
    for (const { entry, hit } of matches) {
      const { page, title, text, link } = entry;
      const heading = `${page.chapter.title} / ${title}`;
      const result = document.createElement("a");
      result.href = link.getAttribute("href");
      result.textContent = heading;
      const snippet = document.createElement("p");
      const start = Math.max(0, hit - 10);
      if (query && hit >= 0) {
        const match = document.createElement("mark");
        match.textContent = text.slice(hit, hit + query.length);
        snippet.append(
          (start ? "…" : "") + text.slice(start, hit),
          match,
          text.slice(hit + query.length, start + 80),
        );
      } else snippet.textContent = text.slice(0, 80);
      result.append(snippet);
      result.onmouseenter = result.onfocus = () => select(result);
      results.append(result);
    }
    select(results.firstElementChild);
    if (!selected)
      results.innerHTML = "<p>没有找到相关内容，试试「节奏型」或「小节」。</p>";
    results.scrollTop = 0;
  }
  const trigger = $("#search");
  if (!/Mac/.test(navigator.platform)) $("#search kbd").textContent = "Ctrl K";
  trigger.onclick = () => {
    field.value = "";
    search();
    finder.showModal();
    field.focus();
  };
  field.oninput = search;
  field.onkeydown = (event) => {
    // 中文输入法确认候选时的 Enter 不能提前跳转。
    if (event.isComposing || !selected) return;
    if (event.key === "Enter") {
      // 关闭弹窗后焦点会回到顶栏按钮，阻止同一次回车再次触发该按钮。
      event.preventDefault();
      selected.click();
      return;
    }
    if (["ArrowUp", "ArrowDown"].includes(event.key)) {
      event.preventDefault();
      select(
        event.key === "ArrowUp"
          ? selected.previousElementSibling || results.lastElementChild
          : selected.nextElementSibling || results.firstElementChild,
      );
      selected.scrollIntoView({ block: "nearest" });
    }
  };
  document.addEventListener("keydown", (event) => {
    if (
      (event.metaKey || event.ctrlKey) &&
      event.key.toLowerCase() === "k" &&
      !viewer.open
    ) {
      event.preventDefault();
      trigger.click();
    }
  });
  for (const dialog of [viewer, finder]) {
    dialog.querySelector("button[aria-label]").onclick = () => dialog.close();
    dialog.onclick = (event) => {
      if (event.target === dialog) dialog.close();
    };
  }
  route();
})();
