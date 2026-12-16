import { LXM_RHYTHM_BASES } from '@liuxianmao/lxm-editor'
import { z } from 'zod'

/**
 * 严格约束模型返回的字段，保留局部读错的音级、附点数、段号等原值供合谱逐项复核。
 * 看不清的字仍占原段的位置。时长未知也必须显式报告，避免丢掉空白后整段提前。
 */
export const numberedEventSchema = z
  .object({
    kind: z.enum(['notes', 'rest', 'continuation', 'gap']),
    tokens: z.array(z.string()),
    rhythm: z
      .object({ base: z.enum(LXM_RHYTHM_BASES), dots: z.number() })
      .strict()
      .nullable(),
    lyrics: z.array(
      z.object({ verse: z.number(), text: z.string().nullable() }).strict()
    )
  })
  .strict()

// 只使用原图页内位置。多音中延音线精确到音项，连音线与延长记号只引用事件。
// 跨页时一端为 null，另一端仍由本页的小节和原始事件序号定位，禁止模型猜测页号。
const event = z.object({ measure: z.number(), event: z.number() }).strict()
const item = event.extend({ item: z.number() })
export const numberedMarkSchema = z.union([
  z.object({ type: z.literal('fermata'), at: event }).strict(),
  z
    .object({
      type: z.literal('slur'),
      from: event.nullable(),
      to: event.nullable()
    })
    .strict(),
  z
    .object({
      type: z.literal('tie'),
      from: item.nullable(),
      to: item.nullable()
    })
    .strict()
])

export type RecognizedNumberedEvent = z.infer<typeof numberedEventSchema>
export type RecognizedNumberedMark = z.infer<typeof numberedMarkSchema>

export const numberedInstructions = `逐小节独立转录与 TAB 配套的简谱和歌词。按音乐时间从小节起点列出 numberedEvents，按简谱自己的减时线、附点和拍号读 rhythm，核对总时长（含弱起、短尾），不要按 TAB 拍数拆分、拉伸或推算旋律。没有简谱和歌词填 []，无词前奏仍须照录 0。
普通音 kind=notes，tokens 按从下到上列出同时发声的 1 至 8 个音级。每项用 1 至 7，可前缀 #、b、n 表示升、降、还原，后缀 1 至 3 个 ' 表示高八度点或 1 至 2 个 . 表示低八度点。音符右侧的时值附点只计入 rhythm.dots。休止 rest 写 ["0"]，明确的延音短横 continuation 写 ["-"]，每个短横单独一项，rhythm 填 null，合谱按当前拍号一个无附点分母单位计时。
可确定时长的前导、中间及尾部留白逐段以 gap、tokens=[] 和对应 rhythm 表示。只有歌词时也用 gap 占据确定的歌词位置。无法确定时长填 rhythm=null，不猜成休止。每项 lyrics 仅列本位置各段歌词，verse 从 1 到 4，text 照录对应字词，看不清填 null，无词填 []。歌词只放在 notes 或 gap 上，不因漏字移动后续歌词。排除页眉、广告、水印等非歌词文字。
简谱记号写入 numberedMarks，无则 []。每个端点 measure 为本页小节序号，event 为该小节 numberedEvents 序号（含 gap），均从 1 开始。延长记号 fermata 用 at 指向单个音或休止；连音线 slur 用 from、to 指向两个普通音事件；延音线 tie 连接时间相邻的同音高音项，from、to 各增加 item 指明 tokens 中从 1 开始的音项序号。页内跨行也只在起点小节记一次。弧线伸出页尾时在末小节记 to=null，从前页接入时在首小节记 from=null，保留本页可见端点，不能两端都填 null。`
