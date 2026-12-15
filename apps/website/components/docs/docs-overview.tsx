import type { ReactElement } from "react";
import { BookOpen, ChevronRight, CodeXml } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { docsGroups } from "../../lib/docs/catalog";
import { docsName } from "../../lib/docs/seo";
import { sitePath } from "../../lib/site-path";
import site from "../marketing/site.module.scss";
import styles from "./docs-layout.module.scss";
import { DocsSearch } from "./docs-search";

const groupIcons = { help: BookOpen, api: CodeXml };

export function DocsOverview(): ReactElement {
  return (
    <main
      className={`${site.wrap} ${styles.overview}`}
      id="content"
      tabIndex={-1}
    >
      <div className={styles.hero}>
        <div>
          <h1 tabIndex={-1}>{docsName}</h1>
          <p>学习写谱、试听和导出，或在应用中接入六线猫。</p>
          <DocsSearch variant="overview" />
        </div>
        <figure className={styles.sample}>
          {/* 取自使用手册 guide/overview.webp 的前两行，和「初识六线猫」展示同一份《理想》。
              这里只展示静态选段，不随首页样谱切换，也不改变原谱下载和试听的开放范围。 */}
          <Image
            src={sitePath("/assets/docs/ideal-tablature.webp")}
            width={1371}
            height={653}
            alt="《理想》前十小节六线谱，弦线上方标有和弦指法图"
            loading="eager"
            unoptimized
          />
          <figcaption>《理想》六线谱选段</figcaption>
        </figure>
      </div>
      <div className={styles.catalog}>
        {docsGroups.map((group) => {
          const Icon = groupIcons[group.id];
          return (
            <section key={group.id} aria-labelledby={group.id}>
              {/* 分类锚点用于文章面包屑，回到概览时可直接定位并聚焦到所属分类。 */}
              <h2 id={group.id} tabIndex={-1}>
                <Icon size={22.5} strokeWidth={1.7} aria-hidden="true" />
                {group.title}
              </h2>
              <p>{group.description}</p>
              <ul>
                {/* 概览只展示各条接入路径，详细接口由 API 左侧目录和全库搜索提供。 */}
                {group.entries
                  .filter(
                    (entry) => entry.group !== "api" || !entry.referenceFor,
                  )
                  .map((entry) => (
                    <li key={entry.slug}>
                      <Link href={entry.href}>
                        <span>
                          <span className={styles.entryName}>
                            {entry.title}
                          </span>
                          <span className={styles.entryMeta}>
                            {entry.summary}
                          </span>
                        </span>
                        <ChevronRight
                          size={18}
                          strokeWidth={1.7}
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  ))}
              </ul>
            </section>
          );
        })}
      </div>
    </main>
  );
}
