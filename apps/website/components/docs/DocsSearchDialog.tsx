"use client";

// @env browser
import type { KeyboardEvent, ReactElement } from "react";
import type { DocsSearchDialogProps, DocsSearchIndex, SearchIndexState, SearchResult } from "./types";
import { Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import styles from "./DocsSearchDialog.module.scss";

function getResults(index: DocsSearchIndex, query: string): SearchResult[] {
  if (!query) return index.map(({ href, title, group }) => ({ href, title, detail: group }));

  const terms = query.split(/\s+/);
  const includesTerms = (text: string) => {
    const searchable = text.toLowerCase();
    return terms.every((term) => searchable.includes(term));
  };

  // 优先匹配文档标题，再匹配章节标题和正文。文档简介或分类已匹配时只展示文档入口，避免同一篇文档刷满结果。
  const matches = index.flatMap(({ href, title, group, summary, text, sections }) => {
    const documentText = `${title} ${group} ${summary}`;
    if (includesTerms(documentText)) {
      return [{ href, title, detail: group, rank: includesTerms(title) ? 0 : 2 }];
    }

    const sectionMatches = sections.filter((section) => includesTerms(`${documentText} ${section.title} ${section.text}`))
      .map((section) => ({
        href: `${href}#${encodeURIComponent(section.id)}`,
        title: section.title,
        detail: `${group} / ${title}`,
        rank: includesTerms(`${documentText} ${section.title}`) ? 1 : 3,
      }));

    // 文章开头或无章节的正文也可命中。如果同篇文章有匹配章节，优先提供可以直达的锚点。
    if (!sectionMatches.length && text && includesTerms(`${documentText} ${text}`)) {
      return [{ href, title, detail: group, rank: 3 }];
    }
    return sectionMatches;
  });

  return matches.sort((left, right) => left.rank - right.rank);
}

export function DocsSearchDialog({ id, index, originPath, onClose }: DocsSearchDialogProps): ReactElement {
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [searchIndex, setSearchIndex] = useState<SearchIndexState>({ status: "loading" });
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const destinationRef = useRef<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    inputRef.current?.focus();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    // 浏览器前进、后退也能切换文章。文档库布局仍挂载时，要退出原生模态状态。
    if (window.location.pathname !== originPath) dialogRef.current?.close();
  }, [originPath, pathname]);

  useEffect(() => {
    let active = true;
    void index.then(
      (entries) => { if (active) setSearchIndex({ status: "ready", entries }); },
      () => { if (active) setSearchIndex({ status: "error" }); },
    );
    return () => { active = false; };
  }, [index]);

  const term = query.trim().toLowerCase();
  const results = searchIndex.status === "ready" ? getResults(searchIndex.entries, term) : [];
  const status = searchIndex.status === "loading" ? "正在加载文档…"
    : searchIndex.status === "error" ? "暂时无法加载文档，请关闭搜索后重试。"
      : !term ? "浏览文档"
        : results.length ? `找到 ${results.length} 个结果` : "没有匹配的文档";

  function handleKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    // 中文输入法在组词时也使用 Enter、Esc 和方向键，等上屏后再处理搜索快捷操作。
    if (event.nativeEvent.isComposing) return;

    if (event.key === "Escape") {
      event.preventDefault();
      event.currentTarget.close();
      return;
    }

    const active = document.activeElement;
    if (event.key === "Tab") {
      // 保留浏览器的原生 Tab 顺序，只在首尾循环，避免键盘焦点进入浏览器工具栏。
      const controls = event.currentTarget.querySelectorAll<HTMLElement>("button, input, a[href]");
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey ? active === first : active === last) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
      return;
    }

    const links = Array.from(resultsRef.current?.querySelectorAll("a") ?? []);
    if (!links.length) return;

    if (event.key === "Enter" && active === inputRef.current) {
      event.preventDefault();
      links[0]?.click();
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const position = active instanceof HTMLAnchorElement ? links.indexOf(active) : -1;
      const forward = event.key === "ArrowDown";
      const next = position < 0 ? (forward ? links[0] : links.at(-1)) : links[position + (forward ? 1 : -1)];
      (next ?? inputRef.current)?.focus();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      id={id}
      className={styles.dialog}
      aria-labelledby={`${id}-title`}
      onKeyDown={handleKeyDown}
      onClose={() => {
        // 开发模式下 effect 会重新挂载，忽略首次清理留下的 close 事件。
        if (!dialogRef.current?.open) onClose(destinationRef.current);
      }}
    >
      <div className={styles.header}>
        <h2 id={`${id}-title`}>搜索文档</h2>
        <button className={styles.iconButton} type="button" aria-label="关闭搜索" onClick={() => dialogRef.current?.close()}>
          <X className={styles.icon} aria-hidden="true" />
        </button>
      </div>
      <div className={styles.query}>
        <Search className={styles.icon} aria-hidden="true" />
        <label className={styles.visuallyHidden} htmlFor={`${id}-query`}>搜索词</label>
        <input
          ref={inputRef}
          id={`${id}-query`}
          type="search"
          placeholder="输入关键词，例如 .lxm 或 loadDocument"
          autoComplete="off"
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
        />
        {query && (
          <button
            className={styles.textButton}
            type="button"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
          >
            清空
          </button>
        )}
      </div>
      <p className={styles.status} role="status">{status}</p>
      <div ref={resultsRef} className={styles.results}>
        {results.length > 0 && (
          <ul>
            {results.map(({ href, title, detail }) => (
              <li key={href}>
                <Link
                  href={href}
                  prefetch={false}
                  onNavigate={(event) => {
                    // Link 只拦截当前标签页中的站内跳转，保留 Ctrl/⌘ 点击等浏览器原生行为。
                    event.preventDefault();
                    destinationRef.current = href;
                    dialogRef.current?.close();
                  }}
                >
                  <strong>{title}</strong>
                  <span>{detail}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {searchIndex.status === "ready" && results.length === 0 && (
          <p>试试更短的关键词，或清空搜索词浏览全部文档。</p>
        )}
      </div>
      <p className={styles.hint}><kbd>↑</kbd> <kbd>↓</kbd> 浏览结果 <kbd>Enter</kbd> 打开 <kbd>Esc</kbd> 关闭</p>
    </dialog>
  );
}
