import Link from "next/link";
import site from "../marketing/site.module.scss";
import styles from "./docs-layout.module.scss";
import { DocsSearch } from "./docs-search";

export function DocsRecovery() {
  return (
    <main
      className={`${site.wrap} ${styles.missing}`}
      id="content"
      tabIndex={-1}
    >
      <h1 tabIndex={-1}>找不到这篇文档</h1>
      <p>链接可能已更改。你可以返回文档库，或搜索文档标题与关键词。</p>
      <div className={styles.recovery}>
        <Link href="/docs">返回文档库</Link>
        <DocsSearch variant="compact" />
      </div>
    </main>
  );
}
