import {
  AbsoluteFill,
  Audio,
  Composition,
  registerRoot,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { NewScore, Logo, Matrix, Cloud } from "./Marks";
import { Chords, Detail, Words, Tempo, Follow, Listen } from "./Music";
import { Editor, ExportMenu, Files } from "./Output";
import keys from "./keys.json";
import { bars, bpm, fps } from "./timing.json";
import { ease, frameAt, mix } from "./motion";

// 关键帧图册和正片走同一组组件，图册使用定版拍点，正片使用连续的音乐时间。
const frames = [
  NewScore,
  ({ beat }: { beat: number }) => <Logo beat={beat} />,
  Matrix,
  Cloud,
  Chords,
  Detail,
  Words,
  Tempo,
  Follow,
  Listen,
  Editor,
  ExportMenu,
  Files,
  ({ beat }: { beat: number }) => <Logo beat={beat} end />,
];
if (frames.length !== keys.length) throw new Error("审片索引与构图数量不一致");
function Still({
  index,
  beat = Number(keys[index][0]),
}: {
  index: number;
  beat?: number;
}) {
  if (!(beat >= 0 && beat < bars.length * 4))
    throw new Error("关键帧超出音乐范围");
  const Shot = frames[index];
  return (
    <AbsoluteFill
      style={{ fontFamily: '"PingFang SC", sans-serif', overflow: "hidden" }}
    >
      <Shot beat={beat} />
    </AbsoluteFill>
  );
}

// 每个区间是两个相邻镜头共用的交接时间。下层保持不透明，避免双层同时淡出产生黑闪。
const dissolves = [
  [3.88, 4.18],
  [7.45, 8.35],
  [11.6, 12.15],
  [15.7, 16.15],
  [27.63, 28.02],
  [31.53, 32],
  [41.48, 41.94],
  [47.65, 48],
  [56.29, 56.55],
  [63.55, 64.35],
  [71.65, 72.25],
  [79.65, 80.35],
  [89.6, 90.3],
];
if (dissolves.length !== frames.length - 1) throw new Error("镜头之间缺少转场");

function Film() {
  const frame = useCurrentFrame();
  // 以十六分音符的最近视频帧为锚点，区间内线性插值，保证轮换的 7/8 帧间距没有累计漂移。
  const q = Math.floor(((frame * bpm) / (fps * 60)) * 4) / 4;
  const beat = mix(
    q,
    q + 0.25,
    (frame - frameAt(q)) / (frameAt(q + 0.25) - frameAt(q)),
  );
  const current = dissolves.filter(([, end]) => beat >= end).length;
  const cut = dissolves[current];
  const alpha = cut ? ease(beat, cut[0], cut[1]) : 0;
  return (
    <AbsoluteFill style={{ background: "#fff", overflow: "hidden" }}>
      <Audio src={staticFile("req027/ideal.flac")} />
      <Still index={current} beat={beat} />
      {alpha > 0 && (
        <AbsoluteFill style={{ opacity: alpha }}>
          <Still index={current + 1} beat={beat} />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
}
function Board() {
  return <Still index={useCurrentFrame()} />;
}

// 总览与单帧共用同一个画面组件。编号从 01 起，时间码取最接近目标音乐拍点的成片帧。
function Sheet() {
  return (
    <AbsoluteFill
      style={{
        background: "#f0f3fa",
        color: "#101827",
        fontFamily: '"PingFang SC",sans-serif',
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 42,
          left: 44,
          fontSize: 48,
          fontWeight: 600,
        }}
      >
        六线猫　产品动效关键帧
      </div>
      <div
        style={{
          position: "absolute",
          right: 44,
          top: 66,
          color: "#455779",
          fontSize: 25,
        }}
      >
        REQ-027　 /　 《理想》　{bpm} BPM　 /　 99.3 秒
      </div>
      {keys.map(([beat, name], i) => {
        const target = Math.round((Number(beat) * 60 * fps) / bpm);
        const seconds = (target / fps).toFixed(2);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 44 + (i % 2) * 826,
              top: 146 + Math.floor(i / 2) * 539,
              width: 800,
            }}
          >
            <div
              style={{
                width: 800,
                height: 450,
                overflow: "hidden",
                position: "relative",
              }}
            >
              <div
                style={{
                  width: 1920,
                  height: 1080,
                  transformOrigin: "0 0",
                  transform: `scale(${800 / 1920})`,
                  position: "absolute",
                }}
              >
                <Still index={i} />
              </div>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                marginTop: 13,
                fontSize: 28,
                gap: 20,
              }}
            >
              <span style={{ fontWeight: 650, color: "#2455df" }}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <span style={{ fontWeight: 500 }}>{name}</span>
              <span
                style={{
                  marginLeft: "auto",
                  color: "#4e5f7f",
                  fontSize: 24,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {seconds} s
              </span>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
}
registerRoot(() => (
  <>
    <Composition
      id="ProductFilm"
      width={1920}
      height={1080}
      durationInFrames={frameAt(bars.length * 4)}
      fps={fps}
      component={Film}
    />
    <Composition
      id="ProductFrames"
      width={1920}
      height={1080}
      durationInFrames={frames.length}
      fps={1}
      component={Board}
    />
    <Composition
      id="ProductSheet"
      width={1714}
      height={146 + Math.ceil(keys.length / 2) * 539}
      durationInFrames={1}
      fps={1}
      component={Sheet}
    />
  </>
));
