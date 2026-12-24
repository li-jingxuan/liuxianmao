import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import {
  confirmScoreImport,
  downloadScoreJson,
  openScoreImport
} from './score-file-actions.browser.cjs'

const { chromium } = await import(
  process.env.LXM_PLAYWRIGHT_MODULE ?? 'playwright'
)
const browser = await chromium.launch({
  channel: process.env.LXM_BROWSER_CHANNEL
})
const home = (process.env.REQ_NEXT_ORIGIN ?? 'http://127.0.0.1:3031').replace(
  /\/$/,
  ''
)
const editor = `${home}/editor`
const viewport = { width: 1440, height: 900 }
const editorLink = (page) =>
  page.locator('[data-cue-active]').getByRole('link', { name: '在线体验' })
const songTitle = (page) => page.getByRole('textbox', { name: '歌曲名称' })

async function openSongSettings(page) {
  // 大谱面初次载入时，静态工具栏可能先于编辑器水合显示。检查点击是否实际切换了面板。
  const tab = page.getByRole('tab', { name: '歌曲', exact: true })
  for (let attempt = 0; attempt < 3; attempt++) {
    await tab.click()
    if (
      await songTitle(page)
        .waitFor({ timeout: 1500 })
        .then(
          () => true,
          () => false
        )
    )
      return
  }
  await songTitle(page).waitFor()
}

try {
  // 禁用脚本后只读用户可见的正文，防止客户端脚本或 Next 序列化数据中的词被误计为公开说明。
  const reader = await browser.newPage({ viewport, javaScriptEnabled: false })
  assert.equal(
    (await reader.goto(home, { waitUntil: 'domcontentloaded' })).status(),
    200
  )
  const text = await reader.getByRole('main').innerText()
  for (const fact of [
    '免费开源的吉他曲谱编辑器',
    '六线谱（TAB）',
    '简谱',
    '歌词',
    '和弦指法',
    '.lxm',
    '快速上手',
    '边写边听',
    'A4 导出效果',
    '导出 PNG 图片',
    '通过打印另存为 PDF',
    'React 19',
    '播放计划',
    '尚未发布至 npm'
  ]) {
    assert.ok(text.includes(fact), `首页可见正文缺少 ${fact}`)
  }
  assert.equal(await reader.locator('#demo').count(), 0)
  assert.equal(
    await reader.getByText('曲谱示例与开发者接入', { exact: true }).count(),
    0
  )
  await reader
    .getByRole('heading', { name: '将六线猫集成到你的应用中' })
    .waitFor()
  for (const name of [
    '@liuxianmao/lxm-editor-react',
    '@liuxianmao/lxm-editor',
    '$lxm-editor'
  ]) {
    await reader
      .locator('#developers')
      .getByText(name, { exact: true })
      .waitFor()
  }
  assert.equal(
    new URL(await editorLink(reader).getAttribute('href'), reader.url()).href,
    editor
  )

  // 下载信息同样从无脚本页面读取，并在同一张卡片内匹配实际制品链接，防止版本文案与链接脱节。
  assert.equal(
    (
      await reader.goto(`${home}/download`, { waitUntil: 'domcontentloaded' })
    ).status(),
    200
  )
  for (const [platform, details, filename] of [
    [
      'macOS',
      '版本 1.0.1 · Apple 芯片 arm64',
      'liuxianmao-1.0.1-mac-arm64.dmg'
    ],
    ['Windows', '版本 1.0.1 · x64', 'liuxianmao-1.0.1-win-x64.exe']
  ]) {
    const card = reader
      .getByRole('article')
      .filter({
        has: reader.getByRole('heading', { name: platform, exact: true })
      })
    await card.getByText(details, { exact: true }).waitFor()
    const link = card.getByRole('link', {
      name: `下载 ${platform} 版`,
      exact: true
    })
    assert.equal(
      await link.getAttribute('href'),
      `/downloads/1.0.1/${filename}`
    )
    assert.equal(await link.getAttribute('download'), '')
  }
  await reader.close()

  // 通过首页主入口改名并下载。重开浏览器上下文再导入下载字节，排除沿用旧会话的可能。
  const writer = await browser.newPage({ viewport })
  await writer.goto(home, { waitUntil: 'domcontentloaded' })
  await editorLink(writer).click()
  await writer.waitForURL(editor, { waitUntil: 'domcontentloaded' })
  await openSongSettings(writer)
  const title = 'GEO 验收练习谱'
  await songTitle(writer).fill(title)
  await writer.getByRole('button', { name: '应用曲谱信息' }).click()
  const download = await downloadScoreJson(writer)
  const buffer = await readFile(await download.path())
  const name = download.suggestedFilename()
  assert.ok(name.endsWith('.lxm'))
  assert.equal(JSON.parse(buffer.toString('utf8')).score.title, title)
  await writer.close()

  const reopened = await browser.newPage({ viewport })
  await reopened.goto(editor, { waitUntil: 'domcontentloaded' })
  // 直达编辑页时，服务端先输出静态菜单。确认歌曲面板已能响应，避免水合前点击文件菜单。
  await openSongSettings(reopened)
  await openScoreImport(reopened, {
    name,
    mimeType: 'application/json',
    buffer
  })
  const importer = reopened.getByRole('dialog', { name: '导入曲谱' })
  await importer.getByText(title, { exact: true }).waitFor()
  await confirmScoreImport(reopened)
  await openSongSettings(reopened)
  assert.equal(await songTitle(reopened).inputValue(), title)
  console.log(
    'REQ-011/021 passed: visible HTML and download cards without JavaScript, editor link, .lxm export and reimport'
  )
} finally {
  await browser.close()
}
