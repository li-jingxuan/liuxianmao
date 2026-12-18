import {
  AbsoluteFill,
  Audio,
  Composition,
  registerRoot,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { frame, ink } from "./stage";
import { Prelude, Signature } from "./strings";
import { Unfold, Write, Chords } from "./writing";
import { Sing, Play, Publish, Platforms } from "./performance";

// 分段仅改变画面，不切割音乐。拍号固定 4/4，所有组件读取全片绝对帧，包括跟弹光标。
function Film() {
  const f = useCurrentFrame();
  const Shot =
    f < frame(2)
      ? Prelude
      : f < frame(4)
        ? Unfold
        : f < frame(8)
          ? Write
          : f < frame(12)
            ? Chords
            : f < frame(16)
              ? Sing
              : f < frame(20)
                ? Play
                : f < frame(22)
                  ? Publish
                  : f < frame(24)
                    ? Platforms
                    : Signature;
  return (
    <AbsoluteFill
      style={{
        overflow: "hidden",
        color: ink,
        fontFamily:
          '"Helvetica Neue", "PingFang SC", "Microsoft YaHei", sans-serif',
        background: "#eef6ff",
      }}
    >
      <Audio src={staticFile("req026/ideal.flac")} />
      <Shot />
    </AbsoluteFill>
  );
}
registerRoot(() => (
  <Composition
    id="FromScoreToSong"
    component={Film}
    durationInFrames={frame(26)}
    width={1920}
    height={1080}
    fps={30}
  />
));
