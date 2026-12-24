import type { ReactNode } from "react";
import { DocsRecovery } from "../../components/docs/docs-recovery";
import { SiteNav } from "../../components/marketing/site-chrome";

export default function DocsNotFound(): ReactNode {
  return (
    <>
      <SiteNav active="docs" />
      <DocsRecovery />
    </>
  );
}
