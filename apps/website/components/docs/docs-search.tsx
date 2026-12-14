"use client";

// @env browser
import type { ReactElement, ReactNode } from "react";
import type {
  DocsSearchContext,
  DocsSearchIndex,
  SearchCorpus,
  SearchRequest,
  SearchSession,
} from "./types";
import { Search } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { cn } from "../../lib/cn";
import { prepareSearchCorpus } from "../../lib/docs/search-results";
import { sitePath } from "../../lib/site-path";
import { searchDialogId, searchTriggerSelector } from "./constants";
import styles from "./docs-search.module.scss";

const SearchContext = createContext<DocsSearchContext | null>(null);

export function useDocsSearch() {
  const context = useContext(SearchContext);
  if (!context) throw new Error("文档搜索需要 DocsSearchProvider");
  return context;
}

function subscribeToShortcut() {
  return () => {};
}

function getShortcut() {
  return /Mac/.test(navigator.platform) ? "⌘ K" : "Ctrl K";
}

function focusDestination(destination: URL) {
  // 文章跳转聚焦正文标题，章节跳转聚焦并滚动到实际锚点。标题通常已设置 tabindex，兼容未设置的文档。
  const section = destination.hash
    ? document.getElementById(decodeURIComponent(destination.hash.slice(1)))
    : null;
  const heading =
    section ??
    document.querySelector<HTMLElement>("main h1") ??
    document.querySelector<HTMLElement>("main");
  if (heading) {
    if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }

  if (section) section.scrollIntoView();
  else window.scrollTo(0, 0);
}

export function DocsSearchProvider({
  children,
}: {
  children: ReactNode;
}): ReactElement {
  const pathname = usePathname();
  const router = useRouter();
  const [session, setSession] = useState<SearchSession | null>(null);
  const [failed, setFailed] = useState(false);
  const activeRequest = useRef<SearchRequest | null>(null);
  const cachedCorpus = useRef<Promise<SearchCorpus> | null>(null);
  const pendingNavigation = useRef<URL | null>(null);

  // 快捷键弹窗和 API 左栏共享同一索引。正文阅读不触发下载，并发输入也只发一次请求。
  const loadCorpus = useCallback(() => {
    if (!cachedCorpus.current) {
      const corpus = fetch(sitePath("/docs/search-index"))
        .then((response) => {
          if (!response.ok) throw new Error(`Search index: ${response.status}`);
          return response.json() as Promise<DocsSearchIndex>;
        })
        .then(prepareSearchCorpus);
      cachedCorpus.current = corpus;
      void corpus.catch(() => {
        if (cachedCorpus.current === corpus) cachedCorpus.current = null;
      });
    }
    return cachedCorpus.current;
  }, []);

  const openSearch = useCallback(
    (origin: HTMLElement | null) => {
      const originPath = window.location.pathname;
      if (activeRequest.current?.originPath === originPath) return;
      const request = { origin, originPath };
      activeRequest.current = request;
      setSession(null);
      setFailed(false);

      // 弹窗与索引并行加载，弹窗先到时仍可输入。文档库布局复用准备好的语料，失败后清除缓存以便下次打开重试。
      const dialog = import("./docs-search-dialog");
      const corpus = loadCorpus();

      void dialog
        .then(({ DocsSearchDialog: Dialog }) => {
          // 用户可能在代码下载时切换文章并重新搜索，旧请求不得覆盖新的会话。
          if (
            activeRequest.current === request &&
            window.location.pathname === originPath
          )
            setSession({ request, Dialog, corpus });
        })
        .catch(() => {
          if (activeRequest.current !== request) return;
          activeRequest.current = null;
          if (window.location.pathname === originPath) setFailed(true);
        });
    },
    [loadCorpus],
  );

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        document.querySelector("dialog[open]") ||
        event.isComposing ||
        (!event.metaKey && !event.ctrlKey) ||
        event.shiftKey ||
        event.altKey ||
        event.key.toLowerCase() !== "k"
      )
        return;

      event.preventDefault();
      const active = document.activeElement;
      const origin =
        active instanceof HTMLElement && active !== document.body
          ? active
          : document.querySelector<HTMLElement>(searchTriggerSelector);
      openSearch(origin);
    }

    document.addEventListener("keydown", handleShortcut);
    return () => {
      document.removeEventListener("keydown", handleShortcut);
      activeRequest.current = null;
    };
  }, [openSearch]);

  useEffect(() => {
    // 文档路由共用布局。切换文章时作废旧请求并卸载弹窗，即使稍后返回原路径也不会重新弹出。
    const currentPath = window.location.pathname;
    if (
      activeRequest.current &&
      activeRequest.current.originPath !== currentPath
    ) {
      activeRequest.current = null;
      setSession(null);
    }

    const destination = pendingNavigation.current;
    if (!destination) return;
    pendingNavigation.current = null;
    if (currentPath === destination.pathname) focusDestination(destination);
  }, [pathname]);

  function handleClose(request: SearchRequest, href: string | null): void {
    if (activeRequest.current !== request) return;
    activeRequest.current = null;
    setSession(null);
    if (window.location.pathname !== request.originPath) return;

    if (!href) {
      const origin = request.origin?.isConnected
        ? request.origin
        : document.querySelector<HTMLElement>(searchTriggerSelector);
      origin?.focus({ preventScroll: true });
      return;
    }

    // 等原生弹窗完成关闭，再处理路由和焦点。只改锚点时 App Router 的 pathname 不变，直接定位现有正文。
    // 浏览器路径带 basePath，Link 和 App Router 则使用未加前缀的站内 href。
    const destination = new URL(sitePath(href), window.location.origin);
    if (destination.pathname === window.location.pathname) {
      // 保留原生 hashchange，章节目录可在同篇文章中立即更新高亮及浏览历史。
      if (destination.hash) window.location.hash = destination.hash;
      else if (destination.href !== window.location.href)
        router.push(href, { scroll: false });
      focusDestination(destination);
      return;
    }
    pendingNavigation.current = destination;
    router.push(href, { scroll: false });
  }

  return (
    <SearchContext
      value={{ loadCorpus, openSearch, isOpen: Boolean(session), failed }}
    >
      {children}
      {session && (
        <session.Dialog
          id={searchDialogId}
          corpus={session.corpus}
          onClose={(href) => handleClose(session.request, href)}
        />
      )}
    </SearchContext>
  );
}

export function DocsSearch({
  variant,
}: {
  variant: "overview" | "compact";
}): ReactElement {
  const search = useContext(SearchContext);
  const shortcut = useSyncExternalStore(
    subscribeToShortcut,
    getShortcut,
    () => "Ctrl K",
  );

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
        <kbd className={styles.key} aria-hidden="true">
          {shortcut}
        </kbd>
      </button>
      {search?.failed && (
        <p className={styles.error} role="status">
          暂时无法打开搜索，请重试。
        </p>
      )}
    </>
  );
}
