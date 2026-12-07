"use client";

// @env browser
import type { ReactElement } from "react";
import type { CopyStatus } from "./types";
import { Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { copyStatusLabels } from "./constants";

export function DocsCopyButton({ text }: { text: string }): ReactElement {
  const [status, setStatus] = useState<CopyStatus>("ready");
  const button = useRef<HTMLButtonElement>(null);
  const resetTimer = useRef<number>(undefined);

  useEffect(() => () => window.clearTimeout(resetTimer.current), []);

  async function copy(): Promise<void> {
    window.clearTimeout(resetTimer.current);
    try {
      await navigator.clipboard.writeText(text);
      if (!button.current) return;
      setStatus("copied");
    } catch {
      if (!button.current) return;
      // 剪贴板 API 受浏览器权限或非安全上下文限制时，选中原代码供用户手动复制。
      const code = button.current.closest(".code-block")?.querySelector("code");
      const selection = window.getSelection();
      if (code && selection) {
        const range = document.createRange();
        range.selectNodeContents(code);
        selection.removeAllRanges();
        selection.addRange(range);
        setStatus("selected");
      } else {
        setStatus("failed");
      }
    }
    window.clearTimeout(resetTimer.current);
    resetTimer.current = window.setTimeout(() => setStatus("ready"), 2200);
  }

  return (
    <button ref={button} className="copy" type="button" onClick={() => void copy()}>
      <Copy aria-hidden="true" size={14} /><span aria-live="polite">{copyStatusLabels[status]}</span>
    </button>
  );
}
