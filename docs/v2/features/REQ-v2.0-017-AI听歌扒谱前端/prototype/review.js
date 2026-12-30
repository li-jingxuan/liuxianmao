const $ = (selector) => document.querySelector(selector)
const dialog = $('dialog')
const tools = $('#tools')
const icons = {
  wave: 'M3 10v4M7 6v12M12 2v20M17 7v10M21 9v6',
  notes:
    'M9 17V6l11-2v11M9 17a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0M20 15a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0M9 10l11-2',
  folder: 'M3 18V5h7l2 3h9v4M3 19l3-7h16l-3 7H3Z',
  back: 'm14 6-6 6 6 6',
  next: 'm10 6 6 6-6 6',
  down: 'm6 9 6 6 6-6',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  play: 'M6 4v16l13-8Z',
  pause: 'M8 5v14M16 5v14',
  stop: 'M5 5h14v14H5Z',
  loop: 'M3 12V9q0-3 3-3h14m-3-3 3 3-3 3M21 12v3q0 3-3 3H4m3-3-3 3 3 3',
  check: 'm4 12 5 5L20 6',
  flag: 'M5 21V4q4-3 7 0t7 0v10q-4 3-7 0t-7 0',
  clock: 'M3 4v6h6M3.5 10a8.7 8.7 0 1 1 .9 7M12 7v5l3 2',
  close: 'M6 6l12 12M18 6 6 18',
  sliders:
    'M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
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
  long: '40 小节',
  arrange: '编配',
  jobs: '任务记录',
  offline: '断网',
  fail: '失败',
  low: '额度不足',
  expired: '已过期'
}
// 离线任务提供节点顺序和模拟耗时。受理前没有节点，识别中按任务返回的列表绘制。
const demoStages = [
  { label: '正在准备' },
  { label: '分析调性和节拍' },
  { label: '识别主旋律', current: true, delay: 2200 },
  { label: '生成吉他谱' },
  { label: '校验谱面与试听' }
]
// 生成偏好只决定希望包含的内容。示例没有词、技巧素材，勾选和全选都不授予听写权限。
const optional = {
  numbers: '简谱',
  chords: '和弦名',
  chart: '和弦图',
  segments: '器乐段',
  lyrics: '歌词',
  tech: '演奏技巧'
}
const allOptions = Object.fromEntries(
  Object.keys(optional).map((key) => [key, true])
)
const defaults = () => ({
  key: '智能推荐',
  level: '初级',
  keep: true,
  capo: '自动',
  ...allOptions,
  edits: {}
})
let s, timer, toastTimer, playing, confirmAction
let playFrame, playOrigin
const cost = () => 2 * (s.end - s.start)
const issues = () =>
  questions.filter(
    (q) => q.bar >= s.start && q.bar < s.end && !s.cfg.edits[q.bar]
  )
const number = (bar) => bar - s.start + 1
const range = () => `${time(2 * s.start)} – ${time(2 * s.end)}`
const nextText = () =>
  issues().length ? `待校 ${issues().length} 处` : '已校对'
// 候选音只在对听和谱面中生效，确认后才写入本页曲谱和下载内容。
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
  timer = null
  pause()
  dialog.close()
  tools.close()
  $('output').hidden = true
  const preview = ['review', 'arrange', 'long'].includes(scene)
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
    preview,
    bar: 5,
    start: 0,
    end: scene === 'long' ? song.length : melody.length,
    remaining: scene === 'low' ? 12 : 600,
    cfg: defaults(),
    tab: scene === 'arrange' ? 'arrange' : 'check',
    stages: demoStages,
    stage: scene === 'send' ? -1 : demoStages.findIndex((item) => item.current),
    loop: false,
    records: [
      { id: 'restore', label: '昨天 22:24', page: 'ready', start: 0, end: 16 },
      { id: 'fail', label: '昨天 17:50', page: 'fail' },
      { id: 'expired', label: '3 天前 15:08', page: 'expired' }
    ],
    fragment: false,
    missing: false
  }
  // 评审条直接进入结果时，模拟这份任务已经成功结算。正常提交由 advance 在出谱时扣一次；
  // 重绘、切换校对与编配、取回历史记录都沿用账号当前余额，不在结果卡片里再次计算。
  if (s.page === 'ready') s.remaining -= cost()
  if (scene === 'arrange') s.draft = { ...s.cfg, key: 'D' }
  $('#paperView').scrollTop = 0
  $('#content').scrollTop = 0
  $('#inspector').scrollTop = 0
  render(true)
  if (scene === 'jobs') openTools('jobs')
}
const track = (action = '') =>
  `<div class="cluster track"><div class="cover">${icon('wave')}</div><div><h2>晴天以后</h2><small>MP3 · ${s.end > melody.length ? '01:20 · 3 MiB' : '00:32 · 1.2 MiB'}</small></div>${action}</div>`
const toolButton = (key, text) =>
  button(key, text, 'link', 'aria-haspopup="dialog" aria-controls="tools"')
const recordsButton = () => toolButton('jobs', icon('clock') + '任务记录')
const newSong = () => button('new', `${icon('plus')}另选歌曲`, 'link')
function preferences(cfg) {
  const all = Object.keys(optional).every((key) => cfg[key])
  return `${select('key', '吉他选调', ['智能推荐', 'C', 'D', 'G'], cfg.key)}
    <div class="setting">保留原曲音高${check('keep', cfg.keep ? '保留' : '允许移调', cfg.keep)}</div>
    ${select('level', '演奏难度', ['初级', '中级', '高级'], cfg.level)}
    <section class="generation" aria-label="生成内容偏好">
      ${row('<h3>生成内容</h3>', button('all', '全选', 'link', `aria-disabled="${all}"`))}
      <div class="options">
        ${check('fixed', '旋律 TAB <small>必选</small>', true, true)}
        ${Object.entries(optional)
          .map(([key, label]) => check(key, label, cfg[key]))
          .join('')}
      </div>
    </section>`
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
  const clip = Math.floor(s.remaining / 2) * 2
  return [
    `<div class="setup">${track(button('new', '换一首', 'link'))}
      ${preferences(s.cfg)}
      ${row(`<small>${s.fragment ? range() : '整首'} · ${s.cfg.capo === '自动' ? '自动夹位' : s.cfg.capo === '0' ? '不夹' : `夹 ${s.cfg.capo} 品`}</small>`, toolButton('settings', icon('sliders') + '设置'))}
    </div>`,
    `<div class="quota" aria-live="polite">
      ${row(`<b>预计预占 ${cost()} 秒</b>`, `<small>今日可用 ${s.remaining} 秒</small>`)}
      ${short ? row(`<b class="amber">还差 ${cost() - s.remaining} 秒</b>`, clip ? button('clip', `选取前 ${clip} 秒`, 'link') : '<small>北京时间零点重置</small>') : ''}
    </div>${button('consent', '开始扒谱', 'primary', short ? 'disabled' : '')}`
  ]
}

// 在弹层内独立预估用量，关闭时丢弃草稿。片段端点相隔至少一小节，避免提交空选区。
function rangeSettings() {
  const { start, end, fragment } = s.rangeDraft
  const seconds = (end - start) * 2
  const times = (from, to) =>
    Array.from({ length: to - from + 1 }, (_, i) => time(2 * (i + from)))
  return `${select('range', '扒谱范围', ['整首', '选取片段'], fragment ? '选取片段' : '整首')}
    ${
      fragment
        ? `<div class="row bounds">${select('start', '从', times(0, end - 1), time(start * 2))}
      ${select('end', '到', times(start + 1, 16), time(end * 2))}</div>
      <small>按小节选取，每小节 2 秒。上传完整文件，仅分析所选片段。</small>`
        : ''
    }
    ${capo(s.rangeDraft)}
    <div class="row inset" aria-live="polite"><b>预计预占 ${seconds} 秒</b><span class="${seconds > s.remaining ? 'amber' : 'muted'}">今日可用 ${s.remaining} 秒</span></div>`
}
function submit() {
  modal(
    '确认上传并扒谱',
    `<p>《晴天以后》　${range()}<br>预计预占 <b>${cost()} 秒</b>，今日可用 ${s.remaining} 秒。</p>
    <div class="inset">完整 MP3 将上传到六线猫。六线猫会分段发送音频给第三方 AI 识别：选整首就发整首，选片段只发所选片段。任务结束时六线猫立即清理原音，任务记录自结束保留 7 天。出谱后 24 小时内可取谱，也可提前删除。</div>
    <p>生成内容仅为偏好。示例没有歌词和演奏技巧素材，不会开启 AI 听写。</p>
    <p>原调基础谱和分析同时可取时扣一次。指定指法无解或缺少可选内容也会扣额，可取基础谱、免费换指法。失败、超时或发布前成功取消会释放预占。</p>
    <label><input id="authorize" type="checkbox">我确认按上述范围和用量提交识别</label>`,
    `确认并预占 ${cost()} 秒`,
    () => {
      s.page = 'send'
      s.stage = -1
      s.preview = false
      s.tab = 'check'
      s.draft = null
      s.missing = false
      render()
      advance()
    },
    '返回修改'
  )
}
// 受理前只显示上传。受理后才出现任务记录，隐藏侧栏不会销毁本地演示时钟。
function advance() {
  clearTimeout(timer)
  $('#advance').hidden = true
  timer = setTimeout(() => {
    // 只有当前任务的取消确认会暂停演示；查看记录、删除旧记录期间进度照常推进。
    if (dialog.open && !tools.open) {
      advance()
      return
    }
    s.stage++
    if (s.stage < s.stages.length) {
      // 步骤推进只替换列表，让扫光连续运行，也保留取消、记录按钮以及弹层焦点。
      const steps = $('.recognition .steps')
      if (s.page === 'busy' && steps) {
        steps.innerHTML = stageItems(s.stage - 1)
        if (tools.open) updateProgress()
      } else {
        s.page = 'busy'
        side()
      }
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
    }
    render()
    toast('吉他谱已生成，可从 AI 侧栏查看')
  }, s.stages[s.stage]?.delay ?? 1300)
}
// 以律动和上行箭头提示传输仍在进行，不捏造上传百分比。静态首帧在减弱动态时也可辨认。
function uploadArt() {
  return `<svg class="uploadArt" viewBox="0 0 224 112" aria-hidden="true">
    <rect x="0" y="0" width="224" height="112" rx="14" fill="#f0f5ff" stroke="none"/>
    <g class="pulse" stroke-width="3">${seq(35, (i) => {
      const h =
        8 + 42 * Math.sin(i * 0.21) ** 2 * (0.5 + 0.5 * Math.cos(i * 1.6) ** 2)
      return `<path d="M${10 + 6 * i} ${56 - h / 2}v${h}"/>`
    })}</g>
    <circle cx="112" cy="56" r="33" fill="white" stroke="none"/>
    <circle cx="112" cy="56" r="28" fill="currentColor" stroke="none"/>
    <g stroke="white" stroke-width="3">
      <path class="rise" d="M112 59V41m-8 8 8-8 8 8"/>
      <path d="M100 61v6h24v-6"/>
    </g>
  </svg>`
}
// 光束和裁切边界共享同一段位移。扫过频谱后露出六条弦上的音符，
// 往返只示意旋律提取，不对应任务百分比；静态模式停在频谱与旋律同时可见的位置。
function recognitionArt() {
  const notes = [54, 46, 30, 38, 22, 38, 46, 30, 22, 38, 54]
  return `<svg class="recognitionArt" viewBox="0 0 240 80" aria-hidden="true">
    <defs>
      <linearGradient id="spectrumInk" gradientUnits="userSpaceOnUse" x2="240">
        <stop stop-color="#4773ff"/><stop offset=".55" stop-color="#2d70ef"/><stop offset="1" stop-color="#714bea"/>
      </linearGradient>
      <linearGradient id="scannerLight">
        <stop stop-color="#499aff" stop-opacity="0"/><stop offset=".5" stop-color="#3acfff" stop-opacity=".55"/>
        <stop offset="1" stop-color="#55a9ff" stop-opacity="0"/>
      </linearGradient>
      <clipPath id="melodyMask"><rect class="sweep" x="-240" width="240" height="80"/></clipPath>
    </defs>
    <g stroke="none">
      <rect width="240" height="80" fill="#edf3ff"/>
      <path stroke="#d3e3ff" stroke-width="1" d="M0 40h240"/>
      <g class="spectrum" stroke="url(#spectrumInk)" stroke-width="2.6">
        ${seq(57, (i) => {
          const h =
            5 +
            41 *
              Math.sin(i * 0.29) ** 2 *
              (0.55 + 0.45 * Math.cos(i * 1.3) ** 2)
          return `<path d="M${8 + 4 * i} ${40 - h / 2}v${h}"/>`
        })}
      </g>
      <g clip-path="url(#melodyMask)">
        <rect width="240" height="80" fill="#eaf5ff"/>
        ${seq(6, (i) => `<path stroke="#abc9ed" stroke-width=".9" d="M0 ${22 + 8 * i}h240"/>`)}
        <polyline points="${notes.map((y, i) => `${16 + 21 * i},${y}`).join(' ')}" stroke="#64a0fb" stroke-width="1.5"/>
        ${notes
          .map(
            (y, i) => `<g transform="translate(${16 + i * 21} ${y})">
          <path stroke="#234ee3" stroke-width="1.7" d="M4 0v-15"/>
          <ellipse rx="5" ry="3.6" transform="rotate(-20)" fill="#234ee3"/>
        </g>`
          )
          .join('')}
      </g>
      <g class="sweep beam">
        <rect x="-16" width="32" height="80" fill="url(#scannerLight)"/>
        <path d="M0 0v80" stroke="#2187ff" stroke-width="3"/>
        <path d="M0 0v80" stroke="white" stroke-width="1.5"/>
        <path d="M-4 0h8L0 6zM-4 80h8L0 74z" fill="#234ee3"/>
      </g>
    </g>
  </svg>`
}
function stageItems(completed = -1) {
  return s.stages
    .map(({ label }, i) => {
      const state = i === s.stage ? 'now' : i < s.stage ? 'finished' : ''
      return `<li class="${state}${i === completed ? ' justDone' : ''}" ${i === s.stage ? 'aria-current="step"' : ''}><i>${i < s.stage ? icon('check') : i + 1}</i>${label}</li>`
    })
    .join('')
}
function progress() {
  if (s.page === 'send')
    return [
      `${track()}<section class="sending">${uploadArt()}<h2>正在上传音频</h2><p>上传完成前，请勿离开页面。</p></section>`,
      button('abort', '取消上传', 'secondary')
    ]
  return [
    `${track()}<section class="recognition stack"><h2>正在扒谱</h2>
    <p>已预占 ${cost()} 秒，今日可用 ${s.remaining - cost()} 秒。受理后最多 60 分钟，可离开页面，稍后在任务记录查看。</p>
    ${recognitionArt()}<ol class="steps">${stageItems()}</ol></section>`,
    `<div class="progressActions">${button('abort', '取消扒谱', 'secondary')}${recordsButton()}</div>`
  ]
}
function playlist() {
  return sectionNames(s.end)
    .map((name, i) => {
      const a = Math.max(s.start, i * 4),
        b = Math.min(s.end, i * 4 + 4),
        active = s.preview && s.bar >= a && s.bar < b
      if (a >= b) return ''
      return toggle(
        `bar:${a}`,
        `${active ? icon('wave') : `<i>${String(i + 1).padStart(2, '0')}</i>`}<span>${name}${issues().some((q) => q.bar >= a && q.bar < b) ? '<em title="有待校音符"></em>' : ''}</span><small>${time(2 * a)} – ${time(2 * b)}</small>`,
        active
      )
    })
    .join('')
}
function result() {
  // 已出谱、校对和编配共享同一行交付操作。未确认的音符和编配均不允许交付。
  const locked = s.draft || s.pitch ? 'disabled' : ''
  // 取回时保留的是原曲起止小节，不能依赖已被重置的选段开关。整首样例无需重复时长。
  const clip = s.start > 0 || s.end < melody.length
  return [
    `<section class="complete">${track()}
      ${row(`<b class="cluster success">${icon('check')}已完成</b>`, `<small title="今日可用额度">剩余 ${s.remaining} 秒</small>`)}
      ${clip ? `<small class="clipRange">片段　${range()}</small>` : ''}</section>
    <section class="segments">${row('<h3>歌曲段落</h3>', issues().length ? button('next', nextText(), 'link') : '<small class="success">已校对</small>')}<div class="playlist">${playlist()}</div></section>
    <section class="stack"><small>出谱后 24 小时内可取，请及时下载。</small>${row(newSong(), button('delete', '删除结果', 'link'))}</section>`,
    `${s.pitch ? '<small>试听候选音中，确认后才会写入曲谱。</small>' : s.draft ? '<small>请先应用或放弃编配预览。</small>' : ''}${s.preview ? '' : button('review', '预览与校对', 'secondary')}
    <div class="delivery">${button('add', '添加到编辑器', 'primary', locked)}${button('download', icon('download') + '下载 .lxm', 'secondary', locked)}</div>`
  ]
}
function jobList() {
  const active = ['busy', 'offline', 'ready', 'fail', 'expired'].includes(
    s.page
  )
  const records = s.records.filter((item) => item.id !== s.recordId)
  return `<small>本账号最近 7 天的扒谱任务</small>
    <section class="records">
      ${active ? `<div class="record current"><b>晴天以后 · 本页</b><span aria-live="polite"></span>${button('closeTools', '返回当前任务', 'link')}</div>` : ''}
      ${records
        .map(({ id, label, page, start, end }) => {
          const desc =
            page === 'ready'
              ? `已出谱 · ${time(start * 2)} – ${time(end * 2)}`
              : page === 'fail'
                ? '识别失败 · 未扣额'
                : '已过期'
          return `<div class="record">${button('record:' + id, `<b>${label}</b><span>${desc}</span><span>${page === 'ready' ? '取回曲谱' : '查看详情'}</span>`)}
          ${button('remove:' + id, '删除', 'link', `aria-label="删除 ${label} 的记录"`)}</div>`
        })
        .join('')}
      ${!records.length && !active ? '<p>最近 7 天没有任务记录。</p>' : ''}
    </section>
    <small>任务结束后会清理原音。取回曲谱后，可重新选择原文件对听。</small>`
}

// 仅更新状态文本，避免后台计时器重建列表、抢走焦点或覆盖删除确认。
function updateProgress() {
  const status = tools.querySelector('.current span')
  if (!status) return
  status.textContent =
    s.page === 'busy'
      ? s.stages[s.stage].label
      : s.page === 'offline'
        ? '暂时查不到进度'
        : s.page === 'fail'
          ? '识别失败 · 未扣额'
          : scenes[s.page]
  const working = ['busy', 'offline'].includes(s.page)
  for (const item of tools.querySelectorAll('[data-do^="record:"]'))
    item.disabled = working
  $('#recordHint').hidden = !working
}
function openTools(kind) {
  // 查看任务记录时固定校对位置，关闭后由用户决定是否重新试听。
  if (playing) pause()
  const jobs = kind === 'jobs'
  if (!jobs) {
    const { start, end, fragment, cfg } = s
    s.rangeDraft = { start, end, fragment, capo: cfg.capo }
  }
  tools.dataset.kind = kind
  tools.innerHTML = `${row(`<h2 id="toolsTitle">${jobs ? '任务记录' : '扒谱设置'}</h2>`, button('closeTools', icon('close'), '', 'aria-label="关闭"'))}
    <section id="toolBody">${jobs ? jobList() : rangeSettings()}</section>
    ${jobs ? '<p id="recordHint" hidden>当前任务结束后，可查看其他任务。</p>' : `<footer>${button('closeTools', '取消')}${button('saveSettings', '应用设置', 'primary')}</footer>`}`
  if (jobs) updateProgress()
  tools.showModal()
}
function closeTools() {
  const kind = tools.dataset.kind
  tools.close()
  tools.replaceChildren()
  delete s.rangeDraft
  // 任务推进或保存区间后侧栏可能已经重绘，原生 dialog 记住的触发节点此时已经失效。
  $(`#panel [data-do="${kind}"]`)?.focus({ preventScroll: true })
}

// 用同一张谱纸和声波表示扒谱任务，只替换状态标记。插图不依赖网络或图标字体。
function notice(title, text, mark) {
  const symbols = {
    expired: '<path d="M0-9V0L7 4"/>',
    fail: '<path d="M0-8V2M0 8v.2"/>',
    cancelled: '<path d="M-6-6 6 6M6-6-6 6"/>',
    offline: '<path d="M-10-3Q0-12 10-3M-6 2Q0-3 6 2M0 7v.2"/>'
  }
  return `<div class="welcome notice">
    <svg viewBox="0 0 200 124" aria-hidden="true">
      <ellipse cx="100" cy="65" rx="88" ry="48" fill="#f2f6ff" stroke="none"/>
      <g stroke="#a9c2fa">${seq(25, (i) => {
        const h = [8, 18, 32, 52, 27, 16][i % 6]
        return `<path d="M${16 + i * 7} ${64 - h / 2}v${h}"/>`
      })}</g>
      <g transform="rotate(-9 98 64)">
        <rect x="63" y="18" width="68" height="84" rx="8" fill="#d8e5ff" stroke="none"/>
        <rect x="69" y="13" width="68" height="84" rx="8" fill="white" stroke="#7398ed"/>
        ${seq(6, (i) => `<path stroke="#bacff9" stroke-width="1.3" d="M80 ${34 + 9 * i}h46"/>`)}
        <path d="M92 62V40l23-5v22M92 46l23-5" stroke-width="3"/>
        <g fill="currentColor"><ellipse cx="88" cy="63" rx="5" ry="3.5"/><ellipse cx="111" cy="58" rx="5" ry="3.5"/></g>
      </g>
      <g transform="translate(133 86)" stroke="white" stroke-width="3">
        <circle r="19" fill="${mark === 'fail' ? '#b86213' : 'currentColor'}"/>${symbols[mark]}
      </g>
    </svg><h2>${title}</h2><p>${text}</p></div>`
}
function body() {
  if (s.panel === 'history')
    return ['<h3>本次会话</h3><p>暂无编辑操作。扒谱任务见 AI 侧栏。</p>', '']
  if (s.mode === 'image')
    return [
      `<div class="welcome"><img width="216" src="../../BUG-112-113-AI图片识谱/prototype/scan.svg" alt="六线谱扫描"/><h2>AI 图片识谱</h2><p>上传同曲 1–5 张六线谱，合成可编辑的曲谱。</p><a href="../../BUG-112-113-AI图片识谱/prototype/index.html" target="_blank" rel="noopener">打开图片识谱交互稿</a></div>`,
      ''
    ]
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
        )}</svg></div><h2>把旋律变成吉他谱</h2><p>选一首歌或一段旋律，生成能试听、能修改的六线谱。</p>${s.page === 'guest' ? button('login', '登录后体验', 'primary') : button('pick', '选择 MP3', 'primary')}<small>每次 1 首，最长 10 分钟、最大 30 MiB。选片段也检查整个文件。</small></div>${s.page === 'guest' ? '' : `<section class="stack"><b>今日可用 ${s.remaining} 秒</b><small>每账号每天 600 秒，北京时间零点重置。</small></section>`}`,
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
        track() +
          notice(
            '暂时查不到进度',
            '断网不会取消已受理的任务。联网后可重新查询，无需再次上传。',
            'offline'
          ),
        button('resume', '重新查询进度', 'primary')
      ]
    default: {
      const [title, text] = {
        expired: [
          '已过期',
          '曲谱生成后 24 小时内可下载。已下载到本机的曲谱仍可打开。'
        ],
        fail: [
          '没听清主旋律',
          '本次未扣额。换一段旋律更清晰的音频，再试一次吧。'
        ],
        cancelled: ['已取消扒谱', '本次未扣额。']
      }[s.page]
      return [notice(title, text, s.page), button('new', '重新选歌', 'primary')]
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
  const audio = s.panel === 'ai' && s.mode === 'audio'
  $('#panel [data-do=hide]').hidden = audio
  $('#taskEntry').innerHTML =
    audio && !['guest', 'send', 'busy'].includes(s.page) ? recordsButton() : ''
  $('#advance').hidden = !!timer || !['send', 'busy'].includes(s.page)
  $('#advance').textContent = s.page === 'send' ? '模拟受理' : '演示后续进度'
  $('#modes').hidden = s.panel === 'history'
  $('#modes').innerHTML =
    toggle('image', '图片识谱', s.mode === 'image') +
    toggle('audio', '听歌扒谱', s.mode === 'audio')
  const [content, actions] = body()
  $('#content').innerHTML = content
  $('#actions').innerHTML = actions
  $('#content').classList.toggle(
    'longTrack',
    audio && s.page === 'ready' && s.end > melody.length
  )
  $('.playlist [aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })
  if (tools.open && tools.dataset.kind === 'jobs') updateProgress()
}

// 音轨以所选片段的首节为起点，范围入口与波形共用组长。谱纸与歌曲段落仍按原曲四节分行。
const waveGroupSize = 10
function paintPlayer() {
  const total = s.end - s.start
  const groups = Math.ceil(total / waveGroupSize)
  const overview =
    groups > 1
      ? `<div class="overview" role="group" aria-label="全曲小节范围">
        ${seq(groups, (i) => {
          const first = i * waveGroupSize
          const last = Math.min(total, first + waveGroupSize)
          return toggle(
            `bar:${s.start + first}`,
            first + 1 === last ? `${last}` : `${first + 1}–${last}`,
            false
          )
        })}
      </div>`
      : `<small>${s.missing ? '原音待关联' : '扒谱范围'}　${range()}</small>`
  const blocked = s.pitch
    ? '请先确认或撤回候选音'
    : s.draft && instrument(s.draft).conflict
      ? '请先调整指法与夹位'
      : ''
  // 逐节导航紧邻波形，整组跳转留在第二行。两行独立排版，切换音源和播放状态不挤压波形。
  $('#player').innerHTML = `<div class="timelineRow">
    <div class="position"><b></b><small></small></div>
    <div class="wave${groups > 1 ? ' detailed' : ''}" role="group" aria-label="点击波形定位小节"></div>
    <div class="cluster edges" role="group" aria-label="小节导航">
      ${button(`bar:${s.start}`, '首节')}${button('previousBar', icon('back'), '', 'aria-label="上一小节"')}${button('nextBar', icon('next'), '', 'aria-label="下一小节"')}${button(`bar:${s.end - 1}`, '末节')}
    </div>
    </div><div class="row controls">
      <div class="cluster transport">
        ${button('full', '', '', blocked ? `disabled title="${blocked}"` : '')}
        <div class="cluster audition" role="group" aria-label="本节对听">
          ${s.missing ? button('relink', icon('folder') + '重选原音') : button('source', '', '', 'title="试听本节原音"')}
          ${button('tabSound', '', '', 'title="试听本节吉他谱"')}
          ${toggle('loop', icon('loop') + '循环本节', s.loop)}
        </div>
      </div>
      <div class="cluster navigation">${overview}</div>
    </div>`
  updateTransport()
  updatePosition()
}
function updateTransport() {
  const full = $('#player [data-do=full]')
  if (!full) return
  full.innerHTML =
    playing === 'full'
      ? icon('pause') + '暂停全谱'
      : icon('play') + (playing === 'paused' ? '继续播放' : '播放全谱')
  for (const [key, symbol, label] of [
    ['source', 'wave', '听原音'],
    ['tabSound', 'notes', '听吉他谱']
  ]) {
    const control = $(`#player [data-do=${key}]`)
    if (!control) continue
    control.setAttribute('aria-pressed', playing === key)
    control.innerHTML =
      playing === key ? icon('stop') + '停止' : icon(symbol) + label
  }
  $('#player [data-do=loop]').setAttribute('aria-pressed', s.loop)
  $('#player').classList.toggle(
    'following',
    playing === 'full' || playing === 'paused'
  )
  if (playing !== 'full' && playing !== 'paused') showTime()
}
// 片段仍用原音绝对时间，便于与左侧段落对照。全谱播放显示当前秒及终点，单节显示起止。
function showTime(second = s.bar * 2) {
  $('.position small').textContent =
    playing === 'full' || playing === 'paused'
      ? `${time(second)} / ${time(s.end * 2)}`
      : `${time(s.bar * 2)} – ${time(s.bar * 2 + 2)}`
}
function waveform(bar, numbered) {
  return `${numbered ? `<span aria-hidden="true">${number(bar)}</span>` : ''}<svg viewBox="0 0 48 50" preserveAspectRatio="none" role="img" aria-label="第 ${number(bar)} 小节，${time(2 * bar)}">${seq(
    13,
    (j) => {
      const n = bar * 13 + j
      const h =
        4 +
        Math.abs(Math.sin(n * 0.118) * Math.sin(n * 2.4) * 25) +
        Math.abs(Math.cos(n * 4.83) * 14)
      return `<path d="M${2 + 3.6 * j} ${25 - h / 2}v${h}"/>`
    }
  )}</svg><progress aria-hidden="true" value="0" max="2"></progress>`
}
// 小节、时间与波形共用原曲绝对位置。只在跨组时更换波形内容，保留按钮节点和键盘焦点。
function updatePosition() {
  const total = s.end - s.start
  const start = s.bar - ((s.bar - s.start) % waveGroupSize)
  $('.position b').textContent = `第 ${number(s.bar)} 小节 / 共 ${total} 小节`
  showTime()
  const wave = $('.wave')
  if (Number(wave.dataset.start) !== start) {
    wave.dataset.start = start
    const count = Math.min(waveGroupSize, s.end - start)
    const focused = wave.contains(document.activeElement)
    for (let i = 0; i < count; i++) {
      const item =
        wave.children[i] ?? wave.appendChild(document.createElement('button'))
      item.dataset.do = `bar:${start + i}`
      item.innerHTML = waveform(start + i, total > waveGroupSize)
    }
    // 末组只保留实际小节。若原焦点恰在被移除的波形上，将它交给当前小节，不影响其他控件。
    while (wave.children.length > count) wave.lastElementChild.remove()
    if (focused && !wave.contains(document.activeElement))
      wave.children[s.bar - start].focus({ preventScroll: true })
  }
  for (const item of wave.children)
    item.setAttribute('aria-pressed', item.dataset.do === `bar:${s.bar}`)
  wave.querySelector('[aria-pressed=true] progress').value = 0
  for (const item of document.querySelectorAll('.overview button'))
    item.setAttribute('aria-pressed', item.dataset.do === `bar:${start}`)
  $('.edges button:first-child').disabled = $(
    '[data-do=previousBar]'
  ).disabled = s.bar === s.start
  $('.edges button:last-child').disabled = $('[data-do=nextBar]').disabled =
    s.bar === s.end - 1
}
// 跟随播放只更新选中状态，不重建谱纸、编配表单和交付区。滚动仅发生在目标超出可见区时。
function followBar(bar) {
  s.bar = bar
  const active = $(`.staff [data-do="bar:${bar}"]`)
  $('.staff [aria-pressed=true]')?.setAttribute('aria-pressed', false)
  active.setAttribute('aria-pressed', true)
  const segment = Math.max(s.start, bar - (bar % 4))
  const selected = $(`.playlist [data-do="bar:${segment}"]`)
  if (selected && selected.getAttribute('aria-pressed') !== 'true') {
    const previous = $('.playlist [aria-pressed=true]')
    if (previous) {
      previous.setAttribute('aria-pressed', false)
      const i = Math.floor(Number(previous.dataset.do.split(':')[1]) / 4)
      previous.firstElementChild.outerHTML = `<i>${String(i + 1).padStart(2, '0')}</i>`
    }
    selected.setAttribute('aria-pressed', true)
    selected.firstElementChild.outerHTML = icon('wave')
    selected.scrollIntoView({ block: 'nearest' })
  }
  if (s.tab === 'check') inspect(true)
  updatePosition()
  active.scrollIntoView({ block: 'nearest' })
}
function stopSound() {
  cancelAnimationFrame(playFrame)
  playFrame = null
  silence()
  playing = null
}
function pause() {
  stopSound()
  audio?.suspend()
  if (s?.preview) updateTransport()
}
// 画面从音频时钟反算小节；掉帧后直接追上播放位置，帧回调本身不负责发音。
function syncScore() {
  // 手动跳转后，排音的准备时间内停在目标节，不能短暂回到上一节或上一组。
  const position = Math.max(s.bar * 2, audio.currentTime - playOrigin)
  const bar = Math.min(s.end - 1, Math.floor(position / 2))
  if (s.bar !== bar) followBar(bar)
  const progress = $('.wave [aria-pressed=true] progress')
  const elapsed = Math.min(2, position - bar * 2)
  if (Math.floor(elapsed) !== Math.floor(progress.value))
    showTime(Math.floor(position))
  progress.value = elapsed
  playFrame = requestAnimationFrame(syncScore)
}
function playScore(bar) {
  stopSound()
  s.loop = false
  playing = 'full'
  followBar(bar)
  updateTransport()
  playOrigin =
    listen(bar, s.end, current(), false, () => {
      if (s.bar !== s.end - 1) followBar(s.end - 1)
      pause()
    }) -
    bar * 2
  syncScore()
}
function play(key) {
  if (playing === key) {
    pause()
    return
  }
  stopSound()
  playing = key
  updateTransport()
  const replay = () =>
    listen(s.bar, s.bar + 1, current(), key === 'source', () =>
      s.loop ? replay() : pause()
    )
  replay()
}
function summary(cfg) {
  const { key, capo, shape, delta, conflict } = instrument(cfg)
  return `<div class="stats"><div><small>原曲分析</small><b>D 大调</b><small>120 BPM · 4/4 拍</small></div><div><small>${s.draft ? '编配预览' : '当前编配'}</small><b>${shape} 指法 · ${capo ? `夹 ${capo} 品` : '不夹'}</b><small>${conflict ? '指法与夹位冲突' : `实音 1=${key} · ${cfg.level}`}</small></div></div>${delta && !conflict ? `<div class="inset yellow">${delta > 0 ? '升' : '降'} ${Math.abs(delta)} 个半音，无法与原录音同调合奏。</div>` : ''}`
}
function inspect(following = false) {
  const q = questions.find((item) => item.bar === s.bar),
    pending = issues(),
    cfg = s.draft ?? s.cfg
  const analyzing = s.tab === 'check'
  const panel = $('#inspector')
  const shift = instrument(cfg)
  const analysis = `<section class="stack">${summary(cfg)}</section>`
  const tabs = `<header>${toggle('check', '校对旋律', analyzing)}${toggle('arrange', '调整编配', !analyzing)}</header>`
  if (!analyzing) {
    panel.innerHTML =
      tabs +
      analysis +
      `<section>${preferences(cfg)}${capo(cfg)}</section>
      <section class="stack">${shift.conflict ? '<div class="inset yellow">当前夹位无法保留原曲音高。请选择自动夹位，或关闭保留原曲音高并确认移调。</div>' : '<p>谱面随设置预览。应用编配后可下载，不会重新上传或扣额。</p>'}
      ${s.draft ? row(button('apply', '应用编配', 'primary', shift.conflict ? 'disabled' : ''), button('discard', '放弃预览', 'secondary')) : button('check', '返回校对', 'secondary')}</section>`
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
    : '<p>这一小节没有标记疑点，可以继续对听。</p>'
  const detail = `${row(`<h3>第 ${number(s.bar)} 小节${q ? ` · 第 ${q.index === 3 ? 3 : 2} 拍` : ''}</h3>`, `<small>${note.string} 弦 ${note.fret} 品${fixed ? ' · 已确认' : ''}</small>`)}${choice}`
  if (following) {
    for (const issue of panel.querySelectorAll('.issue'))
      issue.setAttribute('aria-pressed', issue.dataset.do === `bar:${s.bar}`)
    panel.querySelector('.barDetail').innerHTML = detail
    return
  }
  panel.innerHTML =
    tabs +
    analysis +
    `<section class="stack">${row(`<h3 class="${pending.length ? 'amber' : 'success'}">${nextText()}</h3>`, pending.length ? button('next', '下一处' + icon('next'), 'link') : '')}${list || '<p>可以下载曲谱，或添加到编辑器继续修改。</p>'}</section>
    <section class="stack barDetail">${detail}</section>`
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
  for (let a = start; a < end;) {
    const b = Math.min(end, a + 4 - (a % 4))
    html +=
      row(
        `<b>${sectionNames(end)[Math.floor(a / 4)]}</b>`,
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
  if (bar < s.start || bar >= s.end) return
  if (playing === 'full') return playScore(bar)
  if (playing === 'paused') {
    stopSound()
    playing = 'paused'
    followBar(bar)
    return
  }
  pause()
  // 普通选节只更新定位，键盘可以连续操作范围按钮。需撤销候选音或切回校对时仍重绘谱面。
  if (s.preview && !s.pitch && (s.tab === 'check' || s.draft))
    return followBar(bar)
  s.bar = bar
  s.preview = true
  s.pitch = null
  if (!s.draft) s.tab = 'check'
  render(true)
}
function commitChanges(cfg) {
  s.cfg = cfg
  s.draft = null
  s.pitch = null
  render()
  toast('已应用到本页曲谱')
}
function apply() {
  pause()
  const plan = instrument(s.draft)
  const commit = () => commitChanges(s.draft)
  if (!plan.delta) {
    commit()
    return
  }
  modal(
    '确认移调',
    `<p>原曲 D 大调，调整后实音 1=${plan.key}，${plan.delta > 0 ? '升' : '降'} ${Math.abs(plan.delta)} 个半音。原录音保持原音高，不能直接合奏。</p>`,
    '确认移调',
    commit
  )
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
  // 模拟取回时仅恢复基础谱及原声区间。手改与本地原音不随任务存档。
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
    start: 0,
    end: 16,
    cfg: defaults(),
    draft: null,
    fragment: false,
    bar: 5,
    tab: 'check',
    pitch: null,
    missing: false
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
      '<p>本页的设置和手改将丢失。已生成的基础谱在有效期内仍可取回。</p>',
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
    s.fragment = true
    s.end = Math.floor(s.remaining / 2)
    s.start = 0
    side()
    $('[data-do=consent]').focus()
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
      `<p>${uploading ? '未受理不占额度。若已受理，以服务器返回的取消结果为准。' : '成功取消后释放预占。如果已经出谱，将保留结果并正常扣额。'}</p>`,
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
    openTools('jobs')
  },
  settings() {
    openTools('settings')
  },
  closeTools,
  saveSettings() {
    const { capo, ...selection } = s.rangeDraft
    Object.assign(s, selection)
    s.cfg.capo = capo
    side()
    closeTools()
  },
  all() {
    const area = s.preview ? $('#inspector') : $('#content')
    if (area.querySelector('[data-do=all]').ariaDisabled === 'true') return
    changePreferences(allOptions, '[data-do=all]')
  },
  record(key) {
    leaveTask(() => {
      const item = s.records.find((record) => record.id === key)
      closeTools()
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
      $('[data-do=jobs]').focus()
    })
  },
  remove(key) {
    modal(
      '删除任务记录？',
      '<p>删除后无法再取回结果，不退还已用额度。下载到本机的文件不受影响。</p>',
      '删除',
      () => {
        s.records = s.records.filter((item) => item.id !== key)
        $('#toolBody').innerHTML = jobList()
        updateProgress()
        tools.querySelector('[data-do=closeTools]').focus()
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
  full() {
    // 暂停冻结专用试听时钟，继续时连同当前音的衰减一起恢复。暂停后手动定位则从目标节重排。
    if (playing === 'full') {
      audio.suspend()
      cancelAnimationFrame(playFrame)
      playFrame = null
      playing = 'paused'
      updateTransport()
    } else if (playing === 'paused' && voice) {
      audio.resume()
      playing = 'full'
      updateTransport()
      syncScore()
    } else playScore(playing === 'paused' ? s.bar : s.start)
  },
  loop() {
    s.loop = !s.loop
    if (playing === 'full' || playing === 'paused') play('tabSound')
    else updateTransport()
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
        '<p>返回校对会放弃未应用的编配。也可以取消后先应用编配。</p>',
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
    commitChanges({
      ...s.cfg,
      edits: {
        ...s.cfg.edits,
        [s.bar]: s.pitch ?? s.cfg.edits[s.bar] ?? q.guess
      }
    })
    if (issues().length) handlers.next()
  },
  add: changeSong,
  download() {
    if (!issues().length) {
      download()
      return
    }
    modal(
      '下载当前曲谱？',
      `<p>《晴天以后》仍有 ${issues().length} 处待校音符。曲谱可继续在编辑器中修改。下载不会更换原谱或再次扣额。</p>`,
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
// 设置页直接更新偏好；预览中只改编配草稿，应用或放弃后才允许下载。
function changePreferences(changes, focus) {
  pause()
  const area = s.preview ? $('#inspector') : $('#content')
  const cfg = { ...(s.draft ?? s.cfg), ...changes }
  if (s.preview) s.draft = cfg
  else s.cfg = cfg
  render()
  area.querySelector(focus)?.focus({ preventScroll: true })
}
const dependencies = { chart: 'chords', lyrics: 'numbers' }
document.addEventListener('change', (event) => {
  const el = event.target
  if (el.id === 'authorize') {
    $('[data-do=ok]').disabled = !el.checked
    return
  }
  const key = el.dataset.key
  if (!key) return
  const value = el.type === 'checkbox' ? el.checked : el.value
  const focus = `[data-key="${key}"]`
  if (tools.contains(el)) {
    const draft = s.rangeDraft
    if (key === 'range') {
      draft.fragment = value === '选取片段'
      draft.start = 0
      draft.end = draft.fragment ? 6 : 16
    } else if (key === 'capo') draft.capo = value
    else draft[key] = Number(value.slice(-2)) / 2
    $('#toolBody').innerHTML = rangeSettings()
    tools.querySelector(focus).focus()
    return
  }
  const cfg = s.draft ?? s.cfg
  const requires = dependencies[key]
  const dependent = Object.keys(dependencies).find(
    (item) => dependencies[item] === key
  )
  if (!value && dependent && cfg[dependent]) {
    // 原生复选框在 change 前已改变，先还原再询问。按 Esc 和点取消都保留原组合。
    el.checked = true
    modal(
      `同时关闭${optional[dependent]}？`,
      `<p>${optional[dependent]}需要${optional[key]}。关闭${optional[key]}会同时关闭${optional[dependent]}。</p>`,
      '同时关闭',
      () => changePreferences({ [key]: false, [dependent]: false }, focus)
    )
    return
  }
  const changes = { [key]: value }
  if (value && requires && !cfg[requires]) {
    changes[requires] = true
    toast(`${optional[key]}需要${optional[requires]}，已一并勾选`)
  }
  changePreferences(changes, focus)
})
tools.addEventListener('cancel', (event) => {
  event.preventDefault()
  closeTools()
})
tools.addEventListener('click', (event) => {
  if (event.target !== tools) return
  const rect = tools.getBoundingClientRect()
  if (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  )
    closeTools()
})
document.addEventListener('keydown', (event) => {
  const top = dialog.open ? dialog : tools.open ? tools : null
  // 将键盘导航限制在最上层，删除确认关闭后继续操作列表，Esc 不穿透到 AI 侧栏。
  if (top && event.key === 'Tab') {
    const fields = [...top.querySelectorAll('button, select, input')].filter(
      (el) => !el.disabled && el.getClientRects().length
    )
    const first = fields[0],
      last = fields.at(-1)
    if (document.activeElement === (event.shiftKey ? first : last)) {
      event.preventDefault()
      ;(event.shiftKey ? last : first).focus()
    }
  }
  if (event.key === 'Escape' && !top) {
    if (playing) pause()
    else handlers.hide()
  }
})
// 标签页离开时撤销排音和跟随帧，避免返回时恢复旧声音或继续推进校对位置。
window.addEventListener('pagehide', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing) pause()
})
init(
  Object.hasOwn(scenes, location.hash.slice(1))
    ? location.hash.slice(1)
    : 'review'
)
