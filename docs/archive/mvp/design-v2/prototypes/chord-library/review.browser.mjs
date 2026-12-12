// LXM_PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs LXM_CHROMIUM_EXECUTABLE=/path/to/chrome node docs/archive/mvp/design-v2/prototypes/chord-library/review.browser.mjs
// Reviews standalone design prototypes only; does not load or change the product.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
const { chromium } = await import(
  process.env.LXM_PLAYWRIGHT_MODULE || 'playwright'
)
const base =
  process.env.LXM_DESIGN_REVIEW_URL ||
  'http://127.0.0.1:4178/docs/archive/mvp/design-v2/prototypes/chord-library/'
const browser = await chromium.launch({
  headless: true,
  ...(process.env.LXM_CHROMIUM_EXECUTABLE
    ? { executablePath: process.env.LXM_CHROMIUM_EXECUTABLE }
    : {})
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = [],
  checks = []
page.on('pageerror', (e) => errors.push(e.message))
const check = (label, value) => {
  assert.ok(value, label)
  checks.push(label)
}
const text = (selector) => page.locator(selector).innerText()
const state = () =>
  page.evaluate(() => ({
    draft: structuredClone(draft),
    applied: structuredClone(applied),
    score: structuredClone(scoreState)
  }))
const more = () => page.locator('[data-scene="more"]').click()
const custom = () => page.locator('[data-scene="custom"]').click()
try {
  await page.goto(new URL('prototype.html', base).href)
  const savedBeforeOverride = JSON.stringify(await state())
  await page.selectOption('#global-display-fixture', 'hide')
  check(
    '全局隐藏说明保图且不改草稿/快照',
    (await text('#display-hint')).includes('全局已隐藏') &&
      JSON.stringify(await state()) === savedBeforeOverride
  )
  check(
    '全局隐藏仍保留编辑预览',
    await page.locator('.side [data-diagram] svg').isVisible()
  )
  await page.selectOption('#display-mode', 'name')
  await page.selectOption('#global-display-fixture', 'show')
  check(
    '全局开启说明覆盖保存的仅名称',
    (await text('#display-hint')).includes('保存为仅名称') &&
      (await state()).draft.display === 'name'
  )
  await page.selectOption('#global-display-fixture', 'inherit')
  check(
    '未指定全局偏好沿用和弦保存方式',
    (await text('#display-hint')).includes('谱面当前仅显示名称')
  )
  await page.selectOption('#display-mode', 'both')
  await more()
  check(
    '默认推荐为 C 大调，D7 不混入调内列表',
    (await text('#more-key-title')).includes('C 大调') &&
      !(await text('#more-results')).split('\n').includes('D7')
  )
  await page.locator('#more-search').fill('CM7')
  check(
    'CM7 命中 Cmaj7，不混入 Cm7',
    (await text('#more-results')).trim() === 'Cmaj7'
  )
  await page.locator('#more-search').fill('Cm7')
  check('Cm7 保留小调含义', (await text('#more-results')).trim() === 'Cm7')
  await page.locator('#more-search').fill('Db')
  check(
    'Db 等音搜索保留降号拼写',
    (await text('#more-results')).includes('Dbm7')
  )
  await page.selectOption('#score-fixture', 'Am')
  await page.locator('#more-search').fill('')
  check(
    'A 小调 6 记法与和声补充',
    (await text('#more-key-subtitle')).includes('1=C · 6=A') &&
      (await text('#more-harmonic')).includes('E7')
  )
  for (const [fixture, title] of [
    ['legacy', '大小调未确认'],
    ['unset', '未设置'],
    ['invalid', '无效'],
    ['unsupported', '暂不支持'],
    ['conflict', '冲突'],
    ['Am1', 'A 小调']
  ]) {
    await page.selectOption('#score-fixture', fixture)
    check(
      '调性状态 ' + fixture,
      (await text('#more-key-title')).includes(title)
    )
    if (fixture !== 'Am1')
      check(
        '异常状态暂停推荐 ' + fixture,
        !(await text('#more-results')).includes('Gmaj7')
      )
  }
  await page.selectOption('#score-fixture', 'legacy')
  await page.locator('[data-scene="library"]').click()
  await page.locator('#library-search').fill('E7')
  check(
    '未确认调性仍可在库中搜索全库',
    (await text('#library-cards')).includes('E7') &&
      (await text('#results-title')).includes('全部和弦搜索结果')
  )
  await page.locator('[data-lib-tab="all"]').click()
  await page.locator('#library-search').fill('')
  await page.selectOption('#all-root', '1')
  await page.selectOption('#quality-filter', 'm7')
  check(
    '全部库根音和性质共同过滤',
    (await text('#library-cards')).includes('C#m7') &&
      (await page.locator('#library-cards button').count()) === 1
  )
  await page.locator('[data-close="library"].close').click()
  await more()
  await page.selectOption('#score-fixture', 'C')
  const before = await state()
  await page.locator('#dropdown [data-score-settings]').click()
  await page.locator('#clear-tonality').click()
  check(
    '清除调性先进入设置草稿',
    JSON.stringify((await state()).score) === JSON.stringify(before.score)
  )
  await page.locator('#score-overlay [data-close="score"].close').click()
  check(
    '取消清除保留已提交调性',
    JSON.stringify((await state()).score) === JSON.stringify(before.score)
  )
  await page.locator('#score-context-button').click()
  await page.locator('#clear-tonality').click()
  await page.locator('#apply-score-key').click()
  check(
    '应用清除才删除调性，保留 1=C',
    (await state()).score.tonality === null &&
      (await state()).score.notation === 'C'
  )
  await page.locator('#undo-score-key').click()
  check('一次撤销恢复调性关系', (await state()).score.tonality.mode === 'major')
  await page.locator('#score-context-button').click()
  await page.selectOption('#score-tonic', 'Db')
  await page.selectOption('#score-mode', 'minor')
  check(
    'Db 小调的数字 1 映射现有枚举',
    (await text('#score-settings-notation')).includes('1=E · 6=Db')
  )
  await page.locator('#score-overlay [data-close="score"].close').click()
  await page.selectOption('#display-mode', 'name')
  await more()
  await page.locator('#more-search').fill('Bm')
  await page.locator('#more-results button').filter({ hasText: /^Bm$/ }).click()
  check(
    '直接选用保留仅名称显示并说明保图',
    (await state()).draft.display === 'name' &&
      (await page.locator('#display-hint').isVisible())
  )
  check(
    '两处更多固定字面',
    (await page.locator('[data-more]').allTextContents()).every((t) =>
      t.includes('更多')
    )
  )
  await page.locator('[data-scene="library"]').click()
  await page.selectOption('#key-root', 'G')
  check(
    '临时浏览与曲谱来源分离',
    (await text('#library-key-context')).includes('曲谱仍为 C 大调')
  )
  await page.locator('[data-close="library"].close').click()
  await page.locator('[data-scene="library"]').click()
  check(
    '重开恢复跟随曲谱',
    (await text('#library-score-key')) === '曲谱 C 大调'
  )
  await page.locator('#library-search').fill('C')
  await page
    .locator('#library-cards button')
    .filter({ has: page.getByText('C', { exact: true }) })
    .click()
  await page
    .locator('#library-detail button')
    .filter({ hasText: '基于此指法自定义' })
    .click()
  await page.locator('#custom-overlay [data-close="custom"].close').click()
  check('库转自定义取消不回填父草稿', (await state()).draft.name === 'Bm')
  await custom()
  await page.locator('#custom-name').fill('My chord')
  await page.locator('#custom-name').blur()
  await page.locator('#undo-fingering').click()
  check(
    '名称进入局部撤销',
    (await page.locator('#custom-name').inputValue()) === 'Bm'
  )
  await page.locator('#redo-fingering').click()
  check(
    '局部重做恢复名称',
    (await page.locator('#custom-name').inputValue()) === 'My chord'
  )
  await page.locator('#custom-name').fill('X'.repeat(33))
  check('长名称禁用完成', await page.locator('#custom-confirm').isDisabled())
  check(
    '非法输入保留有效预览',
    (await text('#last-valid-preview')).includes('显示上次有效指法') &&
      (await page.locator('#last-valid-preview svg').isVisible())
  )
  await page.locator('#custom-name').fill('Same')
  await page.locator('#save-mine').click()
  const first = await page.evaluate(() => structuredClone(edit.frets))
  await page.locator('[data-tool="note"]').click()
  await page.locator('[aria-label="第 6 弦，第 1 品"]').click()
  await page.locator('#save-mine').click()
  check(
    '同名收藏有不同指法',
    JSON.stringify(first) !==
      JSON.stringify(await page.evaluate(() => edit.frets))
  )
  await page.locator('#custom-overlay [data-close="custom"].close').click()
  await page.locator('[data-scene="library"]').click()
  await page.locator('[data-lib-tab="mine"]').click()
  await page.locator('#library-cards button').nth(1).click()
  check(
    '同名第二份收藏按 id 选用',
    await page.evaluate(
      () =>
        libMine.prototypeId === mine[1].prototypeId &&
        JSON.stringify(libMine.frets) === JSON.stringify(mine[1].frets)
    )
  )
  check(
    '同品重叠横按被拒绝',
    await page.evaluate(
      () =>
        !!validateEdit({
          name: 'X',
          start: 1,
          frets: Array(6).fill(3),
          fingers: Array(6).fill(null),
          barres: [
            { fret: 1, from: 0, to: 3, finger: 1 },
            { fret: 1, from: 2, to: 5, finger: 2 }
          ]
        })
    )
  )
  await page.locator('[data-close="library"].close').click()
  await page.selectOption('#target-fixture', 'existing')
  await page.locator('.quick-popup .chord-name').fill('')
  check(
    '已有和弦空名进入待删除，不清草稿原图',
    (await page.locator('.quick-popup [data-apply]').isEnabled()) &&
      (await state()).draft.frets[0] === 3 &&
      (await state()).applied.name === 'G'
  )
  await page.locator('[data-revert]').click()
  check('待删除可恢复完整和弦', (await state()).draft.name === 'G')
  await page.locator('.quick-popup .chord-name').fill('')
  await page.locator('.quick-popup .chord-name').press('Enter')
  check(
    '空名 Enter 删除完整和弦并保留目标',
    await page.evaluate(
      () =>
        !chordExists &&
        targetFixture === 'existing' &&
        draft.hasDiagram === false
    )
  )
  check(
    '删除后禁用重复删除和空白新增',
    (await page.locator('#delete-chord').isDisabled()) &&
      (await page.locator('.quick-popup [data-apply]').isDisabled())
  )
  await page.selectOption('#target-fixture', 'new')
  check(
    '无和弦的新增空名无提交',
    await page.locator('.quick-popup [data-apply]').isDisabled()
  )
  await page.selectOption('#global-display-fixture', 'show')
  check(
    '全局开启但缺图明确说明仅名称',
    (await text('#display-hint')).includes('当前无指法图')
  )
  await page.selectOption('#global-display-fixture', 'inherit')
  await page.locator('.quick-popup .chord-name').fill('G')
  await page.locator('.quick-popup .chord-name').press('Enter')
  check(
    '新增名称 Enter 应用，仅名称可无图',
    (await state()).applied.name === 'G' &&
      (await state()).applied.hasDiagram === false
  )
  await page.locator('.quick-popup .chord-name').fill('G7')
  await page.locator('#panel-toggle').click()
  await page.locator('#panel-toggle').click()
  check(
    '纯图标收起再开保留同一父草稿',
    (await state()).draft.name === 'G7' &&
      (await page.locator('#panel-toggle').getAttribute('aria-expanded')) ===
        'true'
  )
  await page.locator('#delete-chord').click()
  check(
    '工具栏删除不绕过未应用父草稿',
    (await state()).applied.name === 'G' && (await state()).draft.name === 'G7'
  )
  await page.selectOption('#target-fixture', 'existing')
  await page.locator('#delete-chord').click()
  check(
    '工具栏删除已有和弦',
    await page.evaluate(() => !chordExists && draft.hasDiagram === false)
  )
  await page.selectOption('#target-fixture', 'continuation')
  await more()
  await page.locator('#more-search').fill('C')
  await page.locator('#more-results button').filter({ hasText: /^C$/ }).click()
  check(
    'TAB 续音拍允许形成和弦草稿',
    (await state()).draft.name === 'C' &&
      (await text('#target-context')).includes('续音标记')
  )
  await custom()
  await page.locator('#custom-name').fill('Cnew')
  await page.locator('#custom-name').press('Enter')
  check(
    'custom Enter 只回填父草稿，不直接应用',
    (await state()).draft.name === 'Cnew' &&
      (await state()).applied.name === 'G' &&
      !(await page.locator('#custom-overlay').isVisible())
  )
  for (const target of ['numbered', 'blank']) {
    await page.selectOption('#target-fixture', target)
    check(
      '失去 TAB 目标后禁用入口 ' + target,
      (await page.locator('#chord-tool').isDisabled()) &&
        (await page.locator('#delete-chord').isDisabled()) &&
        !(await page.locator('.quick-popup').isVisible())
    )
  }
  await page.selectOption('#target-fixture', 'existing')
  await custom()
  const semanticBefore = await page.evaluate(() => JSON.stringify(edit))
  check(
    '可读编辑图和谱面缩小图分别展示',
    (await page.locator('#last-valid-preview svg').isVisible()) &&
      (await page.locator('#score-size-preview svg').isVisible())
  )
  check(
    '展示谱面缩小示意不修改图语义',
    (await page.evaluate(() => JSON.stringify(edit))) === semanticBefore
  )
  await page.goto(new URL('failure-states.html', base).href)
  await page.selectOption('#resource-fixture', 'error')
  check(
    '首载失败仅禁用系统选择，个人编辑可用',
    (await page.locator('#quick-c').isDisabled()) &&
      (await page.locator('#custom').isEnabled()) &&
      (await page.locator('#favorite').isEnabled())
  )
  await page.locator('#retry').click()
  check('加载中禁止重复重试', await page.locator('#retry').isDisabled())
  await page.locator('#finish-load').click()
  check('首载重试成功恢复可用', await page.locator('#quick-c').isEnabled())
  await page.selectOption('#resource-fixture', 'stale')
  check(
    '刷新失败保留已有库',
    (await page.locator('#quick-c').isEnabled()) &&
      (await text('#resource-status')).includes('继续使用')
  )
  await page.selectOption('#tuning', 'drop')
  check(
    '非标准调弦禁用系统和不匹配收藏',
    (await page.locator('#quick-c').isDisabled()) &&
      (await page.locator('#favorite').isDisabled())
  )
  await page.locator('#external-score').click()
  await page.locator('#score-draft-title').fill('仅改标题')
  check(
    '外部调性变化后只改标题不解除冲突',
    await page.locator('#save-score').isDisabled()
  )
  await page.locator('#accept-score').click()
  check('显式核对整组后允许提交', await page.locator('#save-score').isEnabled())
  await page.locator('#external-score').click()
  check(
    '再次外部变化再次阻止提交',
    await page.locator('#save-score').isDisabled()
  )
  await page.selectOption('#storage-fixture', 'memory')
  await page.locator('#remove-quick').click()
  await page.locator('#save-config').click()
  check(
    '写入失败保留会话配置但不误报持久化',
    (await text('#session-count')) === '5' &&
      (await text('#disk-count')) === '6' &&
      (await text('#storage-status')).includes('未保存到浏览器')
  )
  await page.selectOption('#storage-fixture', 'conflict')
  check(
    '跨标签冲突阻止静默保存',
    await page.locator('#save-config').isDisabled()
  )
  await page.locator('#keep-local').click()
  check('显式保留本地后保存', (await text('#disk-count')) === '5')
  await page.selectOption('#import-fixture', 'invalid')
  await page.locator('#parse-import').click()
  check('坏图导入整体拒绝', await page.locator('#confirm-import').isDisabled())
  await page.selectOption('#import-fixture', 'valid')
  await page.locator('#parse-import').click()
  await page.locator('#cancel-import').click()
  check('取消导入不写配置', (await text('#session-count')) === '5')
  await page.locator('#parse-import').click()
  await page.locator('#confirm-import').click()
  check(
    '确认导入替换配置',
    (await text('#session-count')) === '4' &&
      (await text('#disk-count')) === '4'
  )
  const screenshots = fileURLToPath(
    new URL('../../screenshots/chord-library/', import.meta.url)
  )
  await mkdir(screenshots, { recursive: true })
  for (const width of [1440, 1400, 768, 390]) {
    await page.setViewportSize({ width, height: 650 })
    await page.goto(new URL('prototype.html', base).href)
    check(
      '桌面工作区保持最小宽度 ' + width,
      await page.evaluate(
        () => document.body.getBoundingClientRect().width >= 1400
      )
    )
    check(
      '不恢复侧栏标题行 ' + width,
      (await page.locator('.side-heading').count()) === 0
    )
    if (width < 1400) {
      check(
        '窄窗口采用外层横向滚动 ' + width,
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth >= 1400 &&
            document.documentElement.scrollWidth > innerWidth
        )
      )
      await page.locator('.side .chord-name').scrollIntoViewIfNeeded()
      await page.locator('.side .chord-name').fill('横滚输入')
      check(
        '横滚后侧栏输入可达 ' + width,
        await page.locator('.side .chord-name').evaluate((e) => {
          const r = e.getBoundingClientRect()
          return r.left < innerWidth && r.right > 0 && e.value === '横滚输入'
        })
      )
    }
    if (width === 1440) {
      await page.setViewportSize({ width, height: 900 })
      await page.locator('.quick-popup .chord-name').fill('')
      await page.screenshot({
        path: screenshots + '11_20261111_已有和弦待删除.png'
      })
      await page.locator('[data-revert]').click()
      await custom()
      await page.screenshot({
        path: screenshots + '12_20261111_编辑与谱图示意.png'
      })
      await page.locator('#custom-overlay [data-close="custom"].close').click()
      await page.setViewportSize({ width, height: 650 })
    }
    await page.locator('.side [data-custom]').click()
    check(
      '低屏指法完成入口可达 ' + width,
      (await page.locator('#custom-confirm').isVisible()) &&
        (await page
          .locator('#custom-confirm')
          .evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight))
    )
    if (width === 390)
      await page.screenshot({
        path: screenshots + '13_20261111_窄窗口弹层.png'
      })
  }
  check('浏览器无脚本异常', errors.length === 0)
  const report = {
    kind: 'prototype-review-only',
    revision: 'v2.3',
    checkedAt: new Date().toISOString(),
    browser: await browser.version(),
    checks,
    errors,
    limitations: [
      'No product integration or real catalog HTTP loading tested',
      'No real IME or manual playability audit',
      'Small score diagram is illustrative; no product geometry tested',
      '1400px desktop minimum replaces historical mobile-workspace checks'
    ]
  }
  await writeFile(
    new URL(
      '../../records/20261111_和弦原型浏览器复核结果.json',
      import.meta.url
    ),
    JSON.stringify(report, null, 2) + '\n'
  )
  console.log(`PASS: ${checks.length} prototype checks; no page errors.`)
} finally {
  await browser.close()
}
