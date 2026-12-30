import type { AudioAnalysis, AudioResult } from '@liuxianmao/lxm-editor'
import type { VocalAlignment } from './vocal.ts'

/**
 * 识别和编谱之间只传已对齐的原音证据。字跟随主唱起音，跨窗、跨小节的拖腔
 * 只绑一次；伴奏区间为原音绝对帧，左闭右开。未辨认的方向、实音不填默认值，
 * 未听到的段落也不靠前一个和弦续写。编配产生的具体指法不反写为听音结果。
 */
export interface LayerEvidence {
  lyrics: { noteId: string; text: string }[]
  /** 缺省为一期原算法。二期编谱只在副本使用已采纳的音高，旋律仍保存原主音。 */
  revision?: 2
  pitch?: import('./pitch-review.ts').PitchReview
  /** 只在二期编谱后生成。连同原帧、校音候选、对字索引、逐遍路线与逐片绑定一起核对。 */
  evidenceDigest?: string
  /** 早期本地试编稿未持久化局部缺口。新稿标明已执行逐窗检查，取件必须逐条核对。 */
  coverageVersion?: 1
  /** 窗号和原答下标回指每个起唱区间；拖腔涉及的后续音仍可定位，不重复存储歌词。 */
  alignments?: VocalAlignment[]
  /** 选区 PCM 提取的起音绝对帧，只证明该时刻有起伏，不能直接证明吉他弦号或扫弦方向。 */
  pulseFrames?: number[]
  /** 仅传递能定位到原音的演奏技巧：MIDI 为实响，品位为含夹位的绝对品。
   * 无此字段的旧答不推测技巧；编配器须另验弦位与起止，无法落谱时保留听写疑点。 */
  techniques?: import('./vocal-schema.ts').GuitarTechniqueEvidence[]
  accompaniment: {
    startFrame: number
    endFrame: number
    kind: 'pluck' | 'strum'
    direction?: 'up' | 'down'
    midi?: number
  }[]
}

/** 保留 v1 原音时间轴、旋律和疑点，旧成品不存在 performance，不从和弦推测声部。 */
export type LayerAnalysis = AudioAnalysis & { performance: LayerEvidence }

/**
 * 分层谱按独立编谱版本回读。人声的 numberedItemId 必须指向实际简谱音，
 * tabNoteId 用空串明确没有同音 TAB；不得拿同时发声的伴奏音冒充人声。
 */
export type LayerResult = AudioResult & {
  analysis: LayerAnalysis
  compilerVersion: 'layered-1' | 'layered-2'
  /** 仅在二期确实折叠时提供。绑定中的 measure 是录音遍序，不能直接索引书写谱。 */
  structureVisits?: import('./structure.ts').StructureVisit[]
}

/**
 * 对外版本独立于内部使用的 v1 时间轴。旧客户端识别到未知分析版本时会直接
 * 下载、添加已验证的 LXM 原文；若仍发布 v1，它会在加载时用旋律 TAB 覆盖分层谱。
 */
export type PublishedLayerResult = Omit<LayerResult, 'analysis'> & {
  analysis: Omit<LayerAnalysis, 'schemaVersion'> & { schemaVersion: 2 }
}
