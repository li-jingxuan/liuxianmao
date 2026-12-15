"use client";

import type { MouseEvent } from "react";
import type { DocsHeading } from "../../lib/docs/markdown";
import { useEffect, useRef, useState } from "react";
import styles from "./docs-layout.module.scss";

function readFragment() {
  try {
    return decodeURIComponent(window.location.hash.slice(1));
  } catch {
    return "";
  }
}

function tocLabel(title: string) {
  // 狭长的目录优先在方法名与参数列表之间换行。wbr 不改变标题文本、复制结果或链接锚点。
  const args = title.indexOf("(");
  if (args < 1) return title;
  return (
    <>
      {title.slice(0, args)}
      <wbr />
      {title.slice(args)}
    </>
  );
}

export function DocsToc({ headings }: { headings: readonly DocsHeading[] }) {
  const [activeId, setActiveId] = useState<string>();
  const syncFragment = useRef<(() => void) | null>(null);

  useEffect(() => {
    const headingElements = headings
      .slice()
      .reverse()
      .flatMap(({ id }) => {
        const heading = document.getElementById(id);
        return heading ? [heading] : [];
      });
    let anchoredScroll: number | undefined;
    let fragmentPending = false;
    let frame = 0;

    function followScroll() {
      if (window.scrollY === anchoredScroll) return;
      anchoredScroll = undefined;

      const scroller = document.scrollingElement;
      const maxScroll = scroller
        ? scroller.scrollHeight - scroller.clientHeight
        : 0;
      // 较短的末节可能无法滚到顶栏下方。真正滚到底时以末节为准。
      const atBottom = maxScroll > 0 && window.scrollY >= maxScroll - 1;
      const active = atBottom
        ? headingElements[0]
        : headingElements.find(
            (heading) => heading.getBoundingClientRect().top <= 118,
          );
      setActiveId(active?.id);
    }

    function queueUpdate(update: () => void) {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(update);
    }

    function onScroll() {
      if (!fragmentPending) queueUpdate(followScroll);
    }

    function onFragment() {
      fragmentPending = true;
      queueUpdate(() => {
        fragmentPending = false;
        const id = readFragment();
        if (headingElements.some((heading) => heading.id === id)) {
          // 保留显式定位的高亮，直到滚动位置发生变化。跟随滚动时不更新片段或浏览历史。
          anchoredScroll = window.scrollY;
          setActiveId(id);
        } else {
          anchoredScroll = undefined;
          followScroll();
        }
      });
    }

    syncFragment.current = onFragment;
    onFragment();
    window.addEventListener("hashchange", onFragment);
    window.addEventListener("popstate", onFragment);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      syncFragment.current = null;
      window.cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", onFragment);
      window.removeEventListener("popstate", onFragment);
      window.removeEventListener("scroll", onScroll);
    };
  }, [headings]);

  function handleClick(event: MouseEvent<HTMLAnchorElement>, id: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    // 再点当前片段时，原生链接仍可重新定位，但浏览器不会发送 hashchange。
    if (readFragment() === id) syncFragment.current?.();
  }

  return (
    <nav className={styles.toc} aria-label="本页目录">
      <h2>本页目录</h2>
      <ul>
        {headings.map(({ id, title }) => (
          <li key={id}>
            <a
              href={`#${encodeURIComponent(id)}`}
              aria-current={activeId === id ? "location" : undefined}
              onClick={(event) => handleClick(event, id)}
            >
              {tocLabel(title)}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
