import { AbsoluteFill, Img, staticFile } from "remotion";
import { at, blue, center, Icon } from "./Marks";
import { ease, mix, pulse } from "./motion";

type ShotProps = { beat?: number };
const filesBackground =
  "radial-gradient(ellipse at 50% 66%,#9ebfff 5%,#5b83ff 50%,#2a57ee 95%)";

// 指针的坐标取箭头尖端，按下时尖端仍落在同一个像素上。
function Pointer({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <svg
      width="120"
      height="133"
      viewBox="0 0 120 133"
      style={{
        ...at(x + 51, y + 56.5, 120, 133),
        filter: "drop-shadow(1px 6px 6px #13294f4a)",
        transformOrigin: scale === 1 ? undefined : "9px 10px",
        transform: scale === 1 ? undefined : `scale(${scale})`,
      }}
    >
      <path
        d="M9 10L101 73L61 76L80 114L56 126L38 85L9 111Z"
        fill="#14213a"
        stroke="white"
        strokeWidth="7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// 两个镜头共用一个按钮，交叠期间保持位置、箭头方向和按压行程一致。
function ExportButton({ beat }: { beat: number }) {
  const open = ease(beat, 72.54, 73.08);
  const enter = ease(beat, 71.35, 71.74);
  const leave = ease(beat, 79.08, 79.74);
  const scale =
    1 - 0.18 * (1 - enter) - 0.07 * pulse(beat, 72.56, 0.23) - 0.16 * leave;
  return (
    <div
      style={{
        ...at(1256, 245, 264, 128),
        background: blue,
        ...center,
        fontSize: 58,
        fontWeight: 550,
        gap: 18,
        borderRadius: 25,
        color: "#fff",
        boxShadow: "0 9px 22px #3366ff3d",
        opacity: enter - leave === 1 ? undefined : enter - leave,
        transform:
          scale === 1
            ? undefined
            : `translateY(${-34 * leave}px) scale(${scale})`,
      }}
    >
      导出
      <svg
        width="46"
        height="34"
        style={{
          transform: open === 1 ? undefined : `rotate(${180 * (1 - open)}deg)`,
        }}
      >
        <path
          d="M6 27l17-18 17 18"
          stroke="white"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </svg>
    </div>
  );
}

function approachButton(beat: number) {
  const glide = ease(beat, 71.6, 72.56);
  return {
    x: mix(1335, 1295, glide),
    y: mix(315, 262, glide),
    scale: mix(0.8, 0.94, glide) - 0.13 * pulse(beat, 72.56, 0.23),
  };
}

// 保留真实工作区的 16:10 比例。白场阶段用浅蓝倒影衔接试听段的薄荷色。
export function Editor({ beat = 68 }: ShotProps = {}) {
  // 基准图内容宽 1402（两侧各有 3px 描边），下列坐标均相对画面中心。
  const pull = ease(beat, 63.78, 68);
  // 尽早离开高倍率的局部截图，保留全貌的阅读时间。
  const close = (1 - pull) / (1 + 2 * pull);
  const focus = ease(beat, 68, 69.5);
  const pan = ease(beat, 70, 71.6);
  const travel = ease(beat, 70.1, 71.6);
  const tracking = ease(beat, 69, 70.1);
  const zoom =
    1 +
    7.5 * close +
    focus * (2.15 + 0.18 * tracking) +
    0.17 * pan -
    1.08 * 4 * pan * (1 - pan);
  const dx = mix(focus * (31 - 54 * tracking), -650, travel);
  const dy = mix(93 * focus, 416, pan);
  const cameraX = zoom * dx + 296 * travel - 542 * 8.5 * close;
  const cameraY = zoom * dy - 295 * pan + 372 * 8.5 * close;
  const listen = 1 - ease(beat, 64.23, 65.05);

  // G 和弦下的三个实际弦位。选框沿谱线移动，点击反馈和镜头使用同一坐标变换。
  const second = ease(beat, 69.09, 69.44);
  const third = ease(beat, 69.6, 69.94);
  const noteX = 960 + cameraX + zoom * (-24.3 + 10.55 * second + 31.6 * third);
  const noteY = 540 + cameraY + zoom * (-98.5 + 7.7 * second);
  const select = ease(beat, 68.87, 69.04) - ease(beat, 70.24, 70.66);
  const tap =
    pulse(beat, 69, 0.18) + pulse(beat, 69.5, 0.18) + pulse(beat, 70, 0.18);
  const cursor = approachButton(beat);
  const arrive = ease(beat, 68.3, 69);
  const depart = ease(beat, 70.06, 71.6);
  return (
    <AbsoluteFill
      style={{
        ...center,
        background:
          "radial-gradient(ellipse at 15% 100%,#9ba9ff,transparent 65%),radial-gradient(ellipse at 100% 100%,#8deedf,#fafcff 72%)",
      }}
    >
      <Img
        src={staticFile("req027/editor.webp")}
        style={{
          width: 1408,
          borderRadius: 28,
          border: "3px solid white",
          boxShadow: "0 46px 84px -28px #1739766b,0 3px 12px #12386712",
          transform:
            beat === 68
              ? undefined
              : `translate(${cameraX}px,${cameraY}px) scale(${zoom})`,
        }}
      />
      {listen > 0 && (
        <div
          style={{
            ...at(
              960 + cameraX + 542 * zoom,
              540 + cameraY - 372 * zoom,
              572,
              212,
            ),
            ...center,
            opacity: listen,
            transform: `scale(${zoom / 8.5})`,
            background: "linear-gradient(165deg,#51f3bf,#06dcca 64%,#07c7f2)",
            borderRadius: 125,
            color: "#002920",
            boxShadow:
              "0 0 118px #0efad76b,inset 0 -6px 20px #9afffa96,inset 0 4px 9px #d5fff3",
            fontSize: 79,
            fontWeight: 600,
            gap: 30,
            letterSpacing: 7,
          }}
        >
          <Icon id="headset" size={97} />
          试听
        </div>
      )}
      {select > 0 && (
        <div
          style={{
            ...at(noteX, noteY, 23, 15),
            opacity: select,
            transform: `scale(${zoom * (1 + 0.12 * tap)})`,
            background: "#307fff24",
            border: `1.4px solid ${blue}`,
            borderRadius: 2,
            boxShadow: `0 0 0 ${4 * tap}px #367bff26`,
          }}
        />
      )}
      {beat > 71.35 && <ExportButton beat={beat} />}
      {arrive > 0 && (
        <Pointer
          x={mix(
            Math.max(950, noteX + 8) + 225 * (1 - arrive),
            cursor.x,
            depart,
          )}
          y={
            mix(
              Math.min(558, noteY + 7) + 143 * (1 - arrive),
              cursor.y,
              depart,
            ) -
            230 * depart * (1 - depart)
          }
          scale={mix(arrive * (0.62 - 0.08 * tap), cursor.scale, depart)}
        />
      )}
    </AbsoluteFill>
  );
}

// 菜单和纸页在转场期间沿同一条轨迹移动，白色矩形的四边对齐。
function paperEntry(beat: number) {
  const lift = ease(beat, 79.65, 81.65);
  return {
    scale: mix(0.64, 1, lift),
    y: mix(578, 526, lift),
    angle: -4 * lift,
  };
}

export function ExportMenu({ beat = 75 }: ShotProps = {}) {
  const cursor = approachButton(beat);
  const open = ease(beat, 72.56, 73.36);
  const pop = pulse(beat, 73.34, 0.41);
  const first = ease(beat, 72.87, 75);
  const second = ease(beat, 75, 76.68);
  const third = ease(beat, 76.68, 78.62);
  const click = pulse(beat, 78.81, 0.21);
  const fold = ease(beat, 79, 79.94);
  const paper = paperEntry(beat);
  const zoom = 1 + 0.04 * pop + 0.045 * second + 0.045 * third - 0.025 * click;
  const width = mix(858 * zoom, 588 * paper.scale, fold);
  const height = mix(464 * zoom, 832 * paper.scale, fold);
  const offsetY =
    -110 * (1 - open) + fold * (paper.y - 599) - 38 * third * (1 - fold);
  // 第一项的悬停灰底已烘在截图里，移开时将浅灰提亮至白。
  const clear = 1 - ease(beat, 73.72, 74.43) + ease(beat, 75.37, 75.89);
  const hover = ease(beat, 75.54, 76.32) - ease(beat, 78.85, 79.37);
  const fade = ease(beat, 79.15, 79.71);
  const blueIn = ease(beat, 79.25, 80.09);
  // 只保留产品的实际菜单和按钮。原截图左侧的演示谱不属于这次选段。
  return (
    <AbsoluteFill
      style={{
        ...center,
        background: "linear-gradient(158deg,#fbfdff,#e9f0ff 67%,#dfe9ff)",
      }}
    >
      {blueIn > 0 && (
        <AbsoluteFill
          style={{ background: filesBackground, opacity: blueIn }}
        />
      )}
      <div
        style={{
          ...at(960, 599, 858, 464),
          overflow: "hidden",
          borderRadius: 35 - 14 * fold,
          boxShadow: "0 46px 105px -36px #173d9966,0 6px 12px #2d4ba40f",
          background: fold > 0 ? "white" : undefined,
          opacity: open === 1 ? undefined : open,
          transform:
            beat === 75
              ? undefined
              : `translate(${115 * (1 - open)}px,${offsetY}px) rotate(${paper.angle * fold}deg) scale(${(width / 858) * (0.74 + 0.26 * open)}, ${(height / 464) * (0.48 + 0.52 * open)})`,
        }}
      >
        <Img
          src={staticFile("export.png")}
          style={{
            position: "absolute",
            width: 2560,
            left: -1600,
            top: -196,
            filter: clear > 0 ? `brightness(${1 + 0.05 * clear})` : undefined,
            opacity: fade > 0 ? 1 - fade : undefined,
          }}
        />
        {hover > 0 && (
          <div
            style={{
              ...at(429, mix(216, 392, ease(beat, 77.18, 78.06)), 834, 126),
              opacity: hover,
              background: `rgba(42,101,255,${0.08 + 0.08 * click})`,
              borderRadius: 18,
            }}
          />
        )}
      </div>
      <ExportButton beat={beat} />
      {fade < 1 && (
        <Pointer
          x={
            mix(cursor.x, 1109, first) - 213 * second - 118 * third + 94 * fade
          }
          y={
            mix(cursor.y, 428.5, first) + 153 * second + 152 * third + 52 * fade
          }
          scale={(mix(cursor.scale, 1, first) - 0.16 * click) * (1 - fade)}
        />
      )}
    </AbsoluteFill>
  );
}

export function Files({ beat = 85 }: ShotProps = {}) {
  const paper = paperEntry(beat);
  const settle = ease(beat, 81.25, 85);
  // 推近后从和弦向下扫到歌词，再让两张卡依次滑回纸页后方。
  const detail = ease(beat, 85, 86.78) - ease(beat, 87.32, 88.95);
  const scan = ease(beat, 86.05, 87.92);
  const exit = ease(beat, 88.64, 89.94);
  const white = ease(beat, 88.85, 89.94);
  const pageY =
    paper.y -
    526 -
    23 * pulse(beat, 81.64, 1.05) +
    detail * mix(125, -98, scan);
  const angle = paper.angle + 4 * settle + 3 * pulse(beat, 83.45, 1.55);
  const scale = paper.scale + 0.68 * detail - 0.63 * exit;

  function cardTransform(side: number) {
    const delay = side === 1 ? 0.88 : 0;
    const spread = ease(beat, 80.72 + delay, 82.95 + delay);
    const recoil = pulse(beat, 82.94 + delay, 1.17);
    const fold = ease(beat, 87.38 - delay * 0.45, 88.98 - delay * 0.45);
    const fan = spread + 0.065 * recoil - fold;
    const x = side * (425 * (fan - 1) + 62 * detail);
    const y = -44 * (1 - fan) - 180 * spread * (1 - spread) + 34 * detail;
    const rotation = side * (14 * fan + 3 * recoil + 4 * detail);
    const size = 0.52 + 0.48 * fan - 0.08 * detail;
    return beat === 85
      ? `rotate(${side * 14}deg)`
      : `translate(${x}px,${y}px) rotate(${rotation}deg) scale(${size})`;
  }

  return (
    <AbsoluteFill style={{ background: filesBackground }}>
      {[-1, 1].map((i) => (
        <div
          key={i}
          style={{
            ...at(960 + 425 * i, 570, 525, 675),
            ...center,
            flexDirection: "column",
            transform: cardTransform(i),
            opacity: exit > 0 ? 1 - exit : undefined,
            background:
              i === 1
                ? "linear-gradient(165deg,#adffe7,#45deca)"
                : "linear-gradient(145deg,#eee6ff,#bc9aff)",
            borderRadius: 66,
            boxShadow:
              "0 48px 90px -32px #0f2d9680,inset 2px 3px 5px #ffffff99",
            color: i === 1 ? "#06565c" : "#432092",
          }}
        >
          <Icon id={i === 1 ? "pic" : "notes"} size={195} />
          <div style={{ fontWeight: 600, fontSize: 68, marginTop: 44 }}>
            {i === 1 ? ".png" : ".lxm"}
          </div>
        </div>
      ))}
      <Img
        src={staticFile("req027/page.webp")}
        style={{
          ...at(960, 526, 588, 832),
          borderRadius: 16,
          boxShadow: "0 48px 96px -22px #0c207196",
          transform:
            beat === 85
              ? undefined
              : `translateY(${pageY}px) rotate(${angle}deg) scale(${scale})`,
        }}
      />
      {white > 0 && (
        <AbsoluteFill style={{ background: "white", opacity: white }} />
      )}
    </AbsoluteFill>
  );
}
