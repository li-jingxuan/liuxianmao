import { docsGroups } from "../../../lib/docs/catalog";
import { readDoc } from "../../../lib/docs/content";

// 索引随文档构建。正文阅读无需下载这份索引，只有进入搜索时才请求。
export const dynamic = "force-static";

export async function GET(): Promise<Response> {
  const index = await Promise.all(
    docsGroups.flatMap(({ entries, title: group }) =>
      entries.map(async (entry) => {
        const { intro, sections } = await readDoc(entry);
        return {
          href: entry.href,
          title: entry.title,
          group,
          summary: entry.summary,
          text: intro,
          sections,
        };
      }),
    ),
  );
  // 搜索索引包含全文副本，搜索引擎应展示可直接阅读的文档页。
  return Response.json(index, { headers: { "X-Robots-Tag": "noindex" } });
}
