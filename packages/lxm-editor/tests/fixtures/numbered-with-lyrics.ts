import source from "../../example/example-mvp7.2";

/**
 * 仅给依赖歌词锚点的测试附加占位字。前两小节覆盖跨小节录入，第四、八小节
 * 覆盖双行文字的上下边界，保留纯 TAB 小节以便独立检查横梁收边。
 */
export function createNumberedWithLyrics() {
  const document = structuredClone(source);
  const measures = document.score.tracks[0]!.measures;
  for (const index of [0, 1, 3, 7]) {
    const measure = measures[index]!;
    const verses = index < 2 ? ([1] as const) : ([1, 2] as const);
    measure.lyrics = measure.numberedVoice.events.flatMap(({ id }) =>
      verses.map((verse) => ({
        id: `label-${id}-${verse}`,
        eventId: id,
        verse,
        text: verse === 1 ? "甲" : "乙",
      })),
    );
  }
  return document;
}
