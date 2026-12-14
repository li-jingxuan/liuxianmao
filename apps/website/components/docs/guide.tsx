import type { HelpEntry } from "./types";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { docsEntries } from "../../lib/docs/catalog";
import { readDoc } from "../../lib/docs/content";
import { sitePath } from "../../lib/site-path";
import { isWebEditorOpen } from "../../lib/website-release";
import { BrandIcon } from "../brand-icon";
import { DocsMarkdown } from "./docs-markdown";
import { GuideReader } from "./guide-reader";
import styles from "./guide.module.scss";

export async function Guide({ entry }: { entry: HelpEntry }) {
  // 线上编辑器开关在容器启动时设置。只让手册等待请求，避免构建期把入口固定成下载页。
  await connection();
  // 四个全景图注也在 Markdown 中。左栏只接收搜索所需的文本，服务端只渲染当前章的正文和图片。
  const entries = docsEntries.filter((item) => item.group === "help");
  const chapters = await Promise.all(
    entries.map(async (item) => {
      const { intro, headings, sections } = await readDoc(item);
      return {
        slug: item.slug,
        title: item.title,
        href: item.href,
        intro,
        sections: sections.map((section, i) => ({
          ...section,
          depth: headings[i].depth,
        })),
      };
    }),
  );
  const index = entries.indexOf(entry);
  const markdown = await readDoc(entry);
  const editor = isWebEditorOpen();
  return (
    <div className={styles.guide}>
      <a className={styles.skip} href="#content">
        跳到正文
      </a>
      <header>
        <div className={`${styles.wrap} ${styles.mast}`}>
          <Link
            className={styles.brand}
            href="/docs"
            aria-label="六线猫使用手册，返回文档库"
          >
            <BrandIcon size={38} />
            六线猫<span>使用手册</span>
          </Link>
          <a
            className={styles.editor}
            href={sitePath(editor ? "/editor" : "/download")}
            target="_blank"
            rel="noopener"
          >
            {editor ? "打开编辑器" : "下载编辑器"}
            <ArrowUpRight aria-hidden="true" />
          </a>
        </div>
      </header>
      <GuideReader key={entry.slug} chapters={chapters} index={index}>
        <h1>{entry.title}</h1>
        <DocsMarkdown markdown={markdown} guide />
        <nav className={styles.pager} aria-label="翻章">
          {index > 0 && (
            <Link href={entries[index - 1].href}>
              <small>← 上一章</small>
              {entries[index - 1].title}
            </Link>
          )}
          {index + 1 < entries.length && (
            <Link className={styles.next} href={entries[index + 1].href}>
              <small>下一章 →</small>
              {entries[index + 1].title}
            </Link>
          )}
        </nav>
      </GuideReader>
    </div>
  );
}
