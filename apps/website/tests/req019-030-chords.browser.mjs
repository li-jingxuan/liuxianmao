import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { nextBrowserDefines } from './next-browser-env.fixture.mjs'

const require = createRequire(import.meta.url)
const viteRequire = createRequire(require.resolve('vitest/package.json'))
const { createServer } = await import(
  pathToFileURL(viteRequire.resolve('vite')).href
)
const { chromium } = await import(
  process.env.LXM_PLAYWRIGHT_MODULE ?? 'playwright'
)
const website = fileURLToPath(new URL('..', import.meta.url))
const artifacts = path.resolve(
  process.env.LXM_CHORD_ARTIFACTS ??
    path.resolve(website, '../../output/playwright/req017-030')
)
const server = await createServer({
  root: website,
  configFile: false,
  cacheDir: path.resolve(website, 'node_modules/.vite/req019-030-chords'),
  resolve: { dedupe: ['react', 'react-dom'] },
  esbuild: { jsx: 'automatic' },
  optimizeDeps: {
    entries: ['tests/req019-030-chords.browser.tsx'],
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react/jsx-runtime',
      'next/link'
    ]
  },
  define: nextBrowserDefines,
  server: {
    host: '127.0.0.1',
    port: 0,
    hmr: false,
    watch: null,
    fs: { allow: [path.resolve(website, '../..')] }
  },
  plugins: [
    {
      name: 'req019-030-chords',
      configureServer(dev) {
        dev.middlewares.use(async (request, response, next) => {
          if (request.url !== '/__chords__') return next()
          response.setHeader('Content-Type', 'text/html')
          response.end(
            await dev.transformIndexHtml(
              request.url,
              '<!doctype html><div id="root"></div><script type="module" src="/tests/req019-030-chords.browser.tsx"></script>'
            )
          )
        })
      }
    }
  ]
})
let browser
const errors = []
const checks = []
try {
  await mkdir(artifacts, { recursive: true })
  await server.listen()
  browser = await chromium.launch({
    headless: true,
    channel: process.env.LXM_BROWSER_CHANNEL ?? 'chrome'
  })
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 }
  })
  page.setDefaultTimeout(15000)
  page.on('pageerror', (error) => errors.push(error.message))
  const button = (root, name) =>
    root.getByRole('button', {
      name: /^\p{Script=Han}{2}$/u.test(name)
        ? new RegExp(`^${[...name].join('\\s*')}$`)
        : name,
      exact: true
    })
  const snapshot = () =>
    page.evaluate(() => {
      const state = window.coexistStore.getState()
      return { document: state.document, history: state.historyDepth }
    })
  const sidebar = page.getByRole('complementary', { name: '编辑器属性' })
  const svg = page.getByRole('application', { name: '六线谱编辑器' })
  const popover = page.locator('[id$=chord-edit-popover]')
  const library = page.getByRole('dialog', { name: /^和弦库/ })
  const selectLibraryCategory = async (name) => {
    const radio = library.getByRole('radio', { name, exact: true })
    // Segmented keeps its native radio visually hidden; click its visible label.
    await radio.locator('..').click()
    assert.equal(await radio.isChecked(), true)
  }
  const custom = page.getByRole('dialog', { name: /^自定义指法/ })
  await page.goto(
    `http://127.0.0.1:${server.httpServer.address().port}/__chords__`,
    { waitUntil: 'commit' }
  )
  await sidebar.waitFor({ timeout: 90000 })
  await page.evaluate(() => {
    const store = window.coexistStore.getState()
    const document = structuredClone(store.document)
    document.score.keySignature = 'C'
    document.score.meta['lxm:tonality'] = {
      version: 1,
      tonic: 'C',
      mode: 'major'
    }
    const result = store.replaceDocument(document)
    if (!result.ok) throw new Error(result.errors.join('；'))
  })
  const chord = await page.evaluate(() =>
    window.coexistStore
      .getState()
      .document.score.tracks[0].measures.flatMap((m) => m.chordSymbols)
      .find((c) => c.chord.diagram)
  )
  await svg.getByText(chord.chord.name, { exact: true }).first().click()
  const quickName = page.locator('[data-chord-popover-name]')
  const sideName = sidebar.getByRole('textbox', {
    name: '和弦名称',
    exact: true
  })
  await quickName.waitFor()
  const quickCards = popover
    .getByRole('group', { name: '本调常用和弦' })
    .getByRole('button')
  await quickCards.nth(7).waitFor()
  const baseline = await snapshot()
  assert.equal(await sidebar.getByRole('radio').count(), 2)
  assert.equal(
    await sidebar
      .getByLabel('本调常用和弦', { exact: true })
      .getByRole('button')
      .count(),
    8
  )
  assert.equal(
    await sidebar
      .getByRole('button', { name: '设置调性', exact: true })
      .count(),
    0
  )
  await button(popover, '应用').waitFor()
  await sidebar
    .getByLabel('本调常用和弦', { exact: true })
    .getByRole('button')
    .filter({ has: page.getByText('Am', { exact: true }) })
    .click()
  assert.equal(await quickName.inputValue(), 'Am')
  assert.equal(await sideName.inputValue(), 'Am')
  assert.deepEqual(await snapshot(), baseline)
  checks.push('快捷和弦共享草稿且不隐式应用')
  await page.screenshot({
    path: path.join(artifacts, 'chords-editor-1440.png'),
    animations: 'disabled'
  })
  const cardBoxes = await quickCards.evaluateAll((nodes) =>
    nodes.map((n) => {
      const r = n.getBoundingClientRect()
      return { x: r.x, y: r.y }
    })
  )
  assert.equal(new Set(cardBoxes.map((box) => Math.round(box.y))).size, 2)
  assert.equal(new Set(cardBoxes.map((box) => Math.round(box.x))).size, 4)
  checks.push('气泡常用和弦图卡为4列2行')
  await button(popover, '和弦库').click()
  await library.waitFor()
  assert.deepEqual(
    await library
      .getByRole('radio')
      .evaluateAll((nodes) =>
        nodes.map((node) => node.closest('label').textContent)
      ),
    ['全部和弦', '我的指法']
  )
  const list = library.getByTestId('chord-library-scroll')
  const detail = library.getByTestId('chord-library-detail')
  await library
    .getByLabel('和弦候选', { exact: true })
    .getByRole('button')
    .filter({ has: page.getByText('C', { exact: true }) })
    .click()
  await list.evaluate((node) => {
    node.scrollTop = 0
  })
  await page.mouse.move(0, 0)
  await page.screenshot({
    path: path.join(artifacts, 'chords-library-all-1440.png'),
    animations: 'disabled'
  })
  await library
    .getByLabel('和弦候选', { exact: true })
    .getByRole('button')
    .filter({ has: page.getByText('G7', { exact: true }) })
    .click()
  const detailBefore = await detail.boundingBox()
  const sections = list.locator('section')
  assert.deepEqual(await sections.locator('h4').allTextContents(), [
    'C 大调 · 自然三和弦',
    '七和弦',
    '其他和弦'
  ])
  assert.deepEqual(
    await Promise.all(
      [0, 1, 2].map((index) => sections.nth(index).getByRole('button').count())
    ),
    [7, 7, 178]
  )
  await library.getByRole('combobox', { name: '筛选根音', exact: true }).click()
  await page
    .locator('.ant-select-dropdown:visible')
    .getByText('D', { exact: true })
    .click()
  assert.deepEqual(await sections.locator('h4').allTextContents(), [
    '全部和弦搜索结果'
  ])
  assert.equal(await list.getByRole('button').count(), 16)
  await library
    .getByRole('combobox', { name: '筛选和弦类型', exact: true })
    .click()
  await page
    .locator('.ant-select-dropdown:visible')
    .getByText('属七和弦', { exact: true })
    .click()
  assert.equal(await list.getByRole('button').count(), 1)
  assert.equal(await list.getByText('D7', { exact: true }).count(), 1)
  await library
    .locator('.ant-select')
    .filter({
      has: page.getByRole('combobox', { name: '筛选根音', exact: true })
    })
    .locator('.ant-select-clear')
    .click()
  assert.equal(await sections.count(), 1)
  assert.equal(await list.getByRole('button').count(), 12)
  await library.locator('.ant-select-clear').click()
  const librarySearch = library.getByRole('textbox', {
    name: '库内搜索全部和弦',
    exact: true
  })
  await librarySearch.fill('F#m7')
  assert.deepEqual(await sections.locator('h4').allTextContents(), [
    '全部和弦搜索结果'
  ])
  assert.equal(await list.getByRole('button').count(), 1)
  assert.equal(await list.getByText('F#m7', { exact: true }).count(), 1)
  assert.equal(
    await detail.getByRole('heading', { name: 'G7', exact: true }).count(),
    1
  )
  await librarySearch.fill('')
  assert.equal(await sections.count(), 3)
  checks.push(
    '自然三和弦7/七和弦7/其他178，根音或类型筛选与名称搜索平铺，清空恢复分类且暂存详情保持'
  )
  await list.evaluate((node) => {
    node.scrollTop = 900
  })
  assert.deepEqual(await detail.boundingBox(), detailBefore)
  assert.ok(await list.evaluate((node) => node.scrollTop > 0))
  await page.screenshot({
    path: path.join(artifacts, 'chords-library-scroll-1440.png'),
    animations: 'disabled'
  })
  await library.getByLabel('临时浏览大小调', { exact: true }).click()
  await page
    .locator('.ant-select-dropdown:visible')
    .getByText('小调', { exact: true })
    .click()
  await library
    .getByRole('heading', { name: 'C 小调 · 自然三和弦', exact: true })
    .waitFor()
  assert.equal(await list.getByRole('button').count(), 192)
  assert.deepEqual(await sections.locator('h4').allTextContents(), [
    'C 小调 · 自然三和弦',
    '七和弦',
    '和声小调补充',
    '其他和弦'
  ])
  assert.deepEqual(
    await Promise.all(
      [0, 1, 2, 3].map((index) =>
        sections.nth(index).getByRole('button').count()
      )
    ),
    [7, 7, 4, 174]
  )
  assert.equal(
    await library
      .getByRole('button', { name: '设置曲谱调性', exact: true })
      .count(),
    0
  )
  await page
    .locator('.ant-select-dropdown:visible')
    .waitFor({ state: 'hidden' })
  assert.deepEqual(await snapshot(), baseline)
  await page.screenshot({
    path: path.join(artifacts, 'chords-library-1440.png'),
    animations: 'disabled'
  })
  checks.push(
    '库仅两项单选分类、小调7/7/4/剩余分类、浏览不改曲谱、左滚动右固定'
  )
  await button(library, '跟随曲谱').click()
  await library
    .getByRole('heading', { name: 'C 大调 · 自然三和弦', exact: true })
    .waitFor()
  assert.deepEqual(await snapshot(), baseline)
  await selectLibraryCategory('我的指法')
  await library
    .getByText('还没有保存的指法。可在“自定义指法”中另存。', { exact: true })
    .waitFor()
  await page.screenshot({
    path: path.join(artifacts, 'chords-library-mine-1440.png'),
    animations: 'disabled'
  })
  await selectLibraryCategory('全部和弦')
  await button(library, '选用此指法').click()
  await library.waitFor({ state: 'hidden' })
  assert.equal(await quickName.inputValue(), 'G7')
  assert.deepEqual(await snapshot(), baseline)
  await button(popover, '应用').click()
  assert.notDeepEqual(await snapshot(), baseline)
  checks.push('库选用只回填，名称旁应用才写谱面')
  const applied = await snapshot()
  await button(popover, '编辑指法').click()
  await custom.waitFor()
  await custom
    .getByRole('textbox', { name: '自定义和弦名称', exact: true })
    .fill('我的G7')
  await button(custom, '另存为我的指法').click()
  await custom.getByText(/已保存到我的指法/).waitFor()
  await button(custom, '取消').click()
  const discard = page.getByRole('dialog', {
    name: '放弃本次修改？',
    exact: true
  })
  await discard.waitFor()
  await button(discard, '放弃修改').click()
  await custom.waitFor({ state: 'hidden' })
  assert.equal(await quickName.inputValue(), 'G7')
  assert.deepEqual(await snapshot(), applied)
  await button(sidebar, '和弦库').click()
  await library.waitFor()
  await selectLibraryCategory('我的指法')
  await library
    .getByRole('button')
    .filter({ has: page.getByText('我的G7', { exact: true }) })
    .click()
  await page.screenshot({
    path: path.join(artifacts, 'chords-library-mine-saved-1440.png'),
    animations: 'disabled'
  })
  await button(library, '选用此指法').click()
  await library.waitFor({ state: 'hidden' })
  assert.equal(await quickName.inputValue(), '我的G7')
  assert.deepEqual(await snapshot(), applied)
  checks.push('我的指法读取真实浏览器收藏且选用只回填')
  await button(popover, '编辑指法').click()
  await custom.waitFor()
  await custom
    .getByRole('textbox', { name: '自定义和弦名称', exact: true })
    .fill('完成G7')
  await button(custom, '完成编辑').click()
  await custom.waitFor({ state: 'hidden' })
  assert.equal(await quickName.inputValue(), '完成G7')
  assert.equal(await sideName.inputValue(), '完成G7')
  assert.deepEqual(await snapshot(), applied)
  checks.push('自定义完成只回填共享草稿且不写谱面')
  await sidebar.getByRole('radio', { name: '仅名称', exact: true }).check()
  assert.deepEqual(await snapshot(), applied)
  assert.equal(
    await sidebar
      .getByRole('radio', { name: '仅名称', exact: true })
      .isChecked(),
    true
  )
  assert.equal(await quickName.inputValue(), '完成G7')
  await button(sidebar, '应用').click()
  checks.push(
    '自定义取消确认放弃后保持父草稿；全局显示即时生效且不写文档，名称等待应用'
  )
  const beforeDelete = await snapshot()
  await button(sidebar, '删除').click()
  assert.equal(await sideName.inputValue(), '')
  assert.equal(await quickName.inputValue(), '')
  const removed = await page.evaluate(() => {
    const state = window.coexistStore.getState(),
      target = state.selection.focus
    return state.document.score.tracks
      .find((t) => t.id === target.trackId)
      .measures.find((m) => m.id === target.measureId)
      .chordSymbols.some((c) => c.beatId === target.beatId)
  })
  assert.equal(removed, false)
  await page.screenshot({
    path: path.join(artifacts, 'chords-deleted-1440.png'),
    animations: 'disabled'
  })
  checks.push('名称标签删除立即生效并清空共享输入')
  await button(
    page.getByRole('toolbar', { name: '节奏、小节与历史工具' }),
    '撤销'
  ).click()
  assert.deepEqual((await snapshot()).document, beforeDelete.document)
  checks.push('立即删除支持正式历史撤销')
  await page.setViewportSize({ width: 1400, height: 720 })
  await button(sidebar, '和弦库').click()
  await library.waitFor()
  await library
    .getByLabel('和弦候选', { exact: true })
    .getByRole('button')
    .filter({ has: page.getByText('C', { exact: true }) })
    .click()
  await page.screenshot({
    path: path.join(artifacts, 'chords-library-1400x720.png'),
    animations: 'disabled'
  })
  const confirmBox = await button(library, '选用此指法').boundingBox()
  assert.ok(
    confirmBox && confirmBox.y >= 0 && confirmBox.y + confirmBox.height <= 720
  )
  await button(library, '选用此指法').click({ trial: true })
  await button(library, '取消').click()
  checks.push('1400×720库详情及确认操作可达')
  assert.deepEqual(errors, [])
  await writeFile(
    path.join(artifacts, 'chords-result.json'),
    JSON.stringify({ checks, errors }, null, 2)
  )
  console.log(JSON.stringify({ checks, errors, artifacts }, null, 2))
} finally {
  if (browser) await browser.close()
  await server.close()
}
