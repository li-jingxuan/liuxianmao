import { Img, useCurrentFrame } from "remotion";
import layout from "./layout.json";
import {
  Plate,
  Slice,
  Stage,
  Tap,
  Words,
  bars,
  blue,
  ease,
  frame,
  ink,
  legacy,
  phase,
  pos,
  ui,
} from "./stage";

// 编辑镜头用第 9 小节实际点击对应的数字和歌词。第 15 小节转入实时跟拍，
// 此后只用当前播放小节的真实音符坐标，所有不等长音符都保持原有时值。
export function Sing() {
  const f = useCurrentFrame();
  if (f >= frame(14)) return <Play />;
  const a = phase(f, 12, 12.39),
    lyric = phase(f, 12.91, 13.14),
    close = phase(f, 13.76, 14);
  const selected = f >= frame(12.38),
    second = f >= frame(13.03);
  return (
    <>
      <Stage dark={0.67 * (1 - a)} />
      <Plate
        x={642 - 900 * close}
        y={579 + 660 * (1 - a)}
        w={874}
        h={820}
        ry={9 - 9 * a}
        rx={6 - 4 * a}
        opacity={1 - close}
      >
        <Slice src={ui("workspace")} box={[552, 486, 222, 208.3]} width={874}>
          {selected && (
            <div
              style={{
                ...pos(573, 631 + 29 * lyric),
                height: 22,
                width: 20,
                borderRadius: 3,
                background: "#1d62ff21",
                boxShadow: `inset 0 0 0 .6px ${blue}`,
              }}
            />
          )}
          <Tap x={583} y={641} at={12.38} size={0.43} />
          <Tap x={583} y={672} at={13.03} size={0.43} />
        </Slice>
      </Plate>
      <Plate
        x={1506 + 700 * (1 - a + close)}
        y={578}
        w={575}
        h={815}
        ry={-13 + 10 * lyric}
        rz={2 - 2 * lyric}
        opacity={1 - close}
      >
        <Slice
          src={ui(second ? "lyrics" : "melody")}
          box={[1091, 93, 349, 494.7]}
          width={575}
        />
      </Plate>
      <Words
        text="简谱，写下旋律"
        x={610}
        y={88}
        size={58}
        at={12.13}
        out={13.04}
      />
      <Words
        text="歌词，落在同一拍"
        x={610}
        y={88}
        size={58}
        at={13.02}
        out={14}
      />
    </>
  );
}

// 跟弹只更换两小节一组的谱行，没有缩放、晃动和提前翻页。照片的 DPR 为 5，
// 将裁片换算到原图像素再显示，避免 CSS 3D 层合成时将谱面栅格化成低分辨率。
export function Play() {
  const f = useCurrentFrame(),
    idx = bars.findLastIndex((b) => b.frame <= f),
    bar = bars[idx];
  const info = layout[String(bar.measure) as keyof typeof layout];
  const first = idx < 16 ? 15 : idx < 18 ? 17 : 19;
  const left = first === 15 ? 128 : first === 17 ? 579 : 128,
    right = first === 15 ? 594 : first === 17 ? 1007 : 568;
  const width = right - left,
    top = info.top - 60.4,
    scale = 1578 / width;
  const j = bar.beats.findLastIndex((b) => b.frame <= f),
    beat = bar.beats[j];
  const x = (info.xs[j] - left) * scale,
    pulse = 1 - ease(f, beat.frame, beat.frame + 7);
  const beatNo = [0, 1, 2, 3].findLastIndex((n) => f >= frame(idx + n / 4));
  const gap = first === 15 ? 6 : 0;
  // 前两个小节将简谱和歌词带到前景，随后回到完整画幅。第 17 小节第一拍前已完全锁镜。
  const close = 1 - phase(f, 15.1, 15.88);
  const pan = phase(f, 14.06, 15.48);
  return (
    <>
      <Stage still clear={0.26} />
      <Plate
        w={1720}
        h={906}
        r={32}
        k={1 + 0.042 * close}
        y={540 - 16 * close}
        x={960 + (24 - 52 * pan) * close}
        ry={(-3 + 6 * pan) * close}
      >
        <div
          style={{ ...pos(73, 38), fontSize: 42, fontWeight: 600, color: ink }}
        >
          《理想》
          <span
            style={{
              fontSize: 32,
              marginLeft: 28,
              color: "#446187",
              fontWeight: 500,
            }}
          >
            第 {first}–{first + 1} 小节
          </span>
        </div>
        <div style={{ ...pos(763, 57), display: "flex", gap: 28 }}>
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              style={{
                width: 25,
                height: 25,
                borderRadius: 18,
                background: i === beatNo ? blue : "#d6e4f7",
                transform: `scale(${i === beatNo ? 1.24 : 1})`,
              }}
            />
          ))}
        </div>
        <div
          style={{
            position: "absolute",
            right: 76,
            top: 47,
            fontSize: 36,
            color: blue,
            fontWeight: 600,
          }}
        >
          58 BPM
        </div>
        <div
          style={{
            ...pos(71, 120 + gap),
            width: 1578,
            height: 193 * scale,
            overflow: "hidden",
          }}
        >
          <Img
            src={ui("close2")}
            style={{
              ...pos((115 - left) * scale, (160 - top) * scale),
              width: 900 * scale,
            }}
          />
          <div
            style={{
              ...pos(x - 5.1 * scale, 54 * scale),
              width: 10.2 * scale,
              height: 138 * scale,
              borderRadius: 10,
              background: `linear-gradient(#2863ff26,#2863ff16 62%,#2863ff31)`,
              boxShadow: `inset 0 0 0 ${2 + pulse}px #2c66fa`,
            }}
          />
          <div
            style={{
              ...pos(x - 6, 51 * scale),
              width: 12,
              height: 12,
              borderRadius: "50%",
              background: blue,
              boxShadow: `0 0 ${8 + pulse * 12}px #458eff`,
            }}
          />
        </div>
      </Plate>
    </>
  );
}

// 菜单选择、A4 对话框及输出原图均来自相同 58 BPM 文档。预览页飞出时保持 A4 宽高比。
export function Publish() {
  const f = useCurrentFrame(),
    a = phase(f, 20, 20.38),
    b = phase(f, 20.51, 20.9),
    c = phase(f, 21.04, 21.47),
    end = phase(f, 21.86, 22);
  if (f < frame(20.51))
    return (
      <>
        <Stage />
        <Plate
          w={1140}
          h={587}
          k={0.78 + 0.22 * a}
          ry={-12 + 9 * a}
          rz={2 - 2 * a}
        >
          <Slice src={ui("export")} box={[1014, 0, 426, 219.36]} width={1140}>
            <Tap x={1270} y={95} at={20.5} size={0.7} />
          </Slice>
        </Plate>
      </>
    );
  return (
    <>
      <Stage />
      <Plate
        x={960 - 433 * c - 950 * end}
        y={540 + 140 * (1 - b)}
        w={1200}
        h={875}
        k={0.78 + 0.28 * b - 0.36 * c}
        rx={10 * (1 - b)}
        ry={14 * c}
        rz={-4 * c}
        opacity={1 - end}
      >
        <Slice src={ui("preview")} box={[131, 21, 1178, 858.96]} width={1200}>
          <Tap x={1192} y={381} at={21.04} size={1.7} />
        </Slice>
      </Plate>
      {c > 0 && (
        <Plate
          x={960 + 404 * c + 985 * end}
          y={540}
          w={665}
          h={941}
          k={0.68 + 0.32 * c}
          ry={-23 + 19 * c}
          rz={5 - 3 * c}
          opacity={c * (1 - end)}
          r={5}
        >
          <Img src={ui("sheet")} style={{ width: 665 }} />
        </Plate>
      )}
      <Words
        text="A4 预览，导出 PNG"
        y={127}
        x={501}
        size={52}
        at={21.28}
        out={22}
      />
    </>
  );
}

// 网站、桌面下载和 GitHub 入口由项目主页与下载页的实录切出。仅展示可验证的能力，
// 保留原有按钮和产品图标，不在画面中重新绘制或杜撰操作系统界面。
export function Platforms() {
  const f = useCurrentFrame(),
    a = phase(f, 22, 22.42),
    b = phase(f, 22.62, 23.14),
    c = phase(f, 23.24, 23.58),
    out = phase(f, 23.77, 24);
  return (
    <>
      <Stage clear={0.17} />
      <Plate
        x={960 - 445 * b - 1000 * out}
        y={578 + 620 * (1 - a) - 51 * b}
        w={1350}
        h={773}
        k={0.86 + 0.14 * a - 0.39 * b}
        rx={6 - 5 * a}
        ry={-14 + 9 * a + 16 * b}
        rz={-3 * b}
        opacity={1 - out}
      >
        <Slice src={legacy("home")} box={[0, 0, 1440, 825]} width={1350}>
          <Tap x={220} y={445} at={22.59} size={1.6} />
        </Slice>
      </Plate>
      <Plate
        x={1397 + 1100 * (1 - b + out)}
        y={537 - 52 * c}
        w={782}
        h={565}
        ry={-16 + 12 * b}
        rz={2}
        opacity={1 - out}
      >
        <Slice
          src={legacy("download")}
          box={[43, 141, 655, 473.3]}
          width={782}
        />
      </Plate>
      <Words
        text="Web · macOS · Windows"
        y={90}
        size={69}
        at={22.06}
        out={23.98}
      />
      <Words
        text="六线猫，开源吉他谱编辑器"
        y={917}
        size={57}
        at={23.07}
        out={24}
      />
    </>
  );
}
