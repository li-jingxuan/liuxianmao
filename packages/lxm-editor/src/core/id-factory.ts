/** 集中式实体 ID 工厂，确保复制或插入不会与文档现有实体冲突。 */
import type { ILXMDocument } from './types'

export interface ILXMIdFactory {
  createMeasureId(): string
  createBeatId(): string
  createNoteId(): string
  createChordSymbolId(): string
  createLyricId(): string
  createTechniqueId(): string
  createTupletId(): string
  createNumberedEventId(): string
  createNumberedItemId(): string
  createNumberedTupletId(): string
  createNumberedMarkId(): string
  createJumpMarkId(): string
  createRepeatEndingId(): string
  createRepeatEndingGroupId(): string
}

/** 收集所有可持久化实体 ID；不同实体类型同样禁止重名，便于后续引用。 */
const collectEntityIds = (document: ILXMDocument): Set<string> =>
  new Set([
    document.score.id,
    ...document.score.tracks.flatMap((track) => [
      track.id,
      ...track.numberedMarks.map((mark) => mark.id),
      ...track.techniques.map((technique) => technique.id),
      ...(track.repeatEndingGroups ?? []).flatMap((group) => [
        group.id,
        ...group.endings.map(({ id }) => id)
      ]),
      ...track.measures.flatMap((measure) => [
        measure.id,
        ...(measure.jumpMarks ?? []).flatMap((mark) =>
          // 预留悬空引用，防止导入外部文件后创建的记号碰巧复用旧 ID。
          [mark.id, mark.segnoId, mark.toCodaId, mark.codaId].filter(
            (id): id is string => Boolean(id)
          )
        ),
        ...measure.numberedVoice.tuplets.map((g) => g.id),
        ...measure.numberedVoice.events.flatMap((e) => [
          e.id,
          ...e.items.map((i) => i.id)
        ]),
        ...measure.tuplets.map((group) => group.id),
        ...measure.chordSymbols.map((symbol) => symbol.id),
        ...measure.lyrics.map((lyric) => lyric.id),
        ...measure.beats.flatMap((beat) => [
          beat.id,
          ...beat.notes.map((note) => note.id)
        ])
      ])
    ])
  ])

/**
 * 基于当前 documentRevision 生成可预测 ID。
 *
 * 即使同一 revision 内连续创建多个实体，也会通过已分配集合递增后缀，避免 UI
 * 自行拼接 ID 或依赖随机数导致测试不可复现。
 */
export const createDocumentIdFactory = (
  document: ILXMDocument
): ILXMIdFactory => {
  const used = collectEntityIds(document)
  const nextSuffixes = new Map<string, number>()
  const create = (kind: string) => {
    const prefix = `${kind}-${document.documentRevision + 1}`
    // 已分配 ID 不会释放，各类型只需从上次位置继续检查全局碰撞。
    let suffix = nextSuffixes.get(kind) ?? 1
    while (used.has(`${prefix}-${suffix}`)) suffix += 1
    const id = `${prefix}-${suffix}`
    used.add(id)
    nextSuffixes.set(kind, suffix + 1)
    return id
  }
  return {
    createMeasureId: () => create('measure'),
    createBeatId: () => create('beat'),
    createNoteId: () => create('note'),
    createChordSymbolId: () => create('chord'),
    createLyricId: () => create('lyric'),
    createTechniqueId: () => create('technique'),
    createTupletId: () => create('tuplet'),
    createNumberedEventId: () => create('numbered-event'),
    createNumberedItemId: () => create('numbered-item'),
    createNumberedTupletId: () => create('numbered-tuplet'),
    createNumberedMarkId: () => create('numbered-mark'),
    createJumpMarkId: () => create('jump-mark'),
    createRepeatEndingId: () => create('repeat-ending'),
    createRepeatEndingGroupId: () => create('repeat-ending-group')
  }
}
