import assert from 'node:assert/strict'

const { chromium } = await import(
  process.env.LXM_PLAYWRIGHT_MODULE ?? 'playwright'
)
const browser = await chromium.launch({
  channel: process.env.LXM_BROWSER_CHANNEL
})
const origin = (process.env.REQ_NEXT_ORIGIN ?? 'http://127.0.0.1:3031').replace(
  /\/$/,
  ''
)
const production = process.env.REQ015_PRODUCTION_DEFAULT === '1'
const viewport = { width: 1440, height: 900 }
const github = 'https://github.com/li-jingxuan/liuxianmao'
const guideRoot = `${github}/blob/e047593f4e0821b2de6b150880911d864d13d38b`
const developerGuides = [
  ['React 接入指南', '/docs/api/react'],
  ['Core 使用指南', '/docs/api/core'],
  ['Skill 使用指南 （在新标签页打开）', `${guideRoot}/skills/README.md`]
]
const deepLinks = [
  '/guitar-advanced',
  '/guitar-advanced/modules/rhythm-and-beat',
  '/guitar-advanced/theory/rhythm-eighth-sixteenth',
  '/guitar-advanced/practice/rhythm-identify-eighth-notes',
  '/guitar-advanced/progress',
  '/guitar-advanced/exam',
  '/guitar-advanced/exam/attempt/previous-attempt',
  '/guitar-advanced/exam/result/previous-attempt',
  '/technique-test'
]

async function checkDialog(page, trigger, name) {
  await trigger.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name })
  await dialog.waitFor()
  assert.equal(await dialog.locator(':focus').count(), 1)
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  assert.equal(
    await trigger.evaluate((node) => document.activeElement === node),
    true
  )
}

// 开发服务仅验证下载链接，实际文件由生产 Nginx 在同域提供。
async function checkInstallerLinks(page) {
  for (const [label, href] of [
    ['下载 macOS 版', '/downloads/1.0.1/liuxianmao-1.0.1-mac-arm64.dmg'],
    ['下载 Windows 版', '/downloads/1.0.1/liuxianmao-1.0.1-win-x64.exe']
  ]) {
    const link = page.getByRole('link', { name: label, exact: true })
    assert.equal(await link.getAttribute('href'), href)
    assert.equal(await link.getAttribute('download'), '')
  }
}

async function imagesDecode(page) {
  assert.deepEqual(
    await page.locator('main img:visible').evaluateAll(async (images) => {
      const broken = []
      for (const image of images) {
        image.loading = 'eager'
        try {
          await image.decode()
        } catch {
          broken.push(image.getAttribute('src'))
        }
      }
      return broken
    }),
    []
  )
}

try {
  if (!production) {
    const learningPage = await browser.newPage({ viewport })
    // 首页临时隐藏进阶入口，开发环境仍应允许直接打开学习总览。
    assert.equal(
      (await learningPage.goto(`${origin}/guitar-advanced`)).status(),
      200
    )
    await learningPage
      .getByRole('heading', { name: '吉他进阶', exact: true })
      .waitFor()

    assert.equal((await learningPage.goto(`${origin}/editor`)).status(), 200)
    const editorMenu = learningPage.getByRole('navigation', {
      name: '编辑器菜单'
    })
    await editorMenu.waitFor()
    assert.equal(
      await editorMenu
        .getByRole('link', { name: '吉他进阶', exact: true })
        .count(),
      0
    )
    await learningPage.close()
    console.log(
      'REQ-015 direct learning route passed · editor placement checked'
    )
  }

  const page = await browser.newPage({ viewport })
  page.setDefaultTimeout(20000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })

  assert.equal((await page.goto(origin)).status(), 200)
  const homeNav = page.getByRole('navigation', { name: '主导航' })
  assert.equal(
    await homeNav
      .getByRole('link', { name: '首页', exact: true })
      .getAttribute('aria-current'),
    'page'
  )
  assert.equal(
    await homeNav.getByRole('link', { name: '使用文档' }).getAttribute('href'),
    '/docs'
  )
  // 登录入口与公开的文档、下载入口共存。只验证访客打开和关闭弹窗，不发验证码。
  await checkDialog(
    page,
    homeNav.getByRole('button', { name: '登录 / 注册' }),
    '登录六线猫'
  )
  assert.equal(
    await page.getByRole('link', { name: '吉他进阶', exact: true }).count(),
    0
  )
  assert.equal(
    await page.getByRole('heading', { level: 1 }).innerText(),
    '六线猫\n给灵感上弦'
  )
  assert.equal(
    await page.getByText('免费开源的吉他曲谱编辑器', { exact: true }).count(),
    1
  )
  assert.equal(await page.getByText('六线猫编辑器', { exact: true }).count(), 1)
  // 样谱与编辑器入口的发布状态独立，两个环境都展示《理想》。
  await page.getByRole('img', { name: /^六线猫编辑器中的《理想》/ }).waitFor()
  const heroRegion = page.locator('[data-cue-active]')
  await heroRegion
    .getByText('专注于吉他曲谱创作，简洁直观，快速上手。')
    .waitFor()
  const startRegion = page.getByRole('region', { name: '把想弹的，写成谱。' })
  // 两处主入口都要遵循发布配置，搜索结果与页面上的在线能力保持一致。
  const description = await page
    .locator('meta[name="description"]')
    .getAttribute('content')
  assert.equal((await page.title()).includes('在线'), !production)
  assert.equal(description.includes('在线'), !production)
  assert.equal(
    JSON.parse(
      await page.locator('script[type="application/ld+json"]').textContent()
    ).description,
    description
  )
  for (const region of [heroRegion, startRegion]) {
    assert.equal(
      await region
        .getByRole('link', { name: '下载桌面版' })
        .getAttribute('href'),
      '/download'
    )
    if (!production)
      assert.equal(
        await region
          .getByRole('link', { name: '在线体验' })
          .getAttribute('href'),
        '/editor'
      )
  }
  await imagesDecode(page)
  const home = await page.evaluate(() => {
    const hero = document.querySelector('[data-cue-active]')
    const window = hero.querySelector('figure')
    const footer = document.querySelector('footer')
    const source = document.querySelector('[aria-labelledby="source-heading"]')
    return [
      hero.parentElement.parentElement.scrollWidth,
      Math.round(window.getBoundingClientRect().width),
      footer.getBoundingClientRect().height,
      source.getBoundingClientRect().height
    ]
  })
  assert.equal(home[0], 1440)
  assert.equal(home[2], 42)
  assert.equal(home[3], 42)
  // 对实际 CSS 入场时间轴取首尾样本，以免动画中途请求或解码速度使几何量测漂移。
  const entrance = await page
    .locator('[data-cue-active] figure')
    .evaluate((element) => {
      const name = getComputedStyle(element).animationName
      const cssDuration = getComputedStyle(element).animationDuration
      const rules = Array.from(document.styleSheets).flatMap((sheet) =>
        Array.from(sheet.cssRules)
      )
      const keyframes = rules.find(
        (rule) => rule instanceof CSSKeyframesRule && rule.name === name
      )
      return {
        cssDuration,
        start: keyframes?.cssRules[0].style.transform,
        end: keyframes?.cssRules[1].style.transform
      }
    })
  assert.deepEqual(entrance, {
    cssDuration: '1.32s',
    start: 'translateY(72px) rotate(-2deg)',
    end: 'rotate(-2deg)'
  })
  const cue = page.locator('[data-measure-cue]')
  await page.waitForFunction(
    () =>
      document.querySelector('[data-measure-cue]').getAnimations()[0]
        ?.playState === 'running'
  )
  assert.deepEqual(
    await cue.evaluate((element) => [
      getComputedStyle(element).animationDuration,
      getComputedStyle(element).animationDelay
    ]),
    ['4s', '1.04s']
  )
  assert.equal(await page.locator('[data-cue-active] figure button').count(), 0)
  const site = page.locator('main').locator('..')
  await site.evaluate((element) => {
    element.scrollTop = element.scrollHeight
  })
  await page.waitForFunction(
    () =>
      document.querySelector('[data-measure-cue]').getAnimations()[0]
        ?.playState === 'paused'
  )
  await site.evaluate((element) => {
    element.scrollTop = 0
  })
  await page.waitForFunction(
    () =>
      document.querySelector('[data-measure-cue]').getAnimations()[0]
        ?.playState === 'running'
  )

  const homeGitHub = page.getByRole('link', { name: '在 GitHub 上查看' })
  assert.equal(await homeGitHub.getAttribute('href'), github)
  assert.equal(await homeGitHub.getAttribute('target'), '_blank')
  const developers = page.getByRole('region', {
    name: '将六线猫集成到你的应用中'
  })
  assert.equal(await developers.getAttribute('id'), 'developers')
  const articles = await developers.getByRole('article').all()
  assert.equal(articles.length, 3)
  const [react, core, skill] = await Promise.all(
    articles.map((article) => article.boundingBox())
  )
  // 1440px 下两种 npm 包等宽并排，Skill 与两栏的外边缘对齐并排在下方。
  assert.equal(react.width, 620)
  assert.equal(core.width, react.width)
  assert.equal(core.y, react.y)
  assert.equal(core.x, react.x + react.width)
  assert.equal(skill.x, react.x)
  assert.equal(skill.width, react.width + core.width)
  assert.ok(skill.y > react.y + react.height)

  // 由上方仓库入口开始按 Tab，验证站内指南与 Skill 外链的焦点和导航行为。
  await page
    .context()
    .route(`${guideRoot}/**`, (route) => route.fulfill({ body: 'README' }))
  await homeGitHub.focus()
  for (const [label, href] of developerGuides) {
    const link = developers.getByRole('link', { name: label, exact: true })
    const isExternal = href.startsWith('https://')
    assert.equal(await link.getAttribute('href'), href)
    assert.equal(
      await link.getAttribute('target'),
      isExternal ? '_blank' : null
    )
    assert.deepEqual(
      await link.evaluate((element) => [
        getComputedStyle(element).color,
        element.getBoundingClientRect().height
      ]),
      ['rgb(36, 78, 219)', 44]
    )
    await page.keyboard.press('Tab')
    assert.equal(
      await link.evaluate(
        (element) =>
          element.matches(':focus-visible') &&
          getComputedStyle(element).outlineWidth === '3px'
      ),
      true
    )
    if (isExternal) {
      const [guidePage] = await Promise.all([
        page.waitForEvent('popup'),
        page.keyboard.press('Enter')
      ])
      await guidePage.waitForURL(href)
      await guidePage.close()
    } else {
      await Promise.all([
        page.waitForURL(`${origin}${href}`),
        page.keyboard.press('Enter')
      ])
      await page.goBack()
      await link.focus()
    }
  }
  const footer = page.getByRole('contentinfo')
  const icp = footer.getByRole('link', {
    name: '湘ICP备2026058082号-1',
    exact: true
  })
  assert.equal(
    await footer.innerText(),
    '六线猫 · 吉他曲谱编辑器\n·\n湘ICP备2026058082号-1'
  )
  assert.deepEqual(
    await footer
      .locator('span')
      .last()
      .evaluate((node) => [node.textContent, node.getAttribute('aria-hidden')]),
    ['·', 'true']
  )
  assert.equal(await icp.getAttribute('href'), 'https://beian.miit.gov.cn/')
  assert.equal(await icp.getAttribute('target'), '_blank')
  const [footerBox, brandBox, icpBox] = await Promise.all([
    footer.boundingBox(),
    footer.getByText('六线猫 · 吉他曲谱编辑器', { exact: true }).boundingBox(),
    icp.boundingBox()
  ])
  assert.equal(brandBox.y, icpBox.y)
  assert.ok(
    Math.abs(
      (brandBox.x + icpBox.x + icpBox.width) / 2 -
        (footerBox.x + footerBox.width / 2)
    ) < 1
  )
  await page.keyboard.press('Tab')
  assert.equal(
    await icp.evaluate((element) => element.matches(':focus-visible')),
    true
  )
  await page
    .context()
    .route('https://beian.miit.gov.cn/', (route) =>
      route.fulfill({ body: 'ICP备案' })
    )
  const [icpPage] = await Promise.all([
    page.waitForEvent('popup'),
    page.keyboard.press('Enter')
  ])
  await icpPage.waitForURL('https://beian.miit.gov.cn/')
  await icpPage.close()
  if (production) {
    for (const region of [heroRegion, startRegion]) {
      await checkDialog(
        page,
        region.getByRole('button', { name: '在线体验' }),
        '在线体验'
      )
    }
    await checkDialog(
      page,
      page.getByRole('button', { name: '新建曲谱' }),
      '新建曲谱'
    )
  } else {
    const newEntry = page.getByRole('button', { name: '新建曲谱' })
    await newEntry.click()
    const newScore = page.getByRole('dialog', { name: '新建曲谱' })
    await newScore.waitFor()
    await newScore.getByRole('button', { name: /取\s*消/ }).click()
    await newScore.waitFor({ state: 'hidden' })
    assert.equal(page.url(), `${origin}/`)
    await newEntry.click()
    await newScore.getByRole('textbox', { name: '曲名' }).fill('首页新建验收')
    await newScore.getByRole('button', { name: '创建曲谱' }).click()
    await page.waitForURL(`${origin}/editor`)
    await page
      .locator('[data-editor-shell] header')
      .getByText('首页新建验收', { exact: true })
      .waitFor()
    await page.getByRole('link', { name: '六线猫首页' }).click()
    await page
      .getByRole('dialog', { name: '离开前导出曲谱？' })
      .getByRole('button', { name: '不导出并继续' })
      .click()
    await page.waitForURL(`${origin}/`)
  }

  await startRegion.getByRole('link', { name: '下载桌面版' }).focus()
  await page.keyboard.press('Enter')
  await page.waitForURL(`${origin}/download`)
  assert.equal(await page.getByRole('contentinfo').count(), 0)
  assert.equal(
    await page
      .getByRole('navigation', { name: '主导航' })
      .getByRole('link', { name: '下载桌面版' })
      .getAttribute('aria-current'),
    'page'
  )
  assert.equal(
    await page.getByRole('link', { name: '查看源码' }).getAttribute('href'),
    github
  )
  await checkInstallerLinks(page)
  if (production)
    await checkDialog(
      page,
      page.getByRole('button', { name: '在线体验' }),
      '打开 Web 编辑器'
    )
  else
    assert.equal(
      new URL(
        await page.getByRole('link', { name: '在线体验' }).getAttribute('href'),
        origin
      ).href,
      `${origin}/editor`
    )

  const gallery = page.getByRole('region', { name: '编辑器画面' })
  await gallery.getByRole('img', { name: /^《理想》编辑器谱面/ }).waitFor()
  const current = gallery.getByLabel('当前画面')
  await current.waitFor()
  await page.clock.install()
  await page.mouse.move(20, 100)
  await page.reload()
  await current.waitFor()
  assert.equal(await current.innerText(), '1 / 3')
  assert.equal(await gallery.getByRole('button').count(), 2)
  await page.clock.fastForward(7100)
  await page.waitForFunction(
    () =>
      document.querySelector('[aria-label="当前画面"]').textContent === '2 / 3'
  )
  await gallery.hover()
  await page.clock.fastForward(7100)
  assert.equal(await current.innerText(), '2 / 3')
  await page.mouse.move(20, 100)
  const next = gallery.getByRole('button', { name: '下一张' })
  await next.focus()
  await page.clock.fastForward(7100)
  assert.equal(await current.innerText(), '2 / 3')
  await page.keyboard.press('Enter')
  assert.equal(
    await gallery.getByRole('status').textContent(),
    '第 3 张，共 3 张，A4 谱页导出'
  )
  assert.equal(
    await gallery
      .locator('figure:visible img')
      .evaluate((element) => getComputedStyle(element).animationDuration),
    '0.5s'
  )
  await imagesDecode(page)
  await page.keyboard.press('Enter')
  assert.equal(await current.innerText(), '1 / 3')
  await gallery.getByRole('button', { name: '上一张' }).click()
  assert.equal(await current.innerText(), '3 / 3')
  await page.mouse.move(20, 100)
  await page.getByRole('link', { name: '返回首页' }).focus()
  await page.clock.fastForward(7100)
  await page.waitForFunction(
    () =>
      document.querySelector('[aria-label="当前画面"]').textContent === '1 / 3'
  )
  await page.keyboard.press('Enter')
  await page.waitForURL((url) => url.href.replace(/\/$/, '') === origin)
  assert.deepEqual(errors, [])

  const reduced = await browser.newPage({ viewport, reducedMotion: 'reduce' })
  await reduced.goto(origin)
  assert.equal(
    await reduced
      .locator('[data-cue-active]')
      .evaluate((element) => element.getAnimations({ subtree: true }).length),
    0
  )
  await reduced
    .locator('[data-cue-active]')
    .getByRole('link', { name: '下载桌面版' })
    .click()
  await reduced.clock.install()
  const reducedGallery = reduced.getByRole('region', { name: '编辑器画面' })
  await reducedGallery.getByRole('button', { name: '下一张' }).waitFor()
  await reduced.clock.fastForward(7100)
  assert.equal(await reducedGallery.getByLabel('当前画面').innerText(), '1 / 3')
  await reducedGallery.getByRole('button', { name: '下一张' }).click()
  assert.equal(await reducedGallery.getByLabel('当前画面').innerText(), '2 / 3')
  assert.equal(
    await reducedGallery
      .locator('figure:visible img')
      .evaluate((element) => element.getAnimations().length),
    0
  )
  await imagesDecode(reduced)

  const noScript = await browser.newPage({ viewport, javaScriptEnabled: false })
  await noScript.goto(origin)
  assert.equal(
    await noScript
      .locator('[data-measure-cue]')
      .evaluate((element) => element.getAnimations().length),
    0
  )
  await noScript
    .locator('[data-cue-active]')
    .getByRole('link', { name: '下载桌面版' })
    .click()
  await noScript
    .getByRole('heading', { name: '六线谱编辑', exact: true })
    .waitFor()
  assert.equal(
    await noScript.getByRole('button', { name: '下一张' }).count(),
    0
  )
  await checkInstallerLinks(noScript)
  await imagesDecode(noScript)

  // 生产默认关闭全部内部深链。本地默认只关闭技巧验收页，进阶总览已通过直接访问验证。
  for (const path of production ? deepLinks : ['/technique-test']) {
    assert.equal((await noScript.goto(`${origin}${path}`)).status(), 404, path)
    assert.equal((await noScript.reload()).status(), 404, `${path} 刷新`)
  }
  assert.equal(
    (await noScript.goto(`${origin}/editor`)).status(),
    production ? 404 : 200
  )
  // 两种发布模式共用公开原图，旧的受控预览路由均应返回 404。
  assert.equal(
    (
      await noScript.request.get(`${origin}/assets/marketing/ideal/editor.png`)
    ).status(),
    200
  )
  assert.equal(
    (
      await noScript.request.get(`${origin}/previews/ideal/editor.png`)
    ).status(),
    404
  )
  assert.equal(
    (
      await noScript.request.get(`${origin}/assets/home/editor-preview.png`)
    ).status(),
    404
  )
  console.log(
    `REQ-015 ${production ? 'production default' : 'development preview'} passed · 1440×900 · gallery, motion and route boundaries`
  )
} finally {
  await browser.close()
}
