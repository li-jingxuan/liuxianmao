import { describe, expect, it } from "vitest";
import { parseMarkdown } from "./markdown";

describe("parseMarkdown", () => {
  it("keeps authored links stable and shares ids with the index and rendered article", () => {
    const result = parseMarkdown(`简介

## load-document

### 读取 \`loadDocument\` {#load-document}

\`loadDocument\` 会校验曲谱。

## load-document`);

    expect(result.headings.map((heading) => heading.id)).toEqual(["load-document-1", "load-document", "load-document-2"]);
    expect(result.intro).toBe("简介");
    expect(result.sections[1]).toEqual({ id: "load-document", title: "读取 loadDocument", text: "loadDocument 会校验曲谱。" });
    expect(result.body.children).toContainEqual(expect.objectContaining({ tagName: "h3", properties: { id: "load-document", tabIndex: -1 } }));
  });

  it("keeps generated footnote links intact and strips unsafe Markdown URLs", () => {
    const { body } = parseMarkdown("说明[^ref] [无效链接](javascript:alert%281%29)\n\n[^ref]: 脚注");
    const serialized = JSON.stringify(body);
    expect(serialized).toContain('"href":"#user-content-fn-ref"');
    expect(serialized).toContain('"id":"user-content-fn-ref"');
    expect(serialized).not.toContain("javascript:");
  });
});
