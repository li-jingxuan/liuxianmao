import { describe, it, expect } from 'vitest'
import {
  arrangeAudioScore,
  compileAudioScore,
  defaultAudioSettings,
  normalizeAudioChordQuality,
  normalizeAudioHarmony,
  createPlaybackPlan,
  type AudioAnalysis
} from '../src/public'

// 只检查单个抽象长音跨小节时的编码、音高和引用；不生成音频或加载任何外部素材。
function fixture(): AudioAnalysis {
  const interval = { startFrame: 6000, endFrame: 10000 }
  return {
    schemaVersion: 1,
    source: {
      ...interval,
      sampleRate: 1000,
      validFrames: 12000,
      fileSha256: '0'.repeat(64)
    },
    layers: { melody: 'available', chords: 'available' },
    sections: [{ ...interval, id: 's', role: 'lead', label: '主歌' }],
    keyRegions: [{ ...interval, tonic: 'D', mode: 'major', oneMidi: 62 }],
    anchors: [0, 1, 2].map((i) => ({
      frame: 6000 + i * 2000,
      quarter: i * 4,
      measure: i + 1,
      tick: 0,
      meter: [4, 4],
      bpm: 120
    })),
    melody: [{ ...interval, noteId: 'n', voice: 'lead', soundingMidi: 62 }],
    chords: [{ ...interval, root: 'D', quality: 'major', bass: 'F#' }]
  }
}
describe('听歌扒谱原调与免费编配', () => {
  it('maj 与大调等价，M7 与 m7 保留各自性质，无法识别的扩展不推测', () => {
    expect(
      [
        'maj',
        'M',
        'major',
        'MAJ',
        'min',
        'minor',
        'M7',
        'm7',
        'min7',
        'M9',
        'unknown'
      ].map(normalizeAudioChordQuality)
    ).toEqual([
      'major',
      'major',
      'major',
      'major',
      'm',
      'm',
      'maj7',
      'm7',
      'm7',
      undefined,
      undefined
    ])
    const analysis = fixture()
    analysis.chords[0]!.quality = 'maj'
    analysis.chords[0]!.bass = 'D'
    const result = compileAudioScore(analysis, [])
    expect(result.analysis.layers.chords).toBe('available')
    expect(result.issues).toEqual([])
    expect(
      JSON.parse(result.baseLxmText).score.tracks[0].measures[0].chordSymbols[0]
    ).toMatchObject({ display: 'nameAndDiagram', chord: { name: 'C' } })
    expect(analysis.chords[0]!.quality).toBe('maj')
  })
  it('未知和弦不会覆盖可靠转位，缺层只提示一次，基础谱仍可交付', () => {
    const analysis = fixture()
    analysis.chords.push({ ...analysis.chords[0]!, quality: 'unsupported' })
    const result = compileAudioScore(analysis, [])
    expect(result.analysis.layers.chords).toBe('partial')
    expect(result.issues).toMatchObject([{ kind: 'layer' }])
    expect(result.baseLxmText).toContain('C/E')
    expect(
      normalizeAudioHarmony(result.analysis, result.issues).issues
    ).toEqual(result.issues)
    analysis.chords.shift()
    const missing = compileAudioScore(analysis, [])
    expect(missing.analysis.layers.chords).toBe('unavailable')
    expect(missing.issues).toMatchObject([{ kind: 'layer' }])
    expect(missing.bindings).toHaveLength(2)
  })
  it('跨节只起音一次、图缺失保留转位和弦名，导出不包含分析', () => {
    const result = compileAudioScore(fixture(), [])
    expect(result.bindings).toHaveLength(2)
    expect(result.baseLxmText).not.toContain('fileSha256')
    const score = arrangeAudioScore(fixture(), [], {
      ...defaultAudioSettings(),
      key: 'C',
      capo: 2
    })
    const track = score.document.score.tracks[0]!
    expect(track.measures[0]!.beats[0]!.notes[0]).toMatchObject({
      string: 2,
      fret: 1
    })
    expect(track.measures[0]!.chordSymbols[0]!.chord.name).toBe('C/E')
    expect(track.numberedMarks).toHaveLength(1)
    expect(createPlaybackPlan(score.document).sounds).toMatchObject([
      { midi: 62, endTick: 7680 }
    ])
  })
  it('固定夹位冲突不可自动移调；关闭简谱清除引用，源音修改不叠加', () => {
    const cfg = {
      ...defaultAudioSettings(),
      key: 'C' as const,
      capo: 0,
      numbers: false
    }
    expect(() => arrangeAudioScore(fixture(), [], cfg)).toThrow(/夹位/)
    const score = arrangeAudioScore(
      fixture(),
      [],
      { ...cfg, keep: false },
      { n: 64 }
    )
    expect(score.arrangement.delta).toBe(-2)
    expect(score.bindings[0]).not.toHaveProperty('numberedItemId')
    expect(createPlaybackPlan(score.document).sounds[0]!.midi).toBe(62)
    expect(score.document.score.tracks[0]!.numberedMarks).toEqual([])
  })
  it('只含器乐时不输出空谱，不能擅自折八度或丢弃过短音符', () => {
    const a = fixture()
    a.melody[0]!.voice = 'instrumental'
    expect(() =>
      arrangeAudioScore(a, [], { ...defaultAudioSettings(), segments: false })
    ).toThrow(/器乐/)
    a.melody[0]!.soundingMidi = 39
    expect(() => compileAudioScore(a, [])).toThrow(/夹位/)
    a.melody[0]!.endFrame = 6001
    expect(() => compileAudioScore(a, [])).toThrow(/过短/)
  })
})
