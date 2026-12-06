"use client";

// @env browser
import type { ReactElement, ReactNode } from "react";
import type { DocsSearchContext, DocsSearchIndex, SearchSession } from "./types";
import { Search } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cn } from "../../lib/cn";
import { sitePath } from "../../lib/site-path";
import { searchDialogId, searchTriggerSelector } from "./constants";
import styles from "./DocsSearch.module.scss";

const SearchContext = createContext<DocsSearchContext | null>(null);

function subscribeToShortcut() {
  return () => {};
}

function getShortcut() {
  return /Mac/.test(navigator.platform) ? "⌘ K" : "Ctrl K";
}

function focusDestination(destination: URL) {
  // 文章跳转聚焦正文标题，章节跳转聚焦并滚动到实际锚点。标题通常已设置 tabindex，兼容未设置的文档。
  const section = destination.hash ? document.getElementById(decodeURIComponent(destination.hash.slice(1))) : null;
  const heading = section ?? document.querySelector<HTMLElement>("main h1") ?? document.querySelector<HTMLElement>("main");
  if (heading) {
    if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }

  if (section) section.scrollIntoView();
  else window.scrollTo(0, 0);
}

export function DocsSearchProvider({ children }: { children: ReactNode }): ReactElement {
  const pathname = usePathname();
  const router = useRouter();
  const [session, setSession] = useState<SearchSession | null>(null);
  const [failed, setFailed] = useState(false);
  const opening = useRef(false);
  const cachedIndex = useRef<Promise<DocsSearchIndex> | null>(null);
  const pendingNavigation = useRef<URL | null>(null);

  const openSearch = useCallback((origin: HTMLElement | null) => {
    if (opening.current) return;
    opening.current = true;
    setFailed(false);

    // 首次打开才并行请求弹窗代码和索引。成功的索引在文档库内复用，请求失败后下次打开可以重试。
    const originPath = window.location.pathname;
    const index = cachedIndex.current ?? fetch(sitePath("/docs/search-index")).then((response) => {
      if (!response.ok) throw new Error(`Search index: ${response.status}`);
      return response.json() as Promise<DocsSearchIndex>;
    });
    cachedIndex.current = index;
    void index.catch(() => {
      if (cachedIndex.current === index) cachedIndex.current = null;
    });

    void import("./DocsSearchDialog").then(({ DocsSearchDialog: Dialog }) => {
      // 加载期间用户仍可在页面操作，离开当前文章后不再弹出先前请求的搜索框。
      if (window.location.pathname !== originPath) {
        opening.current = false;
        return;
      }
      setSession({ Dialog, index, origin, originPath });
    }).catch(() => {
      opening.current = false;
      if (window.location.pathname === originPath) setFailed(true);
    });
  }, []);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || (!event.metaKey && !event.ctrlKey)
        || event.shiftKey || event.altKey || event.key.toLowerCase() !== "k") return;

      event.preventDefault();
      const active = document.activeElement;
      const origin = active instanceof HTMLElement && active !== document.body
        ? active
        : document.querySelector<HTMLElement>(searchTriggerSelector);
      openSearch(origin);
    }

    document.addEventListener("keydown", handleShortcut);
    return () => document.removeEventListener("keydown", handleShortcut);
  }, [openSearch]);

  useEffect(() => {
    const destination = pendingNavigation.current;
    if (!destination) return;
    pendingNavigation.current = null;
    if (window.location.pathname === destination.pathname) focusDestination(destination);
  }, [pathname]);

  function handleClose(href: string | null) {
    opening.current = false;
    setSession(null);
    if (window.location.pathname !== session?.originPath) return;

    if (!href) {
      const origin = session.origin?.isConnected ? session.origin : document.querySelector<HTMLElement>(searchTriggerSelector);
      origin?.focus({ preventScroll: true });
      return;
    }

    // 等原生弹窗完成关闭，再处理路由和焦点。只改锚点时 App Router 的 pathname 不变，直接定位现有正文。
    const destination = new URL(sitePath(href), window.location.origin);
    if (destination.pathname === window.location.pathname) {
      // 保留原生 hashchange，章节目录可在同篇文章中立即更新高亮及浏览历史。
      if (destination.hash) window.location.hash = destination.hash;
      else if (destination.href !== window.location.href) router.push(href, { scroll: false });
      focusDestination(destination);
      return;
    }
    pendingNavigation.current = destination;
    router.push(href, { scroll: false });
  }

  return (
    <SearchContext value={{ openSearch, isOpen: Boolean(session), failed }}>
      {children}
      {session && <session.Dialog id={searchDialogId} index={session.index} originPath={session.originPath} onClose={handleClose} />}
    </SearchContext>
  );
}

export function DocsSearch({ variant }: { variant: "overview" | "compact" }): ReactElement {
  const search = useContext(SearchContext);
  const shortcut = useSyncExternalStore(subscribeToShortcut, getShortcut, () => "Ctrl K");

  return (
    <>
      <button
        className={cn(styles.trigger, styles[variant])}
        type="button"
        data-docs-search-trigger=""
        aria-haspopup="dialog"
        aria-controls={search?.isOpen ? searchDialogId : undefined}
        aria-keyshortcuts="Control+K Meta+K"
        onClick={(event) => search?.openSearch(event.currentTarget)}
      >
        <Search className={styles.icon} aria-hidden="true" />
        <span>搜索文档</span>
        <kbd className={styles.key} aria-hidden="true">{shortcut}</kbd>
      </button>
      {search?.failed && <p className={styles.error} role="status">暂时无法打开搜索，请重试。</p>}
    </>
  );
}
