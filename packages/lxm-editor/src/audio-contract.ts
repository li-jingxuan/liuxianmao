/** 服务与本机编配共用的只读来源。区间均为原曲采样帧，左闭右开；不随移调而变化。 */
export interface AudioFrames {
  startFrame: number
  endFrame: number
}
export interface AudioAnalysis {
  schemaVersion: 1
  source: AudioFrames & {
    fileSha256: string
    sampleRate: number
    validFrames: number
  }
  layers: {
    melody: 'available'
    chords: 'available' | 'unavailable' | 'partial'
  }
  sections: (AudioFrames & { id: string; role: string; label: string })[]
  keyRegions: (AudioFrames & {
    tonic: string
    mode: 'major' | 'minor'
    oneMidi: number
  })[]
  /** 每个小节起点及选区末端必有锚点，quarter 从选区零点累计，measure 从 1 起。 */
  anchors: {
    frame: number
    quarter: number
    measure: number
    tick: number
    meter: [number, number]
    bpm: number
  }[]
  melody: (AudioFrames & {
    noteId: string
    voice: 'lead' | 'instrumental'
    soundingMidi: number
  })[]
  chords: (AudioFrames & { root: string; quality: string; bass: string })[]
}
export interface AudioBinding {
  noteId: string
  measure: number
  tick: number
  tabNoteId: string
  numberedItemId?: string
}
export interface AudioIssue extends AudioFrames {
  id: string
  kind: 'pitch' | 'gap' | 'layer' | 'tempo'
  noteId?: string
  reason: string
  candidates?: { soundingMidi: number }[]
}
export interface AudioResult {
  analysis: AudioAnalysis
  baseLxmText: string
  bindings: AudioBinding[]
  issues: AudioIssue[]
  compilerVersion: string
}
/** 提交的是原曲绝对毫秒；不传范围代表整首，不上传本地编配偏好。 */
export interface AudioRange {
  startMs: number
  endMs: number
}
export interface AudioRequest {
  jobId: string
  consent: { accepted: true }
  maxSeconds: number
  range?: AudioRange
}
export interface AudioQuota {
  limitSeconds: number
  usedSeconds: number
  reservedSeconds: number
  remainingSeconds: number
  resetAt: string
}
export interface AudioPolicy {
  canSubmit: boolean
  notice: string
  maxAudioBytes: number
  maxDurationSeconds: number
}
export interface AudioStage {
  id: string
  label: string
}
/** 取消时同步撤权，客户端不会读到 cancelled；事件序号仅在本次连接有效。 */
export interface AudioProgress {
  seq: number
  jobId: string
  status: 'queued' | 'running' | 'failed' | 'timed_out' | 'succeeded'
  billing: 'reserved' | 'charged' | 'released'
  stages?: AudioStage[]
  stage?: string
  finishedAt?: string
  expiresAt?: string
  errorCode?: string
}
export interface AudioJob extends Omit<AudioProgress, 'seq'> {
  createdAt: string
  deadlineAt: string
  seconds: number
  range: AudioRange
  expired?: boolean
  result?: AudioResult
}
export interface AudioJobsResponse {
  jobs: AudioJob[]
  nextCursor: string | null
  policy: AudioPolicy
  quota: AudioQuota
}
export interface AudioJobResponse {
  job: AudioJob
  quota: AudioQuota
}
