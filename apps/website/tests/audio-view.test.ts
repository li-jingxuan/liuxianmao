import { describe, expect, it } from 'vitest'
import {
  estimate,
  groupStart,
  interval,
  resultWarnings,
  measureAt
} from '../../../packages/lxm-editor-react/src/EditorShell/audio/view'

describe('听歌扒谱工作台', () => {
  const layer = {
    id: 'q1',
    kind: 'layer' as const,
    startFrame: 176400,
    endFrame: 529200,
    reason: '部分或全部和弦无法确认。'
  }
  it.each([
    ['unavailable', '无和弦素材'],
    ['partial', '部分和弦待补']
  ] as const)('服务端和弦层 %s 只提示一次，保留具体诊断', (status, text) => {
    const specific = { ...layer, id: 'q2', reason: '转位和弦指法图缺失。' }
    const tempo = {
      ...layer,
      id: 'q3',
      kind: 'tempo' as const,
      reason: '节拍待确认。'
    }
    expect(resultWarnings([layer, specific, tempo], status)).toEqual([
      specific.reason,
      tempo.reason,
      text
    ])
  })
  it('旧成品本地补项与缺层状态合并，无法读层状态时保留服务端原文', () => {
    const local = { ...layer, id: 'audio-chords-missing' }
    expect(resultWarnings([local], 'unavailable')).toEqual(['无和弦素材'])
    expect(resultWarnings([local])).toEqual([])
    expect(resultWarnings([layer])).toEqual([layer.reason])
  })
  it('逐毫秒确认选区，整体向上取整，不偷偷截短越界请求', () => {
    const range = { startMs: 60000, endMs: 90001 }
    expect(interval(range, true)).toBe('01:00 – 01:30.001')
    expect(estimate(range, 120000)).toBe(31)
    expect(estimate(range, 90000)).toBe(0)
    expect(estimate({ startMs: 10, endMs: 10 }, 100)).toBe(0)
    expect(estimate({ startMs: 0, endMs: 600000 }, 600000)).toBe(600)
  })
  it('片段按原曲时间定位，末拍和取整重叠处不越界', () => {
    const bars = [
      { startMs: 4000, endMs: 6101 },
      { startMs: 6100, endMs: 8000 }
    ]
    expect([4000, 6099, 6100, 8000].map((t) => measureAt(bars, t))).toEqual([
      1, 1, 2, 2
    ])
    expect([1, 10, 11, 16, 40].map(groupStart)).toEqual([0, 0, 10, 10, 30])
  })
})
