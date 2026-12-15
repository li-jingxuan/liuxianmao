import {
  AbsoluteFill,
  Audio,
  Composition,
  registerRoot,
  staticFile,
  useCurrentFrame,
} from "remotion";
import {
  Brand,
  Camera,
  Caption,
  Label,
  Playhead,
  Wipe,
  blue,
  ease,
  mix,
  pos,
} from "./graphics";

type View = [number, number, number];
const closeUp: View = [230, 340, 261];
const firstBar = [120, 272, 220, 136] as const;
const trio: View = [401, 355, 620];
const ninth: [number, number, number, number] = [554, 478, 219, 211];

// Interpolate zoom logarithmically so that a large push never accelerates into the cut.
function move(f: number, from: number, to: number, a: View, b: View): View {
  const t = ease(f, from, to);
  const w = a[2] * (b[2] / a[2]) ** t;
  const travel = a[2] === b[2] ? t : (w - a[2]) / (b[2] - a[2]);
  return [mix(a[0], b[0], travel), mix(a[1], b[1], travel), w];
}

function ListenAgain({ f }: { f: number }) {
  const reprise = f >= 2640,
    original = f < 80;
  return (
    <>
      <Camera
        src={original ? "original" : "modified"}
        crop={[...firstBar]}
        view={closeUp}
      >
        <Playhead bar={original ? "A" : "1"} time={f % 80} top={333} />
      </Camera>
      {!reprise && (
        <>
          <Label>
            <span style={{ color: blue, fontSize: 54 }}>
              {original ? "A" : "B"}
            </span>
            {original ? "原谱" : "改编"}
          </Label>
          <div
            style={{
              position: "absolute",
              right: 98,
              top: 76,
              fontWeight: 600,
              fontSize: 49,
              color: "#0b2046",
            }}
          >
            哪一拍变了？
          </div>
        </>
      )}
    </>
  );
}

function Edit({ f }: { f: number }) {
  if (f < 320)
    return (
      <>
        <Camera
          src={f < 302 ? "workspace" : "third"}
          crop={f < 302 ? undefined : [...firstBar]}
          view={move(f, 256, 299, [720, 405, 1440], closeUp)}
          mouse={[271, 347, 302]}
        />
        <Caption start={244}>我想多弹一个音</Caption>
      </>
    );
  if (f < 400) {
    // Both screenshots contain the same templates, offset by the real inspector scroll.
    const y = mix(514, 983, ease(f, 356, 379));
    return (
      <Camera
        src={f < 360 ? "pattern" : "apply"}
        view={[1260, f < 360 ? y : y - 245, 360]}
        mouse={f < 369 ? [1343, 516, 345] : [1372, 792, 388]}
      />
    );
  }
  if (f < 510) {
    const detail: View = [232, 343, 240];
    const key = ease(f, 436, 445) * (1 - ease(f, 468, 478));
    const press = Math.max(0, 1 - Math.abs(f - 450) / 5);
    return (
      <>
        <Camera
          src={f < 429 ? "split" : f < 450 ? "empty" : "filled"}
          crop={[...firstBar]}
          view={
            f < 450
              ? move(f, 400, 424, closeUp, detail)
              : move(f, 466, 507, detail, closeUp)
          }
          mouse={[281, 347, 429]}
        />
        <div
          style={{
            ...pos(1515, 88 + press * 9),
            opacity: key,
            transform: `scale(${0.87 + 0.13 * key})`,
            background: blue,
            color: "white",
            fontSize: 78,
            fontWeight: 650,
            borderRadius: 26,
            width: 130,
            height: 118,
            display: "grid",
            placeItems: "center",
            boxShadow: `0 ${13 - 9 * press}px #1338ac,0 16px 20px #113b9a26`,
          }}
        >
          3
        </div>
      </>
    );
  }
  if (f < 560)
    return (
      <Camera
        src="listen"
        view={move(f, 510, 545, [1150, 164, 580], [1240, 110, 390])}
        mouse={[1283, 68, 549]}
      />
    );
  const bar = f < 640 ? "1" : f < 720 ? "2" : "3";
  return (
    <Camera src="intro" crop={[118, 272, 559, 175]} view={trio}>
      <Playhead bar={bar} time={f % 80} top={332} />
    </Camera>
  );
}

function Chords({ f }: { f: number }) {
  const diagram: View = [400, 351, 604];
  return (
    <>
      {f < 820 ? (
        <Camera
          src="intro"
          crop={[118, 272, 559, 175]}
          view={move(f, 800, 819, trio, diagram)}
          mouse={[377, 306, 818]}
        />
      ) : f < 872 ? (
        <Camera
          src="chords"
          view={move(f, 820, 852, [410, 412, 560], [406, 412, 523])}
          mouse={[526, 368, 871]}
        />
      ) : f < 932 ? (
        <Camera
          src="name"
          view={[380, 361, 604]}
          crop={[124, 273, 553, 155]}
          mouse={[357, 297, 932]}
        />
      ) : (
        <Camera
          src="chord"
          view={move(f, 944, 979, diagram, trio)}
          crop={[119, 273, 558, 176]}
          mouse={[377, 287, 932]}
        />
      )}
      {f >= 872 && (
        <Caption start={f < 932 ? 872 : 932}>
          {f < 932 ? "仅名称" : "名称与指法"}
        </Caption>
      )}
    </>
  );
}

function Words({ f }: { f: number }) {
  const melody: View = [583, 700, 479],
    lyrics: View = [583, 725, 479];
  return (
    <>
      {f < 985 ? (
        <Camera src="verse" view={melody} mouse={[583, 640, 985]} />
      ) : f < 1050 ? (
        <Camera
          src="melody"
          view={move(f, 985, 1030, melody, [583, 716, 462])}
          mouse={[583, 640, 985]}
        />
      ) : f < 1058 ? (
        <Camera src="verse" view={lyrics} mouse={[583, 672, 1058]} />
      ) : f < 1110 ? (
        <Camera src="lyrics" view={lyrics} mouse={[583, 672, 1058]} />
      ) : (
        <Camera
          src="verse"
          crop={ninth}
          view={move(f, 1110, 1139, [663, 590, 410], [663, 590, 451])}
        />
      )}
      {f >= 1110 && <Caption start={1110}>简谱与歌词</Caption>}
    </>
  );
}

function Practice({ f }: { f: number }) {
  if (f < 1200 || (f >= 1320 && f < 1360)) {
    const restore = f >= 1320;
    return (
      <>
        <Camera
          src={f >= 1162 && f < 1348 ? "slow" : "tempo"}
          view={
            restore
              ? [508, 160, 570]
              : move(f, 1140, 1176, [427, 188, 668], [508, 160, 570])
          }
          mouse={restore ? [688, 68, 1348] : [581, 68, 1162]}
        />
        <Caption start={restore ? 1320 : 1140}>
          {restore ? "恢复原速" : "慢一点听"}
        </Caption>
      </>
    );
  }
  const slow = f < 1320,
    lower = f >= 1520;
  const bar = f < 1440 ? "9" : f < 1520 ? "10" : f < 1600 ? "11" : "12";
  return (
    <>
      <Camera
        src={lower ? "line" : "verse"}
        view={
          lower ? [343, 490, 504] : slow ? [663, 590, 420] : [780, 590, 504]
        }
        crop={
          lower ? [125, 373, 440, 219] : slow ? ninth : [554, 478, 454, 211]
        }
      >
        <Playhead
          bar={bar}
          time={slow ? (f - 1200) / 1.5 : f % 80}
          top={lower ? 444 : 544}
        />
      </Camera>
      {f < 1440 && (
        <Caption start={slow ? 1200 : 1360}>
          {slow ? "60 BPM" : "90 BPM"}
        </Caption>
      )}
    </>
  );
}

function PublishScore({ f }: { f: number }) {
  if (f < 1740 || (f >= 2000 && f < 2042)) {
    const png = f < 1740;
    return (
      <>
        <Camera
          src="export"
          view={move(
            f,
            png ? 1680 : 2000,
            png ? 1718 : 2032,
            [1170, 152, 540],
            [1248, 108, 384],
          )}
          mouse={png ? [1270, 95, 1729] : [1300, 62, 2040]}
        />
        <Caption start={png ? 1680 : 2000}>
          {png ? "导出图片" : "可编辑的原谱 · .lxm"}
        </Caption>
      </>
    );
  }
  if (f < 1880)
    return (
      <Camera
        src="preview"
        view={move(f, 1770, 1850, [720, 418, 1440], [991, 319, 798])}
        mouse={[1193, 383, 1868]}
      />
    );
  if (f < 2000)
    return (
      <>
        <Camera
          src="sheet"
          view={move(f, 1896, 1984, [1240, 697.5, 2480], [333, 534, 662])}
        />
        <Caption start={1880}>把这张谱发给琴友</Caption>
      </>
    );
  if (f < 2120)
    return (
      <Camera
        src="save"
        view={move(f, 2042, 2097, [720, 450, 845], [720, 450, 591])}
        mouse={[855, 516, 2111]}
      />
    );
  if (f < 2160)
    return (
      <Camera
        src="file"
        view={move(f, 2120, 2145, [271, 153, 542], [196, 111, 392])}
        mouse={[176, 94, 2147]}
      />
    );
  if (f < 2240)
    return (
      <Camera
        src="load"
        view={move(f, 2175, 2212, [720, 450, 890], [720, 543, 643])}
        mouse={[897, 648, 2214]}
      />
    );
  return (
    <>
      <Camera
        src={f < 2253 ? "modified" : "reopen"}
        crop={[...firstBar]}
        view={move(f, 2240, 2305, closeUp, [241, 344, 240])}
        mouse={[281, 347, 2253]}
      />
      <Caption start={2240}>打开原谱，接着写</Caption>
    </>
  );
}

function Sources({ f }: { f: number }) {
  if (f < 2400)
    return (
      <Camera
        src="home"
        view={move(f, 2330, 2396, [720, 405, 1440], [451, 329, 902])}
        mouse={[221, 448, 2399]}
      />
    );
  if (f < 2480)
    return (
      <Camera
        src="download"
        view={move(f, 2402, 2458, [720, 405, 1440], [451, 395, 902])}
        mouse={[616, 585, 2470]}
      />
    );
  if (f < 2560)
    return (
      <>
        <Camera
          src="git"
          view={move(f, 2492, 2540, [720, 405, 1440], [548, 437, 579])}
        >
          <div
            style={{
              ...pos(342, 418),
              width: 163,
              height: 79,
              borderRadius: 7,
              border: `2px solid ${blue}`,
              background: "#2972f51a",
              opacity: ease(f, 2528, 2541),
            }}
          />
        </Camera>
        <Caption start={2480}>我也把写谱的工具开源了</Caption>
        <div
          style={{
            position: "absolute",
            right: 86,
            bottom: 70,
            color: "#0b2046",
            fontSize: 42,
            fontWeight: 600,
            opacity: ease(f, 2510, 2525),
          }}
        >
          JS 内核 · React 组件
        </div>
      </>
    );
  return (
    <Camera
      src="sheet"
      view={move(f, 2565, 2639, [1240, 697.5, 2480], [333, 534, 662])}
    />
  );
}

function Film() {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{
        background: "white",
        overflow: "hidden",
        fontFamily: '"Helvetica Neue", "PingFang SC", sans-serif',
      }}
    >
      <Audio src={staticFile("ideal.flac")} />
      {f < 160 ? (
        <ListenAgain f={f} />
      ) : f < 240 ? (
        <Brand />
      ) : f < 800 ? (
        <Edit f={f} />
      ) : f < 980 ? (
        <Chords f={f} />
      ) : f < 1140 ? (
        <Words f={f} />
      ) : f < 1680 ? (
        <Practice f={f} />
      ) : f < 2320 ? (
        <PublishScore f={f} />
      ) : f < 2640 ? (
        <Sources f={f} />
      ) : f < 2720 ? (
        <ListenAgain f={f} />
      ) : (
        <Brand end />
      )}
      {[160, 240, 1680, 2240, 2720].map((cut) => (
        <Wipe key={cut} cut={cut} />
      ))}
    </AbsoluteFill>
  );
}

registerRoot(() => (
  <Composition
    id="Ideal"
    component={Film}
    width={1920}
    height={1080}
    durationInFrames={2880}
    fps={30}
  />
));
