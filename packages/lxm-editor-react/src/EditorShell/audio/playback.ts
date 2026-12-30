import {
  createPlaybackPlan,
  type AudioPolicy,
  type AudioRange,
  type AudioResult
} from '@liuxianmao/lxm-editor'
import { bundledGuitarSamples } from '../../resources/bundled-assets'
import { ScoreAudioEngine } from '../playback/engine'
import type { AudioMode, AudioState } from './types'

/** 原音只取自用户本地选择。用完整字节摘要关联，不能凭文件名、时长或选区猜测是同一份文件。 */
export async function decodeLocal(file: File, policy: AudioPolicy) {
  if (!/\.mp3$/i.test(file.name) || !file.size)
    throw new Error('请选择一个有效的 MP3 文件。')
  if (file.size > policy.maxAudioBytes)
    throw new Error(`完整文件不能超过 ${policy.maxAudioBytes / 1048576} MiB。`)
  const bytes = await file.arrayBuffer()
  const header = new Uint8Array(bytes)
  if (
    !(header[0] === 255 && (header[1]! & 0xe6) === 0xe2) &&
    String.fromCharCode(...header.subarray(0, 3)) !== 'ID3'
  )
    throw new Error('文件内容不是 MP3。')
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const hash = Array.from(new Uint8Array(digest), (n) =>
    n.toString(16).padStart(2, '0')
  ).join('')
  // 使用离线解码，不连接输出设备。完整文件超限即拒绝，截短选区不能规避限制。
  const buffer = await new OfflineAudioContext(1, 1, 44100)
    .decodeAudioData(bytes)
    .catch(() => {
      throw new Error('无法解码 MP3，请更换文件。')
    })
  if (buffer.length > policy.maxDurationSeconds * buffer.sampleRate)
    throw new Error(`完整音频最长 ${policy.maxDurationSeconds} 秒。`)
  return {
    hash,
    buffer,
    durationMs: Math.ceil((buffer.length * 1000) / buffer.sampleRate)
  }
}

export type LocalAudio = Awaited<ReturnType<typeof decodeLocal>>
export function waveformOf(
  audio: LocalAudio,
  result: AudioResult,
  bars: AudioRange[]
) {
  const { source } = result.analysis
  const { buffer } = audio
  if (
    audio.hash !== source.fileSha256 ||
    Math.abs(
      buffer.length -
        (source.validFrames * buffer.sampleRate) / source.sampleRate
    ) > 1
  )
    throw new Error('文件或解码裁边不匹配，请重新选择原 MP3。')
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
    buffer.getChannelData(i)
  )
  return bars.map(({ startMs, endMs }) =>
    Array.from({ length: 32 }, (_, i) => {
      const at = (slot: number) =>
        Math.floor(
          ((startMs + ((endMs - startMs) * slot) / 32) * buffer.sampleRate) /
            1000
        )
      const end = Math.min(at(i + 1), buffer.length)
      let peak = 0
      for (let t = at(i); t < end; t++)
        for (const channel of channels)
          peak = Math.max(peak, Math.abs(channel[t]!))
      return Math.min(1, peak)
    })
  )
}

export const idle = () => ({
  mode: 'idle' as const,
  paused: false,
  loop: false,
  positionMs: 0
})

/** 两种来源共用一个控制器。谱面复用现有采样引擎，原音只读取已核验文件的本节区间。
 * 页面帧仅更新游标；暂停和恢复以音频时钟为准，跨组由当前小节自然驱动。 */
export class AudioPlayback {
  private engine = new ScoreAudioEngine(
    undefined,
    undefined,
    bundledGuitarSamples
  )
  private context?: AudioContext
  private node?: AudioBufferSourceNode
  private run?: AbortController
  private frame?: number
  private offset = 0
  constructor(
    private read: () => AudioState,
    private update: (patch: Partial<AudioState>) => void,
    private buffer: () => AudioBuffer | undefined
  ) {
    this.engine.onInterrupted = () => this.stop()
  }
  private halt() {
    this.run?.abort()
    this.run = undefined
    if (this.frame !== undefined) cancelAnimationFrame(this.frame)
    this.frame = undefined
    this.engine.stop()
    this.node?.stop()
    this.node?.disconnect()
    this.node = undefined
  }
  stop() {
    this.halt()
    this.offset = 0
    this.update({ playback: idle() })
  }
  dispose() {
    this.halt()
    this.engine.dispose()
    void this.context?.close().catch(() => {})
  }
  seek(measure: number) {
    const { bars, playback } = this.read()
    const bar = bars[measure - 1]
    if (!bar) return
    this.halt()
    this.offset = 0
    this.update({ measure, playback: { ...playback, positionMs: bar.startMs } })
    if (playback.mode !== 'idle' && !playback.paused)
      void this.start(playback.mode, measure)
  }
  play(mode: AudioMode) {
    const { playback, measure, candidate } = this.read()
    if (mode === 'full' && candidate) return
    if (playback.mode === mode) {
      if (mode !== 'full') return this.stop()
      if (!playback.paused) {
        this.halt()
        this.update({ playback: { ...playback, paused: true } })
        return
      }
      void this.start(mode, measure, this.offset)
      return
    }
    void this.start(mode, mode === 'full' ? 1 : measure)
  }
  toggleLoop() {
    const { playback, measure } = this.read()
    this.update({ playback: { ...playback, loop: !playback.loop } })
    if (playback.mode === 'full') void this.start('tab', measure)
  }
  private async start(mode: AudioMode, measure: number, offset = 0) {
    const { document, bars, playback, arrangement, draft } = this.read()
    const bar = bars[measure - 1]
    if (!document || !bar || (draft && arrangement?.conflict)) return
    this.halt()
    this.offset = offset
    const run = (this.run = new AbortController())
    this.update({
      measure,
      playback: {
        mode,
        paused: false,
        loop: mode !== 'full' && playback.loop,
        positionMs: bar.startMs
      }
    })
    try {
      let current: () => { measure: number; positionMs: number; ended: boolean }
      if (mode === 'source') {
        const buffer = this.buffer()
        if (!buffer) throw new Error('请先重新关联原音。')
        const context = (this.context ??= new AudioContext())
        await context.resume()
        run.signal.throwIfAborted()
        const node = (this.node = context.createBufferSource())
        node.buffer = buffer
        node.connect(context.destination)
        const origin = context.currentTime
        // 显示时间向外取整到毫秒，试听只按真实采样帧裁切，不能多听到选区外的一帧。
        const { source, anchors } = this.read().result!.analysis
        const begin = anchors.find(
          (a) => a.measure === measure && a.tick === 0
        )!.frame
        const end =
          anchors.find((a) => a.measure === measure + 1 && a.tick === 0)
            ?.frame ?? source.endFrame
        node.start(
          origin,
          begin / source.sampleRate,
          (end - begin) / source.sampleRate
        )
        current = () => {
          const positionMs = bar.startMs + (context.currentTime - origin) * 1000
          return { measure, positionMs, ended: positionMs >= bar.endMs }
        }
      } else {
        const full = createPlaybackPlan(document)
        const visit = full.visits[measure - 1]!
        // 单节在排程前裁掉下一节和跨线尾音，避免后台帧率降低时多响一拍。
        const plan =
          mode === 'full'
            ? full
            : {
                ...full,
                durationTicks: visit.endTick,
                sounds: full.sounds
                  .filter(
                    (n) =>
                      n.startTick < visit.endTick && n.endTick > visit.startTick
                  )
                  .map((n) => ({
                    ...n,
                    endTick: Math.min(n.endTick, visit.endTick)
                  }))
              }
        await this.engine.unlock(run.signal)
        await this.engine.prepare(plan, run.signal)
        run.signal.throwIfAborted()
        this.engine.start(plan, plan.bpm, offset || visit.startTick)
        let i = measure - 1
        current = () => {
          const tick = (this.offset = this.engine.currentTick())
          if (mode === 'full')
            while (i < bars.length - 1 && tick >= plan.visits[i]!.endTick) i++
          const { startTick, endTick } = plan.visits[i]!,
            range = bars[i]!
          return {
            measure: i + 1,
            positionMs:
              range.startMs +
              ((range.endMs - range.startMs) * (tick - startTick)) /
                (endTick - startTick),
            ended: tick >= plan.durationTicks
          }
        }
      }
      const paint = () => {
        if (run.signal.aborted) return
        const point = current()
        const playing = this.read().playback
        this.update({
          measure: point.measure,
          playback: { ...playing, positionMs: point.positionMs }
        })
        if (!point.ended) this.frame = requestAnimationFrame(paint)
        else if (playing.loop) void this.start(mode, measure)
        else this.stop()
      }
      paint()
    } catch (error) {
      if (run.signal.aborted) return
      this.stop()
      this.update({
        error: error instanceof Error ? error.message : '无法试听，请稍后重试。'
      })
    }
  }
}
