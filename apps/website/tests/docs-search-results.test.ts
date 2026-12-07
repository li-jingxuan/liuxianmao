import type { DocsSearchIndex } from "../components/docs/types";
import { describe, expect, it } from "vitest";
import {
  findSearchResults,
  prepareSearchCorpus,
} from "../lib/docs/search-results";

const index: DocsSearchIndex = [
  {
    href: "/docs/api/core",
    title: "JavaScript Core API",
    group: "API 文档",
    summary: "Export .lxm",
    text: "Export 列印",
    sections: [{ id: "导出", title: "Export 列印", text: "Export .lxm" }],
  },
  {
    href: "/docs/help/score-files",
    title: "曲谱文件",
    group: "使用帮助",
    summary: "保存与分享",
    text: "Export 列印",
    sections: [
      { id: "格式", title: "格式", text: "Export 列印" },
      { id: "列印", title: "列印 Export", text: "A4" },
    ],
  },
  {
    href: "/docs/help/getting-started",
    title: "开始使用",
    group: "使用帮助",
    summary: "入门",
    text: "Export 列印",
    sections: [{ id: "播放", title: "播放", text: "聆听曲谱" }],
  },
  {
    href: "/docs/api/react",
    title: "Export .lxm 列印",
    group: "API 文档",
    summary: "React 接入",
    text: "",
    sections: [],
  },
];

const corpus = prepareSearchCorpus(index);

function hrefs(query: string): string[] {
  return findSearchResults(corpus, query).map(({ href }) => href);
}

describe("文档搜索", () => {
  it("空白查询按目录顺序列出文档", () => {
    expect(hrefs(" \t")).toEqual(index.map(({ href }) => href));
  });

  it("忽略大小写并按文档标题、章节标题、文档信息、正文排列", () => {
    expect(hrefs("  .LXM\nExPoRt  ")).toEqual([
      "/docs/api/react",
      "/docs/api/core",
    ]);
    expect(hrefs("Export")).toEqual([
      "/docs/api/react",
      `/docs/help/score-files#${encodeURIComponent("列印")}`,
      "/docs/api/core",
      `/docs/help/score-files#${encodeURIComponent("格式")}`,
      "/docs/help/getting-started",
    ]);
  });

  it("章节标题可联合文档信息命中，文档信息命中时只返回文档入口", () => {
    expect(findSearchResults(corpus, "曲谱文件 格式")).toEqual([
      {
        href: `/docs/help/score-files#${encodeURIComponent("格式")}`,
        title: "格式",
        detail: "使用帮助 / 曲谱文件",
      },
    ]);
    expect(hrefs("Api Export")).toEqual(["/docs/api/core", "/docs/api/react"]);
    expect(hrefs("Export 不存在")).toEqual([]);
  });
});
