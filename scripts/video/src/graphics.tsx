import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import type { CSSProperties, ReactNode } from "react";
import beats from "./beats.json";

export const blue = "#2359ec";
const ink = "#0b2046";
export const pos = (left: number, top: number): CSSProperties => ({
  position: "absolute",
  left,
  top,
});
export const p = (f: number, a: number, b: number) =>
  Math.min(1, Math.max(0, (f - a) / (b - a)));
export const ease = (f: number, a: number, b: number) => {
  const t = p(f, a, b);
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const img = (key: string) => staticFile(`${key}.png`);

// 记录每张素材在 1440 × 900 工作台上的裁切原点和逻辑宽度。无论截屏倍率如何，
// 镜头、点击点和巡谱标记都以同一套 CSS 像素定位。导出 PNG 使用自身的原始像素坐标。
const full = [0, 0, 1440],
  bar = [120, 272, 220],
  controls = [0, 0, 850],
  panel = [960, 68, 480];
const sources = {
  workspace: full,
  home: full,
  download: full,
  git: full,
  preview: full,
  sheet: [0, 0, 2480],
  original: bar,
  modified: bar,
  third: bar,
  split: bar,
  empty: bar,
  filled: bar,
  reopen: bar,
  pattern: panel,
  apply: panel,
  listen: [775, 0, 665],
  intro: [100, 245, 610],
  chords: [130, 100, 660],
  name: [100, 220, 620],
  chord: [100, 220, 620],
  melody: [340, 365, 650],
  lyrics: [340, 365, 650],
  verse: [100, 470, 925],
  line: [100, 300, 925],
  tempo: controls,
  slow: controls,
  export: [850, 0, 590],
  file: [0, 0, 590],
  save: [275, 125, 890],
  load: [275, 125, 890],
};
type Point = [number, number];
type Shot = {
  src: keyof typeof sources;
  view: [number, number, number];
  crop?: [number, number, number, number];
  // 取景中心在画布上的落点，用于给谱面上方或侧边的文字留白。
  at?: Point;
  mouse?: [number, number, number];
  children?: ReactNode;
};

export function Camera({
  src,
  view: [x, y, w],
  at: [cx, cy] = [960, 540],
  crop,
  mouse,
  children,
}: Shot) {
  const [left, top, width] = sources[src],
    s = 1920 / w;
  const [u, v, cw, ch] = crop ?? [left, top, width, 0];
  return (
    <>
      <div
        style={{
          ...pos(cx + (u - x) * s, cy + (v - y) * s),
          width: cw * s,
          height: ch ? ch * s : undefined,
          overflow: "hidden",
        }}
      >
        <Img
          src={img(src)}
          style={{
            display: "block",
            width: width * s,
            marginLeft: (left - u) * s,
            marginTop: (top - v) * s,
          }}
        />
        <div
          style={{
            ...pos(-u * s, -v * s),
            transform: `scale(${s})`,
            transformOrigin: "0 0",
          }}
        >
          {children}
        </div>
      </div>
      {mouse && (
        <Pointer
          x={cx + (mouse[0] - x) * s}
          y={cy + (mouse[1] - y) * s}
          click={mouse[2]}
        />
      )}
    </>
  );
}

// 使用实机播放时记录的拍点坐标。每个小节内部时间用原速帧表示，慢放只变换时间轴。
// 切行直接跳到下一拍，避免把小节间空隙误画成滑音。
export function Playhead({
  bar,
  time,
  top,
}: {
  bar: keyof typeof beats;
  time: number;
  top: number;
}) {
  const [start, x] = beats[bar].findLast(([t]) => time >= t) ?? beats[bar][0];
  const pulse = 1 - p(time - start, 0, 6);
  return (
    <div
      style={{
        ...pos(x - 6.3, top),
        width: 12.6,
        height: 52,
        borderRadius: 2.1,
        background: `rgba(34,105,255,${0.15 + 0.1 * pulse})`,
      }}
    >
      <div
        style={{
          ...pos(0, 0),
          width: 1.15,
          height: 52,
          background: blue,
          borderRadius: 1,
        }}
      />
      <div
        style={{
          ...pos(-1.7, -3),
          width: 4.5,
          height: 4.5,
          borderRadius: 8,
          background: blue,
        }}
      />
    </div>
  );
}

function Pointer({ x, y, click }: { x: number; y: number; click: number }) {
  const f = useCurrentFrame() - click,
    t = ease(f, -14, -1),
    r = 14 + 42 * p(f, 0, 12);
  return (
    <div
      style={{
        ...pos(x + (1 - t) * 87, y + (1 - t) * 90),
        opacity: p(f, -15, -10) * (1 - p(f, 6, 14)),
      }}
    >
      {f >= 0 && (
        <div
          style={{
            ...pos(-r, -r),
            width: 2 * r,
            height: 2 * r,
            border: `5px solid ${blue}`,
            borderRadius: "50%",
            opacity: 1 - p(f, 0, 12),
          }}
        />
      )}
      <svg
        width="53"
        height="64"
        viewBox="0 0 53 64"
        style={{
          ...pos(-6, -5),
          filter: "drop-shadow(1px 3px 4px #00133155)",
          transform: `scale(${1 - 0.22 * Math.max(0, 1 - Math.abs(f) / 4)})`,
        }}
      >
        <path
          d="M6 5L47 38L28 38L38 56L29 61L19 41L6 55Z"
          fill="#101932"
          stroke="white"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function Caption({
  start,
  children,
}: {
  start: number;
  children: ReactNode;
}) {
  const f = useCurrentFrame() - start,
    t = ease(f, 0, 10);
  return (
    <div
      style={{
        ...pos(0, 930),
        height: 102,
        padding: "0 98px 0 91px",
        display: "flex",
        alignItems: "center",
        transform: `translateX(${(t - 1) * 103}%)`,
        whiteSpace: "nowrap",
        fontSize: 47,
        fontWeight: 600,
        color: "white",
        letterSpacing: 1,
      }}
    >
      <AbsoluteFill
        style={{
          background: "#63ddfc",
          clipPath: "polygon(0 0,100% 0, calc(100% - 40px) 100%,0 100%)",
        }}
      />
      <AbsoluteFill
        style={{
          right: 15,
          width: "auto",
          background: "linear-gradient(103deg,#123dbf,#2867f5)",
          clipPath: "polygon(0 0,100% 0, calc(100% - 40px) 100%,0 100%)",
        }}
      />
      <span style={{ position: "relative" }}>{children}</span>
    </div>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        ...pos(98, 71),
        display: "flex",
        alignItems: "center",
        gap: 24,
        fontSize: 47,
        fontWeight: 650,
        color: ink,
      }}
    >
      <div
        style={{
          width: 9,
          height: 47,
          background: blue,
          transform: "skew(-14deg)",
        }}
      />
      {children}
    </div>
  );
}

// 六条弦沿画面两边延展。相位由帧号唯一决定，分段渲染和 Studio 拖动时间轴时相同。
export function Blue({ children }: { children?: ReactNode }) {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse at 68% 18%, #348afa 0%,#235af0 39%,#143ab7 74%,#0a2476)",
        color: "white",
      }}
    >
      <svg width="1920" height="1080" style={pos(0, 0)}>
        {[-1, 1].map((side) => (
          <g
            key={side}
            transform={side === 1 ? "" : "translate(1920 1080) rotate(180)"}
          >
            {Array.from({ length: 6 }, (_, i) => {
              const r = Math.sin(f * 0.033 + i * 0.14) * 60;
              return (
                <path
                  key={i}
                  d={`M-60 ${755 + i * 42} C500 ${1220 + r + i * 31}, 1420 ${1160 - r - i * 41}, 2020 ${350 + i * 91}`}
                  fill="none"
                  stroke="#95eaff"
                  opacity={0.21 + i * 0.032}
                  strokeWidth={2 + i * 0.5}
                />
              );
            })}
          </g>
        ))}
      </svg>
      {children}
    </AbsoluteFill>
  );
}

export function Brand({ end = false }: { end?: boolean }) {
  const f = useCurrentFrame() - (end ? 2720 : 160),
    t = 1 - Math.pow(1 - p(f, 0, 18), 3);
  return (
    <Blue>
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
          gap: 43,
          paddingBottom: 20,
        }}
      >
        <Img
          src={img("cat")}
          style={{
            width: 230,
            opacity: t,
            transform: `scale(${0.8 + 0.2 * t}) rotate(${(t - 1) * 12}deg)`,
            filter: "drop-shadow(0 18px 31px #03185c47)",
          }}
        />
        <div
          style={{
            fontSize: end ? 112 : 144,
            lineHeight: 1.17,
            letterSpacing: 4,
            fontWeight: 750,
            opacity: p(f, 4, 14),
            transform: `translateY(${(1 - t) * 60}px)`,
          }}
        >
          {end ? "六线猫，给灵感上弦。" : "六线猫"}
        </div>
        <div
          style={{
            fontSize: end ? 63 : 54,
            letterSpacing: end ? 1 : 12,
            fontWeight: 500,
            opacity: p(f, 12, 24),
            transform: `translateY(${(1 - ease(f, 9, 24)) * 35}px)`,
          }}
        >
          {end ? "www.liuxianmao.com" : "开源吉他谱编辑器"}
        </div>
      </AbsoluteFill>
    </Blue>
  );
}

export function Wipe({ cut }: { cut: number }) {
  const t = useCurrentFrame() - cut;
  if (t < -9 || t > 9) return null;
  const x = t < 0 ? mix(-2370, 0, ease(t, -9, 0)) : mix(0, 2370, ease(t, 0, 9));
  return (
    <div
      style={{
        ...pos(x - 210, 0),
        width: 2340,
        height: 1080,
        transform: "skewX(-19deg)",
        background: "linear-gradient(90deg,#122fbc,#2458eb 65%,#338aff)",
        borderRight: "28px solid #76dfff",
      }}
    />
  );
}
