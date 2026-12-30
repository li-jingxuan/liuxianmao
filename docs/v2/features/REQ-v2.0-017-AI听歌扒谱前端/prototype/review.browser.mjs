import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { decodeScoreFile } from '../../../../../packages/lxm-editor/dist/public.js'

// 与图片识谱原型共用 Playwright 的本地加载方式。截图只写入调用方指定的目录。
const runtime = process.env.LXM_PLAYWRIGHT_MODULE
const { chromium } = await import(
  runtime ? pathToFileURL(runtime).href : 'playwright'
)
const browser = await chromium.launch({ channel: 'chrome' })
const output = process.argv[2]
if (output) await mkdir(output, { recursive: true })
try {
  const page = await browser.newPage()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const errors = []
  page.setDefaultTimeout(4500)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (!r.url().startsWith('file:')) errors.push(r.url())
  })
  page.on('requestfailed', (r) => errors.push(r.url()))
  const action = (key) => page.locator(`[data-do="${key}"]`).first()
  const click = (key) => action(key).click()
  const scene = (key) => click('scene:' + key)
  const field = (name) => page.locator(`[data-key="${name}"]:visible`)
  const tools = page.locator('#tools')
  const press = (key) => page.keyboard.press(key)
  const focused = async (key) =>
    assert.equal(
      await page.evaluate(() => document.activeElement.dataset.do),
      key
    )
  const screenshot = async (id, width, height) => {
    if (!output) return
    const suffix = width === 1440 && height === 900 ? '' : `-${width}x${height}`
    await page.screenshot({ path: `${output}/${id}${suffix}.png` })
  }
  // 除整页溢出，还检查侧栏、用量区和弹层内部。短屏下七项、设置与开始按钮均须无需滚动可见。
  const fits = async (selector) => {
    const dimensions = await page.locator(selector).evaluateAll((nodes) =>
      nodes.map((el) => {
        const r = el.getBoundingClientRect()
        return [
          el.id || el.className,
          r.top,
          r.bottom,
          el.scrollWidth - el.clientWidth,
          el.scrollHeight - el.clientHeight
        ]
      })
    )
    assert(dimensions.length)
    for (const [, top, bottom, dx, dy] of dimensions)
      assert(
        top >= 0 && bottom <= page.viewportSize().height && dx <= 1 && dy <= 1,
        JSON.stringify(dimensions)
      )
  }
  await page.goto(new URL('index.html', import.meta.url).href)
  const scenes = await page
    .locator('#scenes button')
    .evaluateAll((buttons) => buttons.map((b) => b.dataset.do.split(':')[1]))
  const player = page.locator('#player')
  const footer = page.locator('#actions')
  // 同时核对账号余额与卡片，避免展示层把已结算时长再次扣除，或播放时误显示音轨剩余时间。
  const resultBalance = async (seconds, clip = '') => {
    const card = page.locator('#content .complete')
    assert.equal(await page.evaluate(() => s.remaining), seconds)
    assert(await card.locator('.track:first-child').isVisible())
    assert(await card.locator('.track + .row .success svg').isVisible())
    assert.equal(await card.locator('.success').innerText(), '已完成')
    assert.equal(
      await card.locator('.row small').innerText(),
      `剩余 ${seconds} 秒`
    )
    assert.doesNotMatch(await card.innerText(), /扒谱完成|已扣|扒谱范围/)
    assert.equal(await card.locator('.clipRange').count(), clip ? 1 : 0)
    if (clip)
      assert((await card.locator('.clipRange').innerText()).includes(clip))
  }
  const recognition = page.locator('.recognition')
  const scanPosition = () =>
    recognition.evaluate((el) => ({
      beam: el.querySelector('.beam').getBoundingClientRect().x,
      spectrum: getComputedStyle(el.querySelector('.spectrum path')).transform,
      pulse: getComputedStyle(el.querySelector('.now i')).boxShadow
    }))
  const edge = (name) => player.getByRole('button', { name, exact: true })
  // 实量摘要文字和首个可点波形之间的距离，避免只检查外框时漏掉居中产生的空白。
  // 两排各自靠右。按实际按钮数验证等分；短片段和末组仅受单格宽度上限约束。
  const playerAlignment = async () => {
    const layout = await player.evaluate((el) => {
      const rect = (selector) =>
        el.querySelector(selector).getBoundingClientRect()
      const text = (selector) => {
        const range = document.createRange()
        range.selectNodeContents(el.querySelector(selector))
        return range.getBoundingClientRect()
      }
      const cells = [...el.querySelectorAll('.wave button')].map((item) =>
        item.getBoundingClientRect()
      )
      const wave = rect('.wave')
      const spacing = parseFloat(
        getComputedStyle(el.querySelector('.wave')).columnGap
      )
      const expected = Math.min(
        90,
        (wave.width - (cells.length - 1) * spacing) / cells.length
      )
      return {
        summaryEnd: text('.position b').right,
        waveStart: cells[0].left,
        waveWidth: wave.width,
        equalCells:
          cells.length <= 10 &&
          cells.every(
            (cell, i) =>
              Math.abs(cell.width - expected) < 0.1 &&
              Math.abs(cell.left - wave.left - i * (expected + spacing)) < 0.1
          ),
        navGap: rect('.edges').left - wave.right,
        edgeWidth: rect('.edges').width,
        right: rect('.edges').right,
        rangeRight: rect('.overview, .navigation small').right
      }
    })
    const gap = layout.waveStart - layout.summaryEnd
    assert(gap >= 11.9 && gap <= 16.1, JSON.stringify(layout))
    assert(layout.equalCells)
    assert.equal(layout.navGap, 12)
    assert.equal(layout.edgeWidth, 164)
    assert.equal(layout.right, layout.rangeRight)
    return layout
  }
  // 用实际边界框比对四个操作入口，暂停、续播、停止及原音重选都不能挤动其余按钮。
  const transportBounds = () =>
    player.locator('.transport button').evaluateAll((buttons) =>
      buttons.map((button) => {
        const { x, y, width, height } = button.getBoundingClientRect()
        const icon = button.querySelector('svg').getBoundingClientRect()
        return [x, y, width, height, icon.width, icon.height]
      })
    )
  const cropPlayer = async (id, width, height) => {
    if (output)
      await player.screenshot({
        path: `${output}/player-${id}-${width}x${height}.png`
      })
  }
  const bar = (region, index) =>
    page.locator(`${region} [data-do="bar:${index - 1}"]`)
  // 在真实输出节点上取样，避免只验证按钮文字或计时器，却没有声音。
  const audible = async () => {
    await page.evaluate(() => {
      window.meter = audio.createAnalyser()
      voice.connect(window.meter)
    })
    await page.waitForFunction(() => {
      const samples = new Float32Array(window.meter.fftSize)
      window.meter.getFloatTimeDomainData(samples)
      return samples.some((value) => Math.abs(value) > 0.01)
    })
    await page.evaluate(() => voice.disconnect(window.meter))
  }
  const stopped = () =>
    page.waitForFunction(
      () =>
        !playing &&
        !voice &&
        !scheduled.size &&
        !playFrame &&
        audio.state === 'suspended'
    )
  // 长曲所有入口都必须反向定位：谱面、局部波形、当前段落与概览中的小节分组保持一致。
  const atBar = async (index, total = 40) => {
    const firstInGroup = index - ((index - 1) % 10)
    assert.match(
      await player.innerText(),
      new RegExp(`第 ${index} 小节 / 共 ${total} 小节`)
    )
    const count = Math.min(10, total - firstInGroup + 1)
    assert.deepEqual(
      await player
        .locator('.wave button')
        .evaluateAll((items) => items.map((item) => item.dataset.do)),
      Array.from({ length: count }, (_, i) => `bar:${firstInGroup + i - 1}`)
    )
    for (const [region, first] of [
      ['.staff', index],
      ['.wave', index],
      ['.playlist', index - ((index - 1) % 4)],
      ['.overview', firstInGroup]
    ]) {
      const active = bar(region, first)
      assert.equal(
        await active.getAttribute('aria-pressed'),
        'true',
        `${region} ${first}`
      )
      assert(
        await active.evaluate((el) => {
          const r = el.getBoundingClientRect()
          const container = el
            .closest('#paperView, #player, .playlist')
            .getBoundingClientRect()
          return r.top >= container.top - 1 && r.bottom <= container.bottom + 1
        }),
        `${region} ${first} 超出可见区`
      )
    }
  }
  for (const [width, height] of [
    [1440, 768],
    [1440, 900],
    [1680, 1050],
    [1920, 925]
  ]) {
    await page.setViewportSize({ width, height })
    for (const id of scenes) {
      await scene(id)
      assert.equal(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            document.documentElement.scrollHeight <= innerHeight
        ),
        true,
        `${width}×${height} ${id}`
      )
      assert.equal(
        await page
          .locator('#panel details, #panel [data-do=hide]:visible')
          .count(),
        0
      )
      await screenshot(id, width, height)
      if (['review', 'ready', 'long', 'arrange'].includes(id)) {
        await resultBalance(id === 'long' ? 520 : 568)
        if (output && id === 'long')
          await page.locator('#panel').screenshot({
            path: `${output}/sidebar-long-${width}x${height}.png`
          })
        await fits('#content, #actions, #inspector:visible, #player:visible')
        // 实测高度含顶部分隔线。交付行不换行、不重叠，草稿保护提示另占一行。
        const layout = await footer.evaluate((el) => {
          const [add, download] = [
            ...el.querySelectorAll('.delivery button')
          ].map((btn) => btn.getBoundingClientRect())
          const review = el.querySelector('[data-do=review]')
          return {
            height: el.getBoundingClientRect().height,
            aligned:
              add.y === download.y &&
              add.right < download.left &&
              add.height === 36 &&
              download.height === 36,
            previewAbove:
              !!review && review.getBoundingClientRect().bottom < add.top
          }
        })
        assert(layout.aligned)
        assert.equal(layout.previewAbove, id === 'ready')
        assert.equal(
          Math.round(layout.height),
          id === 'ready' ? 98 : id === 'arrange' ? 82 : 56
        )
        assert.equal(await action('add').isDisabled(), id === 'arrange')
        assert.equal(await action('download').isDisabled(), id === 'arrange')
        assert.equal(
          await page.locator('[data-do=versions], [data-do=retry]').count(),
          0
        )
      }
      if (id === 'long' || id === 'review') {
        const dimensions = await page.evaluate(() => {
          const rect = (selector) =>
            document.querySelector(selector).getBoundingClientRect()
          const wave = document.querySelector('.wave')
          const lines = [...wave.querySelectorAll('path')]
          const panel = rect('#player')
          return {
            player: panel.height,
            // 按两行实际首尾控件量边距，防止外框铺满但内部仍受谱纸限宽。
            insets: [
              rect('.position').left - panel.left,
              panel.right - rect('.edges button:last-child').right,
              rect('.transport button').left - panel.left,
              panel.right -
                rect('.overview button:last-child, .navigation small').right
            ],
            paper: rect('#paperView').height,
            cell: rect('.wave button').width,
            waveHeight: rect('.wave svg').height,
            // 直接检查每条 SVG 竖线，避免只固定外层线宽却仍被 viewBox 横向放大。
            fixedStroke:
              lines.length > 0 &&
              lines.every((line) => {
                const style = getComputedStyle(line)
                return (
                  style.strokeWidth === '1.25px' &&
                  style.vectorEffect === 'non-scaling-stroke'
                )
              }),
            navigation: [
              ...document.querySelectorAll('.edges button, .overview button')
            ].every(
              (button) =>
                getComputedStyle(button).fontWeight === '400' &&
                button.getBoundingClientRect().width >=
                  (button.closest('.overview') ? 46 : 28)
            ),
            separated:
              rect('.position').right < rect('.wave').left &&
              rect('.wave').right < rect('.edges').left &&
              rect('.transport').right < rect('.navigation').left &&
              rect('.wave').bottom < rect('.controls').top
          }
        })
        console.log(`${width}×${height} ${id}`, dimensions)
        assert(dimensions.separated)
        for (const inset of dimensions.insets)
          assert(Math.abs(inset - 16) < 0.1)
        assert.equal(dimensions.player, height === 768 ? 84 : 88)
        assert.equal(dimensions.paper, height - 188 - dimensions.player)
        assert.equal(dimensions.waveHeight, 32)
        assert(dimensions.fixedStroke && dimensions.navigation)
        assert(dimensions.cell >= 40 && dimensions.cell <= 90)
        assert.deepEqual(
          await player.locator('.overview button').allTextContents(),
          id === 'long'
            ? ['1–10', '11–20', '21–30', '31–40']
            : ['1–10', '11–16']
        )
        await atBar(6, id === 'long' ? 40 : 16)
        const alignment = await playerAlignment()
        console.log(`${width}×${height} ${id} alignment`, alignment)
        const bounds = await transportBounds()
        assert.equal(bounds.length, 4)
        for (const btn of bounds)
          assert.deepEqual(btn.slice(2), [
            width === 1440 ? 96 : 108,
            31,
            16,
            16
          ])
        await fits('.timelineRow, .position, .controls, #player button')
        assert(await edge('上一小节').isEnabled())
        assert(await edge('下一小节').isEnabled())
        await cropPlayer(id, width, height)
        await bar('.wave', 8).click()
        await atBar(8, id === 'long' ? 40 : 16)
        await page.mouse.move(0, 0)
        await screenshot(`${id}-8`, width, height)
        await cropPlayer(`${id}-8`, width, height)
        assert.equal(await action('full').innerText(), '播放全谱')
        await click('full')
        await page.waitForFunction(
          () =>
            document.querySelector('.wave [aria-pressed=true] progress').value >
            0.45
        )
        assert.equal(await action('full').innerText(), '暂停全谱')
        assert.deepEqual(await transportBounds(), bounds)
        assert.deepEqual(await playerAlignment(), alignment)
        assert.equal(await page.evaluate(() => s.bar), 0)
        await screenshot(`${id}-playing`, width, height)
        if (id === 'long') {
          // 复现评审图：第四小节中段暂停，保留进度线和当前范围，继续播放时不换行。
          await bar('.wave', 4).click()
          await page.waitForFunction(
            () =>
              s.bar === 3 &&
              document.querySelector('.wave [aria-pressed=true] progress')
                .value > 0.85
          )
          await click('full')
          await atBar(4)
          assert.deepEqual(await playerAlignment(), alignment)
          assert.equal(await action('full').innerText(), '继续播放')
          assert.deepEqual(await transportBounds(), bounds)
          await page.mouse.move(0, 0)
          await screenshot('long-paused-4', width, height)
          await cropPlayer('paused-4', width, height)
          await click('full')
          assert.deepEqual(await transportBounds(), bounds)
        }
        // 真实经过 10 → 11，验证切组时不重开音轨。16 节末组仅六格，原第十格的焦点应转入第 11 节。
        const total = id === 'long' ? 40 : 16
        await bar('.wave', 10).click()
        await atBar(10, total)
        await page.evaluate(() => {
          window.anchor = document.activeElement
          window.beforeGroup = voice
        })
        await page.waitForFunction(
          () =>
            s.bar === 10 &&
            document.querySelector('.wave [aria-pressed=true] progress').value >
              0.35
        )
        await atBar(11, total)
        assert.deepEqual(await playerAlignment(), alignment)
        await resultBalance(id === 'long' ? 520 : 568)
        assert(await page.evaluate(() => voice === window.beforeGroup))
        if (id === 'long')
          assert(
            await page.evaluate(() => window.anchor === document.activeElement)
          )
        else await focused('bar:10')
        assert.match(await player.innerText(), /00:2[01] \/ (01:20|00:32)/)
        await fits('#player, .wave, .controls, #player button')
        await screenshot(`${id}-cross`, width, height)
        await edge('末节').click()
        await atBar(total, total)
        assert.deepEqual(await playerAlignment(), alignment)
        await scene(id)
        await stopped()
      }
      if (id === 'long' || id === 'review') {
        const total = id === 'long' ? 40 : 16
        await atBar(6, total)
        assert.equal(await page.locator('.wave button').count(), 10)
        // 键盘从循环按钮进入范围组，焦点可见；一次确认直接切组。
        await action('loop').focus()
        await press('Tab')
        await press('Tab')
        const range = bar('.overview', 11)
        assert(
          await range.evaluate(
            (el) =>
              el.matches(':focus-visible') &&
              getComputedStyle(el).outlineWidth === '2px'
          )
        )
        await press('Enter')
        await atBar(11, total)
        assert(await range.evaluate((el) => document.activeElement === el))
        await edge('末节').click()
        await atBar(total, total)
        await fits('.timelineRow, .position, .edges, #player button')
        assert(
          await player
            .getByRole('button', {
              name: id === 'long' ? '第 40 小节，01:18' : '第 16 小节，00:30'
            })
            .isVisible()
        )
        assert.match(
          await player.innerText(),
          id === 'long' ? /01:18 – 01:20/ : /00:30 – 00:32/
        )
        assert(await action('nextBar').isDisabled())
        await page.mouse.move(0, 0)
        await screenshot(`${id}-end`, width, height)
        await cropPlayer(`${id}-end`, width, height)
        await edge('首节').click()
        await atBar(1, total)
      }
      if (id === 'send' || id === 'busy') {
        await fits('#content, #actions, .reviewbar')
        assert.equal(await page.locator('#panel [data-do=advance]').count(), 0)
        assert(await action('advance').isVisible())
        if (id === 'busy') {
          assert(await page.locator('.steps .finished svg').first().isVisible())
          assert.equal(
            await page.locator('.steps [aria-current=step] i').innerText(),
            '3'
          )
          await fits('.progressActions, .recognition')
          const before = await scanPosition()
          const first = await recognition.screenshot()
          await page.waitForFunction(
            (x) =>
              Math.abs(
                document.querySelector('.beam').getBoundingClientRect().x - x
              ) > 48,
            before.beam
          )
          const after = await scanPosition()
          assert.notEqual(before.spectrum, after.spectrum)
          assert.notEqual(before.pulse, after.pulse)
          assert(!first.equals(await recognition.screenshot()))
          await screenshot('busy-scan', width, height)
        }
      }
      if (id === 'setup' || id === 'low') {
        await fits('#content, #actions, .options')
        assert.equal(
          await page.locator('.setup .options input:checked').count(),
          7
        )
        assert(await field('fixed').isDisabled())
        assert.equal(await page.locator('#actions > small').count(), 0)
        if (id === 'setup') {
          await click('settings')
          await field('range').selectOption('选取片段')
          await fits('#tools, .bounds')
          await screenshot('settings', width, height)
          await press('Escape')
          await focused('settings')
        }
      }
      if (id === 'jobs') {
        await fits('#tools, .records')
        assert(await action('pick').isVisible())
        await press('Shift+Tab')
        await focused('remove:expired')
        await press('Tab')
        await focused('closeTools')
        await press('Escape')
        await focused('jobs')
      }
      if (['expired', 'fail', 'offline'].includes(id)) {
        await fits('#content, #actions')
        assert(await page.locator('.notice svg').isVisible())
        if (id === 'expired') {
          assert.equal(await page.locator('.notice h2').innerText(), '已过期')
          assert.match(
            await page.locator('.notice p').innerText(),
            /24 小时.*本机.*仍可打开/
          )
        }
        if (id === 'fail')
          assert.match(
            await page.locator('.notice p').innerText(),
            /未扣额.*更清晰/
          )
      }
    }
  }
  await page.setViewportSize({ width: 1440, height: 768 })
  await scene('send')
  // 取两个实际动画帧的变换值，避免仅有样式名、关键帧没有运行的假阳性。
  const motion = () =>
    page
      .locator('.uploadArt')
      .evaluate((svg) =>
        ['.pulse path', '.rise'].map(
          (selector) => getComputedStyle(svg.querySelector(selector)).transform
        )
      )
  const initial = await motion()
  await page.waitForFunction(
    (before) =>
      ['.pulse path', '.rise'].every(
        (selector, i) =>
          getComputedStyle(document.querySelector(selector)).transform !==
          before[i]
      ),
    initial
  )
  await page.emulateMedia({ reducedMotion: 'reduce' })
  assert.deepEqual(await motion(), ['none', 'none'])
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await click('abort')
  await click('ok')
  assert.match(await page.locator('#content').innerText(), /未扣额/)
  // 直接访问 #busy 停留在当前节点，动画继续，减少动态时保留可读静帧。
  await page.goto(new URL('index.html#busy', import.meta.url).href)
  await page.reload()
  assert(await recognition.isVisible())
  await page.emulateMedia({ reducedMotion: 'reduce' })
  assert.equal(
    await recognition.evaluate(
      (el) => el.getAnimations({ subtree: true }).length
    ),
    0
  )
  assert(await page.locator('.recognitionArt').isVisible())
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await click('history')
  assert.equal(await recognition.count(), 0)
  await click('ai')
  assert(await recognition.isVisible())
  await click('abort')
  await click('ok')
  assert.equal(await recognition.count(), 0)
  await scene('busy')
  // 用另一份节点数据验证文案、顺序、当前序号和计时结束都由任务决定。
  await page.evaluate(() => {
    s.stages = [
      { label: '正在准备' },
      { label: '分析音频' },
      { label: '整理谱面' }
    ]
    s.stage = 1
    side()
  })
  assert.equal(await page.locator('.steps li').count(), 3)
  assert.match(await page.locator('.steps .now').innerText(), /分析音频/)
  await page.evaluate(() => {
    window.originalBeam = document.querySelector('.beam')
  })
  await click('advance')
  await page.locator('.steps .now').filter({ hasText: '整理谱面' }).waitFor()
  assert(
    await page.evaluate(
      () => document.querySelector('.beam') === window.originalBeam
    )
  )
  assert.equal(await page.locator('.steps .justDone svg').count(), 1)
  await action('review').waitFor()
  assert.equal(await recognition.count(), 0)
  await resultBalance(568)
  // 不进入校对也能下载，取消换谱后仍停留在出谱页。
  await click('download')
  const readyDownload = page.waitForEvent('download')
  await click('ok')
  const readyScore = decodeScoreFile(
    await readFile(await (await readyDownload).path())
  )
  assert(readyScore.ok, readyScore.errors?.join('\n'))
  assert.equal(readyScore.document.score.tracks[0].measures.length, 16)
  await click('add')
  await click('cancel')
  assert(await action('review').isVisible())
  assert.equal(await page.locator('#title').innerText(), '理想')
  await scene('long')
  // 记录实际交给浏览器的起音时刻，检查所有 40 个小节共用同一时基。
  await page.evaluate(() => {
    window.startsAt = []
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (when) {
      window.startsAt.push(when)
      return start.call(this, when)
    }
    window.restoreStart = () => {
      OscillatorNode.prototype.start = start
    }
  })
  await click('full')
  await audible()
  await atBar(1)
  const times = await page.evaluate(() => {
    window.restoreStart()
    window.initialVoice = voice
    return window.startsAt
  })
  assert.equal(times.length, 40 * 6 * 4)
  for (let i = 0; i < times.length; i++) {
    const beat = [0, 0.25, 0.5, 1, 1.25, 1.5][Math.floor(i / 4) % 6]
    assert(Math.abs(times[i] - times[0] - 2 * Math.floor(i / 24) - beat) < 1e-6)
  }
  await page.waitForFunction(() => audio.currentTime - playOrigin > 0.45)
  await click('full')
  await page.waitForFunction(() => audio.state === 'suspended')
  const frozen = await page.evaluate(() => audio.currentTime)
  assert.equal(await action('full').innerText(), '继续播放')
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      )
  )
  assert.equal(await page.evaluate(() => audio.currentTime), frozen)
  await click('full')
  await page.waitForFunction(() => s.bar === 1)
  await focused('full')
  assert(await page.evaluate(() => voice === window.initialVoice))
  await audible()
  await bar('.staff', 13).click()
  await atBar(13)
  await click('full')
  await bar('.overview', 31).click()
  await atBar(31)
  assert(
    await page.evaluate(
      () => playing === 'paused' && !voice && !scheduled.size && !playFrame
    )
  )
  await click('full')
  await audible()
  await atBar(31)
  await edge('末节').click()
  await atBar(40)
  await audible()
  await stopped()
  await atBar(40)
  assert.equal(await action('full').innerText(), '播放全谱')
  await click('full')
  await atBar(1)
  await audible()
  // 循环本节和全谱互切时，只保留当前输出与对应的一组排音。
  await click('loop')
  assert(
    await page.evaluate(
      () =>
        playing === 'tabSound' && s.loop && !playFrame && scheduled.size <= 24
    )
  )
  await audible()
  await click('full')
  assert(
    await page.evaluate(() => playing === 'full' && !s.loop && !!playFrame)
  )
  await click('source')
  assert(
    await page.evaluate(
      () => playing === 'source' && !playFrame && scheduled.size <= 12
    )
  )
  await audible()
  await click('full')
  await click('exit')
  await stopped()
  await scene('long')
  // 连续从头走到尾，确保每个换组边界都能被触发，不能只靠“末节”捷径通过。
  await edge('首节').click()
  for (let index = 1; index <= 40; index++) {
    if (index > 1) await click('nextBar')
    await atBar(index)
  }
  await edge('首节').click()
  await bar('.wave', 10).click()
  await click('nextBar')
  await atBar(11)
  await click('previousBar')
  await atBar(10)
  await bar('.overview', 21).click()
  await bar('.wave', 30).click()
  await click('nextBar')
  await atBar(31)
  assert.match(await player.innerText(), /01:00 – 01:02/)
  await bar('.staff', 13).click()
  await atBar(13)
  await bar('.playlist', 37).click()
  await atBar(37)
  await edge('首节').click()
  await atBar(1)
  assert(await action('previousBar').isDisabled())
  await edge('末节').click()
  await click('source')
  await click('loop')
  // 跨过完整的 2 秒小节，确认实际开始第二轮合成，再切到吉他试听。
  await page.evaluate(() => {
    window.initialVoice = voice
  })
  await page.waitForFunction(
    () => audio.state === 'running' && voice && voice !== window.initialVoice
  )
  assert.equal(await action('source').getAttribute('aria-pressed'), 'true')
  await click('tabSound')
  assert.equal(await action('source').getAttribute('aria-pressed'), 'false')
  assert.equal(await action('tabSound').getAttribute('aria-pressed'), 'true')
  await click('tabSound')
  await click('loop')
  await atBar(40)
  await click('download')
  const longDownload = page.waitForEvent('download')
  await click('ok')
  const longScore = decodeScoreFile(
    await readFile(await (await longDownload).path())
  )
  assert(longScore.ok, longScore.errors?.join('\n'))
  const measures = longScore.document.score.tracks[0].measures
  assert.equal(measures.length, 40)
  assert.equal(measures[36].sectionLabel, '尾奏')
  assert.equal(measures[39].beats.length, 6)
  await scene('review')
  await click('source')
  await click('tabSound')
  await click('loop')
  await click('tabSound')
  await click('pitch:6')
  assert(await action('full').isDisabled())
  assert(await action('download').isDisabled())
  assert(await action('add').isDisabled())
  assert.match(await footer.innerText(), /试听候选音中/)
  await click('accept')
  assert.match(await page.locator('#player').innerText(), /第 11 小节/)
  await click('accept')
  await click('nextBar')
  assert.equal(await page.locator('[data-do=next]').count(), 0)
  assert.doesNotMatch(await page.locator('#inspector').innerText(), /下一处/)
  await click('arrange')
  await field('key').selectOption('D')
  await click('jobs')
  await press('Escape')
  await focused('jobs')
  assert.equal(await field('key').inputValue(), 'D')
  assert(await action('download').isDisabled())
  await click('apply')
  await field('key').selectOption('C')
  await field('capo').selectOption('0')
  assert(await action('apply').isDisabled())
  assert(await action('full').isDisabled())
  await field('keep').uncheck()
  await click('full')
  await audible()
  assert(
    await page.evaluate(
      () =>
        s.draft &&
        s.tab === 'arrange' &&
        instrument(s.draft).delta === -2 &&
        Math.abs([...scheduled][0].frequency.value - 261.626) < 0.01 &&
        s.cfg.edits[5] === 6
    )
  )
  assert(await action('download').isDisabled())
  await click('apply')
  await stopped()
  await click('cancel')
  await click('discard')
  const download = page.waitForEvent('download')
  await click('download')
  const decoded = decodeScoreFile(await readFile(await (await download).path()))
  assert(decoded.ok, decoded.errors?.join('\n'))
  const track = decoded.document.score.tracks[0]
  assert.equal(track.capo, 0)
  assert.equal(track.measures[5].numberedVoice.events[3].items[0].token, '6')
  await click('add')
  await click('ok')
  await click('cancel')
  assert.equal(await page.locator('#title').innerText(), '理想')
  await click('add')
  await click('ok')
  await click('ok')
  await click('ok')
  assert.match(await page.locator('#title').innerText(), /待导出/)
  await scene('guest')
  await click('login')
  await click('ok')
  await click('pick')
  await click('ok')
  assert(await action('settings').isVisible())
  for (const [base, dependent] of [
    ['numbers', 'lyrics'],
    ['chords', 'chart']
  ]) {
    await field(base).click()
    await press('Escape')
    assert(await field(base).isChecked())
    assert(await field(dependent).isChecked())
    await field(base).click()
    await click('ok')
    assert(!(await field(base).isChecked()))
    assert(!(await field(dependent).isChecked()))
    await field(dependent).check()
    assert(await field(base).isChecked())
  }
  for (const name of ['segments', 'tech', 'lyrics', 'chart'])
    await field(name).uncheck()
  await click('all')
  assert.equal(await page.locator('.setup .options input:checked').count(), 7)
  await click('settings')
  await press('Shift+Tab')
  await focused('saveSettings')
  await press('Tab')
  await focused('closeTools')
  await field('capo').selectOption('5')
  await press('Escape')
  await focused('settings')
  await click('settings')
  await page.mouse.click(100, 100)
  await focused('settings')
  await click('settings')
  assert.equal(await field('capo').inputValue(), '自动')
  await field('range').selectOption('选取片段')
  await field('start').selectOption('00:04')
  await field('capo').selectOption('2')
  await click('saveSettings')
  await focused('settings')
  assert.match(
    await page.locator('.setup').innerText(),
    /00:04 – 00:12 · 夹 2 品/
  )
  await click('jobs')
  await click('record:restore')
  await click('cancel')
  await focused('record:restore')
  await press('Escape')
  await focused('jobs')
  assert.match(
    await page.locator('.setup').innerText(),
    /00:04 – 00:12 · 夹 2 品/
  )
  await click('consent')
  assert.match(
    await page.locator('dialog[open]').innerText(),
    /不会开启 AI 听写/
  )
  assert(!(await page.locator('#authorize').isChecked()))
  assert(await action('ok').isDisabled())
  await page.check('#authorize')
  await click('ok')
  await click('history')
  await click('ai')
  await action('jobs').waitFor()
  await click('jobs')
  assert(await action('record:restore').isDisabled())
  await page
    .locator('.steps .now')
    .filter({ hasText: '校验谱面与试听' })
    .waitFor({ timeout: 11000, state: 'attached' })
  await action('review').waitFor({ timeout: 13000 })
  assert.match(await tools.locator('.current').innerText(), /已出谱/)
  assert(await action('record:restore').isEnabled())
  await press('Escape')
  await focused('jobs')
  // 00:04–00:12 仅结算 8 秒。离开、重新打开及删除这份记录都不再改变账号余额。
  await resultBalance(592, '00:04 – 00:12')
  await click('review')
  assert.equal(await page.locator('.staff button').count(), 4)
  assert.equal(await player.locator('.wave button').count(), 4)
  assert.equal(await player.locator('.overview button').count(), 0)
  await playerAlignment()
  await click('new')
  await click('ok')
  assert.match(await page.locator('#content').innerText(), /今日可用 592 秒/)
  await click('jobs')
  await page.getByText('刚刚 · 晴天以后').click()
  await resultBalance(592, '00:04 – 00:12')
  await click('review')
  await resultBalance(592, '00:04 – 00:12')
  if (output)
    await page
      .locator('#panel')
      .screenshot({ path: `${output}/sidebar-restored-clip.png` })
  assert.equal(await page.locator('.staff button').count(), 4)
  assert.match(await page.locator('#player').innerText(), /00:04 – 00:12/)
  assert(await action('relink').isVisible())
  await click('full')
  await audible()
  assert.match(await player.innerText(), /第 1 小节 \/ 共 4 小节/)
  assert.match(await player.innerText(), /00:04 \/ 00:12/)
  assert(await page.evaluate(() => s.bar === 2 && scheduled.size <= 4 * 24))
  await edge('末节').click()
  await stopped()
  assert.match(await player.innerText(), /第 4 小节 \/ 共 4 小节/)
  await click('delete')
  await click('ok')
  assert.match(await page.locator('#content').innerText(), /今日可用 592 秒/)
  await click('jobs')
  assert.equal(await page.getByText('刚刚 · 晴天以后').count(), 0)
  await click('remove:expired')
  await press('Escape')
  await focused('remove:expired')
  await click('remove:expired')
  await click('ok')
  assert(await tools.isVisible())
  assert.equal(await action('record:expired').count(), 0)
  await click('closeTools')
  await focused('jobs')
  await scene('low')
  assert(await action('consent').isDisabled())
  assert.match(await page.locator('.quota').innerText(), /还差 20 秒/)
  await click('clip')
  assert(await action('consent').isEnabled())
  assert.match(await page.locator('.setup').innerText(), /00:00 – 00:12/)
  await click('settings')
  await field('end').selectOption('00:14')
  await click('saveSettings')
  assert(await action('consent').isDisabled())
  assert.match(await page.locator('.quota').innerText(), /还差 2 秒/)
  await scene('offline')
  await click('resume')
  await click('abort')
  await click('ok')
  assert.match(await page.locator('#content').innerText(), /未扣额/)
  await scene('jobs')
  await click('record:restore')
  await resultBalance(600)
  await click('review')
  const missingBounds = await transportBounds()
  assert.equal(missingBounds[1][2], missingBounds[0][2])
  await fits('#player, .timelineRow, .controls, #player button')
  await click('relink')
  await click('ok')
  assert(await action('source').isVisible())
  assert.deepEqual(await transportBounds(), missingBounds)
  await click('source')
  assert.deepEqual(await transportBounds(), missingBounds)
  await click('tabSound')
  assert.deepEqual(await transportBounds(), missingBounds)
  await click('tabSound')
  const samples = await page.evaluate(() =>
    ['C', 'G', 'D'].flatMap((key) =>
      Array.from({ length: 13 }, (_, capo) =>
        scoreFile(0, 16, { ...defaults(), key, capo, keep: false })
      )
    )
  )
  for (const sample of samples) {
    const result = decodeScoreFile(Buffer.from(sample))
    assert(result.ok, result.errors?.join('\n'))
  }
  assert.deepEqual(errors, [])
  console.log(
    `${scenes.length} scenes × 4 viewports, full-score audio/scheduling/pause/seek/replay, upload motion/reduced motion, dynamic stages, 40-bar navigation/loop/download, settings, dependencies, modal focus, live task recovery, deletion, quota, review, download, import and ${samples.length} score variants passed`
  )
} finally {
  await browser.close()
}
