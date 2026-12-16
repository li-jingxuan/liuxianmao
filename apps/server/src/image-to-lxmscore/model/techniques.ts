import {
  LXM_ARPEGGIO_DIRECTIONS,
  LXM_STROKE_DIRECTIONS
} from '@liuxianmao/lxm-editor'
import { z } from 'zod'

// 页内连接由起点所在小节记录，终点是页内小节号和该小节中的拍序号。
// 跨页时模型只能看见本侧端点，单独报告出页或入页，不能猜另一张图的编号。
const note = { beat: z.number(), string: z.number() }
const traversal = {
  beat: z.number(),
  minString: z.number(),
  maxString: z.number()
}
const end = { toMeasure: z.number(), toBeat: z.number() }
const edge = z.enum(['outgoing', 'incoming'])
const range = z.enum(['palmMute', 'letRing', 'traversalTie'])
const stroke = z.enum(LXM_STROKE_DIRECTIONS)

/**
 * 每个原图标记只返回一项。相同形状的技巧共用严格对象，保持 SDK 的 anyOf 输出。
 * 沿用原有击弦目标拍和琶音箭头协议。数字先保留模型读数，由合谱按实际谱位校验，
 * 避免某一处辅助品或弦号不清导致整页丢失，旧协议中的非法引用仍走原错误路径。
 */
export const techniqueSchema = z.union([
  z.strictObject({ type: z.literal('hammerOn'), ...note }),
  z.strictObject({
    type: z.literal('arpeggio'),
    ...traversal,
    direction: z.enum(LXM_ARPEGGIO_DIRECTIONS)
  }),
  z.strictObject({ type: z.literal('strum'), ...traversal, stroke }),
  z.strictObject({ type: z.literal('pickStroke'), beat: z.number(), stroke }),
  z.strictObject({ type: z.literal('bend'), ...note, semitones: z.number() }),
  z.strictObject({
    type: z.literal('trill'),
    ...note,
    auxiliaryFret: z.number()
  }),
  z.strictObject({
    type: z.enum([
      'vibrato',
      'naturalHarmonic',
      'artificialHarmonic',
      'tapping'
    ]),
    ...note
  }),
  z.strictObject({
    type: z.enum(['pullOff', 'slideUp', 'slideDown', 'tie']),
    ...note,
    ...end
  }),
  z.strictObject({ type: range, beat: z.number(), ...end }),
  z.strictObject({
    type: z.enum(['hammerOn', 'pullOff', 'slideUp', 'slideDown', 'tie']),
    ...note,
    edge
  }),
  z.strictObject({ type: range, beat: z.number(), edge })
])

export type RecognizedTechnique = z.infer<typeof techniqueSchema>

export const techniqueInstructions = `每小节 techniques 只抄 TAB 实际标出的演奏技巧，无标记填 []。beat 是本小节 beats 中从 1 开始的拍序号，string 是弦号。单音技巧填 beat 和 string，推弦 bend 另填 semitones（半音 1、全音 2），颤音奏 trill 另填辅助品 auxiliaryFret，揉弦 vibrato、自然泛音 naturalHarmonic、人工泛音 artificialHarmonic、点弦 tapping 只标起音。
同页 H 击弦用 {"type":"hammerOn","beat":2,"string":1} 这种格式，beat 特指目标音。P 勾弦 pullOff、上滑 slideUp、下滑 slideDown、逐弦延音线 tie 填起音 beat 和 string，另填终点 toMeasure（从本页第 1 小节起数）和 toBeat（该小节拍序号）。保留两端原音符。按拍印出的延音短横各保留一个带 fret 为 - 的拍，不另造延音线。
直箭头扫弦 strum 和波浪箭头琶音 arpeggio 各占一个 beat，填覆盖的较小弦号 minString 和较大弦号 maxString。扫弦填 stroke（从 6 弦往 1 弦为 down，反向 up），琶音填 direction（低音往高音 ascending，反向 descending）。单音拨片方向 pickStroke 只填 beat 和 stroke。每个箭头分别保留时值和实际写出的音符，只画箭头时 notes 填 []，即使有清楚的和弦图也禁止展开成品位或 x。
闷音 palmMute、持续响弦 letRing、相邻两个扫弦或琶音箭头间的延音弧线 traversalTie 都填起点 beat、终点 toMeasure 和 toBeat。两个箭头仍各自记录，整组弧线只记一项。同页跨行仍按页内编号。
连接或区间明确伸出页尾或自页首接入时（含 H），只填 type、本页可见端点 beat、逐弦连接的 string 和 edge（出页 outgoing，入页 incoming），不填对页编号。禁止凭相邻音或相同箭头猜连接。以上可表达的技巧和纯箭头不属于 unsupportedReason。`
