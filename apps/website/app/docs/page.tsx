import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DocsOverview } from "../../components/docs/DocsOverview";
import { docsGroups } from "../../lib/docs/catalog";
import { siteUrls } from "../../lib/site-seo";

export const metadata: Metadata = {
  title: "文档库 | 六线猫",
  description: "查阅六线猫编辑器的使用帮助和 API 文档。",
  alternates: { canonical: siteUrls.docs },
};

export default function DocsPage(): ReactNode {
  return <DocsOverview groups={docsGroups} />;
}
