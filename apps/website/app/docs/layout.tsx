import type { ReactNode } from "react";
import { DocsSearchProvider } from "../../components/docs/docs-search";
import site from "../../components/marketing/site.module.scss";
import { SiteFooter } from "../../components/marketing/site-chrome";
import { readWebsiteRelease } from "../../lib/website-release";

export default function DocsLayout({
  children,
}: {
  children: ReactNode;
}): ReactNode {
  return (
    <div className={`${site.site} ${site.docsSite}`}>
      <DocsSearchProvider>
        {/* 手册和 API 各有独立导航，切换时保留全库搜索缓存。 */}
        {children}
        <SiteFooter icpNumber={readWebsiteRelease().icpNumber} />
      </DocsSearchProvider>
    </div>
  );
}
