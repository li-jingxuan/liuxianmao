"use client";

import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { webReleaseNotice } from "../../lib/website-release";
import type { NewScoreActions } from "./new-score-actions";
import { ReleaseEntry } from "./release-entry";

export function NewScoreEntry({
  className,
  open,
}: {
  className: string;
  open: boolean;
}) {
  const [Actions, setActions] = useState<typeof NewScoreActions>();
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const label = (
    <>
      新建六线谱
      <ArrowRight size={16} aria-hidden="true" />
    </>
  );
  if (!open)
    return (
      <ReleaseEntry
        className={className}
        title="新建六线谱"
        notice={webReleaseNotice}
        closeLabel="返回首页"
      >
        {label}
      </ReleaseEntry>
    );
  if (Actions) return <Actions className={className}>{label}</Actions>;

  // 点击后才请求新建表单、共享会话和编辑器样式。加载中合并重复点击，失败后可从同一入口重试。
  function loadActions() {
    if (status === "loading") return;
    setStatus("loading");
    void import("./new-score-actions").then(
      ({ NewScoreActions }) => setActions(() => NewScoreActions),
      () => setStatus("error"),
    );
  }

  return (
    <>
      <button
        type="button"
        className={className}
        aria-busy={status === "loading"}
        onClick={loadActions}
      >
        {status === "error" ? "重试新建六线谱" : label}
      </button>
      <span className="sr-only" role="status">
        {status === "loading" && "正在加载新建曲谱表单"}
        {status === "error" && "新建曲谱表单加载失败，请重试。"}
      </span>
    </>
  );
}
