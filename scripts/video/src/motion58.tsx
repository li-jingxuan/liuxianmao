import type { ReactNode } from "react";
import { AbsoluteFill, Img, useCurrentFrame } from "remotion";
import { blue, ease, img, mix, p, pos } from "./graphics";

export type View = [number, number, number];
type Point = [number, number];
export const frame = (measure: number) => Math.round((measure * 7200) / 58);
export const ink = "#0a2250";
const aqua = "#7feaff";
// 取景从同一时间基准出发，乐句内的半拍、四分之一拍也只取整一次。
export const phase = (f: number, a: number, b: number) =>
  ease(f, frame(a), frame(b));

// 按画面上的距离插值经过的焦点，变焦时保持目标的移动速度连续。
export function move(
  f: number,
  a: number,
  b: number,
  start: View,
  end: View,
  arc = 0,
): View {
  const t = phase(f, a, b),
    u = t * t * (3 - 2 * t),
    progress = (t + u) / 2;
  const w = start[2] * (end[2] / start[2]) ** progress;
  const k =
    start[2] === end[2] ? progress : (w - start[2]) / (end[2] - start[2]);
  return [
    mix(start[0], end[0], k),
    mix(start[1], end[1], k) + arc * w * Math.sin(Math.PI * progress),
    w,
  ];
}
export const project = ([x, y, w]: View, [u, v]: Point): Point => [
  960 + ((u - x) * 1920) / w,
  540 + ((v - y) * 1920) / w,
];

export function Aim({
  view,
  from,
  point,
  when,
  duration = 25,
}: {
  view: View;
  from: Point;
  point: Point;
  when: number;
  duration?: number;
}) {
  const f = useCurrentFrame() - frame(when),
    t = ease(f, -duration, -2);
  const [x, y] = project(view, [
    mix(from[0], point[0], t),
    mix(from[1], point[1], t),
  ]);
  const press = Math.max(0, 1 - Math.abs(f) / 5);
  const r = mix(13, 69, 1 - (1 - p(f, 0, 14)) ** 2);
  return (
    <div
      style={{
        ...pos(x, y - 35 * Math.sin(t * Math.PI)),
        opacity: ease(f, -duration, -duration + 6) * (1 - ease(f, 8, 18)),
      }}
    >
      <div
        style={{
          ...pos(-r, -r),
          width: r * 2,
          height: r * 2,
          borderRadius: "50%",
          background: "#3979ff1e",
          boxShadow: `inset 0 0 0 5px ${blue}`,
          opacity: f < 0 ? 0 : 1 - p(f, 1, 14),
        }}
      />
      <svg
        width="57"
        height="68"
        viewBox="0 0 53 64"
        style={{
          ...pos(-6, -5),
          transformOrigin: "6px 5px",
          transform: `scale(${1 - press * 0.25})`,
          filter: "drop-shadow(1px 4px 5px #03143766)",
        }}
      >
        <path
          d="M6 5L47 38H28L38 56L29 61L19 41L6 55Z"
          fill="#101e36"
          stroke="white"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function Caption58({
  a,
  b,
  children,
  top = 910,
}: {
  a: number;
  b: number;
  children: ReactNode;
  top?: number;
}) {
  const f = useCurrentFrame(),
    enter = ease(f, frame(a), frame(a) + 11),
    exit = ease(f, frame(b) - 9, frame(b));
  if (!enter || exit === 1) return null;
  return (
    <div
      style={{
        ...pos(0, top),
        padding: "0 98px 0 90px",
        height: 106,
        display: "flex",
        alignItems: "center",
        whiteSpace: "nowrap",
        color: "white",
        fontSize: 47,
        fontWeight: 600,
        letterSpacing: 1.4,
        opacity: 1 - exit,
        transform: `translateX(${-51 * exit}px)`,
        clipPath: `polygon(0 0,${enter * 104}% 0,calc(${enter * 104}% - 34px) 100%,0 100%)`,
      }}
    >
      {[aqua, "linear-gradient(105deg,#102c9a,#2265f8)"].map(
        (background, i) => (
          <AbsoluteFill
            key={i}
            style={{
              background,
              clipPath: `polygon(0 0,calc(100% - ${i * 14}px) 0,calc(100% - ${38 + i * 14}px) 100%,0 100%)`,
            }}
          />
        ),
      )}
      <span
        style={{
          position: "relative",
          transform: `translateX(${(enter - 1) * 88}px)`,
        }}
      >
        {children}
      </span>
    </div>
  );
}

// 与蓝色字幕带相同的斜率。前一个画面在整屏遮住后才换源。
export function Sweep({ center }: { center: number }) {
  const t = useCurrentFrame() - center;
  if (Math.abs(t) > 11) return null;
  const x =
    t < 0 ? mix(-2420, 0, ease(t, -11, 0)) : mix(0, 2420, ease(t, 0, 11));
  return (
    <div
      style={{
        ...pos(x - 236, 0),
        width: 2392,
        height: 1080,
        transform: "skewX(-19deg)",
        background:
          "linear-gradient(98deg,#082177,#204af0 60%,#438aff 96%,#6feefa 96%)",
      }}
    >
      {Array.from({ length: 6 }, (_, i) => (
        <div
          key={i}
          style={{
            ...pos(110 + i * 31, 0),
            width: 3,
            height: 1080,
            background: aqua,
            opacity: 0.46 - i * 0.06,
          }}
        />
      ))}
    </div>
  );
}

// 六根弦从标题下经过，两组亮点沿贝塞尔曲线依次移动。
function Strings({ t, end }: { t: number; end: boolean }) {
  const spread = ease(t, 0, 43);
  return (
    <svg width="1920" height="1080" style={pos(0, 0)}>
      <defs>
        <linearGradient id="string" x1="0" x2="1" y1="0" y2="0">
          <stop stopColor="#93f6ff" />
          <stop offset=".48" stopColor="#ceefff" stopOpacity=".38" />
          <stop offset="1" stopColor="#6eeaff" />
        </linearGradient>
      </defs>
      {[-1, 1].map((side) => (
        <g
          key={side}
          transform={side === 1 ? "" : "translate(1920 1080) rotate(180)"}
        >
          {Array.from({ length: 6 }, (_, i) => {
            const wave = 64 * Math.sin(t * 0.04 + i * 0.16),
              y = mix(543 + 10 * i, (end ? 843 : 750) + i * 42, spread);
            const d = `M -110 ${y - 160} C 560 ${y + 420 + wave}, 1240 ${y + 88 - wave - i * 24}, 2020 ${y - 545 + i * 55}`;
            const offset = (t - i * 2) / (end ? 152 : 90);
            return (
              <g key={i}>
                <path
                  d={d}
                  fill="none"
                  stroke="url(#string)"
                  strokeWidth={2 + i * 0.48}
                  opacity={0.24 + i * 0.068}
                />
                <path
                  d={d}
                  pathLength="1"
                  fill="none"
                  stroke={aqua}
                  strokeWidth={4 + i * 0.6}
                  strokeLinecap="round"
                  strokeDasharray=".025 1.35"
                  strokeDashoffset={-offset}
                />
              </g>
            );
          })}
        </g>
      ))}
    </svg>
  );
}

export function Logo58({ end = false }: { end?: boolean }) {
  const f = useCurrentFrame(),
    t = f - frame(end ? 25 : 2),
    reveal = ease(t, 10, 40),
    subtitle = ease(t, 29, 54);
  const scale = 1 + 0.035 * ease(t, 36, end ? 198 : 112);
  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse at 67% 26%,#478ffa 0%,#1d55ef 38%,#0e31ab 72%,#061a63)",
        color: "white",
      }}
    >
      <Strings t={t} end={end} />
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
          transform: `scale(${scale})`,
        }}
      >
        <Img
          src={img("cat")}
          style={{
            width: end ? 212 : 222,
            filter: "drop-shadow(0 18px 34px #03135d55)",
            transform: `translateY(${(1 - reveal) * 129}px) rotate(${(reveal - 1) * 11}deg) scale(${0.5 + 0.5 * ease(t, 0, 23)})`,
            opacity: ease(t, 1, 14),
          }}
        />
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            fontSize: end ? 110 : 150,
            marginTop: 40,
            fontWeight: 750,
            lineHeight: 1.2,
            letterSpacing: 5,
            overflow: "hidden",
          }}
        >
          {Array.from(end ? "六线猫，给灵感上弦。" : "六线猫").map((c, i) => (
            <span
              key={i}
              style={{
                transform: `translateY(${(1 - ease(t, 12 + i * 3, 32 + i * 3)) * 110}%)`,
              }}
            >
              {c}
            </span>
          ))}
        </div>
        <div
          style={{
            opacity: end ? ease(t, 56, 80) : subtitle,
            transform: `translateY(${28 * (1 - (end ? ease(t, 56, 80) : subtitle))}px)`,
            fontSize: end ? 65 : 54,
            fontWeight: 500,
            letterSpacing: end ? 1.3 : 10,
            marginTop: 44,
          }}
        >
          {end ? "www.liuxianmao.com" : "开源吉他谱编辑器"}
        </div>
      </AbsoluteFill>
      {end && (
        <AbsoluteFill
          style={{ background: "#020e31", opacity: phase(f, 26.68, 27) }}
        />
      )}
    </AbsoluteFill>
  );
}
