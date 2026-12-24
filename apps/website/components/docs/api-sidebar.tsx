"use client";

import type { ReactNode } from "react";
import type { SearchIndexState } from "./types";
import { Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { findSearchResults } from "../../lib/docs/search-results";
import { useDocsSearch } from "./docs-search";
import styles from "./api.module.scss";

export function ApiSidebar({ children }: { children: ReactNode }) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState<SearchIndexState>();
  const input = useRef<HTMLInputElement>(null);
  const menu = useRef<HTMLElement>(null);
  const { loadCorpus } = useDocsSearch();
  const term = query.trim();
  const matches =
    term && index?.status === "ready"
      ? findSearchResults(index.corpus, term)
      : [];

  function search(value: string) {
    setQuery(value);
    if (
      !value.trim() ||
      index?.status === "loading" ||
      index?.status === "ready"
    )
      return;
    setIndex({ status: "loading" });
    // 只缓存 API 语料，不在异步回调里写查询词，避免索引返回时恢复已清空的搜索。
    void loadCorpus().then(
      (corpus) =>
        setIndex({
          status: "ready",
          corpus: corpus.filter((item) =>
            item.result.href.startsWith("/docs/api/"),
          ),
        }),
      () => setIndex({ status: "error" }),
    );
  }

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        document.querySelector("dialog[open]")
      )
        return;
      if (event.key === "/" && event.target !== input.current) {
        event.preventDefault();
        input.current?.focus();
      } else if (
        event.key === "Escape" &&
        (event.target === input.current ||
          menu.current?.contains(event.target as Node))
      ) {
        setQuery("");
        input.current?.blur();
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);

  // 小高度窗口下只移动目录自己的滚动条，避免影响原生锚点和浏览器返回位置。
  useEffect(() => {
    const nav = menu.current;
    if (!nav) return;
    const current = nav.querySelector<HTMLElement>("[aria-current]");
    nav.scrollTop = current
      ? Math.max(0, current.offsetTop - nav.clientHeight + 48)
      : 0;
  }, [term]);

  return (
    <aside className={styles.sidebar}>
      <label className={styles.search}>
        <Search size={18} aria-hidden="true" />
        <input
          ref={input}
          type="search"
          value={query}
          placeholder="搜索文档或 API"
          aria-label="搜索文档或 API"
          aria-keyshortcuts="/"
          autoComplete="off"
          onChange={(e) => search(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.nativeEvent.isComposing &&
              matches.length
            )
              menu.current?.querySelector("a")?.click();
          }}
        />
        {!query && <kbd>/</kbd>}
      </label>
      <nav ref={menu} aria-label="文档目录">
        {!term ? (
          children
        ) : (
          <>
            <p role="status">
              {index?.status === "error"
                ? "加载失败，请重新输入。"
                : index?.status !== "ready"
                  ? "正在加载…"
                  : matches.length
                    ? `找到 ${matches.length} 项`
                    : "未找到匹配内容，请换个关键词。"}
            </p>
            {matches.map((item) => (
              <Link
                className={styles.result}
                key={item.href}
                href={item.href}
                onNavigate={() => setQuery("")}
              >
                {item.title}
                <small>{item.detail}</small>
              </Link>
            ))}
          </>
        )}
      </nav>
    </aside>
  );
}
