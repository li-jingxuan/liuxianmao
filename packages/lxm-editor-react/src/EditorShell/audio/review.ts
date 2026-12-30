import {
  arrangeAudioScore,
  audioBars,
  decodeScoreFile,
  defaultAudioSettings,
  LXM_KEY_SIGNATURES,
  normalizeAudioHarmony,
  serializeScoreFile,
  type AudioJob,
  type AudioRange,
  type AudioSettings
} from '@liuxianmao/lxm-editor'
import {
  AudioPlayback,
  decodeLocal,
  idle,
  waveformOf,
  type LocalAudio
} from './playback'
import type { AudioMode, AudioState } from './types'

export function initialState(): AudioState {
  return {
    status: 'pick',
    jobs: [],
    bindings: [],
    nextCursor: null,
    durationMs: 0,
    range: { startMs: 0, endMs: 0 },
    settings: defaultAudioSettings(),
    error: '',
    confirmed: [],
    edits: {},
    measure: 1,
    bars: [],
    playback: idle(),
    waveform: []
  }
}
export const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : '操作失败，请稍后再试。'
type Applied = Pick<AudioState, 'document' | 'arrangement' | 'bindings'>

/** 本机校对与网络生命周期分开。基础结果保留服务端原文，已应用版本和一个临时草稿互相独立。 */
export class AudioReview {
  protected state = initialState()
  private listeners = new Set<() => void>()
  private applied?: Applied
  private local?: LocalAudio
  private pickVersion = 0
  private player?: AudioPlayback
  snapshot = () => this.state
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
  protected update = (patch: Partial<AudioState>) => {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((listener) => listener())
  }
  protected clearLocal() {
    this.pickVersion++
    this.local = undefined
    this.applied = undefined
    this.player?.dispose()
    this.player = undefined
  }
  async pick(file: File) {
    const { status, policy, result, bars } = this.state
    if (!policy || (status !== 'pick' && status !== 'ready')) return false
    const version = ++this.pickVersion
    try {
      const audio = await decodeLocal(file, policy)
      if (version !== this.pickVersion || this.state.status !== status)
        return false
      if (result) {
        const waveform = waveformOf(audio, result, bars)
        this.stop()
        this.update({ file, waveform, error: '' })
      } else {
        this.update({
          file,
          durationMs: audio.durationMs,
          range: { startMs: 0, endMs: audio.durationMs },
          error: ''
        })
      }
      this.local = audio
      return true
    } catch (error) {
      if (version === this.pickVersion) this.update({ error: messageOf(error) })
      return false
    }
  }
  setRange(range: AudioRange) {
    if (this.state.status !== 'pick') return
    const { startMs, endMs } = range
    if (
      !Number.isInteger(startMs) ||
      !Number.isInteger(endMs) ||
      startMs < 0 ||
      startMs >= endMs ||
      endMs > this.state.durationMs
    ) {
      this.update({ error: '请选择完整文件内的一段有效范围。' })
      return
    }
    this.update({ range, error: '' })
  }
  setSettings(settings: AudioSettings) {
    if (this.state.status === 'pick') this.update({ settings })
  }
  protected load(job: AudioJob) {
    let result = job.result!
    const checked = decodeScoreFile(
      new TextEncoder().encode(result.baseLxmText)
    )
    if (!checked.ok) throw new Error(checked.errors.join('；'))
    const analysis = result.analysis
    const settings = defaultAudioSettings()
    const track = checked.document.score.tracks[0]!
    const key = checked.document.score.keySignature ?? ''
    const shape =
      LXM_KEY_SIGNATURES[
        (LXM_KEY_SIGNATURES.findIndex((k) => k === key) - track.capo + 12) % 12
      ] ?? key
    this.applied = {
      document: checked.document,
      bindings: result.bindings,
      arrangement: { key, shape, capo: track.capo, delta: 0, conflict: '' }
    }
    // 新分析结构不能用旧规则重算。仍可导出独立验证通过的基础谱，不读取未知锚点与候选。
    if (analysis.schemaVersion !== 1) {
      this.clearLocal()
      this.update({
        document: checked.document,
        result: { ...result, issues: [], bindings: [] },
        status: 'ready',
        settings,
        bars: [],
        waveform: [],
        file: undefined,
        error: '当前版本仅支持下载或添加原调基础谱，请升级后再校对。'
      })
      return
    }
    let error = '',
      bars: AudioRange[] = [],
      waveform: number[][] = []
    const preferred = this.state.settings
    let draft: AudioSettings | undefined
    try {
      bars = audioBars(analysis)
      // 旧任务可携带 maj 或未识别的和弦性质。只在确认锚点版本后归一化，
      // 让校对、重编配与侧栏警告使用同一份分析，保留服务端基础谱原文。
      result = { ...result, ...normalizeAudioHarmony(analysis, result.issues) }
      const built = arrangeAudioScore(
        result.analysis,
        result.issues,
        preferred,
        {}
      )
      if (built.arrangement.delta) {
        // 提交前允许移调不等于确认具体半音数。先提供原调基础谱，进入编配再确认。
        error = '指定指法需要移调，当前提供原调基础谱，请在编配中确认。'
        draft = preferred
      } else {
        this.applied = {
          document: built.document,
          bindings: built.bindings,
          arrangement: built.arrangement
        }
        Object.assign(settings, preferred)
      }
    } catch (reason) {
      error = `${messageOf(reason)} 当前提供原调基础谱。`
    }
    if (this.local) {
      try {
        waveform = waveformOf(this.local, result, bars)
      } catch (reason) {
        this.local = undefined
        error += messageOf(reason)
      }
    }
    this.update({
      ...this.applied,
      status: 'ready',
      result,
      settings,
      bars,
      waveform,
      error,
      file: this.local ? this.state.file : undefined,
      durationMs: Math.ceil(
        (analysis.source.validFrames * 1000) / analysis.source.sampleRate
      ),
      measure: 1
    })
    if (draft) this.previewArrangement(draft)
  }
  private rebuild(settings: AudioSettings, edits: Record<string, number>) {
    const result = this.state.result!
    const { document, arrangement, bindings } = arrangeAudioScore(
      result.analysis,
      result.issues,
      settings,
      edits
    )
    return { document, arrangement, bindings }
  }
  previewArrangement(settings: AudioSettings) {
    if (!this.state.result || !this.applied || this.state.candidate) return
    this.stop()
    try {
      this.update({
        ...this.rebuild(settings, this.state.edits),
        draft: settings,
        error: ''
      })
    } catch (error) {
      // 无解草稿仍要可放弃；用已应用版本作背景，不得交付或试听旧谱冒充本次方案。
      this.update({
        draft: settings,
        document: this.applied?.document,
        bindings: this.applied.bindings,
        arrangement: {
          ...this.applied!.arrangement!,
          conflict: messageOf(error)
        },
        error: messageOf(error)
      })
    }
  }
  apply(confirmShift = false) {
    const { draft, arrangement, document } = this.state
    if (
      !draft ||
      !arrangement ||
      arrangement.conflict ||
      (arrangement.delta && !confirmShift)
    )
      return false
    this.stop()
    this.applied = { arrangement, document, bindings: this.state.bindings }
    this.update({ settings: draft, draft: undefined, error: '' })
    return true
  }
  discard() {
    this.stop()
    this.update({
      ...this.applied,
      draft: undefined,
      candidate: undefined,
      error: ''
    })
  }
  previewCandidate(issueId: string, midi: number) {
    const { result, draft, settings, edits } = this.state
    const issue = result?.issues.find((q) => q.id === issueId)
    if (
      draft ||
      !issue?.noteId ||
      !this.state.bindings.some((b) => b.noteId === issue.noteId) ||
      (!issue.candidates?.some((c) => c.soundingMidi === midi) &&
        !result?.analysis.melody.some(
          (n) => n.noteId === issue.noteId && n.soundingMidi === midi
        ))
    )
      return false
    this.stop()
    try {
      const built = this.rebuild(settings, { ...edits, [issue.noteId]: midi })
      if (built.arrangement.delta !== this.applied?.arrangement?.delta)
        throw new Error('该候选需要重新移调，请先调整编配。')
      this.update({ ...built, candidate: { issueId, midi }, error: '' })
      return true
    } catch (error) {
      this.update({ error: messageOf(error) })
      return false
    }
  }
  confirmCandidate(issueId = this.state.candidate?.issueId) {
    const {
      candidate,
      result,
      edits,
      draft,
      confirmed,
      document,
      arrangement
    } = this.state
    const issue = result?.issues.find((q) => q.id === issueId)
    if (!issue || draft || (candidate && candidate.issueId !== issueId)) return
    this.stop()
    const decisions = [...new Set([...confirmed, issue.id])]
    this.applied = { document, arrangement, bindings: this.state.bindings }
    this.update({
      confirmed: decisions,
      candidate: undefined,
      edits:
        candidate && issue.noteId
          ? { ...edits, [issue.noteId]: candidate.midi }
          : edits,
      error: ''
    })
    // 依据疑点 ID 而不是小节去重，允许同一小节确认多处。
    const next = result!.issues.find(
      (q) =>
        q.kind === 'pitch' &&
        !decisions.includes(q.id) &&
        this.state.bindings.some((b) => b.noteId === q.noteId)
    )
    if (next) {
      const binding = this.state.bindings.find((b) => b.noteId === next.noteId)
      if (binding) this.seek(binding.measure)
    }
  }
  getFile() {
    const { document, draft, candidate, status } = this.state
    if (status !== 'ready' || !document || draft || candidate) return
    const file = serializeScoreFile(document)
    if (!file.ok) {
      this.update({ error: file.errors.join('；') })
      return
    }
    return {
      // 未知分析版本只交付已回读的原文，避免重新序列化时改变旧谱字段顺序或格式。
      text:
        this.state.result && this.state.result.analysis.schemaVersion !== 1
          ? this.state.result.baseLxmText
          : file.text,
      name: file.name,
      document: structuredClone(document)
    }
  }
  download() {
    const file = this.getFile()
    if (!file) return
    const url = URL.createObjectURL(
      new Blob([file.text], { type: 'application/json' })
    )
    const anchor = document.createElement('a')
    anchor.download = file.name
    anchor.href = url
    anchor.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  private controls() {
    return (this.player ??= new AudioPlayback(
      this.snapshot,
      this.update,
      () => this.local?.buffer
    ))
  }
  seek(measure: number) {
    this.controls().seek(measure)
  }
  stop() {
    this.player?.stop()
  }
  play(mode: AudioMode) {
    this.controls().play(mode)
  }
  toggleLoop() {
    this.controls().toggleLoop()
  }
}
