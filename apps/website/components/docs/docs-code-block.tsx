"use client";

// @env browser
import type { ReactElement, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { Copy } from "lucide-react";

const copyLabels = {
  ready: "复制代码",
  copied: "已复制",
  selected: "已选中，请手动复制",
  failed: "无法复制，请手动选择",
};

export function DocsCodeBlock({
  children,
  label,
}: {
  children: ReactNode;
  label?: string;
}): ReactElement {
  const [status, setStatus] = useState<keyof typeof copyLabels>("ready");
  const codeBlock = useRef<HTMLPreElement>(null);
  const resetTimer = useRef<number>(undefined);

  useEffect(() => () => window.clearTimeout(resetTimer.current), []);

  async function copy(): Promise<void> {
    const block = codeBlock.current;
    if (!block) return;
    window.clearTimeout(resetTimer.current);
    // Markdown 在代码块末尾附加一个换行。剪贴板去掉这个换行，保留作者写入的空行。
    const text = (block.textContent ?? "").replace(/\n$/, "");
    let result: keyof typeof copyLabels;
    try {
      await navigator.clipboard.writeText(text);
      result = "copied";
    } catch {
      if (!block.isConnected) return;
      // 剪贴板权限不可用时选中原生代码块，用户可以用系统快捷键手动复制。
      const selection = window.getSelection();
      if (selection) {
        const range = document.createRange();
        range.selectNodeContents(block);
        selection.removeAllRanges();
        selection.addRange(range);
        result = "selected";
      } else {
        result = "failed";
      }
    }
    if (!block.isConnected) return;
    setStatus(result);
    window.clearTimeout(resetTimer.current);
    resetTimer.current = window.setTimeout(() => setStatus("ready"), 2200);
  }

  // 文件名和按钮放在 pre 外，复制和无权限降级选区均只包含示例源码。
  if (label !== undefined)
    return (
      <figure data-sample={label ? "code" : "terminal"}>
        <figcaption>
          {label && <span>{label}</span>}
          <button
            type="button"
            onClick={() => void copy()}
            aria-label={`复制${label || "命令"}`}
          >
            <Copy size={15} aria-hidden="true" />
            <span
              aria-live="polite"
              className={!label && status === "ready" ? "sr-only" : undefined}
            >
              {status === "ready" ? "复制" : copyLabels[status]}
            </span>
          </button>
        </figcaption>
        <pre ref={codeBlock} tabIndex={0}>
          {children}
        </pre>
      </figure>
    );

  return (
    <>
      <button type="button" onClick={() => void copy()}>
        <span aria-live="polite">{copyLabels[status]}</span>
      </button>
      <pre ref={codeBlock}>{children}</pre>
    </>
  );
}
