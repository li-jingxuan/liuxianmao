import type {
  DocsSearchIndex,
  SearchCorpus,
  SearchResult,
} from "../../components/docs/types";

// 索引加载后一次性准备匹配文本和链接。后续输入只处理查询词，展示仍使用原始标题、分类和锚点。
export function prepareSearchCorpus(index: DocsSearchIndex): SearchCorpus {
  return index.map(({ href, title, group, summary, text, sections }) => {
    const metadata = `${title} ${group} ${summary}`;
    return {
      result: { href, title, detail: group },
      titleText: title.toLowerCase(),
      metadataText: metadata.toLowerCase(),
      introText: text ? `${metadata} ${text}`.toLowerCase() : "",
      sections: sections.map((section) => {
        const heading = `${metadata} ${section.title}`;
        return {
          result: {
            href: `${href}#${encodeURIComponent(section.id)}`,
            title: section.title,
            detail: `${group} / ${title}`,
          },
          headingText: heading.toLowerCase(),
          bodyText: `${heading} ${section.text}`.toLowerCase(),
        };
      }),
    };
  });
}

export function findSearchResults(
  corpus: SearchCorpus,
  query: string,
): SearchResult[] {
  const term = query.trim().toLowerCase();
  if (!term) return corpus.map(({ result }) => result);

  const terms = term.split(/\s+/);
  const includesTerms = (text: string): boolean =>
    terms.every((word) => text.includes(word));

  // 优先级依次是文档标题、章节标题、文档分类或简介、正文。同级保留原索引顺序。
  const documentTitles: SearchResult[] = [];
  const sectionTitles: SearchResult[] = [];
  const documentMetadata: SearchResult[] = [];
  const bodyMatches: SearchResult[] = [];
  for (const entry of corpus) {
    // 文档信息已命中时只展示入口。正文命中时优先提供能直达的章节，文章导语作为兜底。
    if (includesTerms(entry.metadataText)) {
      const matches = includesTerms(entry.titleText)
        ? documentTitles
        : documentMetadata;
      matches.push(entry.result);
      continue;
    }

    let sectionMatched = false;
    for (const section of entry.sections) {
      if (!includesTerms(section.bodyText)) continue;
      const matches = includesTerms(section.headingText)
        ? sectionTitles
        : bodyMatches;
      matches.push(section.result);
      sectionMatched = true;
    }

    if (!sectionMatched && includesTerms(entry.introText)) {
      bodyMatches.push(entry.result);
    }
  }
  return documentTitles.concat(sectionTitles, documentMetadata, bodyMatches);
}
