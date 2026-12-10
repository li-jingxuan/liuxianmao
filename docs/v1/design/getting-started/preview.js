const chapterLinks = [...document.querySelectorAll(".chapter-list a")];
const chapters = chapterLinks.map((link) =>
  document.getElementById(link.hash.slice(1)),
);
const reading = document.querySelector("main");
const pager = document.querySelector(".chapter-pager");

function setPagerLink(link, chapter) {
  link.hidden = !chapter;
  if (!chapter) {
    link.removeAttribute("href");
    return;
  }
  link.href = `#${chapter.id}`;
  link.querySelector("strong").textContent =
    chapter.querySelector("h1").textContent;
}

// 目录和翻页共用原文锚点。直接打开章节链接、刷新或用浏览器返回时，按地址恢复同一篇。
function showChapter(focusHeading = false) {
  const index = Math.max(
    0,
    chapterLinks.findIndex((link) => link.hash === location.hash),
  );
  chapters.forEach((chapter, position) => {
    chapter.hidden = position !== index;
    if (position === index)
      chapterLinks[position].setAttribute("aria-current", "page");
    else chapterLinks[position].removeAttribute("aria-current");
  });
  setPagerLink(pager.querySelector(".previous"), chapters[index - 1]);
  setPagerLink(pager.querySelector(".next"), chapters[index + 1]);
  pager.hidden = false;

  const heading = chapters[index].querySelector("h1");
  document.title = `${heading.textContent} · 六线猫教程预览`;
  if (focusHeading) {
    heading.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

window.addEventListener("hashchange", () => showChapter(true));
document.querySelector(".skip").addEventListener("click", (event) => {
  event.preventDefault();
  reading.focus();
});
document.querySelector(".chapter-list").addEventListener("click", (event) => {
  const link = event.target.closest("a[aria-current]");
  if (
    !link ||
    link.hash !== location.hash ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  event.preventDefault();
  showChapter(true);
});
showChapter();

const dialog = document.querySelector(".image-dialog");
const enlarged = dialog.querySelector("img");
let opener;

// 保留原图和图注作为正文内容，浏览器支持原生弹窗时再加大图操作。关图回到原按钮，便于接着读。
if (typeof dialog.showModal === "function") {
  for (const figure of document.querySelectorAll(".capture")) {
    const picture = figure.querySelector("img");
    const caption = figure.querySelector("figcaption");
    const zoom = document.createElement("button");
    zoom.type = "button";
    zoom.className = "zoom-label";
    zoom.textContent = "查看大图";
    zoom.setAttribute("aria-label", `查看大图：${picture.alt}`);
    const captionText = caption.textContent.trim();
    caption.append(zoom);
    zoom.addEventListener("click", () => {
      opener = zoom;
      enlarged.src = picture.currentSrc || picture.src;
      enlarged.alt = picture.alt;
      dialog.querySelector("#image-caption").textContent = captionText;
      dialog.showModal();
      dialog.querySelector(".image-dialog-scroll").scrollTo(0, 0);
    });
  }

  dialog.addEventListener("close", () =>
    opener?.focus({ preventScroll: true }),
  );
}
