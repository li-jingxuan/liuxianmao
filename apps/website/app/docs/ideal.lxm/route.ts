import {
  createPlaybackPlan,
  loadDocument,
  type PlaybackPlan,
} from "@liuxianmao/lxm-editor";
import ideal from "../../../../../packages/lxm-editor/example/ideal-score.lxm.json";
import { isIdealPreviewOpen } from "../../../lib/website-release";

// 和编辑器读取同一份文件，避免 public 里再放一份不随曲谱修订更新的副本。
// 谱例、歌词和再分发授权需要在发布前核实。按运行环境判断能否对外提供谱例，
// 关闭时直链和试听一并失效，不能让 CDN 或静态构建继续返回之前的完整文件。
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
const text = JSON.stringify(ideal);
let preview: PlaybackPlan | undefined;

function firstMeasure(): PlaybackPlan {
  if (preview) return preview;
  const loaded = loadDocument(text);
  if (!loaded.ok) throw new Error(loaded.errors.join("\n"));
  // 先让 Core 解析整首谱的和弦指法、延音和勾弦，再截取第一次到访。
  // 同一个谱面小节可能因跳转多次出现，按 measureId 截取会夹带后续遍次。
  const plan = createPlaybackPlan(loaded.document);
  const visit = plan.visits[0];
  const first = ({ visitIndex }: { visitIndex: number }) =>
    visitIndex === visit.visitIndex;
  preview = {
    bpm: plan.bpm,
    durationTicks: visit.endTick,
    visits: [visit],
    beats: plan.beats.filter(first),
    // 跨小节延音也必须在第一小节末释放，音频引擎据此排程淡出。
    sounds: plan.sounds.filter(first).map((sound) => ({
      ...sound,
      endTick: Math.min(sound.endTick, visit.endTick),
    })),
    warnings: [],
  };
  return preview;
}

export function GET(request: Request): Response {
  if (!isIdealPreviewOpen())
    return new Response(null, { status: 404, headers });
  if (new URL(request.url).searchParams.get("preview") === "1") {
    return Response.json(firstMeasure(), { headers });
  }
  // 附件名同时覆盖浏览器直达链接和页面里的 download 属性。仅移除 JSON 缩进，
  // 保留当前修订号、曲名、简谱、歌词、反复与重奏等全部字段。
  return new Response(text, {
    headers: {
      ...headers,
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent("理想.lxm")}`,
    },
  });
}
