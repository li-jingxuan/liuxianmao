import type { Metadata } from "next";
import { JsonLd } from "../../components/seo/json-ld";
import {
  schemaContext,
  siteLanguage,
  siteUrls,
  websiteRef,
} from "../../lib/site-seo";
import { isInternalPreviewOpen } from "../../lib/website-release";
import { EditorWorkspace } from "./EditorWorkspace";

const editorDetails = {
  name: "六线猫在线吉他六线谱编辑器",
  description:
    "在浏览器中编辑吉他六线谱、简谱、歌词和和弦指法，试听曲谱，并导入或导出 .lxm 文件。",
  url: siteUrls.editor,
  inLanguage: siteLanguage,
};

export const metadata: Metadata = {
  title: editorDetails.name,
  description: editorDetails.description,
  alternates: { canonical: siteUrls.editor },
};

// 同一地址上的网页与浏览器应用各自拥有实体标识，网页通过 mainEntity 指向实际使用的编辑器。
// 路由仍由代理层校验 Web 编辑器发布开关，关闭时返回 404，开放后才会输出本页元信息和结构化数据。
const editorAppRef = { "@id": `${siteUrls.editor}#webapp` };
const editorJsonLd = {
  "@context": schemaContext,
  "@graph": [
    {
      "@type": "WebPage",
      "@id": `${siteUrls.editor}#webpage`,
      ...editorDetails,
      isPartOf: websiteRef,
      mainEntity: editorAppRef,
    },
    {
      "@type": "WebApplication",
      ...editorAppRef,
      ...editorDetails,
      applicationCategory: "MusicApplication",
    },
  ],
};

/** 编辑器使用独立会话壳；导入曲谱后重建编辑器，清理旧输入与异步任务。 */
export default function EditorPage() {
  return (
    <>
      <JsonLd data={editorJsonLd} />
      <EditorWorkspace learningOpen={isInternalPreviewOpen()} />
    </>
  );
}
