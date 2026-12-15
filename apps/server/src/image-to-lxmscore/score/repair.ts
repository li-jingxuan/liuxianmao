import {
  GUITAR_STRING_COUNT,
  MAX_FRET,
  type ILXMNote
} from '@liuxianmao/lxm-editor'
import type { RecognizedMeasure } from '../model/types.ts'

type Beat = RecognizedMeasure['beats'][number]
type Note = Pick<ILXMNote, 'string' | 'fret'>

/** 在分配音符 ID 前补全当前拍。只处理可定位到弦的内容，不改动模型原始结果。 */
export function completeNotes(
  source: Beat['notes'],
  review: (message: string) => void
): Note[] | undefined {
  const notes = new Map<number, Note>()
  const duplicates = new Set<number>()
  const uncertain = new Set<number>()
  for (const { string, fret } of source) {
    if (!Number.isInteger(string) || string < 1 || string > GUITAR_STRING_COUNT)
      return
    // 同拍同弦只能有一个音。重复项优先采用明确品位，冲突时保留先识别到的音并提醒核对。
    const existing = notes.get(string)
    const unknown =
      fret === null ||
      (typeof fret === 'number' &&
        (!Number.isInteger(fret) || fret < 0 || fret > MAX_FRET))
    if (existing) {
      duplicates.add(string)
      if (
        !unknown &&
        (uncertain.has(string) ||
          (existing.fret === 'x' && typeof fret === 'number'))
      ) {
        existing.fret = fret
        uncertain.delete(string)
      }
    } else {
      notes.set(string, { string, fret: unknown ? 'x' : fret })
      if (unknown) uncertain.add(string)
    }
  }
  // 等合并完成后再按最终落谱结果报告，避免同时提示占位和已确定品位。
  for (const { string, fret } of notes.values()) {
    if (uncertain.has(string))
      review(`第 ${string} 弦品位不明，已用 x 占位，请核对品位。`)
    else if (duplicates.has(string))
      review(`第 ${string} 弦重复，已合并为 ${fret}，请核对。`)
  }
  return [...notes.values()]
}

/** 只画箭头的谱页常不再逐弦写品位。沿用编辑器的 x 记法，试听可从当前和弦取指法。
 * 已有起音时保留原有弹法，避免把只弹部分弦的琶音改成全弦起音。
 */
export function completeArpeggio(
  notes: ILXMNote[],
  minString: number,
  maxString: number,
  createNoteId: () => string,
  review: (message: string) => void
): void {
  if (
    notes.some(
      ({ string, fret }) =>
        string >= minString && string <= maxString && fret !== '-'
    )
  )
    return
  const added: number[] = []
  for (let string = minString; string <= maxString; string++) {
    // 同弦不能重复，也不覆盖已有延音。整段全是延音时保留原记号交给用户复核。
    if (notes.some((note) => note.string === string)) continue
    notes.push({ id: createNoteId(), string, fret: 'x' })
    added.push(string)
  }
  review(
    added.length
      ? `琶音缺少起音，已在第 ${added.join('、')} 弦补入 x，请核对和弦指法。`
      : '琶音范围内全为延音，已保留原标记，请核对起音。'
  )
}
