import { AbsoluteFill, Img, useCurrentFrame } from "remotion";
import type { ReactNode } from "react";
import layout from "./layout.json";
import {
  Plate,
  Slice,
  Stage,
  Tap,
  Words,
  bars,
  blue,
  clamp,
  ease,
  frame,
  ink,
  mix,
  phase,
  pos,
  ui,
} from "./stage";

// 场景坐标始终与编辑器视口相同。微距时仅将第一行换成同源高分辨率切片，保留半像素落点。
function Desk({
  cx,
  cy,
  scale,
  rx = 0,
  ry = 0,
  rz = 0,
  x = 960,
  y = 540,
  children,
  source = "workspace",
  detail = true,
}: {
  cx: number;
  cy: number;
  scale: number;
  rx?: number;
  ry?: number;
  rz?: number;
  x?: number;
  y?: number;
  children?: ReactNode;
  source?: string;
  detail?: boolean;
}) {
  // 透视层在 Chromium 中会先光栅化。提高局部采样密度，保留高倍原图的字形和符杠。
  const d = detail ? 4 : 2;
  return (
    <div
      style={{
        ...pos(x, y),
        transform: `perspective(2750px) rotateZ(${rz}deg) rotateY(${ry}deg) rotateX(${rx}deg) scale(${scale / d})`,
      }}
    >
      <div
        style={{
          ...pos(-cx, -cy),
          zoom: d,
          width: 1440,
          height: 900,
          borderRadius: 19,
          overflow: "hidden",
          background: "white",
          boxShadow:
            "0 0 0 3px #ffffffed,0 7px 0 2px #bdd1ee,0 49px 94px -13px #022b8b55",
        }}
      >
        <Img src={ui(source)} style={{ width: 1440 }} />
        {detail && (
          <Img src={ui("close1")} style={{ ...pos(115, 260), width: 900 }} />
        )}
        {children}
      </div>
    </div>
  );
}

// 第三小节的实际拍点决定谱面各列露出的顺序。空白区画与实机同心的六条线，最后一列完成后移走遮罩。
// 第一帧间距 7.9102 × 12，和上一镜头拉直后的六弦严格相接。
export function Unfold() {
  const f = useCurrentFrame(),
    bar = layout[3],
    beats = bars[2].beats;
  const a = phase(f, 2, 3.12),
    b = phase(f, 3.06, 3.79),
    c = phase(f, 3.84, 4.34);
  const scale =
    12 * Math.pow(3.84 / 12, a) * Math.pow(1 / 3.84, b) * Math.pow(5.35, c);
  const cx = mix(mix(mix(586, 581, a), 718, b), 915, c),
    cy = mix(mix(mix(359.6095, 353, a), 449, b), 357, c);
  const end = bar.right,
    split = bar.xs.map((x, i) =>
      i === 0 ? bar.left : (x + bar.xs[i - 1]) / 2,
    );
  const idx = beats.findLastIndex((p) => p.frame <= f);
  const start = idx < beats.length - 1 ? split[idx + 1] : end;
  const note = bar.xs[idx];
  return (
    <>
      <Stage />
      <Desk
        cx={cx}
        cy={cy}
        scale={scale}
        rx={a * 8 - b * 6 - c * 2}
        ry={-a * 8 + b * 11 - c * 3}
        rz={a * -2 + b * 1.5 + c * 0.5}
      >
        {f < frame(3) && (
          <>
            {start < end && (
              <div
                style={{
                  ...pos(start, 329),
                  width: end - start,
                  height: 84,
                  background: "white",
                }}
              >
                {bar.ys.map((y) => (
                  <div
                    key={y}
                    style={{
                      ...pos(0, y - 329 - 0.43),
                      height: 0.86,
                      width: "100%",
                      background: "#16191d",
                    }}
                  />
                ))}
              </div>
            )}
            <div
              style={{
                ...pos(note - 5, 331),
                height: 78,
                width: 10,
                borderRadius: 3,
                background: "#2261fd26",
                opacity: 1 - phase(f, 2.86, 3),
              }}
            />
          </>
        )}
      </Desk>
    </>
  );
}

// 按键帽使用独立实体边、压下行程与投影。键入内容是第 5 小节原有的 X、品位和空弦，
// 缺失时只遮挡单个品位并补回弦线，完整保留节奏符杠、和弦图和第 1 小节的原始版本。
const keys = [
  ["X", 3, 2],
  ["1", 4, 1],
  ["X", 5, 2],
  ["X", 6, 3],
  ["0", 7, 1],
] as const;
function Keycaps() {
  const f = useCurrentFrame();
  return (
    <>
      {keys.map(([text], i) => {
        const t = f - frame(4.59 + i * 0.25),
          p = ease(t, -42, -18) * (1 - ease(t, 45, 74)),
          press = 1 - clamp(Math.abs(t) / 7);
        return (
          <Plate
            key={i}
            x={960 + (i - 2) * 160}
            y={848 + 80 * (1 - p) + press * 14}
            rx={18}
            ry={3 * (2 - i)}
            k={0.9 + p * 0.1}
            opacity={p}
            w={132}
            h={123}
            r={26}
            style={{
              background:
                press > 0.55 ? blue : "linear-gradient(135deg,#fff,#e1eeff)",
              boxShadow: `inset 0 0 0 3px #ffffffad, 0 ${18 - press * 13}px 0 #99bbea,0 ${33 - press * 14}px 35px #0a3a9842`,
              display: "grid",
              placeItems: "center",
              fontWeight: 600,
              fontSize: 68,
              color: press > 0.55 ? "white" : ink,
            }}
          >
            {text}
          </Plate>
        );
      })}
    </>
  );
}

export function Write() {
  const f = useCurrentFrame(),
    bar = layout[5],
    b = phase(f, 4.34, 4.61),
    z = phase(f, 5.78, 6.36);
  const i = keys.findLastIndex((_, i) => frame(4.59 + i * 0.25) <= f + 11);
  const current = keys[Math.max(0, i)],
    x = bar.xs[current[1]],
    y = bar.ys[current[2]];
  const select = phase(f, 4.36, 4.5) * (1 - phase(f, 5.85, 6.2));
  // 第五小节从总览沿用同一个推镜头，进入宏观特写后才显示键帽，避免切换倍率时跳帧。
  if (f < frame(4.34)) return <Unfold />;
  return (
    <>
      <Stage />
      <Desk
        cx={915 + 2 * z}
        cy={357 + 8 * b - 25 * z}
        x={960 - 374 * z}
        y={540 - 52 * b + 114 * z}
        scale={5.35 + 0.46 * b - 1.36 * z}
        rx={b * 6 - 6 * z}
        ry={b * 7 - 13 * z}
        rz={-b * 2 + z * 2}
      >
        <div
          style={{
            ...pos(1030, 0),
            width: 411,
            height: 900,
            background: "#f3f6fb",
            opacity: z,
          }}
        />
        <div
          style={{
            ...pos(798, 236),
            width: 220,
            height: 95,
            background: "white",
            opacity: phase(f, 4.34, 4.5) * (1 - z),
          }}
        />
        <div
          style={{
            ...pos(784, 411),
            width: 230,
            height: 75,
            background: "white",
            opacity: phase(f, 4.34, 4.5) * (1 - z),
          }}
        />
        {z > 0 && (
          <div
            style={{
              ...pos(927.2, 330),
              width: 11.2,
              height: 78,
              borderRadius: 1.5,
              background: "#2b75ff24",
              boxShadow: `0 0 0 .45px ${blue}`,
              opacity: z,
            }}
          />
        )}
        {keys.map(([, k, s], i) => {
          const entered = frame(4.59 + i * 0.25) <= f;
          return entered ? null : (
            <div
              key={i}
              style={{
                ...pos(bar.xs[k] - 4.05, bar.ys[s] - 3.86),
                width: 8.1,
                height: 7.7,
                background: "white",
              }}
            >
              <div
                style={{
                  ...pos(0, 3.43),
                  width: 8.1,
                  height: 0.86,
                  background: "#181b1e",
                }}
              />
            </div>
          );
        })}
        <div
          style={{
            ...pos(x - 5.2, y - 5.4),
            width: 10.4,
            height: 10.8,
            background: "#1e62f82a",
            boxShadow: `0 0 0 .63px ${blue}`,
            borderRadius: 1,
            opacity: select,
          }}
        />
        <Tap x={bar.xs[3]} y={bar.ys[2]} at={4.5} size={0.33} />
      </Desk>
      <Keycaps />
      <Words text="快捷输入" size={70} y={147} at={4.47} out={5.84} />
      {z > 0 && <Rhythm open={z} />}
    </>
  );
}

// 右侧节奏模板从原有侧栏位置抽出。点击四分音符只改变面板的选中态，不向原谱添加额外拍点。
function Rhythm({ open }: { open: number }) {
  const f = useCurrentFrame(),
    a = phase(f, 6.38, 7.35),
    b = phase(f, 7.64, 8);
  const source = f < frame(6.94) ? "rhythm" : "quarter";
  return (
    <>
      <Plate
        x={1450 + 870 * (1 - open) - 130 * a + 900 * b}
        y={535 + 25 * a}
        w={676}
        h={868}
        k={0.94 + 0.07 * a}
        rx={4 - a * 4}
        ry={-19 + 15 * a}
        rz={2 - a * 2}
        opacity={1 - b}
      >
        <Slice src={ui(source)} box={[1098, 143, 332, 426.31]} width={676}>
          <Tap x={1185} y={351} at={6.94} size={0.83} />
        </Slice>
      </Plate>
      <Words text="选择节奏型" x={533} y={102} size={65} at={6.4} out={7.82} />
    </>
  );
}

// 用原谱中的 C 开放指型做和弦库的空间展开。图中的线、弦位、指序由数据生成，
// 从 6 弦到 1 弦依次为 x 3 2 0 1 0；按点按指序落下，不能把指序误作实际品位。
function Diagram({ progress }: { progress: number }) {
  const f = useCurrentFrame(),
    turn = phase(f, 10.5, 11.85);
  return (
    <Plate
      x={1430 + 200 * (1 - progress)}
      y={555 + 33 * Math.cos(turn * Math.PI)}
      w={566}
      h={678}
      rx={13 - 10 * turn}
      ry={-28 + 24 * turn}
      rz={5 - 6 * turn}
      opacity={progress}
      k={0.6 + 0.4 * progress}
      r={58}
      style={{
        background: "linear-gradient(138deg,#ffffff,#f3faff 47%,#d1e6ff 100%)",
        boxShadow: "0 0 0 3px white,0 12px 0 #adbfee,0 48px 70px #051d7652",
      }}
    >
      <div
        style={{
          ...pos(0, 46),
          width: "100%",
          fontSize: 93,
          fontWeight: 650,
          color: ink,
          textAlign: "center",
        }}
      >
        C
      </div>
      <svg width={566} height={490} style={pos(0, 156)}>
        {[0, 1, 2, 3, 4].map((n) => (
          <path
            key={n}
            d={`M83 ${82 + n * 83}h400`}
            stroke={ink}
            strokeWidth={n ? 4 : 14}
          />
        ))}
        {["×", "", "", "○", "", "○"].map((mute, i) => (
          <g key={i} transform={`translate(${83 + i * 80} 82)`}>
            <text y={-30} textAnchor="middle" fontSize={45} fill={ink}>
              {mute}
            </text>
            <path d="M0 0v332" stroke="#859fcb" strokeWidth={10 - i} />
            <path d="M-1 0v332" stroke="#e6f2ff" strokeWidth={4 - i * 0.45} />
          </g>
        ))}
      </svg>
      {[4, 2, 1].map((col, i) => {
        const p = phase(f, 10.63 + i * 0.22, 10.88 + i * 0.22);
        return (
          <div
            key={i}
            style={{
              ...pos(83 + 80 * col - 32, 248 + 83 * i - 110 * (1 - p)),
              width: 64,
              height: 64,
              borderRadius: "50%",
              opacity: p,
              background:
                "radial-gradient(circle at 39% 22%,#5a9fff,#2058f1 53%,#092795)",
              color: "white",
              fontSize: 41,
              fontWeight: 600,
              textAlign: "center",
              lineHeight: "64px",
              boxShadow: "0 5px 0 #1637a8,0 11px 17px #051e754b",
            }}
          >
            {i + 1}
          </div>
        );
      })}
    </Plate>
  );
}

export function Chords() {
  const f = useCurrentFrame(),
    click = 8.52,
    library = 9.34;
  if (f < frame(library)) {
    const a = phase(f, 8, click),
      b = phase(f, click, 8.99);
    return (
      <>
        <Stage />
        <Desk
          source={f < frame(click) ? "workspace" : "chords"}
          detail={f < frame(click)}
          cx={426 - 51 * a}
          cy={354 - 27 * a + 163 * b}
          scale={2.47 + 2.37 * a - 2.8 * b}
          rx={5 - b * 5}
          ry={-12 + a * 12}
        >
          <Tap x={375} y={313} at={click} size={0.46} />
          <Tap x={508} y={475} at={library} size={1} />
        </Desk>
      </>
    );
  }
  const a = phase(f, library, 9.76),
    fan = phase(f, 10.11, 10.69),
    exit = phase(f, 11.68, 12);
  return (
    <>
      <Stage dark={0.67 * fan} />
      <Plate
        x={960 - 354 * fan - 1000 * exit}
        y={540 + 60 * (1 - a)}
        w={1300}
        h={933}
        rx={17 * (1 - a) + 4 * fan}
        ry={-14 * (1 - a) + 19 * fan}
        rz={-3 * fan}
        k={0.72 + 0.27 * a - 0.24 * fan}
        opacity={1 - exit}
        r={21}
      >
        <Slice src={ui("library")} box={[181, 63, 1078, 773.66]} width={1300}>
          <Tap x={1098} y={649} size={1.35} at={10.14} dx={-227} dy={-231} />
        </Slice>
      </Plate>
      {fan > 0 && (
        <div
          style={{
            opacity: 1 - exit,
            transform: `translateX(${exit * 880}px)`,
          }}
        >
          <Diagram progress={fan} />
        </div>
      )}
      <Words
        at={10.56}
        out={11.83}
        text="和弦库里的指法"
        x={570}
        y={104}
        size={61}
        color="white"
      />
    </>
  );
}
