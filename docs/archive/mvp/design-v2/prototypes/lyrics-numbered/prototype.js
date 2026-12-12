;(() => {
  'use strict'
  const $ = (s) => document.querySelector(s),
    $$ = (s) => [...document.querySelectorAll(s)],
    clone = (v) => JSON.parse(JSON.stringify(v))
  const esc = (v) =>
    String(v).replace(
      /[&<>"']/g,
      (c) =>
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;'
        })[c]
    )
  const durations = [
    ['whole', '全音符', 4],
    ['half', '二分音符', 2],
    ['quarter', '四分音符', 1],
    ['eighth', '八分音符', 0.5],
    ['sixteenth', '十六分音符', 0.25],
    ['thirtysecond', '三十二分音符', 0.125]
  ]
  let model = initialModel(),
    state = {
      mode: 'numbered',
      target: 4,
      member: 0,
      kind: 'numbered',
      verse: 0,
      draft: '1',
      base: '1',
      template: 'quarter',
      baseTemplate: 'quarter',
      popover: false,
      scene: 'numbered',
      condition: 'valid',
      octaveOpen: false
    },
    history = [],
    composing = false,
    toastTimer,
    immediateMessage = ''
  function initialModel() {
    let events = Array.from({ length: 32 }, (_, i) => ({
      id: 'n' + i,
      start: i,
      duration: 1,
      notes: [
        {
          degree: [3, 5, 6, 5, 1, 2, 3, 5, 6, 5, 3, 2, 1, 2, 3, 5][i % 16],
          octave: 0,
          accidental: ''
        }
      ]
    }))
    events[7].notes = [
      { degree: 1, octave: 0, accidental: '' },
      { degree: 3, octave: 0, accidental: '' }
    ]
    return {
      events,
      lyrics: [
        Array.from('轻轻唱起风吹过山谷我们一起听见远方的歌声随风越过森林与河流')
      ],
      commands: 0
    }
  }
  function noteSVG(d = 'quarter', dots = false) {
    let v = '<svg viewBox="0 0 28 32" aria-hidden="true">'
    if (d === 'whole')
      v +=
        '<ellipse cx="11" cy="21" rx="5" ry="3" transform="rotate(-15 11 21)"/>'
    else {
      v +=
        '<ellipse cx="10" cy="23" rx="4" ry="2.7" transform="rotate(-20 10 23)" fill="' +
        (d === 'half' ? 'none' : 'currentColor') +
        '"/><path d="M13.5 22V4"/>'
      for (
        let f = 0;
        f < ({ eighth: 1, sixteenth: 2, thirtysecond: 3 }[d] || 0);
        f++
      )
        v += '<path d="M13.5 ' + (4 + f * 5) + 'c1 4 8 4 5 10"/>'
    }
    if (dots)
      v += '<circle cx="22" cy="22" r="1.5" fill="currentColor" stroke="none"/>'
    return v + '</svg>'
  }
  function octaveSVG(o) {
    let v =
      '<svg viewBox="0 0 28 40" aria-hidden="true"><text x="14" y="25" text-anchor="middle" fill="currentColor" font-size="17">1</text>'
    for (let i = 0; i < Math.abs(o); i++)
      v +=
        '<circle cx="14" cy="' +
        (o > 0 ? 13 - i * 4 : 30 + i * 4) +
        '" r="1.2" fill="currentColor"/>'
    return v + '</svg>'
  }
  function current() {
    return model.events.find((e) => Math.abs(e.start - state.target) < 0.00001)
  }
  function serialize(e) {
    return e
      ? e.notes
          .map(
            (n) =>
              (n.accidental || '') +
              n.degree +
              (n.octave > 0 ? "'".repeat(n.octave) : '.'.repeat(-n.octave))
          )
          .join('+')
      : ''
  }
  function durationName(e) {
    return (
      durations.find((d) => Math.abs(d[2] - e?.duration) < 0.0001)?.[0] ||
      durations.find((d) => Math.abs(d[2] * 1.5 - e?.duration) < 0.0001)?.[0] ||
      'quarter'
    )
  }
  function dotted(e) {
    return (
      !!e && durations.some((d) => Math.abs(d[2] * 1.5 - e.duration) < 0.0001)
    )
  }
  function dirty() {
    return state.draft !== state.base || state.template !== state.baseTemplate
  }
  function location(start = state.target) {
    return (
      '第 ' +
      (Math.floor(start / 4) + 1) +
      ' 小节 · 第 ' +
      fmt((start % 4) + 1) +
      ' 拍'
    )
  }
  function fmt(v) {
    return Number(v.toFixed(3)).toString()
  }
  function grammar() {
    return state.mode === 'numbered'
      ? "<b>连续录入简谱</b><br>空格分先后音，<b>+</b> 表示多音，如 1+3。<br><b>1–7</b> 音级 · <b>0</b> 休止 · <b>-</b> 延续<br><b>'</b> 高八度（最多三层） · <b>.</b> 低八度（最多两层）<br><b>#</b> 升 · <b>b</b> 降 · <b>n</b> 还原，写在数字前。<br>按所选节奏计算时长并替换谱面。<br><b>Enter</b> 应用，应用后停在当前位置。"
      : '<b>连续录入歌词</b><br>用空格分词，如“风 吹 过”；无空格的词写入同一位置。<br>一个或多个空格只用于分词。<br><b>_</b> 明确清空一个位置，显示占位框。<br><b>空输入</b> 应用后清空当前位置。<br><b>Enter</b> 应用，应用后停在当前位置。'
  }
  function parseDraft() {
    if (state.mode === 'lyrics') {
      if (/[\n\r\t]/.test(state.draft))
        return { error: '请使用单行歌词，空格分词。', items: [] }
      let raw = state.draft.trim(),
        words = raw ? raw.split(/\s+/) : ['']
      words = words.map((w) => (w === '_' ? '' : w))
      if (state.target + words.length > 32)
        return { error: '歌词超出当前谱面，请减少输入。', items: [] }
      return { items: words }
    }
    let raw = state.draft.trim()
    if (!raw) return { error: '请输入简谱内容。', items: [] }
    let tokens = raw.split(/\s+/),
      items = []
    for (const token of tokens) {
      let notes = []
      if (token === '0' || token === '-')
        notes = [{ degree: token, octave: 0, accidental: '' }]
      else {
        for (const part of token.split('+')) {
          let match = part.match(/^([#bn]?)([1-7])((?:'{0,3}|\.{0,2}))$/)
          if (!match)
            return {
              error:
                '无法识别「' +
                token +
                '」，请使用 1–7、0、- 或 1+3；高音最多三层、低音最多两层。',
              items: []
            }
          notes.push({
            degree: Number(match[2]),
            accidental: match[1],
            octave: match[3].includes("'") ? match[3].length : -match[3].length
          })
        }
      }
      items.push({ notes, duration: 0 })
    }
    let total = 0
    items.forEach((item) => {
      let d =
        (durations.find((x) => x[0] === state.template)?.[2] || 1) *
        (dotted(current()) ? 1.5 : 1)
      item.start = state.target + total
      item.duration = d
      total += d
    })
    if (state.condition === 'boundary')
      return { error: '替换将跨断已有事件，请调整节奏或输入。', items }
    if (state.condition === 'tuplet')
      return { error: '当前位置包含连音组，请先在谱面选择组外位置。', items }
    let end = state.target + total
    if (end > 32) return { error: '输入时长超出当前谱面。', items }
    let cuts = model.events.some(
      (e) =>
        e.start < end - 1e-6 &&
        e.start + e.duration > end + 1e-6 &&
        e.start >= state.target
    )
    if (cuts) return { error: '替换终点落在已有事件内部，请调整节奏。', items }
    return { items, total }
  }
  function durationButtons() {
    let e = current(),
      blocked = state.kind !== 'numbered' || !e || dirty(),
      reason =
        state.kind !== 'numbered'
          ? '请先选择谱面简谱'
          : dirty()
            ? '请先应用简谱内容'
            : ''
    const button = (attrs, name, pressed, icon) =>
      '<button ' +
      attrs +
      ' aria-label="' +
      name +
      '" ' +
      (blocked ? 'disabled' : '') +
      ' aria-pressed="' +
      pressed +
      '">' +
      icon +
      '<span class="symbol-tooltip" role="tooltip">' +
      (reason || name) +
      '</span></button>'
    return (
      '<div class="duration-row" role="group" aria-label="时值、单附点与延音">' +
      durations
        .map(([d, name]) =>
          button(
            'data-duration="' + d + '"',
            name,
            durationName(e) === d,
            noteSVG(d)
          )
        )
        .join('') +
      button(
        'class="dot-button" data-action="dot"',
        '单附点',
        dotted(e),
        '<span class="music-symbol" aria-hidden="true">&#xE1E7;</span>'
      ) +
      button(
        'data-action="sustain"',
        '延音',
        e?.notes.length === 1 && e.notes[0].degree === '-',
        '<span class="music-symbol" aria-hidden="true">&#xE874;</span>'
      ) +
      '</div>'
    )
  }
  function inputHTML(surface, label) {
    return (
      '<div class="content-entry"><input id="' +
      surface +
      '-input" class="text-input" data-draft autocomplete="off" spellcheck="false" aria-label="' +
      label +
      '" aria-describedby="' +
      surface +
      '-error" value="' +
      esc(state.draft) +
      '">' +
      (state.mode === 'numbered'
        ? '<button class="primary" data-action="apply" aria-label="应用简谱内容">应用</button>'
        : '') +
      '</div><p id="' +
      surface +
      '-error" class="field-error" role="alert"></p>'
    )
  }
  function renderScore() {
    const t = (x, y, s, size = 12, extra = '') =>
      '<text x="' +
      x +
      '" y="' +
      y +
      '" fill="#344156" font-size="' +
      size +
      '" ' +
      extra +
      '>' +
      esc(s) +
      '</text>'
    let svg =
      '<svg class="score-svg" viewBox="0 0 760 980" aria-label="风吹过山谷，点击简谱或歌词编辑">'
    svg +=
      t(380, 57, '风吹过山谷', 23, 'text-anchor="middle" font-weight="500"') +
      t(
        380,
        83,
        '吉 他 弹 唱 谱',
        9,
        'text-anchor="middle" letter-spacing="3" opacity=".55"'
      ) +
      t(380, 104, '编谱：六线猫', 10, 'text-anchor="middle" opacity=".6"') +
      t(62, 142, '1 = C', 11) +
      t(109, 142, '4/4', 11) +
      t(698, 142, '♩ = 76', 11, 'text-anchor="end"')
    for (let system = 0; system < 4; system++) {
      let y = 203 + system * 192
      svg += t(
        62,
        y - 28,
        system === 0 ? '主歌' : system === 2 ? '副歌' : '',
        11,
        'font-weight="600" opacity=".65"'
      )
      for (let line = 0; line < 6; line++)
        svg +=
          '<path d="M62 ' +
          (y + line * 9) +
          'H698" stroke="#5c6673" stroke-width=".65"/>'
      for (let bar = 0; bar <= 2; bar++)
        svg +=
          '<path d="M' +
          (62 + bar * 318) +
          ' ' +
          y +
          'v45" stroke="#485365" stroke-width=".8"/>'
      for (let i = 0; i < 3; i++)
        svg += t(47, y + 8 + i * 16, 'TAB'[i], 10, 'font-family="serif"')
      for (let b = 0; b < 2; b++) {
        let x = 62 + b * 318
        svg += t(x + 3, y - 10, system * 2 + b + 1, 9, 'opacity=".45"')
        let name = ['C', 'G', 'Am', 'F', 'C', 'Em', 'F', 'G'][system * 2 + b]
        svg += t(x + 49, y - 20, name, 12, 'font-weight="550"')
        for (let k = 0; k < 8; k++) {
          let nx = x + 23 + k * 39,
            ny = y + [4, 1, 3, 2, 0, 2, 1, 3][k] * 9
          svg +=
            '<g class="score-hit" tabindex="0" role="button" data-tab-target="' +
            (system * 8 + b * 4 + Math.floor(k / 2)) +
            '" aria-label="选择六线谱位置"><rect class="hit-box" x="' +
            (nx - 10) +
            '" y="' +
            (y - 4) +
            '" width="20" height="82" rx="3"/><path d="M' +
            nx +
            ' ' +
            (ny + 4) +
            'V' +
            (y + 78) +
            '" stroke="#344156" stroke-width=".9"/><rect x="' +
            (nx - 5) +
            '" y="' +
            (ny - 6) +
            '" width="10" height="12" fill="white"/>' +
            t(
              nx,
              ny + 3,
              [0, 2, 0, 1, 0, 3, 1, 0][k],
              10,
              'text-anchor="middle"'
            ) +
            '<path d="M' +
            nx +
            ' ' +
            (y + 77) +
            'q7 0 9-7" stroke="#344156" stroke-width="1"/></g>'
        }
      }
      for (const e of model.events.filter(
        (e) => e.start >= system * 8 && e.start < (system + 1) * 8
      )) {
        let x = 84 + (e.start - system * 8) * 79.5
        for (let member = 0; member < e.notes.length; member++) {
          let n = e.notes[member],
            ny = y + 112 - (e.notes.length - 1 - member) * 20,
            selected =
              state.kind === 'numbered' &&
              state.mode === 'numbered' &&
              state.target === e.start &&
              state.member === member
          svg +=
            '<g class="score-hit' +
            (selected ? ' is-selected' : '') +
            '" data-note-target="' +
            e.start +
            '" data-member="' +
            member +
            '" tabindex="0" role="button" aria-label="简谱 ' +
            esc(serialize({ notes: [n] })) +
            '，' +
            location(e.start) +
            '"><rect class="hit-box" x="' +
            (x - 13) +
            '" y="' +
            (ny - 18) +
            '" width="26" height="26" rx="4"/>' +
            t(
              x,
              ny,
              n.degree === '-' ? '—' : n.degree,
              17,
              'text-anchor="middle" font-weight="500"'
            )
          if (n.accidental)
            svg += t(
              x - 10,
              ny - 3,
              { n: '♮', b: '♭', '#': '♯' }[n.accidental],
              12,
              'text-anchor="end"'
            )
          for (let d = 0; d < Math.abs(n.octave); d++)
            svg +=
              '<circle cx="' +
              x +
              '" cy="' +
              (n.octave > 0 ? ny - 21 - d * 4 : ny + 10 + d * 4) +
              '" r="1.1" fill="#344156"/>'
          svg += '</g>'
        }
        let lines = e.duration < 1 ? (e.duration <= 0.25 ? 2 : 1) : 0
        for (let l = 0; l < lines; l++)
          svg +=
            '<path d="M' +
            (x - 6) +
            ' ' +
            (y + 117 + l * 4) +
            'h12" stroke="#344156" stroke-width="1"/>'
        if (dotted(e))
          svg +=
            '<circle cx="' +
            (x + 10) +
            '" cy="' +
            (y + 108) +
            '" r="1.2" fill="#344156"/>'
      }
      for (let beat = 0; beat < 8; beat++) {
        let target = system * 8 + beat,
          x = 84 + beat * 79.5,
          word = model.lyrics[state.verse][target] || '',
          selected =
            state.kind === 'lyrics' &&
            state.mode === 'lyrics' &&
            state.target === target
        svg +=
          '<g class="score-hit' +
          (selected ? ' is-selected' : '') +
          '" data-lyric-target="' +
          target +
          '" tabindex="0" role="button" aria-label="歌词 ' +
          esc(word || '占位') +
          '，' +
          location(target) +
          '"><rect class="hit-box" x="' +
          (x - 23) +
          '" y="' +
          (y + 132) +
          '" width="46" height="27" rx="4"/>' +
          (word
            ? t(x, y + 151, word, 12, 'text-anchor="middle"')
            : '<rect x="' +
              (x - 8) +
              '" y="' +
              (y + 138) +
              '" width="16" height="17" rx="2" fill="none" stroke="#b7c8df" stroke-dasharray="3 2"/>') +
          '</g>'
      }
    }
    svg +=
      '<path d="M62 956H698" stroke="#eef1f6"/>' +
      t(62, 974, '六线猫 · 风吹过山谷', 8, 'opacity=".35"') +
      t(698, 974, '1', 9, 'text-anchor="end" opacity=".35"') +
      '</svg>'
    $('#paper').innerHTML = svg
  }
  function render() {
    renderScore()
    renderPanel()
    renderPopover()
    renderStatus()
  }
  function renderPanel() {
    $$('[data-mode]').forEach((b) =>
      b.setAttribute('aria-selected', b.dataset.mode === state.mode)
    )
    let available = state.kind === state.mode
    $('#context').innerHTML =
      state.kind === 'none'
        ? '<strong>尚未选择位置</strong>'
        : '<strong>' +
          location() +
          '</strong><button data-action="locate" title="定位当前谱面位置">⌾ 定位谱面</button>'
    if (!available) {
      $('#editor').innerHTML =
        '<div class="empty"><svg viewBox="0 0 120 92"><rect x="16" y="8" width="84" height="69" rx="5" fill="#f7f9fd" stroke="#dbe4f1"/><path d="M27 28h61M27 37h61M27 46h61M27 55h61M27 64h61" stroke="#d8e3f2"/><rect x="44" y="32" width="20" height="25" rx="4" fill="#edf3ff" stroke="#a5bef7"/><text x="54" y="49" fill="#7298ef" stroke="none" font-size="15" text-anchor="middle">' +
        (state.mode === 'numbered' ? '3' : '词') +
        '</text><path d="m83 60 16 13-9 2-3 9Z" fill="white" stroke="#94b0ed"/></svg><h2>' +
        (state.mode === 'numbered'
          ? state.kind === 'none'
            ? '先选择简谱位置'
            : '从当前谱面位置开始'
          : '先选择歌词位置') +
        '</h2>' +
        (state.mode === 'numbered'
          ? '<button class="primary" data-action="start" ' +
            (state.kind === 'none'
              ? 'disabled title="请先在谱面选择位置"'
              : '') +
            '>录入简谱</button>'
          : '') +
        '</div>'
      $('#actions').hidden = true
      return
    }
    $('#actions').hidden = state.mode === 'numbered'
    let label = state.mode === 'numbered' ? '简谱内容' : '歌词内容'
    let html =
      (state.mode === 'lyrics'
        ? '<div class="verse-row"><label for="verse-select">段落</label><select id="verse-select" aria-label="歌词段落">' +
          model.lyrics
            .map(
              (_, v) =>
                '<option value="' +
                v +
                '" ' +
                (state.verse === v ? 'selected' : '') +
                '>第' +
                ['一', '二', '三', '四'][v] +
                '段</option>'
            )
            .join('') +
          '</select><button data-action="add-verse" ' +
          (model.lyrics.length >= 4
            ? 'disabled title="最多支持四段歌词"'
            : '') +
          '>添加段落</button></div>'
        : '') +
      '<label class="field-label" for="sidebar-input">' +
      label +
      '<span class="help"><button type="button" data-action="help" aria-label="' +
      label +
      '语法说明" aria-expanded="false">?</button><span class="help-text" role="tooltip">' +
      grammar() +
      '</span></span><span class="continuous">连续录入</span></label>' +
      inputHTML('sidebar', label)
    if (state.mode === 'numbered')
      html +=
        '<section class="duration-section"><div class="section-label">时值 <small>点击即应用</small></div><div data-duration-host>' +
        durationButtons() +
        '</div><p class="inline-note" id="duration-notice"></p></section><section class="mapping" id="mapping"></section>' +
        octaveHTML()
    else
      html +=
        '<section class="lyrics-preview"><div class="section-label">位置预览 <small>第 ' +
        (state.verse + 1) +
        ' 段</small></div><div id="lyric-map" class="lyric-map"></div><p class="lyric-caption">应用后停留当前位置</p></section>'
    $('#editor').innerHTML = html
    $('#actions').innerHTML =
      state.mode === 'lyrics'
        ? '<span class="hint" id="draft-status"></span><button data-action="restore">恢复</button><button class="primary" data-action="apply">应用</button>'
        : ''
    updateDraftUI()
  }
  function octaveHTML() {
    let e = current(),
      n = e?.notes[state.member],
      blocked = !n || ['0', '-'].includes(String(n.degree)),
      reason = blocked ? '休止与延续不适用八度及变音' : ''
    return (
      '<section class="octave-details" aria-label="八度与变音"><div class="section-label">八度与变音<small>' +
      (e?.notes.length > 1
        ? '已选音 ' + n?.degree
        : '已选 ' + (n?.degree || '音符')) +
      '</small></div><div class="octave-tools"><div class="section-label">八度</div><div class="octave-row">' +
      [-2, -1, 0, 1, 2, 3]
        .map(
          (o) =>
            '<button data-octave="' +
            o +
            '" aria-label="' +
            (o === 0
              ? '本位'
              : o > 0
                ? '高 ' + o + ' 个八度'
                : '低 ' + -o + ' 个八度') +
            '" title="' +
            (reason || (o === 0 ? '本位' : (o > 0 ? '+' : '') + o + ' 八度')) +
            '" ' +
            (blocked ? 'disabled' : '') +
            ' aria-pressed="' +
            (n?.octave === o) +
            '">' +
            octaveSVG(o) +
            '</button>'
        )
        .join('') +
      '</div><div class="section-label">变音</div><div class="accidental-row">' +
      [
        ['', '无'],
        ['n', '♮'],
        ['#', '♯'],
        ['b', '♭']
      ]
        .map(
          ([a, label]) =>
            '<button data-accidental="' +
            a +
            '" aria-label="变音 ' +
            label +
            '" title="' +
            (reason || '即时应用于谱面选中的音') +
            '" ' +
            (blocked ? 'disabled' : '') +
            ' aria-pressed="' +
            (n?.accidental === a) +
            '">' +
            label +
            '</button>'
        )
        .join('') +
      '</div></div></section>'
    )
  }
  function renderPopover() {
    let pop = $('#popover')
    pop.hidden = !state.popover || state.kind !== state.mode
    if (pop.hidden) return
    pop.innerHTML =
      '<div class="pop-head"><strong>' +
      (state.mode === 'numbered' ? '修改简谱' : '修改歌词') +
      '</strong><span>' +
      location() +
      '</span><button class="pop-close" data-action="close-popover" aria-label="关闭浮窗">×</button></div>' +
      inputHTML(
        'popover',
        '浮窗' + (state.mode === 'numbered' ? '简谱' : '歌词') + '内容'
      ) +
      (state.mode === 'numbered'
        ? '<div class="pop-duration"><span>时值</span><div data-duration-host>' +
          durationButtons() +
          '</div></div>'
        : '<div class="pop-footer"><button class="primary" data-action="apply">应用</button></div>')
    updateDraftUI()
  }
  function updateDraftUI() {
    let parsed = parseDraft()
    $$('[data-draft]').forEach((input) => {
      if (input.value !== state.draft) input.value = state.draft
      input.setAttribute('aria-invalid', !!parsed.error)
    })
    $$('.field-error').forEach((el) => {
      el.textContent = parsed.error || ''
      el.hidden = !parsed.error
    })
    $$('[data-action="apply"]').forEach(
      (b) => (b.disabled = !!parsed.error || !dirty())
    )
    $$('[data-action="restore"]').forEach((b) => (b.disabled = !dirty()))
    $('#draft-status') &&
      ($('#draft-status').textContent = dirty() ? '草稿未应用' : '已同步谱面')
    $$('[data-duration-host]').forEach((h) => (h.innerHTML = durationButtons()))
    $$('[data-octave],[data-accidental]').forEach((b) => {
      const n = current()?.notes[state.member],
        blocked = !n || ['0', '-'].includes(String(n.degree))
      b.disabled = blocked || dirty()
      b.title = dirty()
        ? '请先应用简谱内容'
        : blocked
          ? '休止与延续不适用八度及变音'
          : '即时应用于谱面选中的音'
    })
    let notice = $('#duration-notice')
    if (notice) {
      notice.textContent = immediateMessage
      notice.hidden = !notice.textContent
    }
    let mapping = $('#mapping')
    if (mapping) {
      mapping.innerHTML =
        '<div class="section-label">节拍映射预览 <small>' +
        parsed.items.length +
        ' 音' +
        (parsed.total ? ' · ' + fmt(parsed.total) + ' 拍' : '') +
        '</small></div><div class="map-events">' +
        parsed.items
          .map(
            (e) =>
              '<div class="map-item"><strong>' +
              esc(serialize(e)) +
              '</strong><span>第 ' +
              fmt((e.start % 4) + 1) +
              ' 拍</span></div>'
          )
          .join('') +
        '</div>'
    }
    let lyricMap = $('#lyric-map')
    if (lyricMap)
      lyricMap.innerHTML = parsed.items
        .map(
          (w, i) =>
            '<div class="lyric-chip"><strong>' +
            (w
              ? esc(w)
              : '<span class="blank-symbol" aria-label="清空为占位"></span>') +
            '</strong><small>' +
            fmt(((state.target + i) % 4) + 1) +
            ' 拍</small></div>'
        )
        .join('')
  }
  function renderStatus() {
    $$('[data-action="undo"]').forEach((b) => (b.disabled = !history.length))
    $('#selection-status').textContent =
      location() +
      '　·　' +
      (state.kind === 'numbered'
        ? '简谱 ' + serialize(current())
        : state.kind === 'lyrics'
          ? '歌词 · 第 ' + (state.verse + 1) + ' 段'
          : state.kind === 'tab'
            ? '已选择 TAB 位置'
            : '当前谱面位置')
    $$('[data-scene]').forEach((b) =>
      b.setAttribute('aria-pressed', b.dataset.scene === state.scene)
    )
  }
  function loadDraft() {
    state.draft =
      state.mode === 'lyrics'
        ? model.lyrics[state.verse][state.target] || ''
        : serialize(current())
    state.base = state.draft
    state.template =
      state.mode === 'numbered' ? durationName(current()) : 'quarter'
    state.baseTemplate = state.template
    immediateMessage = ''
  }
  function pushHistory() {
    history.push({ model: clone(model), state: clone(state) })
    if (history.length > 50) history.shift()
  }
  function commit(message) {
    model.commands++
    $('#save-status').textContent = '修改已应用'
    toast(message)
    render()
  }
  function apply() {
    if (composing || !dirty() || state.kind !== state.mode) return
    let p = parseDraft()
    if (p.error) return
    pushHistory()
    if (state.mode === 'lyrics') {
      p.items.forEach(
        (w, i) => (model.lyrics[state.verse][state.target + i] = w)
      )
    } else {
      let end = state.target + p.total
      model.events = model.events.filter(
        (e) => e.start < state.target - 1e-6 || e.start >= end - 1e-6
      )
      p.items.forEach((e, i) =>
        model.events.push({
          ...clone(e),
          id: 'edited-' + model.commands + '-' + i
        })
      )
      model.events.sort((a, b) => a.start - b.start)
      state.kind = 'numbered'
      state.member = 0
    }
    state.base = state.draft
    state.baseTemplate = state.template
    immediateMessage = ''
    commit(
      state.mode === 'lyrics'
        ? '歌词已应用 · 停留当前位置'
        : '简谱已替换 · 停留当前位置'
    )
  }
  function toast(message) {
    clearTimeout(toastTimer)
    $('#toast').textContent = message
    $('#toast').classList.add('show')
    toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 2400)
  }
  function switchTarget(mode, target, member = 0, kind = mode) {
    if (
      state.mode === mode &&
      state.target === Number(target) &&
      state.member === Number(member) &&
      state.kind === kind
    ) {
      state.popover = kind === mode
      render()
      return
    }
    state.mode = mode
    state.target = Number(target)
    state.member = Number(member)
    state.kind = kind
    state.popover = kind === mode
    state.condition = 'valid'
    state.scene =
      mode === 'lyrics'
        ? 'lyrics'
        : current()?.notes.length > 1
          ? 'chord'
          : 'numbered'
    loadDraft()
    render()
  }
  function selectScene(scene) {
    state.scene = scene
    state.condition = 'valid'
    state.mode = ['lyrics'].includes(scene) ? 'lyrics' : 'numbered'
    state.target = scene === 'chord' ? 7 : 4
    state.member = 0
    state.kind =
      scene === 'empty' ? 'none' : scene === 'tab' ? 'tab' : state.mode
    state.popover = false
    state.octaveOpen = scene === 'chord'
    loadDraft()
    if (scene === 'invalid') state.draft = '1 9'
    if (scene === 'boundary' || scene === 'tuplet') {
      state.condition = scene
      state.draft = '1 2'
      state.template = 'eighth'
    }
    render()
  }
  function instantDuration(d, dotToggle = false) {
    let e = current()
    if (!e || state.kind !== 'numbered') return
    if (dirty()) {
      immediateMessage = '请先应用简谱内容。'
      updateDraftUI()
      return
    }
    let base = durations.find((x) => x[0] === d)?.[2] || 1,
      next = dotToggle ? (dotted(e) ? base : base * 1.5) : base
    if (next === e.duration) return
    if (state.condition !== 'valid') {
      toast('当前位置包含受保护事件，请先调整选区')
      return
    }
    let end = e.start + next,
      cuts = model.events.some(
        (n) =>
          n.start >= e.start &&
          n.start < end - 1e-6 &&
          n.start + n.duration > end + 1e-6 &&
          n !== e
      )
    if (end > 32 || cuts) {
      immediateMessage = '新时值会跨断已有事件，请选择其他时值。'
      updateDraftUI()
      return
    }
    pushHistory()
    let oldEnd = e.start + e.duration
    model.events = model.events.filter(
      (n) => n === e || n.start < e.start || n.start >= end - 1e-6
    )
    e.duration = next
    if (end < oldEnd)
      model.events.push({
        id: 'rest-' + model.commands,
        start: end,
        duration: oldEnd - end,
        notes: [{ degree: '0', octave: 0, accidental: '' }]
      })
    model.events.sort((a, b) => a.start - b.start)
    loadDraft()
    commit('音符时值已应用')
  }
  function instantPitch(key, value) {
    let e = current(),
      n = e?.notes[state.member]
    if (!n || ['0', '-'].includes(String(n.degree))) return
    if (dirty()) {
      toast('请先应用简谱内容，再修改八度与变音')
      return
    }
    if (n[key] === value) return
    pushHistory()
    n[key] = value
    loadDraft()
    commit('已修改所选音 ' + n.degree + ' · 可撤销')
  }
  function instantSustain() {
    if (
      state.mode !== 'numbered' ||
      state.kind !== 'numbered' ||
      !current() ||
      dirty()
    )
      return
    if (state.condition !== 'valid') {
      toast('当前位置包含受保护事件，请先调整选区')
      return
    }
    state.draft = '-'
    apply()
  }
  document.addEventListener('input', (e) => {
    if (!e.target.matches('[data-draft]')) return
    state.draft = e.target.value
    immediateMessage = ''
    if (!composing) updateDraftUI()
  })
  document.addEventListener('change', (e) => {
    if (!e.target.matches('#verse-select')) return
    const verse = Number(e.target.value)
    if (
      verse === state.verse ||
      !Number.isInteger(verse) ||
      verse < 0 ||
      verse >= model.lyrics.length
    )
      return
    state.verse = verse
    loadDraft()
    render()
    $('#verse-select')?.focus()
  })
  document.addEventListener('compositionstart', (e) => {
    if (e.target.matches('[data-draft]')) composing = true
  })
  document.addEventListener('compositionend', (e) => {
    if (e.target.matches('[data-draft]')) {
      composing = false
      state.draft = e.target.value
      updateDraftUI()
    }
  })
  document.addEventListener('keydown', (e) => {
    if (e.isComposing || composing || e.keyCode === 229) return
    if (e.key === 'Enter' && e.target.matches('[data-draft]')) {
      e.preventDefault()
      apply()
    }
    if (e.key === 'Escape') {
      state.popover = false
      renderPopover()
    }
    if (
      (e.metaKey || e.ctrlKey) &&
      e.key.toLowerCase() === 'z' &&
      !e.target.matches('input')
    ) {
      e.preventDefault()
      undo()
    }
    if (
      (e.key === 'Enter' || e.key === ' ') &&
      e.target.matches('.score-hit')
    ) {
      e.preventDefault()
      e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    }
  })
  document.addEventListener('click', (e) => {
    let b = e.target.closest(
      'button,[data-note-target],[data-lyric-target],[data-tab-target]'
    )
    if (!b || b.disabled) return
    if (b.hasAttribute('data-note-target'))
      return switchTarget('numbered', b.dataset.noteTarget, b.dataset.member)
    if (b.hasAttribute('data-lyric-target'))
      return switchTarget('lyrics', b.dataset.lyricTarget)
    if (b.hasAttribute('data-tab-target'))
      return switchTarget('numbered', b.dataset.tabTarget, 0, 'tab')
    if (b.dataset.scene) return selectScene(b.dataset.scene)
    if (b.dataset.mode) {
      if (state.mode !== b.dataset.mode) {
        state.mode = b.dataset.mode
        state.popover = false
        loadDraft()
        render()
      }
      return
    }
    if (b.dataset.duration) return instantDuration(b.dataset.duration)
    if (b.hasAttribute('data-octave'))
      return instantPitch('octave', Number(b.dataset.octave))
    if (b.hasAttribute('data-accidental'))
      return instantPitch('accidental', b.dataset.accidental)
    switch (b.dataset.action) {
      case 'add-verse':
        if (state.mode !== 'lyrics' || model.lyrics.length >= 4) return
        pushHistory()
        model.lyrics.push(Array(32).fill(''))
        state.verse = model.lyrics.length - 1
        loadDraft()
        commit('已添加第' + ['一', '二', '三', '四'][state.verse] + '段歌词')
        $('#sidebar-input')?.focus()
        break
      case 'apply':
        apply()
        break
      case 'restore':
        state.draft = state.base
        state.template = state.baseTemplate
        immediateMessage = ''
        updateDraftUI()
        toast('已恢复草稿')
        break
      case 'undo':
        undo()
        break
      case 'close-popover':
        state.popover = false
        renderPopover()
        break
      case 'start':
        if (state.kind === 'none') return
        state.kind = 'numbered'
        state.popover = false
        loadDraft()
        if (!state.draft) {
          state.draft = '1'
          state.base = ''
        }
        render()
        $('#sidebar-input')?.focus()
        break
      case 'focus-editor':
        $('#sidebar-input')?.focus()
        break
      case 'dot':
        instantDuration(durationName(current()), true)
        break
      case 'sustain':
        instantSustain()
        break
      case 'help':
        b.parentElement.classList.toggle('open')
        b.setAttribute(
          'aria-expanded',
          b.parentElement.classList.contains('open')
        )
        break
      case 'locate': {
        const scroll = $('#paper-scroll'),
          view = scroll.getBoundingClientRect()
        const selector =
          state.mode === 'lyrics'
            ? '[data-lyric-target="' + state.target + '"]'
            : state.kind === 'tab'
              ? '[data-tab-target="' + state.target + '"]'
              : '[data-note-target="' +
                state.target +
                '"][data-member="' +
                state.member +
                '"]'
        const target = $(selector + ' .hit-box')?.getBoundingClientRect()
        if (target)
          scroll.scrollTo({
            top:
              scroll.scrollTop +
              target.top +
              target.height / 2 -
              view.top -
              view.height / 2,
            left:
              scroll.scrollLeft +
              target.left +
              target.width / 2 -
              view.left -
              view.width / 2,
            behavior: 'smooth'
          })
        break
      }
    }
  })
  function undo() {
    if (!history.length) return
    let old = history.pop(),
      count = model.commands
    model = old.model
    state = { ...old.state, popover: state.popover }
    model.commands = count + 1
    loadDraft()
    render()
    toast('已撤销上一次谱面修改')
  }
  function positionPopover() {
    const pop = $('#popover')
    if (pop.hidden) return
    const selector =
      state.mode === 'lyrics'
        ? '[data-lyric-target="' + state.target + '"]'
        : '[data-note-target="' +
          state.target +
          '"][data-member="' +
          state.member +
          '"]'
    const target = $(selector + ' .hit-box')
    if (!target) return
    const canvas = $('.canvas').getBoundingClientRect(),
      anchor = target.getBoundingClientRect()
    const left = Math.max(
      12,
      Math.min(
        canvas.width - pop.offsetWidth - 12,
        anchor.left + anchor.width / 2 - canvas.left - 30
      )
    )
    let top = anchor.bottom - canvas.top + 10
    const above = top + pop.offsetHeight > canvas.height - 12
    if (above) top = anchor.top - canvas.top - pop.offsetHeight - 10
    pop.style.left = left + 'px'
    pop.style.top = Math.max(12, top) + 'px'
    pop.style.setProperty(
      '--anchor-left',
      Math.max(
        12,
        Math.min(
          pop.offsetWidth - 22,
          anchor.left + anchor.width / 2 - canvas.left - left - 5
        )
      ) + 'px'
    )
    pop.dataset.placement = above ? 'above' : 'below'
  }
  window.addEventListener('resize', positionPopover)
  $('#paper-scroll').addEventListener('scroll', positionPopover)
  new MutationObserver(positionPopover).observe($('#popover'), {
    childList: true
  })
  window.designDemo = {
    getState: () =>
      clone({
        model,
        state,
        historyLength: history.length,
        validation: parseDraft()
      }),
    selectScene,
    switchTarget,
    setDraft(value) {
      state.draft = String(value)
      updateDraftUI()
    },
    apply,
    undo,
    reset() {
      model = initialModel()
      state.verse = 0
      history = []
      clearTimeout(toastTimer)
      $('#toast').classList.remove('show')
      $('#save-status').textContent = '谱面就绪'
      selectScene('numbered')
    }
  }
  if (new URLSearchParams(window.location.search).get('scene') === 'lyrics')
    selectScene('lyrics')
  else render()
})()
