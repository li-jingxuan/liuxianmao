import type { Element } from "hast";
import type { ReactNode } from "react";
import { DocsCodeBlock } from "./docs-code-block";

// 仅为受控 Markdown 中的 JS / TSX 着色。按原文切片，保留换行、缩进与转义符，
// 所有文本由 React 转义。不能用 HTML 字符串替换，否则 JSX 和复制内容可能丢失。
function highlight(source: string) {
  const tokens =
    /\/\/[^\n]*|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|\b(?:import|from|const|let|if|throw|new|export|default|function|return|type|await|try|catch|undefined|null|true|false)\b|\b\d+\b|\b\w+(?=\()/g;
  let start = 0;
  const result: ReactNode[] = [];
  for (const match of source.matchAll(tokens)) {
    const token = match[0];
    const kind = token.startsWith("//")
      ? "comment"
      : /^['"]/.test(token)
        ? "string"
        : /^\d/.test(token)
          ? "number"
          : source[match.index + token.length] === "("
            ? "function"
            : "keyword";
    result.push(
      source.slice(start, match.index),
      <span key={match.index} data-kind={kind}>
        {token}
      </span>,
    );
    start = match.index + token.length;
  }
  return [...result, source.slice(start)];
}

export function ApiSample({ node }: { node: Element }) {
  const code = node.children[0];
  if (code?.type !== "element" || code.children[0]?.type !== "text")
    return null;
  const lang = String(code.properties.className).replace("language-", "");
  const source = code.children[0].value;
  const label = lang === "sh" ? "" : String(code.data?.meta ?? lang);
  return (
    <DocsCodeBlock label={label}>
      <code className={`language-${lang}`}>
        {lang === "js" || lang === "tsx" ? highlight(source) : source}
      </code>
    </DocsCodeBlock>
  );
}
