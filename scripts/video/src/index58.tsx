import {
  AbsoluteFill,
  Audio,
  Composition,
  Freeze,
  registerRoot,
  staticFile,
  useCurrentFrame,
} from "remotion";
import beats from "./beats.json";
import { Camera, Playhead, blue, mix, pos } from "./graphics";
import {
  Aim,
  Caption58,
  Logo58,
  Sweep,
  frame,
  ink,
  move,
  phase,
  project,
  type View,
} from "./motion58";

type Rect = [number, number, number, number];
const opening: View = [230, 340, 261],
  smallBar: Rect = [120, 272, 220, 136];
const trio: View = [401, 355, 620],
  introCrop: Rect = [118, 272, 559, 175];
const ninth: Rect = [554, 478, 219, 211];
const nextRow: View = [343, 490, 504],
  verse: View = [780, 590, 504];
const full: View = [720, 405, 1440];
const sheet: View = [1240, 697.5, 2480];
const shot = (f: number, n: number) => f < frame(n);

// beats.json 中的小节长为 80 个单位。找出本帧已到达的最后一个拍点，
// 以同样的绝对帧公式处理每个音，包括第九小节里的十六分音符。
function Cursor({
  index,
  bar,
  top,
}: {
  index: number;
  bar: keyof typeof beats;
  top: number;
}) {
  const f = useCurrentFrame();
  const [tick] = beats[bar].findLast(([x]) => frame(index + x / 80) <= f) ?? [
    0,
  ];
  const elapsed = f - frame(index + tick / 80);
  return (
    <Playhead
      bar={bar}
      top={top}
      time={tick + Math.min(4.99, (elapsed * 80 * 58) / 7200)}
    />
  );
}

function Opening({ f }: { f: number }) {
  const a = shot(f, 1),
    last = !shot(f, 24);
  const index = last ? 24 : a ? 0 : 1;
  return (
    <>
      <Camera src={a ? "original" : "modified"} view={opening} crop={smallBar}>
        <Cursor index={index} bar={a ? "A" : "1"} top={333} />
      </Camera>
      <div
        style={{
          ...pos(96, 74),
          display: "flex",
          alignItems: "center",
          gap: 23,
          color: ink,
          fontSize: 48,
          fontWeight: 650,
        }}
      >
        <span
          style={{
            background: blue,
            color: "white",
            fontSize: 50,
            fontWeight: 750,
            display: "grid",
            placeItems: "center",
            width: 83,
            height: 73,
            transform: "skew(-12deg)",
          }}
        >
          <span style={{ transform: "skew(12deg)" }}>{a ? "A" : "B"}</span>
        </span>
        {a ? "原谱" : last ? "再听一遍" : "改编"}
      </div>
      <div
        style={{
          position: "absolute",
          right: 96,
          top: 84,
          color: ink,
          fontSize: 50,
          fontWeight: 600,
        }}
      >
        {last
          ? "听，勾弦前多了一个音"
          : a
            ? "听两遍《理想》的前奏"
            : "哪一拍变了？"}
      </div>
    </>
  );
}

function ThirdBeat({ f }: { f: number }) {
  const panel = phase(f, 3.75, 4.0625) * (1 - phase(f, 4.8125, 5.0625));
  const select = 3.625,
    apply = 4.75;
  const scale = mix(261, 409, panel);
  const left: View = shot(f, select)
    ? move(f, 3.125, select, full, opening, -0.026)
    : [230 + scale * panel * 0.198, 340, scale];
  const src = shot(f, select)
    ? "workspace"
    : shot(f, apply)
      ? "third"
      : "split";
  // 右栏与选区同时入镜。滚动前后两张实录以同一个「两个八分」选项为锚点。
  const scroll = phase(f, 4.3125, 4.625),
    first = shot(f, 4.4375);
  const panelView: View = [
    1264 - ((566 + 800 * (1 - panel)) * 848) / 1920,
    536 + scroll * 334 - (first ? 0 : 245),
    848,
  ];
  return (
    <>
      <Camera
        src={src}
        view={left}
        crop={src === "workspace" ? undefined : smallBar}
      />
      <Aim
        view={left}
        from={[322, 370]}
        point={[271, 347]}
        when={select}
        duration={32}
      />
      {panel > 0 && (
        <>
          <div
            style={{
              ...pos(1127 + 800 * (1 - panel), 0),
              width: 808,
              height: 1080,
              background: "#edf4ff",
              boxShadow: "-16px 0 64px #0d2c6e18",
              borderLeft: `7px solid ${blue}`,
            }}
          />
          <Camera
            src={first ? "pattern" : "apply"}
            view={panelView}
            crop={[1090, 68, 350, 810]}
          />
          <Aim
            view={panelView}
            from={[1171, 446]}
            point={[1340, 514]}
            when={4.25}
          />
          <Aim
            view={panelView}
            from={[1260, 714]}
            point={[1373, 792]}
            when={apply}
          />
        </>
      )}
      <Caption58 a={3} b={3.875} top={68}>
        第三拍，原来只弹二弦空弦
      </Caption58>
      <Caption58 a={3.875} b={5}>
        拆成两个八分音符，留出后半拍
      </Caption58>
    </>
  );
}

function AddNote({ f }: { f: number }) {
  const click = 5.125,
    enter = 5.25;
  const detail: View = [233, 342, 242];
  const v = shot(f, 5.375)
    ? move(f, 5.0625, 5.1875, opening, detail)
    : move(f, 5.375, 5.6875, detail, trio, -0.02);
  const after = phase(f, 5.375, 5.5),
    key = phase(f, 5.125, 5.21875) * (1 - phase(f, 5.3125, 5.4375));
  const press = Math.max(0, 1 - Math.abs(f - frame(enter)) / 5);
  if (!shot(f, 5.75)) {
    const listen = move(f, 5.75, 5.9375, [1150, 164, 580], [1240, 110, 390]);
    return (
      <>
        <Camera src="listen" view={listen} />
        <Aim
          view={listen}
          from={[1180, 140]}
          point={[1283, 68]}
          when={5.9375}
          duration={21}
        />
      </>
    );
  }
  return (
    <>
      {after < 1 && (
        <Camera
          src={shot(f, click) ? "split" : shot(f, enter) ? "empty" : "filled"}
          view={v}
          crop={smallBar}
        />
      )}
      {after > 0 && (
        <AbsoluteFill style={{ opacity: after }}>
          <Camera src="intro" view={v} crop={introCrop} />
        </AbsoluteFill>
      )}
      <Aim
        view={v}
        from={[270, 347]}
        point={[281, 347]}
        when={click}
        duration={15}
      />
      <div
        style={{
          ...pos(1515, 88 + press * 9),
          opacity: key,
          transform: `scale(${0.85 + 0.15 * key})`,
          display: "grid",
          placeItems: "center",
          width: 134,
          height: 113,
          background: blue,
          color: "white",
          boxShadow: `0 ${14 - press * 9}px #102fa6`,
          fontWeight: 700,
          fontSize: 82,
          borderRadius: 25,
        }}
      >
        3
      </div>
    </>
  );
}

// 琴声连续时只换定位，不移动取景框。第 11 小节起对应实机滚动后的下一行。
function Performance({ f }: { f: number }) {
  const [i, bar] = (
    [
      [6, "1"],
      [7, "2"],
      [8, "3"],
      [12, "9"],
      [13, "10"],
      [14, "11"],
      [15, "12"],
    ] as const
  ).findLast(([n]) => frame(n) <= f)!;
  const intro = i <= 8,
    second = i >= 14;
  return (
    <>
      <Camera
        src={intro ? "intro" : second ? "line" : "verse"}
        view={intro ? trio : second ? nextRow : verse}
        crop={
          intro
            ? introCrop
            : second
              ? [125, 373, 440, 219]
              : [554, 478, 454, 211]
        }
      >
        <Cursor index={i} bar={bar} top={intro ? 332 : second ? 444 : 544} />
      </Camera>
      {intro && (
        <>
          <div
            style={{
              ...pos(95, 94),
              fontSize: 44,
              fontWeight: 600,
              color: ink,
              opacity: 1 - phase(f, 8.5, 8.875),
            }}
          >
            《理想》
            <span style={{ fontSize: 37, marginLeft: 15, color: blue }}>
              前奏
            </span>
          </div>
          <div
            style={{
              position: "absolute",
              right: 94,
              top: 94,
              fontSize: 43,
              color: blue,
              fontWeight: 650,
              opacity: 1 - phase(f, 8.5, 8.875),
            }}
          >
            ♩ = 58
          </div>
          <Caption58 a={6.125} b={7.125}>
            多弹一个音，接上下一拍的勾弦
          </Caption58>
        </>
      )}
      {!intro && (
        <div
          style={{ ...pos(85, 44), fontSize: 38, fontWeight: 600, color: blue }}
        >
          第 {second ? "11–12" : "9–10"} 小节　·　58 BPM
        </div>
      )}
    </>
  );
}

function Chord({ f }: { f: number }) {
  const c: View = [377, 338, 433],
    click = 9.1875;
  if (shot(f, click)) {
    const v = move(f, 9, click, trio, c);
    return (
      <>
        <Camera src="intro" view={v} crop={introCrop} />
        <Aim view={v} from={[445, 364]} point={[377, 307]} when={click} />
      </>
    );
  }
  if (shot(f, 9.5)) {
    const v = move(f, click, 9.4375, c, [405, 409, 535]);
    return (
      <>
        <Camera src="chords" view={v} crop={[130, 272, 660, 338]} />
        <Aim view={v} from={[377, 307]} point={[526, 368]} when={9.5} />
      </>
    );
  }
  const name = shot(f, 9.75);
  // 仅名称模式会同时重排谱行，两幅画面都将 C 保留在相同屏幕位置。
  return (
    <>
      <Camera
        src={name ? "name" : "chord"}
        crop={name ? [124, 273, 554, 155] : [119, 273, 558, 176]}
        view={
          name
            ? [357, 361, 604]
            : move(f, 9.75, 10, [377, 351, 604], [384, 347, 465])
        }
      />
      <Caption58 a={9.5} b={10} top={58}>
        换和弦时，照着指法按
      </Caption58>
    </>
  );
}

function Vocals({ f }: { f: number }) {
  const m: View = [583, 710, 488],
    lyric: View = [583, 729, 488];
  if (shot(f, 11)) {
    const first = shot(f, 10.5),
      chosen = (!shot(f, 10.125) && shot(f, 10.5)) || !shot(f, 10.625);
    const v = first
      ? move(f, 10, 10.25, [614, 675, 540], m)
      : move(f, 10.5, 10.75, m, lyric);
    return (
      <>
        <Camera
          src={chosen ? (first ? "melody" : "lyrics") : "verse"}
          view={v}
        />
        <Aim
          view={v}
          from={first ? [658, 600] : [583, 640]}
          point={[583, first ? 640 : 672]}
          when={first ? 10.125 : 10.625}
          duration={16}
        />
      </>
    );
  }
  const v = move(f, 11.4375, 11.9375, [663, 601, 457], verse, 0.018);
  const expand = phase(f, 11.4375, 11.9375);
  return (
    <>
      <Camera
        src="verse"
        view={v}
        crop={[ninth[0], ninth[1], ninth[2] + 235 * expand, ninth[3]]}
      >
        <div
          style={{
            ...pos(575, 625),
            height: 56,
            width: 16,
            borderRadius: 2,
            background: "#246aff22",
            border: `1px solid ${blue}`,
            opacity: phase(f, 11, 11.125) * (1 - phase(f, 11.375, 11.5)),
          }}
        />
      </Camera>
      <Caption58 a={11} b={11.625}>
        简谱和歌词，落在同一拍
      </Caption58>
    </>
  );
}

function Export({ f }: { f: number }) {
  if (shot(f, 16.5) || (!shot(f, 19) && shot(f, 19.375))) {
    const png = shot(f, 19),
      start = png ? 16 : 19;
    const v = move(
      f,
      start,
      start + 0.3125,
      [1150, 163, 580],
      [1248, 108, 384],
    );
    return (
      <>
        <Camera src="export" view={v} />
        <Aim
          view={v}
          from={[1380, 25]}
          point={png ? [1271, 95] : [1290, 63]}
          when={png ? 16.4375 : 19.3125}
        />
      </>
    );
  }
  if (shot(f, 18)) {
    const v = shot(f, 17.25)
      ? move(f, 16.5, 17.125, [720, 418, 1440], [661, 341, 1080], -0.03)
      : move(f, 17.25, 17.8125, [661, 341, 1080], [991, 319, 798], -0.033);
    return (
      <>
        <Camera src="preview" view={v} />
        <Aim
          view={v}
          from={[796, 260]}
          point={[1193, 383]}
          when={17.875}
          duration={42}
        />
      </>
    );
  }
  if (shot(f, 19)) {
    const v = move(f, 18.125, 18.8125, sheet, [333, 534, 662], -0.04);
    return (
      <Camera src="sheet" view={v}>
        <div
          style={{
            ...pos(479, 528),
            width: 35,
            height: 48,
            border: `4px solid ${blue}`,
            borderRadius: 6,
            opacity: phase(f, 18.6875, 18.8125),
            background: "#2d6cff18",
          }}
        />
      </Camera>
    );
  }
  const v = move(f, 19.375, 19.8125, [720, 450, 841], [720, 450, 603]);
  return (
    <>
      <Camera src="save" view={v} />
      <Aim
        view={v}
        from={[617, 452]}
        point={[855, 516]}
        when={19.875}
        duration={33}
      />
    </>
  );
}

function Reopen({ f }: { f: number }) {
  if (shot(f, 20.25)) {
    const v = move(f, 20, 20.1875, [271, 153, 542], [196, 111, 392]);
    return (
      <>
        <Camera src="file" view={v} />
        <Aim
          view={v}
          from={[147, 22]}
          point={[172, 94]}
          when={20.1875}
          duration={21}
        />
      </>
    );
  }
  if (shot(f, 20.625)) {
    const v = move(f, 20.3125, 20.5625, [720, 450, 890], [720, 543, 645]);
    return (
      <>
        <Camera src="load" view={v} />
        <Aim
          view={v}
          from={[629, 439]}
          point={[897, 648]}
          when={20.5625}
          duration={26}
        />
      </>
    );
  }
  const v = move(f, 20.625, 20.875, opening, [233, 342, 242]);
  return (
    <>
      <Camera
        src={shot(f, 20.75) ? "modified" : "reopen"}
        view={v}
        crop={smallBar}
      />
      <Aim
        view={v}
        from={[245, 376]}
        point={[281, 347]}
        when={20.75}
        duration={15}
      />
    </>
  );
}

function Platforms({ f }: { f: number }) {
  if (shot(f, 22)) {
    const v = move(f, 21.0625, 21.6875, full, [451, 329, 902], -0.025);
    return (
      <>
        <Camera src="home" view={v} />
        <Aim
          view={v}
          from={[377, 445]}
          point={[220, 445]}
          when={21.9375}
          duration={42}
        />
      </>
    );
  }
  if (shot(f, 23)) {
    const v = move(f, 22.0625, 22.625, full, [451, 395, 902], -0.02);
    return (
      <>
        <Camera src="download" view={v} />
        <Aim
          view={v}
          from={[523, 465]}
          point={[617, 584]}
          when={22.9375}
          duration={38}
        />
      </>
    );
  }
  if (shot(f, 23.75))
    return (
      <>
        <Camera
          src="git"
          view={move(f, 23.0625, 23.4375, full, [548, 437, 579], -0.012)}
        >
          <div
            style={{
              ...pos(342, 418),
              width: 163,
              height: 79,
              borderRadius: 6,
              border: `2px solid ${blue}`,
              background: "#2972f51a",
              opacity: phase(f, 23.3125, 23.4375),
            }}
          />
        </Camera>
        <div
          style={{
            position: "absolute",
            right: 86,
            bottom: 82,
            color: ink,
            fontSize: 42,
            fontWeight: 600,
            opacity: phase(f, 23.375, 23.5),
          }}
        >
          JS 内核 · React 组件
        </div>
      </>
    );
  // 导出图中的 3 对齐开场 B 的横纵坐标，然后直接接原始实测光标。
  const endW = 690;
  const [x, y] = project(opening, [281, 347]);
  return (
    <Camera
      src="sheet"
      view={move(
        f,
        23.75,
        24,
        [760, 600, 1510],
        [
          496 - ((x - 960) * endW) / 1920,
          552 - ((y - 540) * endW) / 1920,
          endW,
        ],
      )}
    />
  );
}

function Sequence58({ f }: { f: number }) {
  if (shot(f, 2)) return <Opening f={f} />;
  if (shot(f, 3)) return <Logo58 />;
  if (shot(f, 5.0625)) return <ThirdBeat f={f} />;
  if (shot(f, 6)) return <AddNote f={f} />;
  if (shot(f, 9)) return <Performance f={f} />;
  if (shot(f, 10)) return <Chord f={f} />;
  if (shot(f, 12)) return <Vocals f={f} />;
  if (shot(f, 16)) return <Performance f={f} />;
  if (shot(f, 20)) return <Export f={f} />;
  if (shot(f, 21)) return <Reopen f={f} />;
  if (shot(f, 24)) return <Platforms f={f} />;
  return shot(f, 25) ? <Opening f={f} /> : <Logo58 end />;
}

// 试听结束后再起转场，最后一拍的光标与谱面完整保留到小节线。
const listenEnds = [2, 16, 25].map(frame);
function Film58() {
  const f = useCurrentFrame();
  const hold = listenEnds.find((end) => f >= end && f < end + 11);
  return (
    <AbsoluteFill
      style={{
        background: "white",
        overflow: "hidden",
        fontFamily: '"Helvetica Neue", "PingFang SC", sans-serif',
      }}
    >
      <Audio src={staticFile("ideal-58.flac")} />
      {hold === undefined ? (
        <Sequence58 f={f} />
      ) : (
        <Freeze frame={hold - 1}>
          <Sequence58 f={hold - 1} />
        </Freeze>
      )}
      <Caption58 a={5.0625} b={5.75} top={68}>
        后半拍，弹二弦三品
      </Caption58>
      <Caption58 a={11.625} b={12.375}>
        跟着 58 BPM，从第九小节弹起
      </Caption58>
      <Caption58 a={16.125} b={16.875}>
        一张 PNG，发给琴友就能弹
      </Caption58>
      <Caption58 a={16.875} b={17.875}>
        先看 A4 排版，再选要导出的页
      </Caption58>
      <Caption58 a={18} b={18.9375}>
        三品也印在谱上了
      </Caption58>
      <Caption58 a={19} b={20}>
        存成 .lxm，改编谱还能继续编辑
      </Caption58>
      <Caption58 a={20.625} b={21} top={62}>
        再打开，接着写
      </Caption58>
      <Caption58 a={21} b={21.9375}>
        打开网页，就能在线写谱
      </Caption58>
      <Caption58 a={22} b={22.625}>
        Mac 和 Windows 都能离线用
      </Caption58>
      <Caption58 a={23} b={23.75}>
        我也把写谱的工具开源了
      </Caption58>
      {[frame(3), frame(21), ...listenEnds.map((end) => end + 11)].map(
        (center) => (
          <Sweep key={center} center={center} />
        ),
      )}
    </AbsoluteFill>
  );
}

registerRoot(() => (
  <Composition
    id="Ideal58"
    component={Film58}
    durationInFrames={frame(27)}
    fps={30}
    width={1920}
    height={1080}
  />
));
