import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import type { CSSProperties, ReactNode } from "react";
import score from "./score.json";

// 所有镜头共用同一绝对时间轴。音乐 58 BPM、4/4，不能把四舍五入后的小节长度逐个相加。
export const frame = (n: number) => Math.round((n * 7200) / 58);
export const bars = score.bars;
export const clamp = (v: number) => Math.min(1, Math.max(0, v));
export const lin = (f: number, a: number, b: number) =>
  clamp((f - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const ease = (f: number, a: number, b: number) => smooth(lin(f, a, b));
export const phase = (f: number, a: number, b: number) =>
  ease(f, frame(a), frame(b));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const pos = (left: number, top: number): CSSProperties => ({
  position: "absolute",
  left,
  top,
});
export const blue = "#2256ee",
  ink = "#0a2153";
export const asset = (name: string) => staticFile(`req026/${name}.png`);
export const legacy = (name: string) => staticFile(`${name}.png`);
export const ui = (name: string) => asset("ui/" + name.replace(/\.png$/, ""));
export type Rect = [number, number, number, number];

// 曲面各自绕不同的轴缓慢漂移。右下与左上共用材质，速度、远近和反射颜色不同。
// 跟弹时锁定背景，视觉注意力只随弹奏位置移动。暗场与冰白场共用坐标，以便弦线连续变形。
export function Stage({
  dark = 0,
  clear = 0,
  still = false,
}: {
  dark?: number;
  clear?: number;
  still?: boolean;
}) {
  const f = useCurrentFrame(),
    t = (still ? frame(16) : f) * 0.008;
  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse at 42% 46%, #ffffff 3%,#eaf6ff 47%,#b5d5ff 83%,#8cb4ff)",
      }}
    >
      <AbsoluteFill
        style={{
          opacity: dark,
          background:
            "radial-gradient(ellipse at 68% 42%,#1646c2,#071956 51%,#030824 90%)",
        }}
      />
      <AbsoluteFill style={{ opacity: 1 - clear }}>
        {[1, -1].map((side) => (
          <AbsoluteFill
            key={side}
            style={{
              transform: side === 1 ? "" : "rotate(180deg)",
              opacity: side === 1 ? 1 : 0.55,
            }}
          >
            {[0, 1, 2].map((i) => {
              const s = Math.sin(t * 0.61 + side * 1.42 + i * 0.44),
                c = Math.cos(t * 0.77 + i * 0.74);
              return (
                <Img
                  key={i}
                  src={asset("silk" + i)}
                  style={{
                    ...pos(
                      side === 1 ? 140 + 65 * s + i * 19 : 340 + 60 * c,
                      side === 1 ? 140 + 48 * c : 300 + 50 * s,
                    ),
                    width: 1920,
                    transform: `scale(${1.26 + 0.08 * c}) rotate(${4 * s + 1.3 * i}deg)`,
                    transformOrigin: "72% 77%",
                    opacity: 1 - 0.27 * dark,
                  }}
                />
              );
            })}
          </AbsoluteFill>
        ))}
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at 28% 23%,#ffffff6b,transparent 54%),linear-gradient(125deg,transparent 62%,#c8f7ff37 92%)",
          opacity: 1 - dark,
        }}
      />
    </AbsoluteFill>
  );
}

// 图层统一使用屏幕中心坐标。先把裁片放到自身中心，再在透视空间旋转、推近。
// 外框的反射描边和厚度独立于内容，避免裁边吃掉界面像素或覆盖菜单。
export function Plate({
  x = 960,
  y = 540,
  w,
  h,
  rx = 0,
  ry = 0,
  rz = 0,
  k = 1,
  opacity = 1,
  r = 30,
  plain = false,
  children,
  style,
}: {
  x?: number;
  y?: number;
  w: number;
  h: number;
  rx?: number;
  ry?: number;
  rz?: number;
  k?: number;
  opacity?: number;
  r?: number;
  plain?: boolean;
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        ...pos(x - w / 2, y - h / 2),
        width: w,
        height: h,
        borderRadius: r,
        opacity,
        transform: `perspective(2700px) rotateZ(${rz}deg) rotateY(${ry}deg) rotateX(${rx}deg) scale(${k})`,
        boxShadow: plain
          ? "none"
          : "0 1px 0 2px #ffffffed,0 6px 0 1px #c2d9fa,0 13px 22px #123f8c15,0 36px 72px -14px #0a389d45",
        background: plain ? "transparent" : "white",
        overflow: "hidden",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

// 局部取景统一用 1440 逻辑像素。坐标标记、点击反馈与截图放在同一缩放层，保证变焦后仍然命中。
export function Slice({
  src,
  box: [x, y, w, h],
  width,
  base = 1440,
  children,
}: {
  src: string;
  box: Rect;
  width: number;
  base?: number;
  children?: ReactNode;
}) {
  return (
    <div
      style={{
        position: "relative",
        width,
        height: (h * width) / w,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          ...pos(0, 0),
          width: w,
          height: h,
          transformOrigin: "0 0",
          transform: `scale(${width / w})`,
        }}
      >
        <div style={{ ...pos(-x, -y), width: base }}>
          <Img src={src} style={{ width: base, display: "block" }} />
          {children}
        </div>
      </div>
    </div>
  );
}

// 点击的起点和终点都在源图坐标系，光标尖端是变换原点。弹窗出现后立刻淡去，留给用户阅读。
export function Tap({
  x,
  y,
  at,
  size = 1,
  dx = 32,
  dy = 27,
}: {
  x: number;
  y: number;
  at: number;
  size?: number;
  dx?: number;
  dy?: number;
}) {
  const t = useCurrentFrame() - frame(at),
    a = 1 - ease(t, -33, -2),
    hit = 1 - clamp(Math.abs(t) / 6);
  if (t < -34 || t > 20) return null;
  return (
    <div
      style={{
        ...pos(x + a * dx, y + a * dy - Math.sin(a * Math.PI) * 9),
        opacity: ease(t, -34, -24) * (1 - ease(t, 7, 19)),
        transform: `scale(${size})`,
      }}
    >
      {t >= 0 && (
        <div
          style={{
            ...pos(-24, -24),
            width: 48,
            height: 48,
            borderRadius: "50%",
            border: `2px solid ${blue}`,
            background: "#3979ff25",
            transform: `scale(${0.19 + ease(t, 0, 19)})`,
            opacity: 1 - lin(t, 0, 17),
          }}
        />
      )}
      <svg
        width="31"
        height="39"
        viewBox="0 0 31 39"
        style={{
          ...pos(-3, -3),
          transformOrigin: "3px 3px",
          transform: `scale(${1 - hit * 0.27})`,
          filter: "drop-shadow(1px 2px 2px #001d6080)",
        }}
      >
        <path
          d="M3 3L28 24L17 24L23 35L17 38L11 26L3 34Z"
          fill="#102148"
          stroke="white"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

// 标题只在转换叙事重心时使用。逐字上移和收束均锁定到时间轴，不使用定时器或 CSS 过渡。
export function Words({
  text,
  x = 960,
  y,
  size = 86,
  at,
  out,
  color = ink,
  tracking = 2,
}: {
  text: string;
  x?: number;
  y: number;
  size?: number;
  at: number;
  out?: number;
  color?: string;
  tracking?: number;
}) {
  const f = useCurrentFrame(),
    t = f - frame(at),
    end = out == null ? 0 : ease(f, frame(out) - 21, frame(out));
  return (
    <div
      style={{
        ...pos(x, y),
        display: "flex",
        whiteSpace: "pre",
        transform: `translate(-50%, -50%) translateY(${-30 * end}px)`,
        opacity: 1 - end,
        fontSize: size,
        fontWeight: 650,
        color,
        letterSpacing: tracking,
        lineHeight: 1.33,
      }}
    >
      {Array.from(text).map((s, i) => {
        const a = ease(t, i * 2, i * 2 + 23);
        return (
          <span
            key={i}
            style={{ opacity: a, transform: `translateY(${(1 - a) * 42}px)` }}
          >
            {s}
          </span>
        );
      })}
    </div>
  );
}
