import type { AudioAnalysis, AudioIssue } from '@liuxianmao/lxm-editor'
import {
  requireComplete,
  windows,
  type Answer,
  type Window
} from './analysis.ts'
import type { LayerEvidence } from './integration-contract.ts'
import { measureEnvelope } from './pulse.ts'
import {
  vocalSchema,
  vocalText,
  techniqueLabels,
  type GuitarTechniqueEvidence,
  type VocalAnswer
} from './vocal-schema.ts'
export { vocalPrompt, vocalSchema } from './vocal-schema.ts'

type Interval = { startFrame: number; endFrame: number }
type Syllable = Interval & {
  windowId: number
  index: number
  text: string | null
}

/** 窗号及下标回指听写证据，noteIds 保留拖腔的连续主唱音，lyricNoteIds 只列
 * 真正写字的起音。二期额外保存逐起音的原文单元；同音多字靠不同记录的绝对
 * 帧区分，单条外文和无法拆分的合写字都只算一个单元，不从字符数反推字首。 */
export type VocalAlignment = Omit<Syllable, 'text'> & {
  noteIds: string[]
  lyricNoteIds: string[]
  lyricUnits?: string[]
}

/** 仅二期调用。先依照听写顺序拼回每个主唱起音的原文，再与实际落字逐一比对。
 * 同音可重复引用，拖腔尾音不能复写；一条听写拆到多个独立起音时仅允许逐个汉字。
 * 原答的时间、音符连续性和窗归属由集成层另验，这里不需要再访问原音。 */
export function validateVocalUnits({ lyrics, alignments }: LayerEvidence) {
  requireComplete(Array.isArray(alignments) && Array.isArray(lyrics))
  const grouped = new Map<string, string>()
  let lastId: string | undefined
  for (const row of alignments) {
    requireComplete(row)
    const { lyricUnits, lyricNoteIds, noteIds } = row
    requireComplete(
      Array.isArray(lyricUnits) &&
        Array.isArray(lyricNoteIds) &&
        Array.isArray(noteIds) &&
        lyricUnits.length > 0 &&
        lyricUnits.length <= 20 &&
        lyricUnits.length === lyricNoteIds.length &&
        (lyricUnits.length === 1 || lyricUnits.length === noteIds.length)
    )
    for (const [i, unit] of lyricUnits.entries()) {
      const id = lyricNoteIds[i]
      // 同一音的多次独立发音必须相邻。若已经写到另一音又倒退，单靠按 ID
      // 汇总仍能拼回相同文本，却会破坏全曲字序；同一条也不能把同一音拆两次。
      requireComplete(
        typeof id === 'string' &&
          id.length &&
          id === noteIds[i] &&
          (!grouped.has(id) || (i === 0 && id === lastId)) &&
          typeof unit === 'string' &&
          (lyricUnits.length === 1 || /^\p{Script=Han}$/u.test(unit))
      )
      const text = (grouped.get(id) ?? '') + unit
      requireComplete(text.length <= 64)
      grouped.set(id, text)
      lastId = id
    }
    // 重新校验合并前的一条听写，防止拆成多个小单元绕过单条文本的长度和字符约束。
    requireComplete(vocalText.safeParse(lyricUnits.join('')).success)
  }
  requireComplete(grouped.size === lyrics.length)
  let i = 0
  for (const [id, text] of grouped) {
    const lyric = lyrics[i++]
    requireComplete(lyric?.noteId === id && lyric.text === text)
  }
}

// 单独听写时只读取独立答复中的这两个字段；同轮识别的 Answer 也能直接传入。
// 两次真实调用有不同的用量和回执，不能先拼成一份新的“原答”再计算摘要。
type EvidenceAnswer = Pick<Answer, 'windowId' | 'performance'>
type Report = (span: Interval, reason: string) => void

/** 返回的帧以原曲为零点，不能以选区或 30 秒核心窗为零点。窗口末尾可能不足一秒，
 * 校验必须使用实际裁窗长度。四舍五入后不足一帧的区间也不能成为可定位的证据。 */
function interval(w: Window, rate: number, startMs: number, endMs: number) {
  const startFrame = w.left + Math.round((startMs * rate) / 1000)
  const endFrame = w.left + Math.round((endMs * rate) / 1000)
  requireComplete(
    startFrame < endFrame &&
      endFrame <= w.right &&
      endMs <= ((w.right - w.left) * 1000) / rate
  )
  return { startFrame, endFrame }
}

/** 这里只有听觉证据，吉他调弦和实际选用的夹位尚未确定。先核对同弦音程与品差、
 * 上下行方向和字段完整性；编配器再检查实际弦品、落点与发声。泛音不是普通按品
 * 实响，掌根闷音也不能从 X 谱头推断。所有报告均留带时间的校对项，丢弃信息不全
 * 或互相矛盾的演奏候选，以免编配时误写成已经确定的技巧。 */
function appendTechniques(
  target: GuitarTechniqueEvidence[],
  raw: VocalAnswer['techniques'],
  w: Window,
  rate: number,
  report: Report
) {
  for (const item of raw ?? []) {
    const span = interval(w, rate, item.startMs, item.endMs)
    if (span.startFrame < w.start || span.startFrame >= w.end) continue
    const { kind, midi, targetMidi, string, fret, targetFret } = item
    let valid = midi !== null && string !== null && fret !== null
    if (
      kind === 'hammerOn' ||
      kind === 'pullOff' ||
      kind === 'slideUp' ||
      kind === 'slideDown'
    ) {
      const ascending = kind === 'hammerOn' || kind === 'slideUp'
      valid &&=
        midi !== null &&
        fret !== null &&
        targetMidi !== null &&
        targetFret !== null &&
        targetMidi - midi === targetFret - fret &&
        (ascending ? targetFret > fret : targetFret < fret)
    } else if (kind === 'bend') {
      valid &&=
        midi !== null &&
        targetMidi !== null &&
        targetMidi > midi &&
        (targetFret === null || targetFret === fret)
    } else valid &&= targetMidi === null && targetFret === null
    report(
      span,
      `${techniqueLabels[kind]}：${valid ? '请核对实际弦品与发声。' : '弦品或实响证据不足，暂不落谱。'}`
    )
    if (valid && string !== null && midi !== null && fret !== null)
      target.push({
        ...span,
        kind,
        midi,
        string,
        fret,
        ...(targetMidi !== null && { targetMidi }),
        ...(targetFret !== null && { targetFret })
      })
  }
}

/**
 * 段落只对本窗的核心部分作证。相邻两窗连续听到同一奏法时，拼回同一段，避免
 * 编谱器误把第 30 秒当一次新的扫弦。只要有间隙就保持断开；禁止把前段续到空白。
 * 单次有方向的扫弦、有实响的拨弦则按起音归属，不将右窗补听区裁出第二次起音。
 */
function appendGuitar(
  target: LayerEvidence['accompaniment'],
  raw: VocalAnswer['accompaniment'],
  w: Window,
  rate: number
) {
  let previousStart = -1
  for (const { startMs, endMs, kind, midi, direction } of raw) {
    const span = interval(w, rate, startMs, endMs)
    requireComplete(
      startMs >= previousStart &&
        (kind === 'strum' ? midi === null : direction === null)
    )
    previousStart = startMs
    if (span.startFrame >= w.end || span.endFrame <= w.start) continue
    if (midi !== null || direction !== null) {
      if (span.startFrame >= w.start)
        target.push({
          ...span,
          kind,
          ...(midi !== null && { midi }),
          ...(direction !== null && { direction })
        })
      continue
    }
    const startFrame = Math.max(w.start, span.startFrame)
    const endFrame = Math.min(w.end, span.endFrame)
    const last = target.at(-1)
    if (
      last?.kind === kind &&
      last.direction === undefined &&
      last.midi === undefined &&
      last.endFrame === startFrame
    ) {
      last.endFrame = endFrame
    } else target.push({ startFrame, endFrame, kind })
  }
}

/** 两次听写对起唱时刻有小幅分歧时，同一个字可能落在两个核心区。只在相邻窗、
 * 起止均相近且至少半数短区间重合时判为同一字，不能仅凭文本相同吞掉连续重唱。
 * 两份清晰文字相互矛盾时，保留原答和疑点，不任意选一份写入谱面。 */
function appendSyllable(
  target: Syllable[],
  next: Syllable,
  rate: number,
  report: Report
) {
  const last = target.at(-1)
  if (
    last &&
    last.windowId !== next.windowId &&
    next.startFrame - last.startFrame <= rate * 0.12 &&
    Math.abs(next.endFrame - last.endFrame) <= rate * 0.12 &&
    (Math.min(last.endFrame, next.endFrame) - next.startFrame) * 2 >=
      Math.min(last.endFrame - last.startFrame, next.endFrame - next.startFrame)
  ) {
    if (last.text && next.text && last.text !== next.text) {
      target.pop()
      report(last, '相邻窗口对同一字音听写不一致，保留空白待校。')
    } else if (!last.text && next.text) target[target.length - 1] = next
    return
  }
  target.push(next)
}

/** 例如器乐结束时多报了一个字，只有收音末几毫秒碰到主唱。
 * 要求与主唱至少重合 40 ms，极短字或短促起音则按较短区间的一半计算；
 * 若字先于整段人声两个容差以上，不能仅凭拖尾延进人声就跨过休止强绑。 */
function supported(s: Interval, note: Interval, tolerance: number) {
  const shared =
    Math.min(s.endFrame, note.endFrame) -
    Math.max(s.startFrame, note.startFrame)
  return (
    note.startFrame - s.startFrame <= 2 * tolerance &&
    shared >=
      Math.min(
        tolerance / 3,
        (s.endFrame - s.startFrame) / 2,
        (note.endFrame - note.startFrame) / 2
      )
  )
}

type Path = { index: number; note: number; cost: number; previous?: Path }

/**
 * 前字的收尾可能和后一音的开头交叠，逐字就近容易先占用次字唯一的起音。主唱
 * 音符已排序、互不重叠，候选只需检查与字音最早相交的音及其相邻重起，避免把
 * 长拖腔后半段当成首音。对所有可行的单调路径按起点误差累计，每字只保留两个
 * 末端状态。找不到交集时留下空白，不能越过器乐去找另一个可用起音。
 */
function placeSyllables(
  lead: AudioAnalysis['melody'],
  syllables: Syllable[],
  tolerance: number
) {
  let cursor = 0
  let paths: Path[] = []
  const assignment = new Map<number, number>()
  for (const [index, s] of syllables.entries()) {
    if (!s.text) continue
    while (cursor < lead.length && lead[cursor].endFrame <= s.startFrame)
      cursor++
    const first = lead[cursor]
    if (!first || first.startFrame >= s.endFrame) continue
    const candidates: Path[] = []
    for (const note of [cursor, cursor + 1]) {
      const n = lead[note]
      if (!n || !supported(s, n, tolerance)) continue
      if (
        note > cursor &&
        n.startFrame - first.endFrame > tolerance &&
        supported(s, first, tolerance)
      )
        continue
      const distance = Math.abs(n.startFrame - s.startFrame)
      // 超过对字目标后再增加一部分代价；同音共位仅作软约束，不能因此离开有证据
      // 的音。相邻独立起音只有足够近时才值得拆开；只有持续音时保留原字序连写。
      // 不能只为消除共位就放弃本来在 ±120 ms 内的有效匹配。两者都超出时，
      // 保留原有的相对距离权重，避免把字跳到停顿后的起音。
      const local =
        distance +
        Math.max(0, distance - tolerance) / 3 +
        (distance > tolerance ? tolerance * 1.5 : 0)
      let best: Path | undefined
      for (const previous of paths) {
        if (previous.note > note) continue
        const cost =
          previous.cost + local + (previous.note === note ? tolerance * 1.5 : 0)
        if (!best || cost < best.cost) best = { index, note, cost, previous }
      }
      if (!paths.length) candidates.push({ index, note, cost: local })
      else if (best) candidates.push(best)
    }
    if (candidates.length) paths = candidates
  }
  let step: Path | undefined = paths.sort((a, b) => a.cost - b.cost)[0]
  while (step) {
    assignment.set(step.index, step.note)
    step = step.previous
  }
  return assignment
}

/** 只对换气后的歧义首字取局部包络。原音为选区内单声道 16 位，字首与音符为
 * 全曲绝对帧。前置 20 ms 给能量差分预热，左右各看 40 ms，避免重复扫描整曲。
 * 峰值是混音的旁证，不能据此新增主唱音、填词或把原答时间吸到鼓点。 */
function localAttack(
  source: AudioAnalysis['source'],
  pcm: Buffer,
  center: number
) {
  const { startFrame, endFrame, sampleRate } = source
  const left = Math.max(startFrame, center - Math.round(sampleRate * 0.06))
  const right = Math.min(endFrame, center + Math.round(sampleRate * 0.05))
  const { attack, level } = measureEnvelope(
    { ...source, startFrame: left, endFrame: right },
    pcm.subarray(2 * (left - startFrame), 2 * (right - startFrame))
  )
  let peak = 0
  for (let i = 2; i < attack.length; i++) {
    // 很低的噪声底也会有较大的相对升幅，不能作为换气后起唱的支持。
    if (level[i] >= 64) peak = Math.max(peak, attack[i])
  }
  return peak
}

/** 旧路径只按起音距离比较，换气后首字横跨两音时可能跳过已发声的前半段。
 * 仅在主唱、听写两边都有停顿，且两音都能承载拖腔时复查。前段沿用续音的
 * 120 ms 或该音一半的下限，极短音还要有至少 80 ms，避免仅凭擦过前音尾部
 * 的强冲击改绑；后段须覆盖完整 120 ms。前音不能已被上一字占用，不能跨换气、跨未知字
 * 或改动后续字位。原字首有强冲击且后音没有相当的独立冲击才采纳；两者冲突时
 * 保留原路径。时间不变，超过 120 ms 的起音分歧仍由落字逻辑如实提示。 */
function recoverPhraseStarts(
  source: AudioAnalysis['source'],
  pcm: Buffer,
  lead: AudioAnalysis['melody'],
  syllables: Syllable[],
  assignments: Map<number, number>,
  tolerance: number
) {
  requireComplete(pcm.length === 2 * (source.endFrame - source.startFrame))
  for (const [i, s] of syllables.entries()) {
    const cursor = assignments.get(i)
    if (!cursor || !s.text || /^\p{Script=Han}{2,}$/u.test(s.text)) continue
    const first = lead[cursor - 1]
    const second = lead[cursor]
    const previous = syllables[i - 1]
    const stop = Math.min(s.endFrame, syllables[i + 1]?.startFrame ?? Infinity)
    if (
      (previous &&
        (previous.endFrame > first.startFrame ||
          s.startFrame - previous.endFrame <= tolerance)) ||
      (cursor > 1 &&
        first.startFrame - lead[cursor - 2].endFrame <= tolerance) ||
      second.startFrame - first.endFrame > tolerance ||
      s.startFrame < first.startFrame ||
      s.startFrame - first.startFrame > 2 * tolerance ||
      first.endFrame - s.startFrame <
        Math.max(
          (2 * tolerance) / 3,
          Math.min(tolerance, (first.endFrame - first.startFrame) / 2)
        ) ||
      stop - second.startFrame < tolerance ||
      second.endFrame - second.startFrame < tolerance ||
      assignments.get(i + 1) === cursor
    )
      continue
    const onset = localAttack(source, pcm, s.startFrame)
    if (onset >= 1 && localAttack(source, pcm, second.startFrame) < 1)
      assignments.set(i, cursor - 1)
  }
}

/** 以每个字已选出的实际起音为起点，展开连续拖腔，并将同一主唱音的文字按原序合写。 */
function bindLyrics(
  analysis: AudioAnalysis,
  syllables: Syllable[],
  report: Report,
  trace?: VocalAlignment[],
  options?: { version: 2; pcm?: Buffer }
) {
  const lead = analysis.melody.filter((n) => n.voice === 'lead')
  const lyrics = new Map<string, string>()
  const tolerance = analysis.source.sampleRate * 0.12
  const assignments = placeSyllables(lead, syllables, tolerance)
  if (options?.pcm)
    recoverPhraseStarts(
      analysis.source,
      options.pcm,
      lead,
      syllables,
      assignments,
      tolerance
    )
  for (const [i, s] of syllables.entries()) {
    if (!s.text) {
      report(s, '主唱字音待辨。')
      continue
    }
    const cursor = assignments.get(i)
    if (cursor === undefined) {
      report(s, '字音与主唱时段不一致，保留空白待校。')
      continue
    }
    // 不把下一个字的首音算进本字拖腔。起音后只与本字擦边的声部也不继承；
    // 休止大于对字容差时，不能跨过呼吸或间奏继续寻找可用起音。
    const stop = Math.min(
      s.endFrame,
      syllables[i + 1]?.startFrame ?? s.endFrame
    )
    const noteIds = [lead[cursor].noteId]
    const next = assignments.get(i + 1) ?? lead.length
    for (let j = cursor + 1; j < next; j++) {
      const n = lead[j]
      if (
        n.startFrame >= stop ||
        n.startFrame - lead[j - 1].endFrame > tolerance ||
        stop - n.startFrame <
          Math.min(tolerance, (n.endFrame - n.startFrame) / 2)
      )
        break
      noteIds.push(n.noteId)
    }
    // 少数原答将几个汉字合成一条时间区间。只有观测到同样多的独立主唱起音时，
    // 才按原顺序拆字；不按字数等距插值，更不拆英文词。两种情况都保留合写提示。
    const grouped = /^\p{Script=Han}{2,}$/u.test(s.text)
    const units =
      grouped && [...s.text].length === noteIds.length ? [...s.text] : [s.text]
    if (grouped) report(s, '原答合写多个字，逐字起音待校。')
    else if (
      Math.abs(lead[cursor].startFrame - s.startFrame) > tolerance &&
      !lyrics.has(noteIds[0])
    )
      report(s, '字音与主唱起音相差超过 120 毫秒，请对听确认。')
    for (const [j, unit] of units.entries()) {
      const noteId = noteIds[j]
      const text = (lyrics.get(noteId) ?? '') + unit
      // 超过共享歌词字段的容量不能悄悄截断；原答仍在，留给复查流程处理。
      requireComplete(text.length <= 64)
      lyrics.set(noteId, text)
    }
    trace?.push({
      windowId: s.windowId,
      index: s.index,
      startFrame: s.startFrame,
      endFrame: s.endFrame,
      noteIds,
      lyricNoteIds: noteIds.slice(0, units.length),
      ...(options && { lyricUnits: units })
    })
  }
  return Array.from(lyrics, ([noteId, text]) => ({ noteId, text }))
}

/** 左闭右开，跨窗拖腔的所有权只看首次起唱。后续编谱即使把一个音拆成数段延音，
 * 也只引用首音的 noteId。绝对帧和原答均只读，按相同输入复算时得到相同字序。
 * 旧版缺省不增加字段；二期预检无 PCM 时只校验分词，汇合时才复核换气后的首音。 */
export function alignPerformance(
  analysis: AudioAnalysis,
  answers: readonly EvidenceAnswer[],
  issues: AudioIssue[],
  trace?: VocalAlignment[],
  options?: { version: 2; pcm?: Buffer }
): LayerEvidence {
  const { sampleRate, startFrame, endFrame } = analysis.source
  requireComplete(
    (options === undefined || options?.version === 2) &&
      Number.isSafeInteger(sampleRate) &&
      sampleRate > 0 &&
      Number.isSafeInteger(startFrame) &&
      Number.isSafeInteger(endFrame) &&
      startFrame >= 0 &&
      startFrame < endFrame &&
      endFrame - startFrame <= sampleRate * 600
  )
  const plan = windows(analysis.source)
  requireComplete(answers.length === plan.length)
  const report: Report = (span, reason) =>
    issues.push({
      id: `q${issues.length + 1}`,
      kind: 'layer',
      startFrame: span.startFrame,
      endFrame: span.endFrame,
      reason
    })
  const syllables: Syllable[] = []
  const accompaniment: LayerEvidence['accompaniment'] = []
  const techniques: GuitarTechniqueEvidence[] = []
  for (const w of plan) {
    const answer = answers[w.windowId]
    requireComplete(answer?.windowId === w.windowId)
    const raw = vocalSchema.safeParse(answer.performance)
    requireComplete(raw.success)
    appendGuitar(accompaniment, raw.data.accompaniment, w, sampleRate)
    appendTechniques(techniques, raw.data.techniques, w, sampleRate, report)
    for (const [index, item] of raw.data.syllables.entries()) {
      const span = interval(w, sampleRate, item.startMs, item.endMs)
      if (index)
        requireComplete(item.startMs > raw.data.syllables[index - 1].startMs)
      if (span.startFrame < w.start || span.startFrame >= w.end) continue
      appendSyllable(
        syllables,
        { ...span, windowId: w.windowId, index, text: item.text },
        sampleRate,
        report
      )
    }
  }
  return {
    lyrics: bindLyrics(analysis, syllables, report, trace, options),
    accompaniment,
    ...(techniques.length && { techniques })
  }
}
