import type { ReactNode } from "react";
import { DocsSearchProvider } from "../../components/docs/docs-search";
import site from "../../components/marketing/site.module.scss";
import { SiteFooter, SiteNav } from "../../components/marketing/site-chrome";
import { readWebsiteRelease } from "../../lib/website-release";

export default function DocsLayout({
  children,
}: {
  children: ReactNode;
}): ReactNode {
  return (
    <div className={`${site.site} ${site.docsSite}`}>
      <DocsSearchProvider>
        <SiteNav active="docs" />
        {children}
        <SiteFooter icpNumber={readWebsiteRelease().icpNumber} />
      </DocsSearchProvider>
    </div>
  );
}
