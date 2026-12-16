import { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, Img, useCurrentFrame } from "remotion";
import {
  Stage,
  Words,
  bars,
  clamp,
  ease,
  frame,
  legacy,
  lin,
  mix,
  phase,
  pos,
} from "./stage";

// 取自 ideal-score.lxm.json 的前两个小节。每个事件记录同时触发的所有弦，空弦和 x 保持原位。
const attacks = [
  [[2, 6], [4], [3], [3], [2], [3], [4], [2], [3], [3]],
  [[3, 5], [4], [3], [3], [2], [3], [4], [1], [4], [4], [3]],
];
const hits = attacks.flatMap((measure, i) =>
  measure.map((strings, j) => ({ strings, at: bars[i].beats[j].frame })),
);

// 以投影方式表现缠弦的圆柱截面。路径在每帧根据拨弦时刻重新求值，支持并发乱序渲染和跳帧预览。
// 高频基音在 30 帧下会产生混叠，这里只表现经慢动作处理的包络和二次谐波，音频速度完全不变。
function drawStrings(ctx: CanvasRenderingContext2D, f: number, end: boolean) {
  const t = end ? f - frame(24) : f;
  const flatten = ease(t, 83, 239),
    pull = ease(t, 5, 168),
    light = ease(t, 110, 223),
    collapse = ease(t, 9, 104);
  ctx.clearRect(0, 0, 1920, 1080);
  ctx.save();
  ctx.translate(960, 540);
  ctx.rotate(
    end ? mix(-0.26, -0.122, collapse) : mix(-0.46, 0.15, pull) * (1 - flatten),
  );
  const spacing = end
    ? mix(123, 9.8, collapse)
    : mix(mix(294, 122, pull), 7.9102 * 12, flatten);
  const focus = mix(3.95, 1.4, pull);
  for (let i = 0; i < 6; i++) {
    const hit = hits.findLast((h) => h.at <= f && h.strings.includes(i + 1)),
      age = hit ? f - hit.at : 99;
    const ring = end ? 1 - collapse : Math.exp(-age / 13) * (1 - flatten),
      amp = ring * (end ? 50 : spacing * 0.144);
    const level = (i - 2.5) * spacing - (end ? 0 : 362 * (1 - pull));
    const radius = end
      ? mix(13 + i, 1.7, collapse)
      : mix((11 + 5.7 * i) * (1 - 0.57 * pull), 5.3, flatten);
    const gap = end ? 0 : Math.abs(focus - i) * (1 - flatten);
    const perspective = end ? 0 : mix(0.46, -0.17, pull) * (1 - flatten);
    const extent = end ? mix(1530, 53, collapse) : 1520;
    const point = (x: number) => {
      const u = x / 1520,
        scale = 1 - perspective * u;
      const deflection = end
        ? amp * Math.sin(t * 0.059 + u * 4 + i * 0.36)
        : amp *
          (Math.cos(age * 0.77 + i * 0.6) * Math.cos(u * 1.56) +
            0.42 * Math.sin(u * 4.2 - age * 0.96));
      return [(level + deflection) * scale, radius * scale];
    };
    // 通过多个不同法线的高光条带勾勒金属的暗面、反光面和蓝色环境倒影。
    const steel = [
      "#518bf2",
      "#e8fcff",
      "#6296dc",
      "#254776",
      "#092151",
      "#1d4f96",
      "#92d1fc",
      "#f6feff",
      "#e9fdff",
      "#6baff8",
      "#2a5cad",
      "#19386e",
      "#6394cd",
    ];
    const stops = [
      -1, -0.93, -0.82, -0.72, -0.58, -0.34, -0.12, -0.01, 0.13, 0.22, 0.54,
      0.85, 1,
    ];
    const ribbon = (a: number, b: number, color: string | CanvasGradient) => {
      ctx.beginPath();
      for (let k = 0; k <= 100; k++) {
        const x = extent * (k / 50 - 1),
          [y, r] = point(x);
        ctx.lineTo(x, y + r * a);
      }
      for (let k = 100; k >= 0; k--) {
        const x = extent * (k / 50 - 1),
          [y, r] = point(x);
        ctx.lineTo(x, y + r * b);
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };
    ctx.save();
    // 远离焦平面的弦降低对比度并加宽光晕。在弦变成谱线的最后阶段停止景深处理。
    ctx.globalAlpha = 1 - Math.min(0.53, gap * 0.138);
    if (gap > 0.5) {
      ctx.filter = `blur(${Math.min(18, gap * gap * 2)}px)`;
      ribbon(-1.25, 1.25, "#65afff7f");
      ctx.filter = "none";
    }
    if (!end && flatten < 0.995) {
      ribbon(-1, 1, "#6fa5dc");
      for (let j = 0; j < stops.length - 1; j++)
        ribbon(stops[j] - 0.012, stops[j + 1] + 0.012, steel[j]);
      // 低音弦外层包丝沿透视方向变细，金属线圈的弧线、暗缝和高光对应同一根绕丝。
      if (i > 2 && radius > 7) {
        for (let x = -extent; x < extent;) {
          const [y, r] = point(x),
            step = Math.max(3, r * 0.32);
          ctx.beginPath();
          ctx.moveTo(x, y - r);
          ctx.bezierCurveTo(
            x - step * 0.47,
            y - r * 0.57,
            x + step * 0.77,
            y + r * 0.56,
            x + step * 0.4,
            y + r,
          );
          ctx.strokeStyle = "#021442af";
          ctx.lineWidth = step * 0.48;
          ctx.stroke();
          ctx.translate(step * 0.28, 0);
          ctx.strokeStyle = "#ebfbff96";
          ctx.lineWidth = step * 0.19;
          ctx.stroke();
          ctx.translate(-step * 0.28, 0);
          x += step;
        }
      }
      const hot = -1020 + ((t * 13 + i * 228) % 2130),
        shimmer = ctx.createLinearGradient(hot - 780, 0, hot + 780, 0);
      ["#021134ba", "#85d7ff11", "#fffdebcc", "#92dfff19", "#001c4d99"].forEach(
        (c, j) => shimmer.addColorStop(j * 0.25, c),
      );
      ribbon(-1, 1, shimmer);
      if (gap > 0.66)
        ribbon(-1, 1, `rgba(25,61,144,${clamp((gap - 0.66) * 0.32)})`);
    }
    if (end) {
      ribbon(-1, 1, "#3167ee");
      ribbon(-0.91, -0.58, "#b0e9ff");
    } else if (light > 0) {
      ctx.globalAlpha = light;
      ribbon(-1, 1, "#141922");
    }
    if (ring > 0.04 && !end) {
      const x = age * 48 - 545,
        [y] = point(x),
        g = ctx.createRadialGradient(x, y, 1, x, y, 175);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.12, "#a3efffd4");
      g.addColorStop(0.5, "#3ec2ff55");
      g.addColorStop(1, "#3399ff00");
      ctx.globalAlpha = ring;
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = g;
      ctx.fillRect(x - 176, y - 176, 352, 352);
    }
    ctx.restore();
  }
  ctx.restore();
}

function Strings({ end = false }: { end?: boolean }) {
  const f = useCurrentFrame(),
    ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (ctx) drawStrings(ctx, f, end);
  }, [f, end]);
  return <canvas ref={ref} width={1920} height={1080} style={pos(0, 0)} />;
}

export function Prelude() {
  const f = useCurrentFrame(),
    dawn = phase(f, 0.62, 1.62);
  return (
    <>
      <Stage dark={1 - dawn} clear={0.37 + 0.63 * dawn} />
      <AbsoluteFill
        style={{ background: "#fff", opacity: phase(f, 1.42, 1.98) }}
      />
      <AbsoluteFill style={{ opacity: 1 - dawn }}>
        {Array.from({ length: 36 }, (_, i) => {
          const size = 4 + Math.pow(Math.cos(i * 177), 10) * 42;
          return (
            <div
              key={i}
              style={{
                ...pos(
                  (i * 1487 + f * (1.75 + Math.cos(i))) % 1920,
                  (i * 673 + Math.sin(f * 0.012 + i) * 65 + 1080) % 1080,
                ),
                width: size,
                height: size,
                borderRadius: "50%",
                opacity: 0.14 + 0.1 * Math.sin(i + f * 0.061),
                background:
                  "radial-gradient(circle,#d8f6ff,#88d7ff77 55%,transparent 71%)",
              }}
            />
          );
        })}
      </AbsoluteFill>
      <Strings />
      <AbsoluteFill
        style={{
          opacity: 1 - dawn,
          background:
            "radial-gradient(ellipse at 49% 44%,transparent 17%,#02103333 68%,#010217a6)",
        }}
      />
    </>
  );
}

export function Signature() {
  const f = useCurrentFrame(),
    t = f - frame(24),
    appear = ease(t, 76, 116),
    rise = ease(t, 89, 142),
    url = ease(t, 148, 174);
  // 标志内六条斜线是琴弦的终点，收拢期间先保持相同的倾角和间距，再让整个猫标抬升。
  return (
    <>
      <Stage clear={0.51} />
      <div style={{ ...pos(0, -rise * 134), opacity: 1 - ease(t, 84, 104) }}>
        <Strings end />
      </div>
      <PlateLogo appear={appear} rise={rise} />
      <Words
        at={25}
        text="六线猫，给灵感上弦。"
        size={94}
        y={658}
        tracking={1}
      />
      <div
        style={{
          ...pos(0, 767 + (1 - url) * 20),
          width: 1920,
          textAlign: "center",
          opacity: url,
          fontSize: 50,
          fontWeight: 500,
          color: "#204fc6",
          letterSpacing: 1.1,
        }}
      >
        www.liuxianmao.com
      </div>
    </>
  );
}
function PlateLogo({ appear, rise }: { appear: number; rise: number }) {
  return (
    <div
      style={{
        ...pos(826, 359 - 117 * rise),
        opacity: appear,
        transform: `perspective(1700px) rotateY(${(appear - 1) * 59}deg) rotateX(${(1 - appear) * 26}deg) scale(${0.88 + 0.12 * appear})`,
        width: 268,
        height: 268,
        borderRadius: 61,
        background: "#ecf4ff",
        boxShadow:
          "0 0 0 3px #fff,0 8px 0 1px #bdd5fa,0 25px 48px -10px #2755b84a",
      }}
    >
      <Img src={legacy("cat")} style={{ width: 268 }} />
    </div>
  );
}
