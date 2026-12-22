const $ = (selector) => document.querySelector(selector)
const dialog = $('dialog')
const icons = {
  wave: 'M3 10v4M7 6v12M12 2v20M17 7v10M21 9v6',
  back: 'm14 6-6 6 6 6',
  next: 'm10 6 6 6-6 6',
  down: 'm6 9 6 6 6-6',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  play: 'M6 4v16l13-8Z',
  stop: 'M5 5h14v14H5Z',
  loop: 'M3 12V9q0-3 3-3h14m-3-3 3 3-3 3M21 12v3q0 3-3 3H4m3-3-3 3 3 3',
  check: 'm4 12 5 5L20 6',
  flag: 'M5 21V4q4-3 7 0t7 0v10q-4 3-7 0t-7 0',
  clock: 'M3 4v6h6M3.5 10a8.7 8.7 0 1 1 .9 7M12 7v5l3 2',
  plus: 'M4 12h16M12 4v16'
}
const icon = (id) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[id]}"/></svg>`
const button = (action, text, cls = '', attr = '') =>
  `<button class="${cls}" data-do="${action}" ${attr}>${text}</button>`
const toggle = (action, text, on) =>
  button(action, text, '', `aria-pressed="${on}"`)
const row = (a, b) => `<div class="row">${a}${b}</div>`
const select = (name, label, items, value) =>
  `<label class="setting">${label}<select data-key="${name}">${items.map((item) => `<option ${item === value ? 'selected' : ''}>${item}</option>`).join('')}</select></label>`
const check = (key, text, on, disabled = false) =>
  `<label><input type="checkbox" data-key="${key}" ${on ? 'checked' : ''} ${disabled ? 'disabled' : ''}>${text}</label>`
const scenes = {
  guest: '未登录',
  pick: '选歌',
  setup: '设置',
  send: '上传中',
  busy: '识别中',
  ready: '已出谱',
  review: '校对',
  arrange: '编配',
  jobs: '任务记录',
  offline: '断网',
  fail: '失败',
  low: '额度不足',
  expired: '已过期'
}
const steps = [
  '排队中',
  '分析调性和节拍',
  '识别主旋律',
  '生成吉他谱',
  '校验谱面与试听'
]
const defaults = () => ({
  key: '智能推荐',
  level: '初级',
  keep: true,
  capo: '自动',
  numbers: true,
  chords: true,
  chart: true,
  edits: {}
})
let s, timer, toastTimer, playing, confirmAction
const cost = () => 2 * (s.end - s.start)
const issues = () =>
  questions.filter(
    (q) => q.bar >= s.start && q.bar < s.end && !s.cfg.edits[q.bar]
  )
const number = (bar) => bar - s.start + 1
const range = () => `${time(2 * s.start)} – ${time(2 * s.end)}`
const nextText = () =>
  issues().length ? `待校 ${issues().length} 处` : '已校对'
// 候选音只在对听和谱面中生效，确认后才提交到版本和下载内容。
const current = () =>
  s.pitch
    ? { ...s.cfg, audition: { [s.bar]: s.pitch } }
    : s.draft && !instrument(s.draft).conflict
      ? s.draft
      : s.cfg
function toast(text) {
  clearTimeout(toastTimer)
  $('output').hidden = false
  $('output').textContent = text
  toastTimer = setTimeout(() => ($('output').hidden = true), 3200)
}
function modal(title, body, ok, action, cancel = '取消', danger = false) {
  pause()
  confirmAction = action
  dialog.innerHTML = `<h2 id="question">${title}</h2>${body}<footer>${button('cancel', cancel)}${button('ok', ok, `primary ${danger ? 'danger' : ''}`)}</footer>`
  dialog.showModal()
  if ($('#authorize')) $('[data-do=ok]').disabled = true
}
function init(scene) {
  clearTimeout(timer)
  pause()
  dialog.close()
  $('output').hidden = true
  const preview = ['review', 'arrange'].includes(scene)
  s = {
    scene,
    page: preview
      ? 'ready'
      : scene === 'low'
        ? 'setup'
        : scene === 'jobs'
          ? 'pick'
          : scene,
    panel: 'ai',
    mode: 'audio',
    jobs: scene === 'jobs',
    preview,
    bar: 5,
    start: 0,
    end: 16,
    remaining: scene === 'low' ? 12 : 600,
    cfg: defaults(),
    versions: [],
    tab: scene === 'arrange' ? 'arrange' : 'check',
    stage: scene === 'send' ? -1 : 2,
    loop: false,
    records: [
      { id: 'restore', label: '今天 10:24', page: 'ready', start: 0, end: 16 },
      { id: 'fail', label: '昨天 17:50', page: 'fail' },
      { id: 'expired', label: '3 天前 15:08', page: 'expired' }
    ],
    advanced: scene === 'low',
    fragment: false,
    missing: false
  }
  s.versions = [structuredClone(s.cfg)]
  if (scene === 'arrange') s.draft = { ...s.cfg, key: 'D' }
  $('#paperView').scrollTop = 0
  $('#content').scrollTop = 0
  $('#inspector').scrollTop = 0
  render(true)
}
const track = () =>
  `<div class="cluster track"><div class="cover">${icon('wave')}</div><div><h2>晴天以后</h2><small>MP3　00:32　·　1.2 MiB</small></div></div>`
const records = () => button('jobs', `${icon('clock')}任务记录`, 'link')
const newSong = () => button('new', `${icon('plus')}另选歌曲`, 'link')
function preferences(cfg) {
  return `${select('key', '吉他选调', ['智能推荐', 'C', 'D', 'G'], cfg.key)}
    <div class="setting">保留原曲音高${check('keep', cfg.keep ? '保留' : '允许移调', cfg.keep)}</div>
    ${select('level', '演奏难度', ['初级', '中级', '高级'], cfg.level)}
    <details ${s.content ? 'open' : ''}><summary>生成内容${icon('down')}</summary><div class="options">
    ${check('fixed', '旋律 TAB', true, true)}${check('numbers', '简谱', cfg.numbers)}${check('chords', '和弦名', cfg.chords)}${check('chart', '和弦图', cfg.chart)}
    ${check('segments', '器乐段', true, true)}${check('lyrics', '歌词', false, true)}${check('tech', '演奏技巧', false, true)}</div>
    <small>样例保留前奏与尾奏，未提供歌词和技巧。和弦图需同时显示和弦名。</small></details>`
}
const capo = (cfg) =>
  select(
    'capo',
    '变调夹',
    [
      '自动',
      '0',
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      '10',
      '11',
      '12'
    ],
    cfg.capo
  )
function settings() {
  const short = cost() > s.remaining
  return [
    `${row('<b>已选音频</b>', button('new', '换一首', 'link'))}${track()}
    <section>${preferences(s.cfg)}
      <details id="advanced" ${s.advanced ? 'open' : ''}><summary>高级设置${icon('down')}</summary>
      ${select('range', '扒谱范围', ['整首', '选取片段'], s.fragment ? '选取片段' : '整首')}
      ${
        s.fragment
          ? `<div class="inset">${select(
              'start',
              '从',
              Array.from({ length: s.end }, (_, i) => time(2 * i)),
              time(s.start * 2)
            )}${select(
              'end',
              '到',
              Array.from({ length: 16 - s.start }, (_, i) =>
                time(2 * (i + s.start + 1))
              ),
              time(s.end * 2)
            )}<small>样例按小节截取，每小节 2 秒。仍上传完整文件。</small></div>`
          : ''
      }
      ${capo(s.cfg)}<small>示例自动识别调性、速度与拍号，采用均衡指法，保留原和弦。</small></details>
    </section>`,
    `${short ? `<b class="amber">还差 ${cost() - s.remaining} 秒，${s.remaining >= 2 ? '请缩短片段。' : '今日可用时长不足。'}</b>${s.remaining >= 2 ? button('clip', `选取前 ${s.remaining} 秒`, 'secondary') : ''}` : ''}
    ${row(`<b>预计预占 ${cost()} 秒</b>`, `<small>今日可用 ${s.remaining} 秒</small>`)}
    ${button('consent', '开始扒谱', 'primary', short ? 'disabled' : '')}<small>由六线猫自管服务处理，任务结束清理音频。下一步确认授权。</small>`
  ]
}
function submit() {
  modal(
    '确认上传并扒谱',
    `<p>《晴天以后》　${range()}<br>预计预占 <b>${cost()} 秒</b>，今日可用 ${s.remaining} 秒。</p>
    <div class="inset">完整 MP3 将上传到六线猫自管服务器（中国大陆，示例），仅分析所选范围，用于生成曲谱。不外发、不公开、不用于训练。任务结束清理音频，出谱后保留结果 24 小时，计量记录保留 7 天。可在任务记录中删除结果。</div>
    <p>原调基础谱和分析可取时扣额。即使指定指法无法实现或缺少可选内容，仍按基础谱结算。失败、超时或发布前成功取消会释放预占。</p>
    <label><input id="authorize" type="checkbox">我有权使用该音频，并同意上述处理方式</label>`,
    `确认并预占 ${cost()} 秒`,
    () => {
      s.page = 'send'
      s.stage = -1
      s.jobs = false
      s.preview = false
      s.tab = 'check'
      s.draft = null
      s.missing = false
      s.versions = [defaults()]
      render()
      advance()
    },
    '返回修改'
  )
}
// 受理前只显示上传。受理后才出现任务记录，隐藏侧栏不会销毁本地演示时钟。
function advance() {
  clearTimeout(timer)
  timer = setTimeout(
    () => {
      if (dialog.open) {
        advance()
        return
      }
      s.stage++
      if (s.stage < steps.length) {
        s.page = 'busy'
        side()
        advance()
        return
      }
      s.page = 'ready'
      s.remaining -= cost()
      s.bar = issues()[0]?.bar ?? s.start
      const plan = instrument(s.cfg)
      if (plan.conflict || plan.delta) {
        s.draft = s.cfg
        s.cfg = defaults()
        s.tab = 'arrange'
      } else if (JSON.stringify(s.cfg) !== JSON.stringify(defaults()))
        s.versions.push(structuredClone(s.cfg))
      render()
      toast('吉他谱已生成，可从 AI 侧栏查看')
    },
    s.stage === 2 ? 2200 : 1300
  )
}
function progress() {
  const uploading = s.page === 'send'
  return [
    `${track()}<section class="stack"><h2>${uploading ? '正在上传音频…' : steps[s.stage]}</h2>
    <p>${uploading ? '请保持页面打开。收到受理通知后即可离开。' : `已受理，预占 ${cost()} 秒。可以关闭页面，之后从同一账号的任务记录取回。`}</p>
    ${uploading ? '' : `<ol class="steps">${steps.map((label, i) => `<li class="${i === s.stage ? 'now' : i < s.stage ? 'finished' : ''}"><i>${i < s.stage ? icon('check') : i + 1}</i>${label}</li>`).join('')}</ol>`}</section>`,
    `${button('advance', uploading ? '模拟受理' : '演示后续进度', 'link')}${button('abort', uploading ? '取消上传' : '取消扒谱', 'secondary')}${uploading ? '' : records()}`
  ]
}
function playlist() {
  return sections
    .map((name, i) => {
      const a = Math.max(s.start, i * 4),
        b = Math.min(s.end, i * 4 + 4),
        active = s.preview && s.bar >= a && s.bar < b
      if (a >= b) return ''
      return toggle(
        `bar:${a}`,
        `${active ? icon('wave') : `<i>0${i + 1}</i>`}<span>${name}${issues().some((q) => q.bar >= a && q.bar < b) ? '<em title="有待校音符"></em>' : ''}</span><small>${time(2 * a)} – ${time(2 * b)}</small>`,
        active
      )
    })
    .join('')
}
function result() {
  return [
    `<section>${row(`<b class="cluster success">${icon('check')}扒谱完成</b>`, records())}${track()}
    ${row(`<small>${range()}</small>`, `<small>已扣 ${cost()} 秒</small>`)}</section>
    <section>${row('<h3>歌曲段落</h3>', button('next', nextText(), 'link'))}<div class="playlist">${playlist()}</div></section>
    <section class="stack"><small>原调基础谱与分析从出谱起保留 24 小时。手动调整只保留在本页，请及时下载。</small>${row(newSong(), button('delete', '删除结果', 'link'))}</section>`,
    `${s.pitch ? '<small>试听候选音中，确认后才会写入曲谱。</small>' : s.draft ? '<small>请先应用或放弃编配预览。</small>' : ''}${s.preview ? '' : button('review', '预览与校对', 'secondary')}
    ${button('add', '添加到编辑器', 'primary', s.draft || s.pitch ? 'disabled' : '')}${button('download', icon('download') + '下载 .lxm', 'secondary', s.draft || s.pitch ? 'disabled' : '')}`
  ]
}
function jobList() {
  const active = ['busy', 'offline', 'ready', 'fail'].includes(s.page)
  return [
    `${row('<h2>任务记录</h2>', button('back', '返回', 'link'))}<p>本账号最近 7 天的扒谱任务</p>
    ${active ? `<div class="record">${button('back', `<b>晴天以后</b><small>本页 · ${cost()} 秒 · ${scenes[s.page]}</small>`)}${icon('next')}</div>` : ''}
    ${s.records
      .filter((record) => record.id !== s.recordId)
      .map(({ id, label, page, start, end }) => {
        const desc =
          page === 'ready'
            ? `已出谱 · ${time(start * 2)} – ${time(end * 2)}`
            : page === 'fail'
              ? '识别失败 · 未扣额'
              : '已过期'
        return `<div class="record">${button('record:' + id, `<b>${label}</b><small>${desc}</small>`)}${button('remove:' + id, '删除', 'link')}</div>`
      })
      .join('')}
    <small>任务结束即清理原音。取回基础谱后，如需对听，请重新选择原文件。</small>`,
    button('back', '返回当前任务', 'secondary')
  ]
}
function body() {
  if (s.panel === 'history')
    return ['<h3>本次会话</h3><p>暂无编辑操作。扒谱任务见 AI 侧栏。</p>', '']
  if (s.mode === 'image')
    return [
      `<div class="welcome"><img width="216" src="../../BUG-112-113-AI图片识谱/prototype/scan.svg" alt="六线谱扫描"/><h2>AI 图片识谱</h2><p>上传同曲 1–5 张六线谱，合成可编辑的曲谱。</p><a href="../../BUG-112-113-AI图片识谱/prototype/index.html" target="_blank" rel="noopener">打开图片识谱交互稿</a></div>`,
      ''
    ]
  if (s.jobs) return jobList()
  switch (s.page) {
    case 'guest':
    case 'pick':
      return [
        `<div class="welcome"><div class="art"><svg viewBox="0 0 210 96" aria-hidden="true">${seq(
          48,
          (i) => {
            const h =
              (8 + Math.sin(i * 0.32) ** 2 * 54) *
              (0.6 + 0.4 * Math.cos(i * 3) ** 2)
            return `<path stroke-width="2.6" d="M${10 + 4 * i} ${48 - h / 2}v${h}"/>`
          }
        )}</svg></div><h2>把旋律变成吉他谱</h2><p>选一首歌或一段旋律，生成能试听、能修改的六线谱。</p>${s.page === 'guest' ? button('login', '登录后体验', 'primary') : button('pick', '选择 MP3', 'primary')}<small>每次 1 首，最多 6 分钟、20 MiB</small></div>${s.page === 'guest' ? '' : `<section>${row(`<b>今日可用 ${s.remaining} 秒</b>`, records())}<small>按识别时长计秒，出谱成功后扣除。</small></section>`}`,
        ''
      ]
    case 'setup':
      return settings()
    case 'send':
    case 'busy':
      return progress()
    case 'ready':
      return result()
    case 'offline':
      return [
        `${track()}<section class="stack"><h2>暂时查不到进度</h2><p>任务已受理，断网不会中止扒谱。重新连接后查询同一任务，无需重传。</p></section>`,
        button('resume', '重新查询进度', 'primary')
      ]
    default: {
      const expired = s.page === 'expired'
      return [
        `<section class="stack"><h2>${expired ? '取件期限已过' : s.page === 'cancelled' ? '已取消扒谱' : '未能识别完整主旋律'}</h2><p>${expired ? '结果已过 24 小时，无法再次下载。已下载的文件仍可在编辑器打开。' : `未扣额。${s.page === 'fail' ? '请换一段人声更清晰的录音。' : ''}`}</p></section>`,
        button('new', '重新选歌', 'primary') + records()
      ]
    }
  }
}
function side() {
  $('#panel').hidden = !s.panel
  for (const key of ['ai', 'history'])
    $(key === 'ai' ? '#launcher' : '#history').setAttribute(
      'aria-expanded',
      s.panel === key
    )
  $('#panel h1').textContent = s.panel === 'history' ? '操作历史' : 'AI 识谱'
  $('#modes').hidden = s.panel === 'history'
  $('#modes').innerHTML =
    toggle('image', '图片识谱', s.mode === 'image') +
    toggle('audio', '听歌扒谱', s.mode === 'audio')
  const [content, actions] = body()
  $('#content').innerHTML = content
  $('#actions').innerHTML = actions
}

function paintPlayer() {
  const sound = (key, label) =>
    toggle(
      key,
      icon(playing === key ? 'stop' : 'play') +
        (playing === key ? '停止' : label),
      playing === key
    )
  $('#player').innerHTML =
    row(
      `<b>第 ${number(s.bar)} 小节　${time(s.bar * 2)} – ${time(s.bar * 2 + 2)}</b>`,
      `<small>${s.missing ? '请重新选择原音' : '点击波形定位小节'}　${range()}</small>`
    ) +
    `<div class="wave">${seq(s.end - s.start, (i) => {
      const bar = i + s.start
      return toggle(
        `bar:${bar}`,
        `<svg viewBox="0 0 48 50" preserveAspectRatio="none" role="img" aria-label="定位 ${time(2 * bar)}">${seq(
          13,
          (j) => {
            const n = bar * 13 + j,
              h =
                4 +
                Math.abs(Math.sin(n * 0.118) * Math.sin(n * 2.4) * 25) +
                Math.abs(Math.cos(n * 4.83) * 14)
            return `<path d="M${2 + 3.6 * j} ${25 - h / 2}v${h}"/>`
          }
        )}</svg>`,
        bar === s.bar
      )
    })}</div><div class="row controls"><div class="cluster">${s.missing ? button('relink', '重选原音') : sound('source', '听原音')}${sound('tabSound', '听吉他谱')}${toggle('loop', icon('loop') + '循环本节', s.loop)}</div><div class="cluster">${button('previousBar', icon('back'), '', 'aria-label="上一小节" ' + (s.bar === s.start ? 'disabled' : ''))}${button('nextBar', icon('next'), '', 'aria-label="下一小节" ' + (s.bar === s.end - 1 ? 'disabled' : ''))}</div></div>`
}
function pause() {
  silence()
  playing = null
  if (s?.preview) paintPlayer()
}
function play(key) {
  if (playing === key) {
    pause()
    return
  }
  playing = key
  paintPlayer()
  const replay = () =>
    listen(s.bar, current(), key === 'source', () =>
      s.loop ? replay() : pause()
    )
  replay()
}
function summary(cfg) {
  const { key, capo, shape, delta, conflict } = instrument(cfg)
  return `<div class="stats"><div><small>原曲分析</small><b>D 大调</b><small>120 BPM · 4/4 拍</small></div><div><small>${s.draft ? '编配预览' : '当前编配'}</small><b>${shape} 指法 · ${capo ? `夹 ${capo} 品` : '不夹'}</b><small>${conflict ? '指法与夹位冲突' : `实音 1=${key} · ${cfg.level}`}</small></div></div>${delta && !conflict ? `<div class="inset yellow">${delta > 0 ? '升' : '降'} ${Math.abs(delta)} 个半音，无法与原录音同调合奏。</div>` : ''}`
}
function inspect() {
  const q = questions.find((item) => item.bar === s.bar),
    pending = issues(),
    cfg = s.draft ?? s.cfg
  const analyzing = s.tab === 'check'
  const panel = $('#inspector')
  const shift = instrument(cfg)
  const picker = `<section class="stack">${row('<h3>当前版本</h3>', button('versions', `查看版本 (${s.versions.length})`, 'link'))}${summary(cfg)}</section>`
  const tabs = `<header>${toggle('check', '校对旋律', analyzing)}${toggle('arrange', '调整编配', !analyzing)}</header>`
  if (!analyzing) {
    panel.innerHTML =
      tabs +
      picker +
      `<section>${preferences(cfg)}${capo(cfg)}</section>
      <section class="stack">${shift.conflict ? '<div class="inset yellow">当前组合无法保留原曲音高，谱面仍显示上一版。请选择自动夹位，或关闭保留原曲音高并确认移调。</div>' : '<p>谱面随设置预览。应用后生成新版本，原版可随时找回。调整编配不会重新上传或扣额。</p>'}
      ${s.draft ? button('apply', '应用为新版本', 'primary', shift.conflict ? 'disabled' : '') + button('discard', '放弃预览', 'secondary') : button('check', '返回校对', 'secondary')}</section>`
    return
  }
  const list = pending
    .map((item) =>
      button(
        `bar:${item.bar}`,
        `<span class="cluster">${icon('flag')}<span><b>第 ${number(item.bar)} 小节　${time(item.bar * 2)}</b><small>${item.reason}</small></span></span>${icon('next')}`,
        'issue',
        `aria-pressed="${item.bar === s.bar}"`
      )
    )
    .join('')
  const note = measure(s.bar, current()).notes[q?.index ?? 0]
  const fixed = cfg.edits[s.bar]
  const choice = q
    ? `<p>${q.reason}。对听后选一个更接近原曲的音。</p><div class="choice">${[q.guess, Number(song[s.bar][q.index])].map((v, i) => toggle('pitch:' + v, `<b>简谱 ${v}</b><small>${i ? '备选音' : '识别音'}</small>`, v === note.degree)).join('')}</div>${button('accept', s.pitch ? '改音并确认' : fixed ? '重新确认' : '保留并确认', 'primary')}`
    : '<p>这一小节没有标记疑点。可以继续对听，或跳到下一处待校音符。</p>'
  panel.innerHTML =
    tabs +
    picker +
    `<section class="stack">${row(`<h3 class="${pending.length ? 'amber' : 'success'}">${nextText()}</h3>`, pending.length ? button('next', '下一处' + icon('next'), 'link') : '')}${list || '<p>可以下载曲谱，或添加到编辑器继续修改。</p>'}</section>
    <section class="stack">${row(`<h3>第 ${number(s.bar)} 小节${q ? ` · 第 ${q.index === 3 ? 3 : 2} 拍` : ''}</h3>`, `<small>${note.string} 弦 ${note.fret} 品${fixed ? ' · 已确认' : ''}</small>`)}${choice}</section>
    <section>${row('<small>本机对听不扣额</small>', button('retry', '重新识别本节', 'link'))}</section>`
}
function render(locate = false) {
  $('#title').textContent = s.imported ? '晴天以后 · 待导出' : '理想'
  $('#account').innerHTML =
    `<span>${s.page === 'guest' ? button('login', '登录 / 注册', 'link') : '<i>林</i> 林同学 ' + icon('down')}</span>`
  $('#scenes').innerHTML = Object.entries(scenes)
    .map(([id, name]) => toggle('scene:' + id, name, s.scene === id))
    .join('')
  side()
  $('#original').hidden = s.preview || s.imported
  $('.properties').hidden = s.preview
  $('#preview').hidden = !s.preview && !s.imported
  $('#inspector').hidden = !s.preview
  $('#player').hidden = !s.preview
  if (!s.preview && !s.imported) return
  const cfg = s.preview ? current() : s.imported,
    { key, capo } = instrument(cfg)
  const start = s.preview ? s.start : s.imported.start,
    end = s.preview ? s.end : s.imported.end
  $('#previewBar').innerHTML = s.preview
    ? button('exit', icon('back') + '返回原谱') +
      `<b>${s.draft ? '编配预览' : '扒谱预览'}</b><small>未写入编辑器</small>`
    : '<b>晴天以后</b><span class="amber">已添加到编辑器，待导出</span>'
  let html = `<h2>晴天以后</h2>${row(`<b>1 = ${key}　4/4　♩ = 120　${capo ? 'Capo ' + capo : ''}</b>`, '<span>编谱　六线猫 AI</span>')}`
  for (let a = start; a < end; ) {
    const b = Math.min(end, a + 4 - (a % 4))
    html +=
      row(
        `<b>${sections[Math.floor(a / 4)]}</b>`,
        `<small>${time(2 * a)}</small>`
      ) +
      `<div class="staff">${seq(b - a, (i) => staff(a + i, a + i - start + 1, cfg, s.preview && a + i === s.bar))}</div>`
    a = b
  }
  $('#paper').innerHTML = html
  $('#paper').inert = !s.preview
  if (s.preview) {
    inspect()
    paintPlayer()
    if (locate)
      $('.staff [aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })
  }
}
function jump(bar) {
  pause()
  s.bar = bar
  s.preview = true
  s.pitch = null
  if (!s.draft) s.tab = 'check'
  render(true)
}
function saveVersion(cfg) {
  s.cfg = structuredClone(cfg)
  s.versions.push(structuredClone(cfg))
  s.draft = null
  s.pitch = null
  render()
  toast('已保存到本页，可从版本列表切回')
}
function apply() {
  const plan = instrument(s.draft)
  const commit = () => saveVersion(s.draft)
  if (!plan.delta) {
    commit()
    return
  }
  modal(
    '确认移调',
    `<p>原曲 D 大调，调整后实音 1=${plan.key}，${plan.delta > 0 ? '升' : '降'} ${Math.abs(plan.delta)} 个半音。原录音保持原音高，不能直接合奏。上一版本会保留。</p>`,
    '确认移调',
    commit
  )
}
function versionList() {
  modal(
    '本页版本',
    `<p>刷新后仅可取回原调基础谱。</p>${s.versions
      .map((v, i) => {
        const plan = instrument(v)
        return button(
          'version:' + i,
          `${i ? '版本 ' + i : '原调基础谱'}　${plan.shape} 指法 · 夹 ${plan.capo} 品 · ${v.level} · 已校 ${Object.keys(v.edits).length} 处`,
          'secondary'
        )
      })
      .reverse()
      .join('')}`,
    '返回',
    () => {}
  )
  $('dialog [data-do=cancel]').hidden = true
}
function changeSong() {
  modal(
    '添加到编辑器',
    `<p>将打开《晴天以后》，替换当前曲谱并清空本次编辑历史。新谱仍需导出保存。${issues().length ? `还有 ${issues().length} 处建议校对。` : ''}</p>`,
    '继续',
    () => {
      modal(
        '当前有未应用的歌曲设置',
        '<p>可以返回处理，或放弃这份草稿后继续检查当前曲谱的保存状态。</p>',
        '放弃草稿并继续',
        () => {
          modal(
            '当前曲谱尚未导出',
            '<p>换谱会丢失当前未保存的修改。建议返回原谱导出后再打开。</p>',
            '放弃修改并打开',
            () => {
              s.imported = {
                ...structuredClone(s.cfg),
                start: s.start,
                end: s.end
              }
              s.preview = false
              s.panel = null
              render()
              $('#paperView').scrollTop = 0
            },
            '取消换谱',
            true
          )
        },
        '取消换谱',
        true
      )
    },
    '保留当前谱'
  )
}
function download() {
  const link = document.createElement('a')
  link.download = '晴天以后-示例.lxm'
  link.href = URL.createObjectURL(
    new Blob([scoreFile(s.start, s.end, s.cfg)], { type: 'application/json' })
  )
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 2000)
  toast('已发起下载，当前曲谱保持不变')
}
function pick() {
  modal(
    '选择 MP3',
    '<p>离线稿使用 32 秒原创合成旋律演示，不读取本机歌曲，不会发起上传。</p>' +
      track(),
    '使用示例音频',
    () => {
      s.page = 'setup'
      render()
    }
  )
}
function resetTask(remove = false) {
  pause()
  clearTimeout(timer)
  // 模拟取件时仅恢复基础谱及原声区间。手改版本与本地原音不随任务存档。
  if (remove) s.records = s.records.filter((item) => item.id !== s.recordId)
  else if (s.page === 'ready' && !s.recordId)
    s.records.unshift({
      id: String(Date.now()),
      label: '刚刚 · 晴天以后',
      page: 'ready',
      start: s.start,
      end: s.end
    })
  Object.assign(s, {
    recordId: null,
    page: 'pick',
    preview: false,
    jobs: false,
    start: 0,
    end: 16,
    cfg: defaults(),
    draft: null,
    versions: [defaults()],
    content: false,
    advanced: false,
    fragment: false,
    bar: 5,
    tab: 'check',
    pitch: null
  })
  render()
}
function leaveTask(fn) {
  if (['busy', 'offline', 'send'].includes(s.page)) {
    toast('示例仅演示一个进行中的任务，请先返回当前任务。')
    return
  }
  if (s.page === 'ready' || s.page === 'setup')
    modal(
      '离开当前任务？',
      '<p>本页的设置和手改将丢失。已出谱的基础版本在有效期内仍可取回。</p>',
      '继续',
      fn
    )
  else fn()
}
const handlers = {
  scene: init,
  ai() {
    s.panel = s.panel === 'ai' ? null : 'ai'
    side()
  },
  history() {
    s.panel = s.panel === 'history' ? null : 'history'
    side()
  },
  hide() {
    s.panel = null
    side()
    $('#launcher').focus()
  },
  image() {
    s.mode = 'image'
    side()
  },
  audio() {
    s.mode = 'audio'
    side()
  },
  login() {
    modal(
      '登录六线猫',
      '<p>沿用官网账号登录。原型直接使用示例账号，无需填写手机号或验证码。</p>',
      '模拟登录',
      () => {
        s.page = 'pick'
        render()
      }
    )
  },
  pick,
  new() {
    leaveTask(resetTask)
  },
  consent: submit,
  cancel() {
    dialog.close()
  },
  ok() {
    dialog.close()
    confirmAction()
  },
  clip() {
    s.advanced = s.fragment = true
    s.end = Math.floor(s.remaining / 2)
    s.start = 0
    side()
  },
  advance() {
    advance()
    toast('正在演示后续进度')
  },
  resume() {
    s.page = 'busy'
    side()
    advance()
  },
  abort() {
    const uploading = s.page === 'send'
    modal(
      uploading ? '取消上传？' : '取消扒谱？',
      `<p>${uploading ? '尚未受理，不会扣额。' : '成功取消后释放预占。如果已经出谱，将保留结果并正常扣额。'}</p>`,
      '确认取消',
      () => {
        clearTimeout(timer)
        s.page = 'cancelled'
        render()
      },
      '继续扒谱',
      true
    )
  },
  jobs() {
    s.jobs = true
    side()
  },
  back() {
    s.jobs = false
    side()
  },
  record(key) {
    leaveTask(() => {
      const item = s.records.find((record) => record.id === key)
      resetTask()
      s.recordId = key
      s.page = item.page
      if (item.page === 'ready') {
        s.start = item.start
        s.end = item.end
        s.bar = issues()[0]?.bar ?? s.start
      }
      s.missing = true
      render()
    })
  },
  remove(key) {
    modal(
      '删除任务记录？',
      '<p>删除后无法再取回结果，不退还已用额度。下载到本机的文件不受影响。</p>',
      '删除',
      () => {
        s.records = s.records.filter((item) => item.id !== key)
        side()
      },
      '取消',
      true
    )
  },
  delete() {
    modal(
      '删除扒谱结果？',
      '<p>本页编配和服务器上的结果将一起删除，已扣额度不退还。已添加到编辑器的曲谱不受影响。</p>',
      '确认删除',
      () => resetTask(true),
      '取消',
      true
    )
  },
  review() {
    jump(s.bar)
  },
  bar(value) {
    jump(Number(value))
  },
  next() {
    const pending = issues()
    jump(pending.find((q) => q.bar > s.bar)?.bar ?? pending[0]?.bar ?? s.bar)
  },
  exit() {
    pause()
    s.pitch = null
    s.preview = false
    render()
  },
  previousBar() {
    jump(s.bar - 1)
  },
  nextBar() {
    jump(s.bar + 1)
  },
  loop() {
    s.loop = !s.loop
    paintPlayer()
  },
  source() {
    play('source')
  },
  tabSound() {
    play('tabSound')
  },
  relink() {
    modal(
      '重新选择同一首原音',
      '<p>校验文件一致后，仅在本机对听，不上传、不扣额。此处模拟校验通过。</p>',
      '选择示例原音',
      () => {
        s.missing = false
        paintPlayer()
      }
    )
  },
  arrange() {
    pause()
    s.pitch = null
    s.tab = 'arrange'
    render()
  },
  check() {
    pause()
    if (s.draft) {
      modal(
        '放弃编配预览？',
        '<p>返回校对将恢复上一版本。也可以取消后先应用编配。</p>',
        '放弃预览',
        handlers.discard
      )
      return
    }
    s.tab = 'check'
    inspect()
  },
  apply,
  discard() {
    pause()
    s.draft = null
    s.tab = 'check'
    render()
  },
  versions: versionList,
  version(i) {
    dialog.close()
    s.cfg = structuredClone(s.versions[i])
    s.draft = null
    s.pitch = null
    render()
  },
  pitch(value) {
    pause()
    const q = questions.find((item) => item.bar === s.bar)
    s.pitch =
      Number(value) === (s.cfg.edits[s.bar] ?? q.guess) ? null : Number(value)
    render()
  },
  accept() {
    pause()
    const q = questions.find((item) => item.bar === s.bar)
    saveVersion({
      ...s.cfg,
      edits: {
        ...s.cfg.edits,
        [s.bar]: s.pitch ?? s.cfg.edits[s.bar] ?? q.guess
      }
    })
    if (issues().length) handlers.next()
  },
  retry() {
    modal(
      '重新识别这一小节？',
      `<p>${time(s.bar * 2)} – ${time(s.bar * 2 + 2)} 将作为独立任务重新提交，需重新提供原文件并授权，预计预占 2 秒。不会自动拼回原谱。本页手改请先下载。</p>`,
      '进入新任务设置',
      () => {
        const bar = s.bar
        resetTask()
        s.start = bar
        s.end = bar + 1
        s.fragment = s.advanced = true
        pick()
      }
    )
  },
  add: changeSong,
  download() {
    if (!issues().length) {
      download()
      return
    }
    modal(
      '下载当前曲谱？',
      `<p>《晴天以后》仍有 ${issues().length} 处待校音符。当前版本可继续在编辑器中修改。下载不会更换原谱或再次扣额。</p>`,
      '下载 .lxm',
      download,
      '返回校对'
    )
  }
}
document.addEventListener('click', (event) => {
  const target = event.target.closest('[data-do]')
  if (!target) return
  const [key, value] = target.dataset.do.split(':')
  handlers[key](value)
})
document.addEventListener('change', (event) => {
  const el = event.target
  if (el.id === 'authorize') {
    $('[data-do=ok]').disabled = !el.checked
    return
  }
  const key = el.dataset.key
  if (!key) return
  pause()
  const area = s.preview ? $('#inspector') : $('#content')
  s.content = area.querySelector('details')?.open
  s.advanced = $('#advanced')?.open
  const value = el.type === 'checkbox' ? el.checked : el.value
  if (key === 'range') {
    s.fragment = value === '选取片段'
    s.start = 0
    s.end = s.fragment ? 6 : 16
  } else if (key === 'start' || key === 'end')
    s[key] = Number(value.slice(-2)) / 2
  else {
    const cfg = { ...current(), ...(s.draft ?? {}), [key]: value }
    if (key === 'chart' && value) cfg.chords = true
    if (key === 'chords' && !value) {
      cfg.chart = false
      toast('已同时关闭和弦图')
    }
    if (s.preview) s.draft = cfg
    else s.cfg = cfg
  }
  render()
  area.querySelector(`[data-key="${key}"]`)?.focus({ preventScroll: true })
})
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !dialog.open) {
    if (playing) pause()
    else handlers.hide()
  }
})
init(
  Object.hasOwn(scenes, location.hash.slice(1))
    ? location.hash.slice(1)
    : 'review'
)
