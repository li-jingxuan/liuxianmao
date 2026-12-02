"use client";

import { LxmEditorFileActions } from "@liuxianmao/lxm-editor-react";
import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { websiteEditorSession } from "../../app/website-editor-session";
import { webReleaseNotice } from "../../lib/website-release";
import { ReleaseEntry } from "./ReleaseEntry";

export function NewScoreEntry({ className, open }: { className: string; open: boolean }) {
  const router = useRouter();
  const label = <>新建六线谱<ArrowRight size={16} aria-hidden="true" /></>;
  if (!open) return <ReleaseEntry className={className} title="新建六线谱" notice={webReleaseNotice} closeLabel="返回首页">{label}</ReleaseEntry>;

  // 与编辑页共用会话和新建曲谱表单，保留已有曲谱的未导出确认。
  // 只有新曲谱校验并成功写入会话后才跳转，取消表单时仍停留在首页。
  return <LxmEditorFileActions session={websiteEditorSession} onReplacement={() => router.push("/editor")}>
    {({ newScore, fileDialogOpen }) => <button type="button" className={className} disabled={fileDialogOpen} onClick={(event) => newScore(event.currentTarget)}>{label}</button>}
  </LxmEditorFileActions>;
}
