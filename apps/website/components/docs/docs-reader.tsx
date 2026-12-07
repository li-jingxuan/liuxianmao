import type { ReactElement } from "react";
import type { DocsReaderProps } from "./types";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import site from "../marketing/site.module.scss";
import styles from "./docs-layout.module.scss";
import prose from "./docs-prose.module.scss";
import { DocsSearch } from "./docs-search";
import { DocsToc } from "./docs-toc";

export function DocsReader({
  groups,
  entry,
  headings,
  children,
}: DocsReaderProps): ReactElement {
  const group = groups.find(({ id }) => id === entry.group);
  const siblings = group?.entries ?? [];
  const index = siblings.findIndex(({ slug }) => slug === entry.slug);
  // 相邻文档只在当前分类内按发布顺序显示，方便沿着同一主题继续阅读。
  const previous = index > 0 ? siblings[index - 1] : undefined;
  const next = index >= 0 ? siblings[index + 1] : undefined;

  return (
    <main
      className={`${site.wrap} ${styles.reader}`}
      id="content"
      tabIndex={-1}
    >
      <aside className={styles.sidebar}>
        <Link className={styles.sidebarHome} href="/docs">
          文档库概览
        </Link>
        <div className={styles.sidebarSearch}>
          <DocsSearch variant="compact" />
        </div>
        <nav aria-label="文档目录">
          {groups.map((section) => (
            <div className={styles.sidebarGroup} key={section.id}>
              <h2>{section.title}</h2>
              <ul>
                {section.entries.map((doc) => (
                  <li key={doc.slug}>
                    <Link
                      href={doc.href}
                      aria-current={
                        doc.href === entry.href ? "page" : undefined
                      }
                    >
                      {doc.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </aside>
      <article className={styles.article}>
        <nav className={styles.breadcrumbs} aria-label="面包屑">
          <ol>
            <li>
              <Link href="/docs">文档库</Link>
            </li>
            {group && (
              <li>
                <ChevronRight size={16} strokeWidth={1.7} aria-hidden="true" />
                <Link href={`/docs#${group.id}`}>{group.title}</Link>
              </li>
            )}
          </ol>
        </nav>
        <h1 tabIndex={-1}>{entry.title}</h1>
        {entry.group === "api" && (
          <code className={styles.package}>{entry.summary}</code>
        )}
        <div className={prose.prose}>{children}</div>
        {(previous || next) && (
          <nav className={styles.docNeighbors} aria-label="前后文档">
            {previous && (
              <Link href={previous.href}>
                <span>上一篇</span>
                {previous.title}
              </Link>
            )}
            {next && (
              <Link className={styles.nextDoc} href={next.href}>
                <span>下一篇</span>
                {next.title}
              </Link>
            )}
          </nav>
        )}
      </article>
      {headings.length > 0 && <DocsToc key={entry.href} headings={headings} />}
    </main>
  );
}
