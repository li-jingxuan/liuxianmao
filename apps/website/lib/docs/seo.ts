import type { Metadata } from "next";
import type { ApiEntry, DocsEntry } from "../../components/docs/types";
import { schemaContext, siteLanguage, siteUrls, websiteRef } from "../site-seo";
import { readWebsiteRelease } from "../website-release";
import { docsEntries } from "./catalog";
import type { DocsHeading } from "./markdown";

export const docsName = "文档库";

// 只接收目录中已解析的正式条目。旧文件页复用第二章，查询参数、预览域名和片段都不会进入页面地址。
export function docsSeo(entry?: DocsEntry) {
  const name = entry?.title ?? docsName;
  const title = entry?.seoTitle ?? `${docsName} | 六线猫`;
  // 概览同时介绍写谱和开发两个入口。各章用独立摘要，供搜索、分享和 JSON-LD 共用。
  const description =
    entry?.seoDescription ??
    "六线猫官方文档提供在线吉他谱编辑器教程和 API 接入指南。学习制作六线谱（TAB）、添加和弦与歌词、试听和导出曲谱，或了解如何将编辑器嵌入自己的应用。";
  const url = entry ? new URL(entry.href, siteUrls.home).href : siteUrls.docs;
  const api = entry?.group === "api";
  // API 分享卡只使用公开的品牌标志，不依赖可选的《理想》谱例。
  const image = {
    url: `${siteUrls.home}assets/brand/liuxianmao-512.png`,
    alt: "六线猫标志",
    width: 512,
    height: 512,
  };
  const metadata: Metadata = {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: api
      ? {
          type: "article",
          title,
          description,
          url,
          locale: "zh_CN",
          siteName: "六线猫",
          images: [image],
        }
      : { type: "website", title, description, url },
    ...(api && {
      twitter: { card: "summary", title, description, images: [image] },
    }),
  };
  const jsonLd = {
    "@context": schemaContext,
    "@type": entry ? "WebPage" : "CollectionPage",
    "@id": `${url}#webpage`,
    url,
    name,
    description,
    inLanguage: siteLanguage,
    isPartOf: websiteRef,
  };
  return { metadata, jsonLd };
}

// 正文的延伸阅读与结构化数据引用相同的上游资料。
export function apiManual(entry: ApiEntry) {
  const { github } = readWebsiteRelease();
  const topic = entry.referenceFor ?? entry.slug;
  if (topic === "skills") return `${github}/tree/main/skills/lxm-editor`;
  const path =
    topic === "react"
      ? "lxm-editor-react/README.md"
      : "lxm-editor/docs/api-v1.md";
  return `${github}/blob/main/packages/${path}`;
}

// 接入指南从概览直达，接口参考经相应包的接入页进入。面包屑只使用真实页面，
// 避免生成没有独立文章的 /docs/api。页面与文章使用不同标识，共用同一规范网址。
export function apiJsonLd(entry: ApiEntry, headings: readonly DocsHeading[]) {
  const { jsonLd: page } = docsSeo(entry);
  const parent =
    entry.referenceFor &&
    docsEntries.find(
      (item) => item.group === "api" && item.slug === entry.referenceFor,
    );
  const trail = [{ name: docsName, item: siteUrls.docs }];
  if (parent)
    trail.push({
      name: parent.title,
      item: new URL(parent.href, siteUrls.home).href,
    });
  trail.push({ name: page.name, item: page.url });
  return {
    ...page,
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: trail.map(({ name, item }, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name,
        item,
      })),
    },
    mainEntity: {
      "@type": entry.referenceFor ? "APIReference" : "TechArticle",
      "@id": `${page.url}#article`,
      mainEntityOfPage: { "@id": page["@id"] },
      headline: entry.seoTitle,
      description: page.description,
      inLanguage: siteLanguage,
      citation: apiManual(entry),
      // 直接使用 Markdown 的标题与稳定锚点，引用地址和本页目录保持一致。
      hasPart: headings.map(({ id, title }) => ({
        "@type": "WebPageElement",
        name: title,
        url: `${page.url}#${encodeURIComponent(id)}`,
      })),
    },
  };
}
