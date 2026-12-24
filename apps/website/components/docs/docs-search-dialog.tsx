"use client";

// @env browser
import type { KeyboardEvent, ReactElement } from "react";
import type { DocsSearchDialogProps, SearchIndexState } from "./types";
import { Search, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { findSearchResults } from "../../lib/docs/search-results";
import styles from "./docs-search-dialog.module.scss";

export function DocsSearchDialog({
  id,
  corpus,
  onClose,
}: DocsSearchDialogProps): ReactElement {
  const [query, setQuery] = useState("");
  const [searchIndex, setSearchIndex] = useState<SearchIndexState>({
    status: "loading",
  });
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
    // 加载期间仍可关闭弹窗或切换文章。旧弹窗的订阅须忽略共享语料稍后的完成或失败。
    let active = true;
    void corpus.then(
      (entries) => {
        if (active) setSearchIndex({ status: "ready", corpus: entries });
      },
      () => {
        if (active) setSearchIndex({ status: "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [corpus]);

  const term = query.trim();
  const results = useMemo(
    () =>
      searchIndex.status === "ready"
        ? findSearchResults(searchIndex.corpus, term)
        : [],
    [searchIndex, term],
  );
  const status =
    searchIndex.status === "loading"
      ? "正在加载文档…"
      : searchIndex.status === "error"
        ? "暂时无法加载文档，请关闭搜索后重试。"
        : !term
          ? "浏览文档"
          : results.length
            ? `找到 ${results.length} 个结果`
            : "没有匹配的文档";

  function handleKeyDown(event: KeyboardEvent<HTMLDialogElement>): void {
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
      const controls = event.currentTarget.querySelectorAll<HTMLElement>(
        "button, input, a[href]",
      );
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey ? active === first : active === last) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
      return;
    }

    // 输入普通字符时无需读取旧结果的 DOM。结果链接仅用于回车及方向键导航。
    const selectingFirst = event.key === "Enter" && active === inputRef.current;
    const browsingResults =
      event.key === "ArrowDown" || event.key === "ArrowUp";
    if (!selectingFirst && !browsingResults) return;

    const links = Array.from(resultsRef.current?.querySelectorAll("a") ?? []);
    if (!links.length) return;

    event.preventDefault();
    if (selectingFirst) {
      links[0]?.click();
      return;
    }

    const position =
      active instanceof HTMLAnchorElement ? links.indexOf(active) : -1;
    const forward = event.key === "ArrowDown";
    const next =
      position < 0
        ? forward
          ? links[0]
          : links.at(-1)
        : links[position + (forward ? 1 : -1)];
    (next ?? inputRef.current)?.focus();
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
        if (dialogRef.current && !dialogRef.current.open)
          onClose(destinationRef.current);
      }}
    >
      <div className={styles.header}>
        <h2 id={`${id}-title`}>搜索文档</h2>
        <button
          className={styles.iconButton}
          type="button"
          aria-label="关闭搜索"
          onClick={() => dialogRef.current?.close()}
        >
          <X className={styles.icon} aria-hidden="true" />
        </button>
      </div>
      <div className={styles.query}>
        <Search className={styles.icon} aria-hidden="true" />
        <label className={styles.visuallyHidden} htmlFor={`${id}-query`}>
          搜索词
        </label>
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
      <p className={styles.status} role="status">
        {status}
      </p>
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
      <p className={styles.hint}>
        <kbd>↑</kbd> <kbd>↓</kbd> 浏览结果 <kbd>Enter</kbd> 打开 <kbd>Esc</kbd>{" "}
        关闭
      </p>
    </dialog>
  );
}
