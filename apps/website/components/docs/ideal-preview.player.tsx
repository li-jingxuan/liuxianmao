"use client";

import type { PlaybackPlan } from "@liuxianmao/lxm-editor";
import { Pause, Play } from "lucide-react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ScoreAudioEngine } from "../../../../packages/lxm-editor-react/src/EditorShell/playback/engine";
import { websiteEditorResources } from "../../lib/editor-resources";
import { sitePath } from "../../lib/site-path";
import styles from "./ideal-preview.module.scss";

// 编辑器原图 876 × 552 上十个拍点的列中心。首列双音共享游标，第三、四列
// 虽然延音只拨一次，仍分别占据两个十六分音符。位置按谱图排版，时间按 Core 拍点。
const columns = [293, 335, 378, 421, 464, 506, 549, 592, 667, 736];

// 《理想》首小节为完整的 4/4 拍。加载试听计划前即可按谱速显示总时长，
// 播放进度仍以音频引擎的实际拍点为准，避免按取整后的秒数推进游标。
const firstMeasureSeconds = (bpm: number) => (4 * 60) / bpm;
const clock = (seconds: number) => `0:${String(seconds).padStart(2, "0")}`;

export function IdealPlayer({ src, bpm }: { src: string; bpm: number }) {
  const pathname = usePathname();
  const player = useRef<HTMLDivElement>(null);
  const toggle = useRef<() => void>(() => {});
  const [status, setStatus] = useState<
    "idle" | "loading" | "playing" | "paused" | "error"
  >("idle");
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    // 每张卡片独占时钟和采样缓存，不读取或修改用户的编辑器会话。构造引擎不会
    // 启动音频，必须等用户点击才调用 unlock，兼容浏览器自动播放限制。
    const engine = new ScoreAudioEngine(
      undefined,
      websiteEditorResources.audioDirectory,
    );
    const element = player.current!;
    let plan: PlaybackPlan | undefined;
    let request: AbortController | undefined;
    let frame = 0;
    let offset = 0;

    function paint(tick: number) {
      if (!plan) return;
      const column = plan.beats.findIndex((beat) => tick < beat.endTick);
      const fraction = tick / plan.durationTicks;
      element.style.setProperty(
        "--column",
        `${(columns[Math.max(0, column)] / 876) * 100}%`,
      );
      element.style.setProperty("--progress", `${fraction * 100}%`);
      setSeconds(Math.floor(fraction * firstMeasureSeconds(plan.bpm)));
    }

    function stop(paused = false) {
      request?.abort();
      request = undefined;
      cancelAnimationFrame(frame);
      engine.stop();
      offset = paused ? engine.currentTick() : 0;
      if (plan && offset >= plan.durationTicks) offset = 0;
      paint(offset);
      setStatus(offset ? "paused" : "idle");
    }

    function update() {
      // 仅用动画帧刷新显示。音源加载慢、切到后台或主线程卡顿时，游标始终
      // 追随 Web Audio 播放刻度，不能用递增定时器推算，也不能用声音数量平分。
      const tick = engine.currentTick();
      if (!plan || tick >= plan.durationTicks) return stop();
      paint(tick);
      frame = requestAnimationFrame(update);
    }

    async function play() {
      const controller = new AbortController();
      const { signal } = controller;
      request = controller;
      setStatus("loading");
      try {
        await engine.unlock(signal);
        if (!plan) {
          const response = await fetch(src, { signal });
          if (!response.ok) throw new Error("无法加载示例曲谱");
          const data: PlaybackPlan = await response.json();
          signal.throwIfAborted();
          if (data.beats.length !== columns.length)
            throw new Error("谱图与试听拍点不匹配");
          plan = data;
        }
        await engine.prepare(plan, signal);
        // 连点取消、跳转或卸载可能早于采样解码结束，旧请求不得重新起播。
        signal.throwIfAborted();
        engine.start(plan, plan.bpm, offset);
        setStatus("playing");
        update();
      } catch {
        if (signal.aborted) return;
        stop();
        setStatus("error");
      }
    }

    toggle.current = () => (request ? stop(true) : void play());
    engine.onInterrupted = () => stop(true);
    const reset = () => stop();
    const onVisibility = () => {
      if (document.hidden) reset();
    };
    window.addEventListener("pagehide", reset);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      // App Router 可能保留右栏，路径变化和卸载均要撤销请求并销毁旧音频上下文。
      window.removeEventListener("pagehide", reset);
      document.removeEventListener("visibilitychange", onVisibility);
      reset();
      engine.dispose();
    };
  }, [pathname, src]);

  const active = status === "playing" || status === "loading";
  const label = {
    idle: "试听《理想》第一小节",
    loading: "取消加载",
    playing: "暂停试听",
    paused: "继续试听",
    error: "重试试听",
  }[status];
  return (
    <div ref={player}>
      <div className={styles.score}>
        <Image
          unoptimized
          width={876}
          height={552}
          src={sitePath("/assets/docs/ideal-first-measure.webp")}
          alt="《理想》第一小节六线谱，G 和弦，第二弦三品与第六弦同时起奏，末拍第三弦二品勾至空弦"
        />
      </div>
      <div className={styles.controls}>
        <button
          type="button"
          onClick={() => toggle.current()}
          aria-label={label}
          title={label}
        >
          {active ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </button>
        <span className={styles.track} aria-hidden="true" />
        {status === "error" ? (
          <span role="alert">试听失败，请重试</span>
        ) : status === "loading" ? (
          <span role="status">加载音源…</span>
        ) : (
          <span>
            {clock(seconds)} / {clock(Math.round(firstMeasureSeconds(bpm)))}
          </span>
        )}
      </div>
    </div>
  );
}
