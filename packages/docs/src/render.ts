import type { Components } from "hast-util-to-jsx-runtime";
import type { ReactElement } from "react";
import type { ParsedMarkdown } from "./types";
import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";

export function renderMarkdown(markdown: ParsedMarkdown, components?: Partial<Components>): ReactElement {
  return toJsxRuntime(markdown.body, { Fragment, jsx, jsxs, components });
}
