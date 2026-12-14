"use client";

// @env browser
import type { MouseEvent, ReactNode } from "react";
import type { GuideChapter } from "../../lib/docs/guide";
import { ChevronDown, Search, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { guideDestination } from "../../lib/docs/guide";
import { sitePath } from "../../lib/site-path";
import styles from "./guide.module.scss";

function fragment() {
  try {
    return decodeURIComponent(window.location.hash.slice(1));
  } catch {
    return "";
  }
}

function excerpt(text: string, term: string) {
  const start = text.toLowerCase().indexOf(term);
  if (start < 0) return text.slice(0, 40);
  const end = start + term.length;
  return (
    <>
      {start > 12 && "…"}
      {text.slice(Math.max(0, start - 12), start)}
      <mark>{text.slice(start, end)}</mark>
      {text.slice(end, end + 24)}
      {text.length > end + 24 && "…"}
    </>
  );
}

export function GuideReader({
  chapters,
  index,
  children,
}: {
  chapters: GuideChapter[];
  index: number;
  children: ReactNode;
}) {
  const chapter = chapters[index];
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [active, setActive] = useState("");
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const nav = useRef<HTMLElement>(null);
  const matches = useRef<HTMLDivElement>(null);
  const reader = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const locate = useRef<() => void>(null);
  const term = query.trim().toLowerCase();

  useEffect(() => {
    const main = reader.current!;
    const sections = Array.from(main.querySelectorAll("section[id]"));
    let frame = 0;
    function track() {
      // 只滚动时不改网址。短节到达页底无法顶对齐，优先保留用户刚选中且仍可见的小节。
      const bottom =
        window.scrollY > 0 &&
        window.scrollY + window.innerHeight >=
          document.documentElement.scrollHeight - 2;
      const focused = sections.find(
        (item) =>
          item.contains(document.activeElement) &&
          item.getBoundingClientRect().top >= 70,
      );
      const section = bottom
        ? (focused ?? sections.at(-1))
        : sections
            .filter((item) => item.getBoundingClientRect().top <= 156)
            .at(-1);
      setActive(section?.id === "workspace" ? "" : (section?.id ?? ""));
    }
    function route() {
      const id = fragment();
      const target = guideDestination(
        chapters,
        id,
        location.pathname.endsWith("/score-files"),
      );
      if (target && sitePath(target) !== location.pathname + location.hash) {
        // 片段不随 HTTP 请求发送。替换旧书签对应的历史项，返回时不再经过一次中转。
        location.replace(sitePath(target));
        return;
      }
      const anchor = id ? document.getElementById(id) : null;
      if (anchor && main.contains(anchor)) {
        setCollapsed((items) => items.filter((item) => item !== chapter.slug));
        anchor.focus({ preventScroll: true });
        if (id.startsWith("pin-") || id === "workspace") window.scrollTo(0, 0);
        else anchor.scrollIntoView();
      }
      track();
    }
    function scroll() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(track);
    }
    locate.current = route;
    route();
    window.addEventListener("hashchange", route);
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", route);
      window.removeEventListener("scroll", scroll);
    };
  }, [chapters, chapter.slug]);

  useEffect(() => {
    // 目录可独立滚动。只调整左栏，避免 scrollIntoView 连带移动读者正在看的谱面。
    const menu = nav.current;
    const link = menu?.querySelector("[aria-current]");
    if (!menu || !link || term) return;
    const box = link.getBoundingClientRect();
    const bounds = menu.getBoundingClientRect();
    if (box.height && (box.top < bounds.top || box.bottom > bounds.bottom))
      menu.scrollTop += box.top - bounds.top - bounds.height / 3;
  }, [active, collapsed, term]);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        document.querySelector("dialog[open]")
      )
        return;
      if (event.key === "/" && event.target !== search.current) {
        event.preventDefault();
        search.current?.focus();
      } else if (event.key === "Escape" && query) {
        event.preventDefault();
        setQuery("");
        search.current?.focus();
      } else if (
        term &&
        event.key === "Enter" &&
        event.target === search.current
      ) {
        event.preventDefault();
        matches.current?.querySelector("a")?.click();
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [term, query]);

  function follow(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    const link = event.currentTarget;
    setQuery("");
    if (link.pathname !== location.pathname) return;
    // 搜索重复命中当前片段时浏览器不会触发 hashchange，仍要展开目录并重新定位。
    if (link.hash && link.hash === location.hash) {
      event.preventDefault();
      locate.current?.();
    }
    if (!link.hash) {
      event.preventDefault();
      if (location.hash) history.pushState(null, "", link.pathname);
      setCollapsed((items) => items.filter((item) => item !== chapter.slug));
      reader.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }

  function enlarge(event: MouseEvent<HTMLElement>) {
    const button = (event.target as Element).closest(
      "button[aria-haspopup=dialog]",
    );
    const image = button?.querySelector("img");
    const preview = dialog.current?.querySelector("img");
    if (!image || !preview) return;
    preview.src = image.src;
    preview.alt = image.alt;
    dialog.current?.showModal();
  }

  const results = term
    ? chapters.flatMap((item) =>
        [{ id: "", title: item.title, text: item.intro }, ...item.sections]
          .filter(({ title, text }) =>
            `${title} ${text}`.toLowerCase().includes(term),
          )
          .map(({ id, title, text }) => {
            const href =
              sitePath(item.href) + (id ? `#${encodeURIComponent(id)}` : "");
            return (
              <a key={href} href={href} onClick={follow}>
                <strong>{title}</strong>
                <small>{excerpt(text, term)}</small>
              </a>
            );
          }),
      )
    : [];

  return (
    <div className={`${styles.wrap} ${styles.layout}`}>
      <div className={styles.sidebar}>
        <label className={styles.search}>
          <Search aria-hidden="true" />
          <input
            ref={search}
            type="search"
            aria-label="搜索手册"
            placeholder="搜索手册"
            autoComplete="off"
            aria-keyshortcuts="/"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              if (matches.current) matches.current.scrollTop = 0;
            }}
          />
          <kbd>/</kbd>
        </label>
        <nav ref={nav} aria-label="章节目录" hidden={!!term}>
          {chapters.map((item) => {
            const current = item === chapter;
            const open = !collapsed.includes(item.slug);
            return (
              <div key={item.slug} className={styles.group}>
                <div className={styles.chapter}>
                  <Link
                    className={current ? styles.active : undefined}
                    aria-current={current && !active ? "location" : undefined}
                    href={item.href}
                    onClick={follow}
                  >
                    {item.title}
                  </Link>
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-label={(open ? "收起" : "展开") + item.title}
                    onClick={() =>
                      setCollapsed(
                        open
                          ? [...collapsed, item.slug]
                          : collapsed.filter((slug) => slug !== item.slug),
                      )
                    }
                  >
                    <ChevronDown aria-hidden="true" />
                  </button>
                </div>
                <div className={styles.subs} hidden={!open}>
                  {item.sections
                    .filter(
                      (section) =>
                        section.depth === 2 && section.id !== "workspace",
                    )
                    .map(({ id, title }) => (
                      <a
                        key={id}
                        href={`${sitePath(item.href)}#${encodeURIComponent(id)}`}
                        aria-current={
                          current && active === id ? "location" : undefined
                        }
                        onClick={follow}
                      >
                        {title}
                      </a>
                    ))}
                </div>
              </div>
            );
          })}
        </nav>
        <div className={styles.matches} ref={matches} hidden={!term}>
          <p role="status">
            {results.length
              ? `找到 ${results.length} 条结果`
              : "没有找到相关内容，试试其他关键词。"}
          </p>
          <nav aria-label="搜索结果">{results}</nav>
        </div>
      </div>
      <main ref={reader} id="content" tabIndex={-1} onClick={enlarge}>
        {children}
      </main>
      <dialog
        ref={dialog}
        aria-label="查看大图"
        onClick={() => dialog.current?.close()}
      >
        <button type="button" aria-label="关闭大图">
          <X aria-hidden="true" />
        </button>
        {/* 大图复用读者点击的静态原图，打开前不发起请求；原生对话框负责 Escape 和焦点恢复。 */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="" />
      </dialog>
    </div>
  );
}
