import type {
  AudioBinding,
  AudioJob,
  AudioPolicy,
  AudioQuota,
  AudioRange,
  AudioResult,
  AudioSettings,
  ILXMDocument
} from '@liuxianmao/lxm-editor'

export type { AudioSettings }
export type AudioMode = 'source' | 'tab' | 'full'
export interface AudioState {
  status:
    | 'guest'
    | 'pick'
    | 'uploading'
    | 'busy'
    | 'offline'
    | 'ready'
    | 'failed'
    | 'expired'
    | 'cancelled'
  policy?: AudioPolicy
  quota?: AudioQuota
  jobs: AudioJob[]
  nextCursor: string | null
  job?: AudioJob
  file?: File
  durationMs: number
  range: AudioRange
  settings: AudioSettings
  error: string
  result?: AudioResult
  /** 当前可见谱的绑定，关闭简谱或器乐段后不沿用原调谱失效的引用。 */
  bindings: AudioBinding[]
  /** 当前可见谱含试听草稿；交付始终经 getFile 校验。 */
  document?: ILXMDocument
  arrangement?: {
    shape: string
    key: string
    capo: number
    delta: number
    conflict: string
  }
  draft?: AudioSettings
  candidate?: { issueId: string; midi: number }
  confirmed: string[]
  edits: Record<string, number>
  /** 小节从 1 起；各小节时间和播放器位置均为原曲绝对毫秒。 */
  measure: number
  bars: AudioRange[]
  playback: {
    mode: AudioMode | 'idle'
    paused: boolean
    loop: boolean
    positionMs: number
  }
  waveform: number[][]
}
