import { type CSSProperties } from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { ease, mix, pulse } from "./motion";

export const center: CSSProperties = {
  alignItems: "center",
  justifyContent: "center",
  display: "flex",
};
export const blue = "#2857ec";
export const night = "#030407";
export function at(x: number, y: number, w: number, h = w): CSSProperties {
  return {
    position: "absolute",
    left: x - w / 2,
    top: y - h / 2,
    width: w,
    height: h,
  };
}

// 独立绘制乐谱与编辑工具的轮廓，避免不同系统的音乐符号字体影响对齐。
const icons = {
  plus: <path d="M32 9v46M9 32h46" />,
  notes: (
    <>
      <path d="M20 46V16L53 9v30M20 23l33-7" />
      <g fill="currentColor" stroke="none">
        <ellipse cx="13" cy="46" rx="9" ry="7" />
        <ellipse cx="46" cy="39" rx="9" ry="7" />
      </g>
    </>
  ),
  volume: (
    <path d="M8 26h9l13-11v34L17 38H8zM40 23q9 9 0 18M47 15q18 17 0 34" />
  ),
  chord: (
    <>
      <path d="M12 9v46m13-46v46m14-46v46M52 9v46M12 13h40M12 27h40M12 41h40M12 55h40" />
      <g fill="currentColor">
        <circle cx="25" cy="34" r="4" />
        <circle cx="39" cy="20" r="4" />
        <circle cx="12" cy="48" r="4" />
      </g>
    </>
  ),
  play: (
    <path
      fill="currentColor"
      d="M19 10q0-3 3-1l32 21q3 2 0 4L22 55q-3 2-3-1Z"
    />
  ),
  bars: <path d="M7 27v10M17 16v32M27 6v52M37 23v18M47 13v38M57 26v12" />,
  metro: <path d="M15 55h34L37 9H27ZM32 42L52 8M22 42h20M44 16l6 4" />,
  headset: (
    <path d="M8 38v-7a24 24 0 0 1 48 0v7M8 38q0-6 6-6h6v21h-6q-6 0-6-6ZM56 38q0-6-6-6h-6v21h6q6 0 6-6Z" />
  ),
  repeat: (
    <path d="M8 30v-6q0-8 8-8h38L44 6M54 16L44 26M56 34v6q0 8-8 8H10l10 10M10 48l10-10" />
  ),
  export: <path d="M32 8v32M19 28l13 13 13-13M9 40v9q0 6 6 6h34q6 0 6-6v-9" />,
  paper: <path d="M15 6h22l13 13v39H15zM37 6v14h13M23 32h19M23 41h13" />,
  pen: (
    <path d="M9 55l4-16L44 8q3-3 7 1l4 4q4 4 1 7L25 51ZM39 14l11 11M13 39l12 12" />
  ),
  pic: (
    <>
      <rect x="7" y="11" width="50" height="42" rx="6" />
      <circle cx="21" cy="24" r="4" />
      <path d="M13 53l23-22 20 19" />
    </>
  ),
  clock: (
    <>
      <circle cx="32" cy="32" r="24" />
      <path d="M32 16v16l11 7" />
    </>
  ),
  lyrics: (
    <path d="M8 13h48M8 26h32M8 39h24M8 52h16M49 47V26l8 6M48 47a6 5 0 1 0 0 1Z" />
  ),
  sharp: <path d="M25 6l-6 52M45 6l-6 52M10 26l44-9M10 46l44-9" />,
  tab: (
    <>
      <path d="M5 12h54M5 22h24m17 0h13M5 32h54M5 42h9m13 0h32M5 52h54" />
      <g fill="currentColor">
        <circle cx="38" cy="22" r="4" />
        <circle cx="20" cy="42" r="4" />
      </g>
    </>
  ),
};
export type Mark = keyof typeof icons;
export function Icon({
  id,
  size,
  style,
}: {
  id: Mark;
  size: number;
  style?: CSSProperties;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
    >
      {icons[id]}
    </svg>
  );
}

type Shot = { beat?: number };

// 推镜末端，按钮左端和白场圆环共用圆心、半径和描边。
const arcRadius = 630;
const arcX = 1120;
function Orbit({ beat }: { beat: number }) {
  const close = ease(beat, 3.88, 5.42);
  const draw = ease(beat, 3.94, 4.97);
  const release = ease(beat, 6.45, 7.99);
  const radius = mix(arcRadius, 342, close) + 144 * release;
  const width = mix(66.82, 53, close) + 16 * release;
  const mask = `radial-gradient(transparent ${width}%,black ${width + 0.5}%)`;
  const spectrum =
    "conic-gradient(#28e3a7,#26bffb,#4d66fc,#ab46ff,#ff4a81,#ffad24,#f3ed31,#28e3a7)";
  const blueArc = `rgba(56,102,255,${1 - draw})`;
  return (
    <div
      style={{
        ...at(mix(arcX, 960, close), 540, radius * 2),
        borderRadius: "50%",
        background:
          draw === 1
            ? spectrum
            : `linear-gradient(${blueArc},${blueArc}),${spectrum}`,
        maskImage:
          draw === 1
            ? mask
            : `${mask},conic-gradient(from 90deg,transparent ${79 * (1 - draw)}deg,black ${90 * (1 - draw)}deg ${270 + 90 * draw}deg,transparent ${281 + 79 * draw}deg)`,
        maskComposite: draw === 1 ? undefined : "intersect",
        transform:
          close === 1 && !release
            ? undefined
            : `rotate(${(close - 1) * 78 * draw + 85 * release}deg)`,
        opacity: 1 - ease(beat, 7.04, 7.92),
      }}
    />
  );
}

// 以椭圆参数角补偿长按钮上下边缘的扫光速度。
export function NewScore({ beat = 2.5 }: Shot = {}) {
  const enter = ease(beat, 0, 1.15);
  const reveal = ease(beat, 0.06, 1.98);
  const angle = (reveal * 2 - 1) * Math.PI;
  const sweep =
    180 +
    (Math.atan2(91 * Math.sin(angle), 397 * Math.cos(angle)) * 180) / Math.PI;
  const plus = ease(beat, 0.12, 0.94);
  const title = ease(beat, 0.7, 1.55);
  const press = pulse(beat, 2.92, 0.28);
  const glow = pulse(beat, 2.04, 0.41);
  const push = ease(beat, 2.98, 3.88);
  const handoff = ease(beat, 3.71, 3.89);
  const zoom = (0.84 + 0.16 * enter - 0.046 * press) * (arcRadius / 91) ** push;
  const move = (306 * zoom + arcX - 960) * ease(beat, 2.94, 3.8);
  const glyphs = 1 - ease(beat, 3.18, 3.72);
  const light = `conic-gradient(from ${90 - 63 * push}deg,#090d17 0deg,#121528 19deg,#e457ac 66deg,#ff644a 129deg,#ffc734 155deg,#4efdbf 180deg,#2de1ff 195deg,#3866ff 243deg,#539aff 325deg,#090d17 350deg)`;
  return (
    <AbsoluteFill
      style={{
        background: "radial-gradient(ellipse 59% 44% at 50% 50%,#0a1021,#000)",
        ...center,
      }}
    >
      <div
        style={{
          width: 794,
          height: 182,
          position: "relative",
          transform:
            zoom === 1 ? undefined : `translateX(${move}px) scale(${zoom})`,
          opacity: (0.12 + 0.88 * enter) * (1 - handoff),
        }}
      >
        {[96, 42, 14, 2].map((blur, i) => (
          <AbsoluteFill
            key={blur}
            style={{
              background: reveal === 1 ? light : undefined,
              borderRadius: 180,
              filter: `blur(${blur / zoom}px)`,
              opacity:
                [0.51, 0.58, 0.79, 1][i] * (1 + 0.32 * press + 0.19 * glow),
            }}
          >
            {reveal < 1 && (
              <AbsoluteFill
                style={{
                  background: light,
                  borderRadius: "inherit",
                  maskImage: `conic-gradient(from 270deg,black ${sweep}deg, transparent ${sweep + 7}deg)`,
                }}
              />
            )}
          </AbsoluteFill>
        ))}
        <div
          style={{
            position: "absolute",
            inset: 5,
            background: "linear-gradient(103deg,#101120,#030306 78%)",
            boxShadow: "inset 0 0 26px #859aff25",
            borderRadius: 180,
            display: "flex",
            gap: 36,
            alignItems: "center",
            paddingLeft: 58,
            color:
              title * glyphs === 1
                ? "white"
                : `rgba(255,255,255,${title * glyphs})`,
            fontWeight: 500,
            fontSize: 65,
            letterSpacing: 3,
          }}
        >
          <Icon
            id="plus"
            size={74}
            style={
              plus * glyphs === 1 && !press
                ? undefined
                : {
                    color: "white",
                    opacity: plus * glyphs,
                    transform: `rotate(${(plus - 1) * 90}deg) scale(${0.52 + plus * 0.48 - press * 0.18})`,
                  }
            }
          />
          新建曲谱
        </div>
      </div>
      {handoff > 0 && (
        <AbsoluteFill style={{ opacity: handoff }}>
          <Orbit beat={beat} />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
}

function dot(i: number, beat: number) {
  const a = i * 2.4;
  const lag = ((i * 7) % 23) / 23;
  const fly = ease(beat, 4.48 + lag * 0.63, 5.47 + lag * 0.49);
  const drift = ease(beat, 6, 7.79);
  const angle = a + 0.58 * (fly - 1) + (0.22 + lag * 0.35) * drift;
  const r = 388 + ((i * 73) % 106);
  const radius =
    mix(205, r, fly) + Math.sin(Math.PI * fly) * 85 + (52 + 66 * lag) * drift;
  return {
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius,
    w: (14 + ((i * 47) % 67)) * fly,
    background: `linear-gradient(135deg,hsl(${a * 57 + 202} 90% 68%),hsl(${a * 57 + 233} 94% 52%))`,
  };
}

function Brand({ beat }: { beat: number }) {
  const pop = ease(beat, 4.01, 5.24);
  const lift = pulse(beat, 4.96, 0.49);
  const leave = ease(beat, 6.83, 7.96);
  const tuck = pulse(beat, 6.89, 0.6);
  return (
    <>
      <Orbit beat={beat} />
      {Array.from({ length: 23 }, (_, i) => {
        const { x, y, w, background } = dot(i, beat);
        return (
          <div
            key={i}
            style={{
              ...at(960 + x, 540 + y, w),
              borderRadius: "50%",
              background,
              opacity: 1 - ease(beat, 7.46, 8.08),
            }}
          />
        );
      })}
      <Img
        style={{
          position: "relative",
          width: 352,
          filter: "drop-shadow(0 18px 32px #3967cf23)",
          opacity: pop * (1 - leave),
          transform:
            pop === 1 && !lift && !leave && !tuck
              ? undefined
              : `translate(${(1 - pop) * -235}px,${(1 - pop) * 51 - tuck * 12}px) rotate(${(pop - 1) * 19 + leave * 9}deg) scale(${(0.32 + 0.68 * pop + 0.13 * lift + 0.06 * tuck) * (1 - leave * 0.88)})`,
        }}
        src={staticFile("cat.png")}
      />
    </>
  );
}

export function Logo({
  end = false,
  beat = end ? 94 : 6,
}: Shot & { end?: boolean } = {}) {
  if (!end) return <Field beat={beat} />;
  const enter = ease(beat, 89.85, 91.06);
  const lift = pulse(beat, 90.81, 0.45);
  const align = ease(beat, 90.95, 92.14);
  const name = ease(beat, 91.22, 92.42);
  const site = ease(beat, 92.53, 93.95);
  return (
    <AbsoluteFill style={{ ...center, background: "white", color: "#161b28" }}>
      <div
        style={{
          ...center,
          gap: 36,
          transform:
            align === 1 ? undefined : `translateX(${(1 - align) * 207}px)`,
        }}
      >
        <Img
          width={182}
          src={staticFile("cat.png")}
          style={{
            opacity: enter,
            transform:
              align === 1
                ? undefined
                : `translateY(${46 * (1 - enter)}px) rotate(${(enter - 1) * 11}deg) scale(${0.72 + 0.56 * enter + 0.1 * lift - 0.28 * align})`,
          }}
        />
        <div
          style={{
            fontWeight: 650,
            fontSize: 122,
            letterSpacing: 4,
            opacity: name,
            transform:
              name === 1 ? undefined : `translateX(${(name - 1) * 35}px)`,
            clipPath:
              name === 1 ? undefined : `inset(0 ${(1 - name) * 100}% 0 0)`,
          }}
        >
          六线猫
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          bottom: 102,
          fontSize: 35,
          letterSpacing: 1,
          color: "#5a6375",
          opacity: site,
          transform:
            site === 1 ? undefined : `translateY(${(1 - site) * 26}px)`,
        }}
      >
        www.liuxianmao.com
      </div>
    </AbsoluteFill>
  );
}

const tools = Object.keys(icons) as Mark[];
const tiles = Array.from({ length: 77 }, (_, i) => {
  const row = Math.floor(i / 11);
  const col = i % 11;
  const x = (col - 5) * 198;
  const y = (row - 3) * 190;
  const edge = Math.hypot(col - 5, row - 3);
  const hue =
    198 + 32 * row + 30 * col + 28 * Math.sin(col * 0.93 + row * 0.64);
  const bright = hue % 360 > 48 && hue % 360 < 185;
  // 同方向的工具从同一颗彩点分离，内圈先到，外圈沿横向继续展开。
  const angle = Math.atan2(y, x);
  let source = 0;
  let nearest = -Infinity;
  for (let k = 0; k < 23; k++) {
    const p = dot(k, 7.63);
    const score = Math.cos(angle - Math.atan2(p.y, p.x));
    if (score > nearest) {
      source = k;
      nearest = score;
    }
  }
  const start = 7.29 + edge * 0.156 + (i % 4) * 0.049;
  const flip = 11.46 + edge * 0.136 + (i % 3) * 0.048;
  return { x, y, row, edge, hue, bright, source, start, flip };
});

function Tools({ beat }: { beat: number }) {
  return tiles.map(
    ({ x, y, row, edge, hue, bright, source, start, flip }, i) => {
      if (beat <= start || beat >= flip) return null;
      const fly = ease(beat, start, start + 1.29);
      const show = ease(beat, start + 0.27, start + 1.08);
      const settle = pulse(beat, start + 1.01, 0.36);
      const wave = pulse(beat, 10.31 + 0.116 * edge, 0.29);
      const turn = ease(beat, flip - 0.62, flip);
      const size = 1.03 - 0.017 * edge;
      const p = dot(source, beat);
      const arc = Math.sin(Math.PI * fly) * 0.08;
      const tx = fly === 1 ? x : mix(p.x, x, fly) - arc * y;
      const ty = fly === 1 ? y : mix(p.y, y, fly) + arc * x;
      const scale = mix(p.w / 184, size, fly) + 0.06 * settle + 0.035 * wave;
      const radius = i % 7 === 4 || i % 9 === 5 ? 32 : 50;
      const active = fly < 1 || settle || wave || turn;
      return (
        <div
          key={i}
          style={{
            ...at(960 + tx, 540 + ty, 184),
            ...center,
            borderRadius: `${mix(50, radius, show)}%`,
            background: `linear-gradient(142deg,hsl(${hue - 17} 92% ${bright ? 76 : 66}%),hsl(${hue + 14} 98% ${bright ? 49 : 53}%))`,
            color: bright ? "#073a4a" : "white",
            opacity: ease(beat, start, start + 0.35),
            transform: active
              ? `perspective(920px) rotateY(${turn * 90}deg) rotate(${(1 - fly) * (i % 2 ? 17 : -17)}deg) scale(${scale * (1 - 0.23 * turn)})`
              : `scale(${size})`,
          }}
        >
          <Icon
            size={88}
            id={tools[(i * 7 + row) % tools.length]}
            style={
              show === 1 && !wave
                ? undefined
                : {
                    opacity: show,
                    transform: `scale(${0.4 + show * 0.6 + 0.12 * wave})`,
                  }
            }
          />
        </div>
      );
    },
  );
}

// 父层交叉淡化时，两侧共用同一帧几何，避免彩点或文字重影。
function Field({ beat }: { beat: number }) {
  const dusk = ease(beat, 11.03, 12.27);
  const card = ease(beat, 15.32, 16.15);
  return (
    <AbsoluteFill
      style={{
        ...(beat < 8.08 ? center : {}),
        background:
          dusk === 0
            ? "#fff"
            : dusk === 1
              ? night
              : `rgb(${mix(255, 3, dusk)},${mix(255, 4, dusk)},${mix(255, 7, dusk) + Math.sin(Math.PI * dusk) * 38})`,
      }}
    >
      {beat < 8.08 && <Brand beat={beat} />}
      {beat > 7.29 && beat < 12.4 && <Tools beat={beat} />}
      {card > 0 && (
        <AbsoluteFill
          style={{
            background: "linear-gradient(125deg,#dec8fc,#bb9bff 53%,#cab6ff)",
            opacity: card,
          }}
        />
      )}
      {beat >= 11.46 && <Controls beat={beat} />}
    </AbsoluteFill>
  );
}

export function Matrix({ beat = 10 }: Shot = {}) {
  return <Field beat={beat} />;
}

export function Cloud({ beat = 14 }: Shot = {}) {
  return <Field beat={beat} />;
}

function Controls({ beat }: { beat: number }) {
  // 按行错位，中心的和弦控件是下一次推镜的锚点。外围允许自然出框。
  const cloud: [number, number, number, Mark, string?][] = [
    [96, 82, 106, "plus"],
    [390, 96, 128, "lyrics", "歌词"],
    [713, 80, 78, "tab"],
    [1045, 68, 118, "clock", "历史"],
    [1390, 90, 118, "pic"],
    [1714, 92, 146, "metro", "节拍器"],
    [63, 323, 135, "pen", "编辑"],
    [393, 288, 78, "sharp"],
    [620, 296, 132, "headset", "试听"],
    [941, 260, 91, "clock"],
    [1253, 280, 152, "bars"],
    [1540, 289, 86, "notes", "时值"],
    [1860, 304, 122, "repeat"],
    [53, 546, 88, "tab"],
    [326, 553, 165, "play"],
    [607, 532, 90, "plus"],
    [960, 535, 245, "chord"],
    [1320, 528, 135, "tab", "六线谱"],
    [1628, 520, 84, "pen"],
    [1840, 544, 155, "volume"],
    [104, 799, 149, "notes", "简谱"],
    [466, 781, 100, "paper"],
    [702, 802, 82, "pic", "图片"],
    [1000, 826, 108, "metro"],
    [1300, 777, 98, "sharp"],
    [1610, 789, 163, "export", "导出"],
    [1934, 808, 107, "plus"],
    [28, 1027, 110, "pic"],
    [306, 1024, 133, "bars"],
    [651, 1034, 126, "chord", "和弦库"],
    [927, 1011, 76, "play"],
    [1195, 1001, 114, "lyrics"],
    [1508, 1024, 96, "headset", "试听"],
    [1819, 987, 113, "paper"],
  ];
  const focus = ease(beat, 12.56, 14);
  const press = pulse(beat, 14.75, 0.29);
  const push = ease(beat, 14.77, 16.08);
  const morph = ease(beat, 15.23, 16.07);
  return cloud.map(([x, y, h, id, label], i) => {
    const hero = h === 245;
    const w = label ? h * 2.33 : h;
    const col = Math.round((x - 960) / 198) + 5;
    const row = Math.round((y - 540) / 190) + 3;
    const tile = tiles[row * 11 + col];
    if (beat <= tile.flip) return null;
    const turn = ease(beat, tile.flip, tile.flip + 0.6);
    const align = ease(beat, tile.flip, tile.flip + 1.08);
    const back = ease(beat, 14.02 + 0.047 * tile.edge, 15.86);
    const settle = pulse(beat, tile.flip + 0.92, 0.37);
    const retreat = 1 + back * (0.12 + h / 520);
    const tx = hero ? 960 : 960 + mix(tile.x, x - 960, align) * retreat;
    const ty = hero
      ? mix(540, y, align) + 5 * push
      : 540 + mix(tile.y, y - 540, align) * retreat;
    const scale = hero
      ? 0.72 + focus * 0.28 - press * 0.06
      : 1 + (1 - focus) * 0.09 + settle * 0.055 - back * 0.42;
    const radius = i % 4 === 1 ? h * 0.3 : h;
    const open = hero ? morph : 0;
    return (
      <div
        key={i}
        style={{
          ...at(tx, ty, mix(w, 610, open), mix(h, 760, open)),
          ...center,
          gap: h * 0.14,
          fontSize: h * 0.292,
          borderRadius: mix(radius, 98, open),
          background: hero
            ? "linear-gradient(155deg,#2e60ff 30%,#82caff)"
            : label && i % 3
              ? "#171924"
              : i % 2
                ? "#192e6d"
                : "#305be3",
          color: open
            ? `rgb(${mix(255, 41, open)},${mix(255, 17, open)},${mix(255, 85, open)})`
            : hero || label
              ? "white"
              : "#b9d8ff",
          boxShadow: hero
            ? "0 0 120px #2b55ff55, inset 0 -5px 12px #c9e6ffae"
            : "inset 0 1px 2px #ffffff29",
          opacity: hero ? 1 : (0.94 - 0.08 * (i % 4)) * (1 - back),
          transform:
            turn === 1 && scale === 1
              ? undefined
              : `perspective(920px) rotateY(${(turn - 1) * 90}deg) scale(${scale * (0.78 + 0.22 * turn)})`,
          zIndex: hero && push ? 1 : undefined,
        }}
      >
        {open > 0 && (
          <AbsoluteFill
            style={{
              borderRadius: "inherit",
              background: "linear-gradient(160deg,#fff,#f4edff)",
              opacity: open,
            }}
          />
        )}
        <Icon
          id={id}
          size={h * (label ? 0.42 : 0.51)}
          style={
            hero && push
              ? {
                  transform: `translateY(${open * 74}px) scale(${1 + push * 1.96})`,
                  opacity: 1 - ease(beat, 15.72, 16.12),
                }
              : undefined
          }
        />
        {label}
      </div>
    );
  });
}
