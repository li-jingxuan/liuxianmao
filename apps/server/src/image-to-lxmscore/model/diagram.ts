import { z } from 'zod'

// 保留模型读到的原始数字，范围、窗口和横按冲突由合谱逐图校验。
// 否则一个越界指号会使整页的严格输出失败，连已识别好的 TAB 也无法保留。
const finger = z.union([z.number(), z.literal('T')]).nullable()

/** 页内图号只由本页有图的拍引用。数组按原图顺序读，弦号方向只在合谱时转换一次。 */
export const diagramSchema = z
  .object({
    id: z.number(),
    visibility: z.enum(['clear', 'partial']),
    order: z.enum(['6-1', '1-6']).nullable(),
    startFret: z.number().nullable(),
    frets: z.array(z.union([z.number(), z.literal('x')]).nullable()),
    fingers: z.array(finger),
    barres: z.array(
      z
        .object({
          fret: z.number(),
          minString: z.number(),
          maxString: z.number(),
          finger
        })
        .strict()
    )
  })
  .strict()

export type RecognizedDiagram = z.infer<typeof diagramSchema>

export const diagramInstructions = `每页 diagrams 只收录实际印出的和弦指法图，无图填 []。id 为本页从 1 开始的唯一整数。同图可复用，同名不同把位、指号或横按分配不同 id。每次印图都在对应拍写 chord 名称和 diagramRef 图号，每拍至多一个和弦。只有名称时 diagramRef 填 null，沿用上拍或前页的和弦时两项都填 null，不要复制前图。
先核对图的方向。普通正视图左至右从低音 6 弦到高音 1 弦，order 为 6-1，反向为 1-6，不能确认填 null。frets 和 fingers 分别按图中从左到右的顺序写六项。图上 x 是禁奏，区别于 TAB 的弹奏 x。空弦写 0，按弦写实际品号，看不清写 null，禁止猜成 x 或 0。startFret 为图中第一格实际品号，明确从琴枕开始写 1，不清楚写 null。不因变调夹另加品位。
指号仅填图中标出的 1 至 4 或 T，未标填 null。只有明确画出横按线或跨弦粗条才写 barres。同品位的独立按点、格线和琴枕均不代表横按，即使通常需要横按也填 []。每条横按写实际品号 fret、覆盖的最小和最大弦号 minString、maxString 及 finger，弦号始终以高音为 1。同时把明确由横按按住的弦写入 frets，有更高按点时取较高品。visibility 清楚为 clear，局部不清为 partial。只抄图上事实，不用常见指法补图，也不把图上按点展开为 TAB 音符。`
