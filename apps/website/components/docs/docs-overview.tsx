import type { ReactElement } from "react";
import { BookOpen, ChevronRight, CodeXml } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { docsGroups } from "../../lib/docs/catalog";
import { docsName } from "../../lib/docs/seo";
import { marketingAsset } from "../marketing/marketing-assets";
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
          <Image
            src={marketingAsset("gallery-tab.webp")}
            width={914}
            height={435}
            alt="六线猫编辑器渲染的六线谱，品位数字排列在弦线上"
            loading="eager"
            unoptimized
          />
          <figcaption>《风吹过山谷》六线谱选段</figcaption>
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
