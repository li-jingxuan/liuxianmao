import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DocsOverview } from "../../components/docs/docs-overview";
import { SiteNav } from "../../components/marketing/site-chrome";
import { JsonLd } from "../../components/seo/json-ld";
import { docsSeo } from "../../lib/docs/seo";

const overview = docsSeo();
export const metadata: Metadata = overview.metadata;

export default function DocsPage(): ReactNode {
  return (
    <>
      <JsonLd data={overview.jsonLd} />
      <SiteNav active="docs" />
      <DocsOverview />
    </>
  );
}
