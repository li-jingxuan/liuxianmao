import {
  createPlaybackPlan,
  playbackTicksToSeconds,
  type PlaybackPlan,
} from "@liuxianmao/lxm-editor";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import original from "../../../packages/lxm-editor/example/ideal-score.lxm.json";
import { decodeScoreFile } from "../../../packages/lxm-editor-react/src/EditorShell/output/score-file";
import { GET } from "../app/docs/ideal.lxm/route";
import {
  IdealPreview,
  idealDownloadUrl,
} from "../components/docs/ideal-preview";

const get = (query = "") =>
  GET(new Request(`https://www.liuxianmao.com${idealDownloadUrl}${query}`));
afterEach(() => vi.unstubAllEnvs());

describe("API 文档《理想》谱例", () => {
  it("服务端输出含子路径的原谱和首小节图，不内嵌整谱或采样", async () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/music");
    vi.resetModules();
    const sample = await import("../components/docs/ideal-preview");
    expect(sample.idealDownloadUrl).toBe("/music/docs/ideal.lxm");
    const html = renderToStaticMarkup(<sample.IdealPreview />);
    expect(html).toContain('href="/music/docs/ideal.lxm" download="理想.lxm"');
    expect(html).toContain('src="/music/assets/docs/ideal-first-measure.webp"');
    expect(html).toContain("试听《理想》第一小节");
    expect(html).not.toMatch(
      /ideal-next-mock|technique-51-1|meta-steel-guitar/,
    );
  });

  it.each(["development", "production"])(
    "%s 下直接提供原谱和首小节试听",
    async (mode) => {
      vi.stubEnv("NODE_ENV", mode);
      vi.resetModules();
      const { GET } = await import("../app/docs/ideal.lxm/route");
      for (const url of ["", "?preview=1"]) {
        const response = GET(
          new Request(`https://www.liuxianmao.com${idealDownloadUrl}${url}`),
        );
        expect(response.status).toBe(200);
        expect(response.headers.get("cache-control")).toBe("no-store");
        expect(response.headers.get("x-robots-tag")).toBe("noindex");
      }
    },
  );

  it("下载完整 v8 原谱并经正式文件导入流程重开，首小节计划与整曲的第一次演奏相同", async () => {
    const download = get();
    expect(download.status).toBe(200);
    expect(download.headers.get("content-disposition")).toBe(
      `attachment; filename*=UTF-8''${encodeURIComponent("理想.lxm")}`,
    );
    const bytes = await download.arrayBuffer();
    expect(JSON.parse(new TextDecoder().decode(bytes))).toEqual(original);
    const loaded = decodeScoreFile(bytes);
    if (!loaded.ok) throw new Error(loaded.errors.join("\n"));
    expect(loaded.sourceVersion).toBe(8);
    expect(loaded.document.documentRevision).toBe(799);
    const { score } = loaded.document;
    expect(score.title).toBe("理想");
    expect(score.tracks[0].measures).toHaveLength(42);
    const plan = createPlaybackPlan(loaded.document);
    expect(plan.visits).toHaveLength(64);
    expect(plan.sounds).toHaveLength(1376);
    expect(plan.bpm).toBe(58);
    expect(playbackTicksToSeconds(plan.durationTicks, plan.bpm)).toBeCloseTo(
      260.69,
      2,
    );

    // 将图上的每一列与源谱核对，独立验证 11 个谱面音符和 10 个实际声音的区别。
    const measure = score.tracks[0].measures[0];
    expect(measure.chordSymbols[0].chord.name).toBe("G");
    expect(measure.timeSignature).toEqual({ numerator: 4, denominator: 4 });
    expect(
      measure.beats.map((beat) =>
        beat.notes.map(({ string, fret }) => `${string}:${fret}`).join("+"),
      ),
    ).toEqual([
      "2:3+6:x",
      "4:x",
      "3:x",
      "3:x",
      "2:1",
      "3:x",
      "4:x",
      "2:0",
      "3:2",
      "3:0",
    ]);
    const preview: PlaybackPlan = await get("?preview=1").json();
    expect(preview.visits).toEqual([plan.visits[0]]);
    expect(preview.bpm).toBe(plan.bpm);
    expect(preview.durationTicks).toBe(3840);
    expect(preview.beats.map((beat) => beat.startTick)).toEqual([
      0, 480, 720, 960, 1200, 1440, 1680, 1920, 2880, 3360,
    ]);
    expect(preview.sounds).toEqual(
      plan.sounds.filter((sound) => sound.visitIndex === 0),
    );
    expect(preview.sounds.map((sound) => sound.midi)).toEqual([
      62, 43, 50, 55, 60, 55, 50, 59, 57, 55,
    ]);
    expect(preview.sounds[3]).toMatchObject({
      startTick: 720,
      endTick: 1200,
      techniques: ["tie"],
    });
    expect(preview.sounds[9]).toMatchObject({
      attack: "pullOff",
      endTick: 3840,
    });
    const html = renderToStaticMarkup(<IdealPreview />);
    expect(html).toContain("4/4 · 58 BPM");
    expect(html).toContain("0:00 / 0:04");
  });
});
