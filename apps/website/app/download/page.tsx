import type { Metadata } from "next";
import Link from "next/link";
import { EditorGallery } from "../../components/marketing/editor-gallery";
import { ReleaseEntry } from "../../components/marketing/release-entry";
import { MarketingIcon, SiteNav } from "../../components/marketing/site-chrome";
import { scoreMedia } from "../../components/marketing/marketing-assets";
import styles from "../../components/marketing/download.module.scss";
import site from "../../components/marketing/site.module.scss";
import { JsonLd } from "../../components/seo/json-ld";
import {
  schemaContext,
  siteLanguage,
  siteUrls,
  websiteRef,
} from "../../lib/site-seo";
import {
  readWebsiteRelease,
  webReleaseNotice,
} from "../../lib/website-release";

// 下载页的标题和描述也用于页面实体，平台范围对应当前发布的两种桌面安装包。
const title = "六线猫桌面编辑器下载";
const description =
  "下载适用于 Windows x64 和 macOS Apple 芯片的六线猫桌面编辑器，离线编辑吉他六线谱。";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: siteUrls.download },
};

export const dynamic = "force-dynamic";

// 已发布制品由生产 Nginx 在同域 /downloads/ 下提供。版本与架构同时用于卡片和制品 URL，发版时一起核验。
const desktopVersion = "1.0.1";
const platforms = [
  {
    name: "macOS",
    icon: "apple",
    target: "mac",
    architecture: "arm64",
    extension: "dmg",
  },
  {
    name: "Windows",
    icon: "windows",
    target: "win",
    architecture: "x64",
    extension: "exe",
  },
] as const;

export default function DownloadPage() {
  const release = readWebsiteRelease();
  const media = scoreMedia(release.idealPreview);

  return (
    <div className={site.site}>
      <JsonLd
        data={{
          "@context": schemaContext,
          "@type": "WebPage",
          "@id": `${siteUrls.download}#webpage`,
          url: siteUrls.download,
          name: title,
          inLanguage: siteLanguage,
          isPartOf: websiteRef,
          description,
        }}
      />
      <SiteNav active="download" />
      <main className={`${site.wrap} ${styles.downloadPage}`}>
        <Link href="/" className={styles.back}>
          <MarketingIcon name="back" />
          返回首页
        </Link>
        <div className={styles.downloadLayout}>
          <section
            className={styles.downloadContent}
            aria-labelledby="download-title"
          >
            <h1 id="download-title">下载编辑器</h1>
            <p className={styles.downloadIntro}>
              选择电脑的操作系统，下载六线猫开始离线写谱。
            </p>
            <div className={styles.platforms}>
              {platforms.map(
                ({ name, icon, target, architecture, extension }) => (
                  <article className={styles.platform} key={name}>
                    <MarketingIcon name={icon} size={36} />
                    <h2 lang="en">{name}</h2>
                    <p className={styles.platformDetails}>
                      版本 {desktopVersion} ·{" "}
                      {target === "mac" && "Apple 芯片 "}
                      {architecture}
                    </p>
                    <a
                      className={`${site.cta} ${site.blue} ${styles.platformButton}`}
                      href={`/downloads/${desktopVersion}/liuxianmao-${desktopVersion}-${target}-${architecture}.${extension}`}
                      download
                    >
                      <MarketingIcon name="download" />
                      下载 {name} 版
                    </a>
                  </article>
                ),
              )}
            </div>
            <div className={styles.source}>
              <MarketingIcon name="github" size={33} />
              <div>
                <h2>GitHub 源码仓库</h2>
                <p>查看六线猫编辑器的源代码。</p>
              </div>
              <a
                className={styles.sourceLink}
                href={release.github}
                target="_blank"
                rel="noopener noreferrer"
              >
                查看源码
                <MarketingIcon name="external" size={15} />
              </a>
            </div>
            <div className={styles.tryOnline}>
              <span>也可以在浏览器中写谱</span>
              <ReleaseEntry
                className={styles.onlineLink}
                href={release.webEditor ? "/editor" : undefined}
                title="打开 Web 编辑器"
                notice={webReleaseNotice}
                closeLabel="返回下载页"
              >
                在线体验
              </ReleaseEntry>
            </div>
          </section>
          <EditorGallery
            tablature={media.galleryTab}
            print={media.print}
            title={media.title}
          />
        </div>
      </main>
    </div>
  );
}
