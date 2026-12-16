import {
  GUITAR_STRING_COUNT,
  LXMChordDiagramSchema,
  type ILXMChordDiagram
} from '@liuxianmao/lxm-editor'
import type { RecognizedDiagram } from '../model/diagram.ts'

/**
 * 将原图按 Core 弦序还原。没有候选时只接受原图本身；有候选时只补看不清的格子。
 * 两条路径的最后一步都走 v8 指法校验，保证未知值、非法指号、越窗按点、全禁奏、
 * 横按区间的空弦或低品等都不能写进成品。横按本身不发声，不能拿它替代未知的逐弦品位。
 */
export function resolveDiagram(
  image: RecognizedDiagram,
  candidate?: ILXMChordDiagram
): ILXMChordDiagram | null {
  if (
    image.order === null ||
    image.frets.length !== GUITAR_STRING_COUNT ||
    image.fingers.length !== GUITAR_STRING_COUNT ||
    image.barres.length > 4 ||
    (candidate &&
      image.startFret !== null &&
      image.startFret !== candidate.startFret)
  )
    return null

  const strings = []
  for (let string = 1; string <= GUITAR_STRING_COUNT; string++) {
    const index =
      image.order === '6-1' ? GUITAR_STRING_COUNT - string : string - 1
    const fret = image.frets[index]
    const finger = image.fingers[index]
    const point = candidate?.strings[string - 1]
    if (
      point &&
      ((fret !== null && point.fret !== fret) ||
        (finger !== null && point.finger !== null && point.finger !== finger))
    )
      return null
    strings.push({
      string,
      fret: fret ?? point?.fret,
      // 未标指号不是缺少音高。局部补图也保留原图的 null，避免给原作者添加手指标注。
      finger
    })
  }

  // 模型返回的横按端点已是实际弦号，无需随数组反向。局部图只约束明确可见的横按，
  // 候选的同一条横按不能拿来匹配两条重复记录，也不能覆盖图上明确写出的指号。
  const barres = (candidate?.barres ?? image.barres).map((barre) => ({
    ...barre
  }))
  if (candidate) {
    const matched = new Set<number>()
    for (const visible of image.barres) {
      const index = barres.findIndex(
        (barre) =>
          barre.fret === visible.fret &&
          barre.minString === visible.minString &&
          barre.maxString === visible.maxString
      )
      if (index < 0 || matched.has(index)) return null
      matched.add(index)
      const barre = barres[index]
      if (
        visible.finger !== null &&
        barre.finger !== null &&
        visible.finger !== barre.finger
      )
        return null
      barre.finger = visible.finger
    }
  }
  const result = LXMChordDiagramSchema.safeParse({
    startFret: image.startFret ?? candidate?.startFret,
    fretCount: 5,
    strings,
    barres
  })
  return result.success ? result.data : null
}

/** 同一把位重复印图只算一个候选。手指标记、横按不同则仍有歧义，不能只按音高合并。 */
export function diagramKey(diagram: ILXMChordDiagram): string {
  return JSON.stringify([
    diagram.startFret,
    diagram.strings.map(({ fret, finger }) => [fret, finger]),
    diagram.barres
      .map(({ fret, minString, maxString, finger }) =>
        [fret, minString, maxString, finger].join('/')
      )
      .sort()
  ])
}
