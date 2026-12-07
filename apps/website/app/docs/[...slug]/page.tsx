import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { DocsMarkdown } from "../../../components/docs/docs-markdown";
import { DocsReader } from "../../../components/docs/docs-reader";
import { docsEntries, docsGroups } from "../../../lib/docs/catalog";
import { readDoc } from "../../../lib/docs/content";
import { siteUrls } from "../../../lib/site-seo";

type DocsPageProps = PageProps<"/docs/[...slug]">;

function findEntry(slug: string[]) {
  const entry = docsEntries.find(
    (doc) => slug.length === 2 && doc.group === slug[0] && doc.slug === slug[1],
  );
  if (!entry) notFound();
  return entry;
}

export function generateStaticParams(): Array<{ slug: string[] }> {
  return docsEntries.map(({ group, slug }) => ({ slug: [group, slug] }));
}

export async function generateMetadata({
  params,
}: DocsPageProps): Promise<Metadata> {
  const entry = findEntry((await params).slug);
  return {
    title: `${entry.title} | 六线猫`,
    description: entry.summary,
    alternates: { canonical: `${siteUrls.docs}/${entry.group}/${entry.slug}` },
  };
}

export default async function DocsArticlePage({
  params,
}: DocsPageProps): Promise<ReactNode> {
  const entry = findEntry((await params).slug);
  const markdown = await readDoc(entry);
  return (
    <DocsReader groups={docsGroups} entry={entry} headings={markdown.headings}>
      <DocsMarkdown markdown={markdown} />
    </DocsReader>
  );
}
