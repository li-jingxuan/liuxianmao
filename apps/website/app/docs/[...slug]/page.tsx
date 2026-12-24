import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { notFound } from 'next/navigation'
import { DocsReader } from '../../../components/docs/docs-reader'
import { Guide } from '../../../components/docs/guide'
import { JsonLd } from '../../../components/seo/json-ld'
import { apiJsonLd, docsSeo } from '../../../lib/docs/seo'
import { docsEntries } from '../../../lib/docs/catalog'
import { readDoc } from '../../../lib/docs/content'

// 与进阶页共用显式参数约定，避免首次类型检查依赖尚未生成的路由声明。
// [...slug] 必须包含至少一段路径，文档根入口由 /docs/page.tsx 独立处理。
type DocsPageProps = { params: Promise<{ slug: string[] }> }

function findEntry(slug: string[]) {
  // 旧文件页仍返回完整第二章，保留服务端收不到的 #import-score 等片段，交给手册定位。
  if (slug.join('/') === 'help/score-files') slug = ['help', 'basics']
  const entry = docsEntries.find(
    (doc) => slug.length === 2 && doc.group === slug[0] && doc.slug === slug[1]
  )
  if (!entry) notFound()
  return entry
}

export function generateStaticParams(): Array<{ slug: string[] }> {
  return [
    ...docsEntries.map(({ group, slug }) => ({ slug: [group, slug] })),
    { slug: ['help', 'score-files'] }
  ]
}

export async function generateMetadata({
  params
}: DocsPageProps): Promise<Metadata> {
  return docsSeo(findEntry((await params).slug)).metadata
}

export default async function DocsArticlePage({
  params
}: DocsPageProps): Promise<ReactNode> {
  const entry = findEntry((await params).slug)
  // 每个页面独立输出结构化数据，切换文章或进入 404 时不保留上一页的实体。
  if (entry.group === 'help')
    return (
      <>
        <JsonLd data={docsSeo(entry).jsonLd} />
        <Guide entry={entry} />
      </>
    )
  const markdown = await readDoc(entry)
  return (
    <>
      <JsonLd data={apiJsonLd(entry, markdown.headings)} />
      <DocsReader entry={entry} markdown={markdown} />
    </>
  )
}
