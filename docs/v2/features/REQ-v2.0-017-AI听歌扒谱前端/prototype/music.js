// 原创的 16 小节示例。每节 4 拍，120 BPM。用同一组音符绘制、试听、生成样件。
// 保留原曲小节索引作时间锚点，截取后只重排显示序号。
const melody = [
  '135653',
  '235432',
  '613532',
  '432321',
  '123532',
  '235653',
  '653423',
  '543212',
  '356753',
  '656532',
  '435654',
  '321232',
  '653532',
  '435432',
  '235423',
  '321231'
]
// 长曲沿用原示例的四小节乐句，扩展为十段；前四段与原稿一致，短曲保留原尾奏。
// 试听、谱面和下载按同一绝对小节取材，不能只延长波形而让后面的音符或和弦为空。
const phrases = [0, 1, 2, 3, 1, 2, 0, 1, 2, 3]
const expand = (items) => phrases.flatMap((i) => items.slice(i * 4, i * 4 + 4))
const song = expand(melody)
const sections = ['前奏', '主歌', '副歌', '尾奏']
const extendedSections = [
  '前奏',
  '主歌 A',
  '副歌 A',
  '间奏 A',
  '主歌 B',
  '副歌 B',
  '间奏 B',
  '主歌 C',
  '副歌 C',
  '尾奏'
]
const sectionNames = (end) =>
  end > melody.length ? extendedSections : sections
const starts = [0, 480, 960, 1920, 2400, 2880]
const pitches = [0, 2, 4, 5, 7, 9, 11]
const tuning = [64, 59, 55, 50, 45, 40]
const diagrams = {
  C: 'x32010',
  G: '320003',
  Am: 'x02210',
  F: 'xx3211',
  D: 'xx0232',
  A: 'x02220',
  Bm: 'x24432',
  Em: '022000',
  B: 'x24442'
}
const harmony = expand([0, 1, 2, 3, 0, 1, 2, 3, 0, 2, 3, 1, 2, 3, 1, 0])
const shapes = {
  C: ['C', 'G', 'Am', 'F'],
  D: ['D', 'A', 'Bm', 'G'],
  G: ['G', 'D', 'Em', 'C']
}
const questions = [
  { bar: 5, index: 3, guess: 5, reason: '尾音被和声盖住' },
  { bar: 10, index: 2, guess: 6, reason: '人声和伴奏重叠' }
]
const time = (seconds) =>
  [Math.floor(seconds / 60), seconds % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
const seq = (count, fn) =>
  Array.from({ length: count }, (_, i) => fn(i)).join('')
function instrument(settings) {
  const shape = settings.key === '智能推荐' ? 'C' : settings.key
  const auto = { C: 2, D: 0, G: 7 }[shape]
  const capo =
    settings.capo === '自动'
      ? settings.keep
        ? auto
        : 0
      : Number(settings.capo)
  const delta = capo - auto
  const key = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'][
    (14 + delta) % 12
  ]
  return { shape, capo, delta, key, conflict: settings.keep && delta !== 0 }
}
function measure(bar, settings, source = false) {
  const { shape, capo, delta } = instrument(settings)
  const issue = questions.find((q) => q.bar === bar)
  const notes = [...song[bar]].map((digit, i) => {
    const marked = !source && issue?.index === i
    const degree = marked
      ? (settings.audition?.[bar] ?? settings.edits[bar] ?? issue.guess)
      : Number(digit)
    const midi = 62 + pitches[degree - 1] + (source ? 0 : delta)
    // 示例只比较低把位和邻弦两种指法。改夹位后，试听和下载均只加一次夹位。
    const relative = midi - capo
    let string = tuning.findIndex((open) => relative >= open)
    if (
      settings.level !== '初级' &&
      relative - tuning[string + 1] <= (settings.level === '中级' ? 6 : 9)
    )
      string++
    return {
      midi,
      degree,
      string: string + 1,
      fret: relative - tuning[string],
      marked,
      tick: starts[i],
      rhythm: { base: i % 3 === 2 ? 'quarter' : 'eighth', dots: 0 }
    }
  })
  return { name: shapes[shape][harmony[bar]], notes }
}
function diagram(name) {
  return {
    startFret: 1,
    fretCount: 5,
    barres: [],
    // 指法图按视觉从六弦画至一弦，文件则要求按弦号升序保存。
    strings: [...diagrams[name]].reverse().map((n, i) => ({
      string: i + 1,
      fret: n === 'x' ? 'x' : Number(n),
      finger: null
    }))
  }
}
function staff(bar, number, settings, selected) {
  const { name, notes } = measure(bar, settings)
  const grid = diagram(name)
    .strings.map(({ fret }, i) => {
      const x = 100 - 6 * i
      return (
        `<path d="M${x} 21v24"/>` +
        (fret > 0
          ? `<circle cx="${x}" cy="${18 + fret * 6}" r="2.3" fill="currentColor"/>`
          : `<text x="${x}" y="18" class="openString">${fret === 'x' ? '×' : '○'}</text>`)
      )
    })
    .join('')
  return `<button aria-label="第 ${number} 小节，${time(bar * 2)}" aria-pressed="${selected}" data-do="bar:${bar}">
    <svg viewBox="0 0 170 160" aria-hidden="true">
      <text x="12" y="18" class="barNum">${number}</text>
      ${settings.chords ? `<text x="45" y="36" class="chord">${name}</text>` : ''}
      ${settings.chart ? grid + seq(5, (i) => `<path d="M70 ${21 + i * 6}h30"/>`) : ''}
      ${seq(6, (i) => `<path d="M0 ${84 + i * 10}h170"/>`)}<path d="M.5 84v50M169.5 84v50"/>
      ${notes
        .map(({ degree, fret, string, marked }, i) => {
          const x = [14, 35, 56, 94, 115, 136][i],
            y = 74 + 10 * string
          const highlight = marked && !settings.edits[bar]
          return `${settings.numbers ? `<text x="${x}" y="68">${degree}</text>${i % 3 === 0 ? `<path d="M${x - 5} 73h31"/>` : ''}` : ''}
        <path d="M${x} 135v15"/>${i % 3 === 0 ? `<path stroke-width="3" d="M${x} 149h21"/>` : ''}
        ${highlight ? `<rect class="doubt" x="${x - 9}" y="${y - 9}" width="18" height="18" rx="4"/><text x="151" y="22" class="mark">!</text>` : ''}
        <text class="${highlight ? 'mark' : 'fret'}" x="${x}" y="${y + 4.5}">${fret}</text>`
        })
        .join('')}
    </svg></button>`
}
function scoreFile(start, end, settings) {
  const { key, capo } = instrument(settings)
  const measures = Array.from({ length: end - start }, (_, m) => {
    const bar = m + start,
      { name, notes } = measure(bar, settings)
    const id = `m${m + 1}`
    const beats = notes.map(({ tick, rhythm, string, fret }, i) => ({
      id: `${id}b${i}`,
      tick,
      rhythm,
      kind: 'notes',
      notes: [{ id: `${id}n${i}`, string, fret }]
    }))
    const events = settings.numbers
      ? notes.map(({ tick, rhythm, degree }, i) => ({
          id: `${id}e${i}`,
          tick,
          rhythm,
          kind: 'notes',
          items: [{ id: `${id}i${i}`, token: String(degree) }]
        }))
      : []
    const chordSymbols = settings.chords
      ? [
          {
            id: `${id}c`,
            beatId: beats[0].id,
            display: settings.chart ? 'nameAndDiagram' : 'name',
            chord: { name, diagram: settings.chart ? diagram(name) : null }
          }
        ]
      : []
    return {
      id,
      timeSignature: { numerator: 4, denominator: 4 },
      barline: 'single',
      ...(m === 0 || bar % 4 === 0
        ? { sectionLabel: sectionNames(end)[Math.floor(bar / 4)] }
        : {}),
      tuplets: [],
      lyrics: [],
      beats,
      chordSymbols,
      numberedVoice: { events, tuplets: [] }
    }
  })
  const track = {
    id: 'guitar',
    name: '吉他',
    instrument: 'guitar',
    capo,
    startBarline: 'none',
    tuning: {
      strings: tuning.map((midi, i) => ({
        index: i + 1,
        pitch: ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][i],
        midi
      }))
    },
    techniques: [],
    numberedMarks: [],
    measures
  }
  return JSON.stringify({
    schema: 'lxm-tab-score',
    schemaVersion: 8,
    documentRevision: 1,
    score: {
      id: 'audio-demo',
      title: '晴天以后',
      arranger: '六线猫 AI',
      keySignature: key.replace('♭', 'b'),
      tempoBpm: 120,
      meta: {},
      tracks: [track]
    }
  })
}

// 合成对听。用持续音模拟旋律参考，用基频和衰减泛音模拟拨弦。每次只响一份。
let audio, voice
const scheduled = new Set()
function silence() {
  // 切场景、跳转、单节和全谱互切时连尚未起音的振荡器一起撤销。
  // 先解除结束回调，防止旧任务的结束事件重开循环或中止新一轮播放。
  for (const osc of scheduled) {
    osc.onended = null
    osc.stop()
    osc.disconnect()
  }
  scheduled.clear()
  voice?.disconnect()
  voice = null
}
function listen(start, end, settings, source, finish) {
  silence()
  audio ??= new AudioContext()
  audio.resume()
  voice = audio.createGain()
  voice.connect(audio.destination)
  // 离线样曲最多 40 小节，整段一次性排入同一个音频时钟。只在开头预留准备时间，
  // 后续小节使用相同起点算绝对时间，页面绘制和定时器延迟都不插入节间静音。
  const origin = audio.currentTime + 0.04
  let last
  for (let bar = start; bar < end; bar++) {
    last = scheduleBar(bar, settings, source, origin + (bar - start) * 2)
  }
  const output = voice
  last.onended = () => {
    if (voice === output) finish()
  }
  return origin
}
function scheduleBar(bar, settings, source, origin) {
  let last
  for (const { tick, rhythm, midi } of measure(bar, settings, source).notes) {
    const at = origin + tick / 1920,
      length = rhythm.base === 'quarter' ? 0.5 : 0.25
    for (const [i, volume] of (source
      ? [0.12, 0.025]
      : [0.13, 0.055, 0.025, 0.013]
    ).entries()) {
      const osc = audio.createOscillator(),
        env = audio.createGain()
      osc.frequency.value = 440 * Math.pow(2, (midi - 69) / 12) * (i + 1)
      env.gain
        .setValueAtTime(0, at)
        .linearRampToValueAtTime(volume, at + (source ? 0.035 : 0.006))
      if (source) env.gain.setValueAtTime(volume * 0.85, at + length - 0.045)
      env.gain.exponentialRampToValueAtTime(0.0001, at + length)
      osc.connect(env).connect(voice)
      scheduled.add(osc)
      osc.onended = () => scheduled.delete(osc)
      last = osc
      osc.start(at)
      osc.stop(at + length)
    }
  }
  return last
}
