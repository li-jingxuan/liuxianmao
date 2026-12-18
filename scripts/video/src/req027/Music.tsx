import { AbsoluteFill, Img, staticFile } from "remotion";
import original from "../../../../packages/lxm-editor/example/ideal-score.lxm.json";
import { TICKS_PER_QUARTER } from "../../../../packages/lxm-editor/src/core/constants";
import { at, blue, center, Icon } from "./Marks";
import { bars, bpm } from "./timing.json";
import { ease, mix, pulse } from "./motion";

const measures = original.score.tracks[0].measures;
const attacks = bars
  .flatMap((n, i) =>
    measures[n - 1].beats.map(({ tick, notes }) => ({
      beat: i * 4 + tick / TICKS_PER_QUARTER,
      strings: notes.filter((n) => n.fret !== "-").map((n) => n.string),
    })),
  )
  .filter((a) => a.strings.length);

// 同一帧可能有两根弦一起起音。每根弦单独计算衰减，保持分片和任意位置预览一致。
function pluck(b: number, string?: number) {
  const last = attacks.findLast(
    (a) => a.beat <= b && (!string || a.strings.includes(string)),
  );
  return last ? 1 - ease(b - last.beat, 0, 0.36) : 0;
}

// 焦点和弦与前后两小节均取自实际剪辑顺序。指板左侧为第六弦，空弦与不弹弦分开标记。
export function Chords({ beat }: { beat: number }) {
  const arrive = ease(beat, 15.7, 16.9);
  const change1 = ease(beat, 19.34, 20.38),
    change2 = ease(beat, 23.34, 24.38);
  const pos = 4 + change1 + change2;
  const leave = ease(beat, 26.74, 28.02);
  const energy = (1 - pulse(beat, 21, 0.65)) * arrive * (1 - leave);
  const zoom =
    1 +
    0.105 * pulse(beat, 18.6, 1.34) +
    0.115 * pulse(beat, 22.52, 1.4) +
    0.1 * pulse(beat, 25.86, 1.32);
  return (
    <AbsoluteFill
      style={{
        background: "linear-gradient(125deg,#dec8fc,#bb9bff 53%,#cab6ff)",
      }}
    >
      {change1 < 1 && (
        <AbsoluteFill
          style={{
            background: "linear-gradient(145deg,#8dcbff,#5d93ff)",
            opacity: arrive * (1 - change1),
          }}
        />
      )}
      {change2 > 0 && (
        <AbsoluteFill
          style={{
            background: "linear-gradient(145deg,#ffb79d,#ff686d)",
            opacity: change2,
          }}
        />
      )}
      {[3, 4, 5, 6, 7].map((barIndex) => {
        const chord = measures[bars[barIndex] - 1].chordSymbols[0].chord;
        const offset = barIndex - pos;
        if (Math.abs(offset) > 1.93) return null;
        const weight = pulse(offset, 0, 1);
        const mid = weight > 0.5;
        const side = 1 - weight;
        const slide = side * (1 - ease(beat, 16.35, 17.68));
        const scale =
          (0.76 + 0.24 * weight) *
          zoom *
          (1 + weight * leave * 4.5) *
          (1 - 0.6 * (1 - arrive));
        return (
          <div
            key={barIndex}
            style={{
              ...at(
                960 + offset * 677 * zoom * (1 - 0.68 * slide + leave),
                540 + slide * 130 + leave * 150,
                610,
                760,
              ),
              zIndex: Math.round(9 * weight),
              opacity: 1 - slide,
              borderRadius: 98,
              ...center,
              flexDirection: "column",
              color: mid ? "#291155" : "#5d417f",
              background:
                weight === 1
                  ? "linear-gradient(160deg,#fff,#f4edff)"
                  : weight === 0
                    ? "#ffffff60"
                    : `linear-gradient(160deg,rgba(255,255,255,${mix(96 / 255, 1, weight)}),rgba(${255 - 11 * weight},${255 - 18 * weight},255,${mix(96 / 255, 1, weight)}))`,
              transform: `scale(${scale}) rotate(${offset * 7}deg)`,
              boxShadow:
                weight === 0
                  ? "inset 0 2px 5px #ffffff84"
                  : `0 50px 95px -22px rgba(81,34,161,${(97 * weight) / 255}), inset 0 2px ${5 + 3 * weight}px rgba(255,255,255,${mix(132 / 255, 1, weight)})`,
            }}
          >
            <div
              style={{
                font: "600 116px Arial",
                letterSpacing: -5,
                marginBottom: 30,
              }}
            >
              {chord.name}
            </div>
            <svg
              width="434"
              height="460"
              viewBox="0 0 430 460"
              style={{ opacity: 1 - leave }}
            >
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <g key={i} stroke="currentColor" strokeWidth="4.6">
                  <path d={`M${40 + 70 * i} 74v350`} />
                  <path
                    strokeWidth={i ? 4.6 : 15}
                    d={`M38 ${74 + 70 * i}h354`}
                  />
                </g>
              ))}
              {chord.diagram.strings.map(({ string, fret, finger }) => {
                const x = 40 + 70 * (6 - string);
                const vibrate = pluck(beat, string) * energy * weight;
                if (fret === "x")
                  return (
                    <path
                      key={x}
                      d={`M${x - 12} 14l24 24m0-24l-24 24`}
                      stroke="currentColor"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                  );
                if (!fret)
                  return (
                    <circle
                      key={x}
                      cx={x}
                      cy="26"
                      r={13 + vibrate * 6}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="5"
                    />
                  );
                const y =
                  74 + 70 * (Number(fret) - chord.diagram.startFret + 0.5);
                return (
                  <g key={x}>
                    {vibrate > 0 && (
                      <circle
                        cx={x}
                        cy={y}
                        r={34 + 18 * (1 - vibrate)}
                        stroke="#8657ff"
                        strokeWidth="4"
                        opacity={vibrate}
                        fill="none"
                      />
                    )}
                    <circle
                      cx={x}
                      cy={y}
                      r={31 + 5 * vibrate}
                      fill={mid ? "#7234fa" : "currentColor"}
                    />
                    <text
                      x={x}
                      y={y + 13}
                      fill="white"
                      fontSize="37"
                      fontFamily="Arial"
                      fontWeight="bold"
                      textAnchor="middle"
                    >
                      {finger}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        );
      })}
    </AbsoluteFill>
  );
}

// 第八小节勾弦的 2 品做超近景。原图按逻辑像素的四倍采集，弧线、符干和品位直接来自同一张截图。
export function Detail({ beat = 29.5 }: { beat?: number } = {}) {
  const k = 3.15;
  // 二品勾至空弦只相隔十六分音符，框在起音帧准确落位，指针沿上方连线提前移向目标。
  const enter = ease(beat, 27.72, 29.38);
  const pull = ease(beat, 29.5, 29.75);
  const leave = ease(beat, 30.48, 32);
  const scale =
    0.63 + 0.37 * enter + 0.13 * ease(beat, 29.75, 30.62) + 0.6 * leave;
  const x = 960 + (300 - 231) * k * pull;
  return (
    <AbsoluteFill style={{ background: "white" }}>
      <AbsoluteFill
        style={{
          transform:
            scale === 1
              ? undefined
              : `translateX(${(1 - enter) * 185 - pull * 161}px) scale(${scale})`,
          opacity: 1 - leave,
        }}
      >
        <div style={{ ...at(960, 545, 3800, 316 * k), overflow: "hidden" }}>
          <Img
            src={staticFile("verse.png")}
            style={{
              position: "absolute",
              width: 3700 * k,
              left: 1900 - (1336 + 231) * k,
              top: -(68 + 226) * k,
            }}
          />
        </div>
        <div
          style={{
            ...at(x, 339 - 88 * Math.sin(pull * Math.PI), 134, 115),
            opacity: ease(beat, 29.27, 29.5),
            background: "#235eff24",
            border: `7px solid ${blue}`,
            borderRadius: 19,
            boxSizing: "border-box",
          }}
        />
        <svg
          width="145"
          height="165"
          viewBox="0 0 145 165"
          style={{
            ...at(
              x + 148 + 325 * (1 - enter),
              476 + 268 * (1 - enter) - 118 * Math.sin(pull * Math.PI),
              145,
              165,
            ),
            opacity: ease(beat, 28.36, 28.85) - ease(beat, 29.98, 30.35),
            transform: `scale(${1 - 0.17 * pulse(beat, 29.38, 0.12)})`,
            filter: "drop-shadow(0px 8px 11px #18286340)",
          }}
        >
          <path
            d="M12 10L128 94L77 97L100 145L71 157L48 106L12 141Z"
            fill={blue}
            stroke="white"
            strokeWidth="8"
            strokeLinejoin="round"
          />
        </svg>
      </AbsoluteFill>
      {leave > 0 && (
        <div
          style={{
            ...at(
              960 + 56 * scale,
              319 + 205 * leave,
              151 + 41 * leave,
              130 + 282 * leave,
            ),
            opacity: Math.sin(leave * Math.PI),
            background: blue,
            borderRadius: 20 + 72 * leave,
          }}
        />
      )}
    </AbsoluteFill>
  );
}

// 第 10 小节「精疲力」之后的歌词缺字。原谱不改，该处保留实际音符并把字形收成律动的点。
// 按 eventId 定位有歌词的简谱事件，不按吉他发声次数推算。换句可以跨小节。
const syllables = bars.slice(8, 11).flatMap((n, i) => {
  const bar = measures[n - 1];
  return bar.lyrics.map((l) => {
    const e = bar.numberedVoice.events.find((e) => e.id === l.eventId);
    if (!e) throw new Error(`小节 ${n} 没有找到歌词对应的音符`);
    return { ...e, word: l.text, at: 32 + 4 * i + e.tick / TICKS_PER_QUARTER };
  });
});
const phrases = [
  [0, 8],
  [8, 14],
  [14, 19],
  [19, 25],
].map(([a, b]) => syllables.slice(a, b));

export function Words({ beat }: { beat: number }) {
  const dark = ease(beat, 41.22, 41.94);
  return (
    <AbsoluteFill
      style={{
        ...center,
        flexDirection: "row",
        background: "radial-gradient(ellipse at 50% 48%,#f4f8ff,white 68%)",
      }}
    >
      {phrases.map((notes, line) => {
        const first = notes[0].at;
        const end = phrases[line + 1]?.[0].at ?? 41.64;
        if (beat < first - 1 || beat > end + 0.35) return null;
        const on = notes.findLastIndex((e) => e.at <= beat);
        return (
          <AbsoluteFill key={first} style={{ ...center, flexDirection: "row" }}>
            {notes.map((note, i) => {
              const lit = i === on;
              // 相邻两句同步向上滚动。让两行相距超过一个选框，避免不同句长造成叠字。
              const enter = line
                ? ease(beat, first - 0.39, first + 0.035)
                : ease(
                    beat,
                    first - 0.95 + 0.035 * i,
                    first - 0.05 + 0.035 * i,
                  );
              const exit = ease(beat, end - 0.39, end + 0.035);
              const token = note.items[0].token;
              const bounce = pulse(beat, note.at + 0.11, 0.11);
              const energy = pluck(beat, i + 1);
              return (
                <div
                  key={note.id}
                  style={{
                    ...center,
                    flexDirection: "column",
                    width: 192,
                    height: 412,
                    fontSize: 106,
                    fontWeight: 500,
                    background: lit
                      ? "linear-gradient(165deg,#548cff,#1947e9)"
                      : "transparent",
                    color: lit ? "white" : i < on ? "#234fed" : "#a0aac1",
                    borderRadius: 92,
                    boxShadow: lit
                      ? "0 36px 72px -18px #3265f26b, inset 2px 4px 10px #fff6"
                      : "none",
                    opacity: enter * (1 - exit),
                    transform: `translateY(${(lit ? -22 : 0) + (line ? 490 : 222) * (1 - enter) - 490 * exit - 12 * bounce}px)`,
                  }}
                >
                  <div style={{ font: "500 101px Arial", paddingBottom: 24 }}>
                    {token.replace(/\.$/, "")}
                  </div>
                  <div
                    style={{
                      position: "relative",
                      height: 5,
                      width: 126,
                      background: "currentColor",
                      boxShadow:
                        note.rhythm.base === "sixteenth"
                          ? "0 13px currentColor"
                          : "none",
                      borderRadius: 8,
                      marginBottom: 24,
                    }}
                  >
                    {token.endsWith(".") && (
                      <span
                        style={{
                          ...at(
                            63,
                            note.rhythm.base === "sixteenth" ? 29 : 16,
                            10,
                          ),
                          background: "currentColor",
                          borderRadius: 5,
                        }}
                      />
                    )}
                  </div>
                  {line === 2 ? (
                    <div style={{ height: 148, ...center, gap: 11 }}>
                      {[0.42, 1, 0.64].map((h) => (
                        <div
                          key={h}
                          style={{
                            width: 16,
                            height: 18 + 78 * h * (0.16 + 0.84 * energy),
                            borderRadius: 10,
                            background: "currentColor",
                          }}
                        />
                      ))}
                    </div>
                  ) : (
                    <div>{note.word}</div>
                  )}
                </div>
              );
            })}
          </AbsoluteFill>
        );
      })}
      {dark > 0 && (
        <div
          style={{
            ...at(960, 540, 192, 412),
            borderRadius: 96,
            background: `linear-gradient(145deg,#040916,#0b2939)`,
            transform: `scale(${dark * 12})`,
          }}
        />
      )}
    </AbsoluteFill>
  );
}

export function Tempo({ beat = 44 }: { beat?: number } = {}) {
  // 刻度仅作速度控件特写的动效设计，数值与音频的排程参数共用同一来源。
  const intro = ease(beat, 41.52, 43.92),
    out = ease(beat, 46.48, 48);
  const phase = beat % 1;
  const hit = pulse(phase, 0.14, 0.14);
  const mark = Math.floor(beat) % 4;
  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse at 50% 64%,#0b2437 0%,#020811 49%,#000 78%)",
        ...center,
      }}
    >
      <svg
        width="1920"
        height="1080"
        style={{
          position: "absolute",
          transform: `scale(${0.65 + 0.35 * intro + 0.018 * hit + out * 1.6}) rotate(${(intro - 1) * 65 + 45 * out}deg)`,
          opacity: 1 - out,
        }}
      >
        {Array.from({ length: 121 }, (_, i) => {
          const angle = (i - 60) * 2.24;
          const flare =
            pulse(i, phase * 152 - 15, 13) * Math.sin(phase * Math.PI);
          return (
            <path
              key={i}
              d={`M960 93v${(i % 5 ? 36 : 78) + flare * 46}`}
              opacity={ease(intro, i * 0.006, 0.26 + i * 0.006)}
              stroke={i <= 60 ? "#55e3ff" : "#253c54"}
              strokeWidth={i % 5 ? 5 : 9}
              strokeLinecap="round"
              transform={`rotate(${angle} 960 550)`}
            />
          );
        })}
        <circle
          cx="960"
          cy="93"
          r="16"
          fill="white"
          style={{ filter: "drop-shadow(0 0 22px cyan)" }}
        />
      </svg>
      <div
        style={{
          ...center,
          color: "#a5ebff",
          flexDirection: "column",
          marginTop: 78,
          transform: `scale(${0.83 + 0.17 * intro + hit * 0.032 + out * 0.62})`,
          opacity: ease(beat, 42, 43.1) * (1 - out),
        }}
      >
        <Icon id="metro" size={90} />
        <div
          style={{
            font: "500 284px/1.05 Arial",
            letterSpacing: -13,
            color: "white",
            textShadow: "0 0 85px #6eceff52",
          }}
        >
          {bpm}
        </div>
        <div style={{ fontSize: 46, letterSpacing: 8, fontWeight: 500 }}>
          BPM
        </div>
      </div>
      <div
        style={{
          ...at(960, 924, 400, 56),
          ...center,
          gap: 31,
          opacity: intro * (1 - out),
        }}
      >
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            style={{
              background: i !== mark ? "#164a61" : "#53edff",
              width: i !== mark ? 23 : 64,
              height: 23,
              borderRadius: 20,
              boxShadow: i !== mark ? "" : "0 0 34px #2ce9ff",
            }}
          />
        ))}
      </div>
      {out > 0 && (
        <div
          style={{
            ...at(960, 540, 44 + 2000 * ease(out, 0.53, 1), 1200),
            background: "#fff",
            borderRadius: 35,
            transform: `scaleY(${out * 1.5})`,
          }}
        />
      )}
    </AbsoluteFill>
  );
}

// 实机谱面按记谱间距排版，横坐标不等于时间。将每个拨弦点和仅在简谱出现的列一起标定。
const columns = [
  [
    1816,
    [87, 142, 208, 275, 317, 360, 426, 493, 560, 587, 630, 696, 762, 805, 848],
  ],
  [
    2720,
    [124, 190, 233, 275, 342, 385, 427, 475, 518, 561, 604, 652, 718, 784],
  ],
] as const;
const anchors = columns.flatMap(([left, xs], i) => {
  const bar = measures[bars[12 + i] - 1];
  const ticks = [
    ...new Set([...bar.beats, ...bar.numberedVoice.events].map((e) => e.tick)),
  ].sort((a, b) => a - b);
  if (ticks.length !== xs.length) throw new Error("跟谱定位列与原谱不一致");
  return ticks.map((tick, index) => ({
    time: 48 + i * 4 + tick / TICKS_PER_QUARTER,
    x: left + xs[index],
  }));
});
function columnAt(beat: number) {
  const i = anchors.findLastIndex((a) => a.time <= beat);
  if (i < 0) return anchors[0].x;
  const a = anchors[i],
    b = anchors[i + 1];
  if (!b) return a.x;
  const t = (beat - a.time) / (b.time - a.time);
  return mix(a.x, b.x, t * 0.68 + 0.32 * ease(t, 0, 1));
}

export function Follow({ beat = 50 }: { beat?: number } = {}) {
  // 第十三小节第三拍的第 8 列，第二弦 3 品和低音弦同响，简谱「依」也在此处起拍。
  const k = 1.18;
  const x = columnAt(beat);
  // 临近行末时把横向运动从谱纸平滑交给播放头，避免硬停。两者的相对位移始终等于原谱列距。
  const d = x - 2970;
  const cursor =
    960 + k * (Math.abs(d) < 100 ? (d + 100) ** 2 / 400 : Math.max(0, d));
  const out = ease(beat, 55.75, 56.4);
  const cx = mix(cursor, 960, out);
  const edge =
    out === 0
      ? "white"
      : `rgb(${255 * (1 - out)},${255 - 236 * out},${255 - 238 * out})`;
  return (
    <AbsoluteFill style={{ background: "#fff" }}>
      <AbsoluteFill>
        <Img
          src={staticFile("line.png")}
          style={{
            position: "absolute",
            left: cursor - x * k,
            top: 30 - 336 * k,
            width: 3700 * k,
          }}
        />
        <AbsoluteFill
          style={{
            background:
              "linear-gradient(90deg,white 5%,#ffffff00 20%,#ffffff00 78%,white 95%)",
          }}
        />
      </AbsoluteFill>
      {out > 0 && (
        <AbsoluteFill style={{ background: "#001311", opacity: out }} />
      )}
      <div
        style={{
          ...at(cx, 642 - out * 102, 65 + 147 * out, 686 - 474 * out),
          borderRadius: 9 + 100 * out,
          background: out
            ? `rgba(46,${106 + 120 * out},${255 - 52 * out},${0.16 + 0.84 * out})`
            : "#2e6aff29",
          borderLeft: `${6 * (1 - out)}px solid ${blue}`,
        }}
      />
      <div
        style={{
          ...at(cx - 32 - 73.5 * out, 299 + 135 * out, 20),
          background: blue,
          borderRadius: 20,
          opacity: 1 - ease(out, 0, 0.3),
        }}
      />
      <AbsoluteFill
        style={{
          background: `linear-gradient(${edge} 3%,transparent 6%,transparent 91%,${edge} 97%)`,
        }}
      />
    </AbsoluteFill>
  );
}

export function Listen({ beat = 60 }: { beat?: number } = {}) {
  // 将试听控件嵌在点阵曲面里。各条曲线有独立的相位，中心留出按钮的阅读区。
  const spread = ease(beat, 56.37, 57.78);
  const fade = ease(beat, 62.94, 64);
  const t = beat - 60;
  const energy =
    pluck(beat) * (1 - pulse(beat, 60, 0.35)) * (1 - fade) * spread;
  const press = pulse(beat, 58.1, 0.32) + pulse(beat, 62.09, 0.29);
  const scale = 1 - 0.09 * press + 0.014 * energy;
  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse at center,#04312e,#001311 60%,#000605)",
        ...center,
      }}
    >
      <svg
        width="1920"
        height="1080"
        style={{
          position: "absolute",
          opacity: ease(beat, 56.18, 57.5) * (1 - fade),
        }}
      >
        {Array.from({ length: 51 }, (_, i) => {
          const phase = t * 1.23;
          const y =
            220 +
            i * 14 +
            86 * Math.sin(phase) +
            energy * 18 * Math.cos(i * 0.16);
          return (
            <path
              key={i}
              d={`M-100 ${y - 150}C350 ${y + 740 * Math.sin(0.049 * i + phase)},600 ${y - 720 * Math.sin(0.045 * i + phase)},970 ${y}S1520 ${y + 550 * Math.cos(0.052 * i - phase)},2040 ${y - 210}`}
              stroke="#56fbce"
              strokeWidth={3.3}
              opacity={0.2 + 0.15 * Math.sin(i * 0.25 - phase) + energy * 0.13}
              strokeDashoffset={-t * 60}
              strokeDasharray=".1 15"
              strokeLinecap="round"
              fill="none"
            />
          );
        })}
      </svg>
      {[58, 58.28, 62, 62.28].map((start) => {
        const p = ease(beat, start, start + 1.48);
        return p > 0 && p < 1 ? (
          <div
            key={start}
            style={{
              ...at(960, 540, 572 + 1250 * p, 212 + 985 * p),
              borderRadius: 650,
              border: "3px solid #56fbce",
              opacity: (1 - p) * 0.47,
            }}
          />
        ) : null;
      })}
      <div
        style={{
          position: "relative",
          ...center,
          background: "linear-gradient(165deg,#51f3bf,#06dcca 64%,#07c7f2)",
          width: 212 + 360 * spread,
          transform: scale === 1 ? undefined : `scale(${scale})`,
          opacity: ease(beat, 56.1, 56.38),
          height: 212,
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
        {spread === 1 ? (
          <>
            <Icon id="headset" size={97} />
            试听
          </>
        ) : (
          <div
            style={{
              ...center,
              whiteSpace: "nowrap",
              gap: 30,
              opacity: ease(spread, 0.36, 1),
              transform: `scale(${0.5 + 0.5 * spread})`,
            }}
          >
            <Icon id="headset" size={97} />
            试听
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
}
