import type { ReactNode } from "react";
import type { ApiEntry } from "./types";
import type { ParsedMarkdown } from "../../lib/docs/markdown";
import {
  ArrowRight,
  ArrowUpRight,
  Atom,
  Github,
  Rocket,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { docsEntries } from "../../lib/docs/catalog";
import { apiManual } from "../../lib/docs/seo";
import { readWebsiteRelease } from "../../lib/website-release";
import { BrandIcon } from "../brand-icon";
import { DocsMarkdown } from "./docs-markdown";
import { DocsToc } from "./docs-toc";
import { ApiSidebar } from "./api-sidebar";
import { IdealPreview } from "./ideal-preview";
import styles from "./api.module.scss";

const packages = { core: "JavaScript Core", react: "React 编辑器" };
const entries = docsEntries.filter((item) => item.group === "api");

function PackageName({ name }: { name: keyof typeof packages }) {
  return (
    <>
      {name === "core" ? (
        <span className={styles.js} aria-hidden="true">
          JS
        </span>
      ) : (
        <Atom className={styles.react} aria-hidden="true" />
      )}
      {packages[name]}
    </>
  );
}

function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <ArrowUpRight size={15} aria-hidden="true" />
    </a>
  );
}

// 保留 /api/core 和 /api/react 作为可直接分享的快速接入页。详细参考按主题单独输出，
// 只有当前页的 Markdown 和示例进入响应，查找其他方法时才按需读取全库索引。
export async function DocsReader({
  entry,
  markdown,
}: {
  entry: ApiEntry;
  markdown: ParsedMarkdown;
}) {
  // 与下载路由同步读取启动时的样谱开关，避免构建时生成的下载链接在运行时失效。
  await connection();
  const { github, idealPreview: showPreview } = readWebsiteRelease();
  const skills = entry.slug === "skills";
  const reference = entry.referenceFor;
  const current = reference ?? (entry.slug === "react" ? "react" : "core");
  const quick = !skills && !reference;
  const manual = apiManual(entry);
  const topics = entries.filter((item) => item.referenceFor === current);
  const next = topics[topics.findIndex((item) => item.slug === entry.slug) + 1];
  return (
    <div className={styles.api}>
      <a className={styles.skip} href="#content">
        跳到正文
      </a>
      <header>
        <div className={`${styles.wrap} ${styles.mast}`}>
          <Link
            className={styles.brand}
            href="/docs"
            aria-label="六线猫 API 文档，返回文档库"
          >
            <BrandIcon size={38} />
            六线猫<span>API 文档</span>
          </Link>
          <nav aria-label="快捷入口">
            <Link href="/docs/help/getting-started">使用手册</Link>
            <Link
              href="/docs/api/skills"
              aria-current={skills ? "page" : undefined}
            >
              <Sparkles size={18} aria-hidden="true" />
              Skills
            </Link>
            <External href={github}>
              <Github size={20} aria-hidden="true" />
              GitHub
            </External>
          </nav>
        </div>
      </header>
      <div className={`${styles.wrap} ${styles.layout}`}>
        <ApiSidebar key={entry.slug}>
          <Link
            href={`/docs/api/${current}`}
            aria-current={quick ? "page" : undefined}
          >
            <Rocket size={18} aria-hidden="true" />
            快速接入
          </Link>
          <Link
            href="/docs/api/skills"
            aria-current={skills ? "page" : undefined}
          >
            <Sparkles size={18} aria-hidden="true" />
            Skills 接入
          </Link>
          {(["core", "react"] as const).map((name) => (
            <section key={name}>
              <h2>
                <Link href={`/docs/api/${name}`}>
                  <PackageName name={name} />
                </Link>
              </h2>
              {entries
                .filter((item) => item.referenceFor === name)
                .map((item) => (
                  <Link
                    key={item.slug}
                    href={item.href}
                    aria-current={item.slug === entry.slug ? "page" : undefined}
                  >
                    {item.title}
                  </Link>
                ))}
            </section>
          ))}
        </ApiSidebar>
        <main
          id="content"
          tabIndex={-1}
          className={reference ? styles.reference : undefined}
        >
          {reference && (
            <nav className={styles.crumb} aria-label="面包屑">
              <Link href="/docs">文档库</Link> /
              <Link href={`/docs/api/${current}`}>
                <PackageName name={current} />
              </Link>{" "}
              / <span aria-current="page">{entry.title}</span>
            </nav>
          )}
          <h1 tabIndex={-1}>{entry.title}</h1>
          <p className={styles.lead}>
            {quick
              ? current === "core"
                ? "用六线猫 Core 在 Node.js 中读写 .lxm 吉他谱、编辑音符并生成播放计划。"
                : "在 React 19 应用中挂载六线猫 LxmEditor，导入 .lxm 曲谱并订阅编辑会话。"
              : skills
                ? "在 Codex 中安装 lxm-editor Skill，让编码助手查阅六线猫 API、编写接入代码并验证结果。"
                : entry.seoDescription}
          </p>
          {quick && (
            <nav className={styles.tabs} aria-label="接入方式">
              {(["core", "react"] as const).map((name) => (
                <Link
                  key={name}
                  href={`/docs/api/${name}`}
                  aria-current={current === name ? "page" : undefined}
                >
                  <PackageName name={name} />
                </Link>
              ))}
            </nav>
          )}
          <div className={styles.columns}>
            <article id="article">
              <DocsMarkdown markdown={markdown} api={{ showPreview }} />
              <nav className={styles.next} aria-label="延伸阅读">
                {reference || skills ? (
                  <Link href={`/docs/api/${current}`}>返回快速接入</Link>
                ) : (
                  <External href={manual}>
                    完整 {packages[current]} 指南
                  </External>
                )}
                {skills || (!next && current === "core") ? (
                  <Link href="/docs/api/react">
                    接入 React 编辑器
                    <ArrowRight size={16} />
                  </Link>
                ) : (
                  <Link href={next?.href ?? "/docs/api/skills"}>
                    {next?.title ?? "Skills 接入"}
                    <ArrowRight size={16} />
                  </Link>
                )}
              </nav>
            </article>
            <aside className={styles.rail}>
              {reference ? (
                <>
                  <DocsToc key={entry.href} headings={markdown.headings} />
                  <External href={manual}>
                    完整 {packages[current]} 指南
                  </External>
                </>
              ) : (
                <>
                  {showPreview && <IdealPreview key={entry.slug} />}
                  {skills ? (
                    <section className={styles.callout}>
                      <h2>
                        <Sparkles size={19} />
                        lxm-editor
                      </h2>
                      <p>保留 SKILL.md、references 和 examples 的相对路径。</p>
                      <External href={manual}>在 GitHub 查看 Skills</External>
                    </section>
                  ) : (
                    <section className={styles.callout}>
                      <h2>
                        <Sparkles size={19} />让 AI 帮你接入
                      </h2>
                      <p>
                        安装 <code>lxm-editor</code>，让编码助手根据项目生成
                        Core 或 React 接入代码。
                      </p>
                      <Link href="/docs/api/skills">
                        查看 Skills 指南
                        <ArrowRight size={16} />
                      </Link>
                    </section>
                  )}
                  <section className={styles.callout}>
                    <h2>
                      <Github size={19} />
                      开源仓库
                    </h2>
                    <p>查看两个包的源码、示例和完整接口说明。</p>
                    <External href={github}>
                      {github.replace("https://github.com/", "")}
                    </External>
                  </section>
                </>
              )}
            </aside>
          </div>
        </main>
      </div>
    </div>
  );
}
