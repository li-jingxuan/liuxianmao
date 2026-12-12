import assert from 'node:assert/strict'
import {
  copyFile,
  mkdtemp,
  mkdir,
  readFile,
  realpath,
  rename,
  rm,
  stat,
  writeFile
} from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const runtime = process.env.LXM_PLAYWRIGHT_MODULE ?? 'playwright'
const { _electron } = await import(
  isAbsolute(runtime) ? pathToFileURL(runtime).href : runtime
)
const desktop = fileURLToPath(new URL('../', import.meta.url))
const work = await realpath(await mkdtemp(join(tmpdir(), 'lxm-library-')))
const legacyProfile = join(work, 'legacy-profile')
const indexPath = join(legacyProfile, 'score-library.json')
let profile = join(work, 'sample-profile')
const firstPath = join(work, '我的曲谱.lxm')
const copyPath = join(work, '另存曲谱.lxm')
const originalPath = join(work, '理想.LXM')
const secondOriginalPath = join(work, '其他', '理想.LXM')
const movedPath = join(work, '归档', '理想.LXM')
const malformedPath = join(work, '损坏.lxm')
const legacyPath = join(work, '旧练习.lxm')
const oldIndexEntry = {
  id: '09400000-0000-0000-0000-000000000001',
  displayName: '旧索引别名',
  path: firstPath,
  name: '我的曲谱.lxm',
  savedAt: 100,
  openedAt: 0,
  title: '理想',
  arranger: '',
  tonality: 'C 大调',
  meter: '4/4',
  measures: 4
}
let electron
let page
const errors = []
const remoteRequests = []
const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'))
const catalog = async () => {
  const result = await page.evaluate(() =>
    window.desktopEditorHost.listLibrary()
  )
  assert.equal(result.status, 'ok', result.message)
  return result.value
}
const storedScore = (id) =>
  page.evaluate(
    (entryId) =>
      new Promise((resolve, reject) => {
        const opening = indexedDB.open('lxm-score-library')
        opening.onerror = () => reject(opening.error)
        opening.onsuccess = () => {
          const db = opening.result
          const transaction = db.transaction('scores')
          const read = transaction.objectStore('scores').get(entryId)
          transaction.oncomplete = () => {
            db.close()
            resolve(JSON.parse(new TextDecoder().decode(read.result)))
          }
          transaction.onabort = () => {
            db.close()
            reject(transaction.error)
          }
        }
      }),
    id
  )
const button = (context, name) =>
  context.getByRole('button', { name, exact: true })
const sheet = (name) => page.getByRole('dialog', { name, exact: true })
const row = (name) => button(page, `打开 ${name}`)
const back = () => page.getByRole('link', { name: '返回谱库', exact: true })
const leave = () => sheet('离开前保存曲谱？')
const saveAndLeave = () =>
  leave().getByRole('button', { name: /^(?:loading )?保存并继续$/ })
const editor = () => page.locator('[data-editor-shell]')
const song = () => page.getByRole('textbox', { name: '歌曲名称' })
const sampleFile = new URL(
  '../../../packages/lxm-editor/example/ideal-score.lxm.json',
  import.meta.url
)
const sampleTitle = '理想（示例）'

async function launch() {
  electron = await _electron.launch({
    executablePath:
      process.env.LXM_ELECTRON_EXECUTABLE ??
      createRequire(import.meta.url)('electron'),
    args: [
      desktop,
      `--user-data-dir=${profile}`,
      '--host-resolver-rules=MAP * ~NOTFOUND'
    ]
  })
  page = await electron.firstWindow()
  page.setDefaultTimeout(12000)
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (request) => {
    if (/^https?:/i.test(request.url())) remoteRequests.push(request.url())
  })
  await page.context().setOffline(true)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.getByRole('heading', { name: '六线谱库', exact: true }).waitFor()
}

// 只替换原生对话框的选择回执。文件校验、IPC、窗口、编辑器及索引仍使用安装包同一运行路径。
async function pick(filePath) {
  await electron.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = async () =>
      path
        ? { filePaths: [path], canceled: false }
        : { filePaths: [], canceled: true }
  }, filePath)
}

async function saveTo(filePath) {
  await electron.evaluate(({ dialog }, path) => {
    dialog.showSaveDialog = async () =>
      path ? { filePath: path, canceled: false } : { canceled: true }
  }, filePath)
}

async function nativeFile(label, accelerator) {
  const actual = await electron.evaluate(({ Menu, BrowserWindow }, name) => {
    const action = Menu.getApplicationMenu()
      .items.find((item) => item.label === '文件')
      .submenu.items.find((item) => item.label === name)
    action.click(action, BrowserWindow.getAllWindows()[0])
    return action.accelerator
  }, label)
  assert.equal(actual, accelerator)
}

async function newScore(title, arranger = '', fields = {}) {
  await button(page, '新建曲谱').click()
  const dialog = sheet('新建曲谱')
  await dialog.getByLabel('曲名').fill(title)
  await dialog.getByLabel('编谱作者').fill(arranger)
  for (const [field, option] of Object.entries(fields)) {
    await dialog.getByRole('combobox', { name: field, exact: true }).click()
    await dialog
      .getByRole('option', { name: option, exact: typeof option === 'string' })
      .click()
  }
  await button(dialog, '创建曲谱').click()
  await editor().waitFor()
}

async function importPreview(path, action = '加入谱库') {
  await pick(path)
  await button(page, '导入曲谱').click()
  const dialog = sheet('导入曲谱预览')
  await dialog.getByText(path.split(/[\\/]/).at(-1), { exact: true }).waitFor()
  await button(dialog, action).waitFor()
  return dialog
}

async function setSongTitle(value) {
  await song().fill(value)
  await button(page, '应用曲谱信息').click()
  await editor().locator('header').getByText(value, { exact: true }).waitFor()
}

async function removeScore(name) {
  await button(page, `管理 ${name}`).click()
  await button(page, '从谱库移除…').click()
  await button(sheet('从谱库移除'), '仅从谱库移除').click()
  await row(name).waitFor({ state: 'hidden' })
}

try {
  await mkdir(join(work, '归档'))
  await mkdir(join(work, '其他'))
  await copyFile(sampleFile, originalPath)
  await copyFile(originalPath, secondOriginalPath)
  await writeFile(malformedPath, Buffer.from([0xff, 0xfe, 0x00]))
  await launch()
  await row(sampleTitle).waitFor()
  assert.equal(await page.evaluate(() => navigator.onLine), false)
  assert.equal(await page.evaluate(() => location.origin), 'app://editor')
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    1440
  )
  assert.equal(await editor().count(), 0)
  assert.equal(await page.getByText('离线可用', { exact: true }).count(), 0)

  // 新配置直接打开示例曲名，全谱数据沿用 mock。保存更新同一 ID，删除后重启不补回。
  const [sample, ...otherEntries] = await catalog()
  const source = await readJson(sampleFile)
  assert.deepEqual(otherEntries, [])
  assert.equal(sample.path, undefined)
  assert.equal(sample.measures, 42)
  assert.deepEqual(await storedScore(sample.id), {
    ...source,
    score: { ...source.score, title: sampleTitle }
  })
  await row(sampleTitle).click()
  await editor()
    .locator('header')
    .getByText(sampleTitle, { exact: true })
    .waitFor()
  await page.getByRole('tab', { name: '歌曲', exact: true }).click()
  assert.equal(await song().inputValue(), sampleTitle)
  assert.equal(await page.getByText(/^已导入「/).count(), 0)
  assert.equal(
    await editor()
      .locator('[data-file-status]')
      .getAttribute('data-file-status'),
    'imported'
  )
  const editedSampleTitle = '理想练习'
  await setSongTitle(editedSampleTitle)
  await back().click()
  await saveAndLeave().click()
  await row(editedSampleTitle).waitFor()
  assert.deepEqual(
    (await catalog()).map(({ id }) => id),
    [sample.id]
  )
  const edited = await storedScore(sample.id)
  assert.equal(edited.score.title, editedSampleTitle)
  assert.deepEqual(edited.score.tracks, source.score.tracks)
  await electron.close()
  electron = undefined
  await launch()
  await row(editedSampleTitle).click()
  await editor()
    .locator('header')
    .getByText(editedSampleTitle, { exact: true })
    .waitFor()
  await back().click()
  await removeScore(editedSampleTitle)
  await electron.close()
  electron = undefined
  await launch()
  await page.getByRole('heading', { name: '谱库里还没有曲谱' }).waitFor()
  assert.deepEqual(await catalog(), [])
  await electron.close()
  electron = undefined

  // 首次启动时若旧索引损坏，保留原数据并允许重试。随后连同示例一起迁移旧条目。
  profile = legacyProfile
  await mkdir(profile)
  await writeFile(indexPath, JSON.stringify({ version: 99, entries: [] }))
  await launch()
  await page
    .getByRole('alert')
    .filter({ hasText: '索引损坏或版本不兼容' })
    .waitFor()
  assert.equal((await readJson(indexPath)).version, 99)
  await writeFile(
    indexPath,
    JSON.stringify({ version: 1, entries: [oldIndexEntry] })
  )
  await button(page, '重试读取').click()
  await row('旧索引别名').waitFor()
  await removeScore(sampleTitle)

  // 空白曲名须留在共享弹窗中校验，取消后焦点返回谱库入口。随后用非默认配置走实际建谱和保存。
  const createEntry = button(page, '新建曲谱')
  const createDialog = sheet('新建曲谱')
  await createEntry.click()
  await createDialog.getByLabel('曲名').fill('   ')
  await button(createDialog, '创建曲谱').click()
  await createDialog.getByText('请输入曲名', { exact: true }).waitFor()
  await createDialog.getByRole('button', { name: /^取\s*消$/ }).click()
  await page.waitForFunction(() =>
    document.activeElement?.textContent.endsWith('新建曲谱')
  )
  await newScore('  我的首份曲谱  ', '  本机编配  ', {
    调性: 'F♯ 小调',
    拍号: '6/8',
    调弦: /DADGAD/
  })
  await page.getByRole('tab', { name: '歌曲', exact: true }).click()
  await song().fill('暂未应用')
  await back().click()
  const draft = sheet('先处理未应用的输入')
  await button(draft, '返回编辑').click()
  await draft.waitFor({ state: 'hidden' })
  assert.equal(await song().inputValue(), '暂未应用')
  await back().click()
  await button(draft, '放弃全部草稿').click()
  await button(draft, '确认放弃 1 处').click()
  await leave().waitFor()
  await button(leave(), '继续编辑').click()
  assert.equal(await song().inputValue(), '我的首份曲谱')
  const tempo = page.getByLabel('曲谱速度', { exact: true })
  await tempo.fill('128')
  await button(page, '应用演奏设置').click()
  await back().click()
  await saveAndLeave().click()
  await row('我的首份曲谱').waitFor()
  const first = (await catalog()).find(({ title }) => title === '我的首份曲谱')
  const saved = await storedScore(first.id)
  assert.equal(first.path, undefined)
  await assert.rejects(stat(firstPath), { code: 'ENOENT' })
  assert.equal(saved.score.title, '我的首份曲谱')
  assert.equal(saved.score.arranger, '本机编配')
  assert.equal(saved.score.tempoBpm, 128)
  assert.equal(saved.score.keySignature, 'A')
  assert.deepEqual(saved.score.meta['lxm:tonality'], {
    version: 1,
    mode: 'minor',
    tonic: 'F♯',
    minorTonicDegree: 6
  })
  const [guitar] = saved.score.tracks
  assert.deepEqual(
    guitar.tuning.strings.map(({ midi }) => midi),
    [62, 57, 55, 50, 45, 38]
  )
  assert.equal(guitar.measures.length, 4)
  for (const measure of guitar.measures) {
    assert.deepEqual(measure.timeSignature, { numerator: 6, denominator: 8 })
    assert.equal(measure.beats.length, 6)
    assert.ok(measure.beats.every(({ rhythm }) => rhythm.base === 'eighth'))
  }
  assert.equal(first.tonality, 'F♯ 小调')
  assert.equal(first.meter, '6/8')

  // 旧 JSON 只含外部路径。迁移时保留 ID、别名与保存时间，原路径丢失后可用显式重新定位恢复。
  await row('旧索引别名').click()
  const missing = sheet('无法打开曲谱')
  await missing.getByText(firstPath, { exact: true }).waitFor()
  const legacyMoved = join(work, '旧条目已移动.lxm')
  await copyFile(originalPath, legacyMoved)
  await pick(legacyMoved)
  await button(missing, '重新定位…').click()
  await button(sheet('确认新的文件位置'), '更新位置并打开').click()
  await editor().waitFor()
  await back().click()
  await row('旧索引别名').waitFor()
  const migrated = (await catalog()).find(({ id }) => id === oldIndexEntry.id)
  assert.equal(migrated.displayName, oldIndexEntry.displayName)
  assert.equal(migrated.path, await realpath(legacyMoved))
  assert.equal(migrated.savedAt, oldIndexEntry.savedAt)
  assert.equal((await storedScore(migrated.id)).score.title, '理想')
  await button(page, '管理 旧索引别名').click()
  await button(page, '从谱库移除…').click()
  await button(sheet('从谱库移除'), '仅从谱库移除').click()
  await row('旧索引别名').waitFor({ state: 'hidden' })
  assert.equal((await readJson(legacyMoved)).score.title, '理想')

  // 编辑器内仍通过文件菜单打开同一表单，取消新建后保留正在编辑的原曲谱。
  await row('我的首份曲谱').click()
  await button(page, '文件').click()
  await page.getByRole('menuitem', { name: '新建曲谱', exact: true }).click()
  await createDialog
    .getByRole('textbox', { name: '编谱作者', exact: true })
    .waitFor()
  assert.equal(
    await createDialog.locator('label.ant-form-item-required').count(),
    4
  )
  for (const value of ['C 大调', '4/4', '标准调弦'])
    await createDialog.getByText(value, { exact: true }).waitFor()
  await createDialog.getByRole('button', { name: /^取\s*消$/ }).click()
  await editor()
    .locator('header')
    .getByText('我的首份曲谱', { exact: true })
    .waitFor()
  await back().click()
  await row('我的首份曲谱').waitFor()

  // 确认导入留在列表，取消不登记，大小写扩展名可读，同名异路径仍分别登记。
  const canceledImport = await importPreview(originalPath)
  await button(canceledImport, '取消').click()
  assert.equal((await catalog()).length, 1)
  const changedPreview = await importPreview(originalPath)
  await writeFile(originalPath, `${await readFile(originalPath, 'utf8')}\n`)
  await button(changedPreview, '加入谱库').click()
  await changedPreview
    .getByRole('alert')
    .filter({ hasText: '目标文件已被外部修改' })
    .waitFor()
  await button(changedPreview, '取消').click()
  assert.equal((await catalog()).length, 1)
  await pick(malformedPath)
  await button(page, '导入曲谱').click()
  await sheet('无法读取曲谱')
    .getByText('文件不是有效的 UTF-8 曲谱文件')
    .waitFor()
  await button(sheet('无法读取曲谱'), '取消').click()
  await button(await importPreview(originalPath), '加入谱库').click()
  await row('理想').waitFor()
  await page.getByText('已将「理想」加入谱库。', { exact: true }).waitFor()
  assert.equal(
    (await catalog()).find((entry) => entry.name === '理想.LXM').openedAt,
    0
  )
  await button(
    await importPreview(originalPath, '确认登记'),
    '确认登记'
  ).click()
  await sheet('导入曲谱预览').waitFor({ state: 'hidden' })
  assert.equal((await catalog()).length, 2)
  await button(await importPreview(secondOriginalPath), '加入谱库').click()
  await page.waitForFunction(
    () => document.querySelectorAll('.library-row-name').length === 3
  )
  const search = page.getByRole('searchbox', { name: '搜索曲名、文件名或编配' })
  await search.fill('不存在')
  await button(page, '清除搜索').click()
  await search.fill('本机编配')
  assert.equal(await page.locator('.library-row-name').count(), 1)
  await search.fill('')
  await page.getByLabel('曲谱排序').selectOption('opened')
  assert.equal(
    await page.locator('.library-row-name').first().getAttribute('aria-label'),
    '打开 我的首份曲谱'
  )
  await button(page, '管理 理想').first().click()
  await button(page, '重命名显示名…').click()
  await sheet('重命名显示名').getByLabel('库内显示名').fill('馆内别名')
  await button(sheet('重命名显示名'), '保存显示名').click()
  await row('馆内别名').waitFor()
  const alias = (await catalog()).find(
    (item) => item.displayName === '馆内别名'
  )
  assert.equal((await readJson(alias.path)).score.title, '理想')

  // 路径和一次性预览令牌都不能成为保存授权。导入完成后，即使外部原件离线也能打开内部版本。
  const invalidBindings = await page.evaluate(async (path) => {
    const bridge = window.desktopEditorHost
    return bridge.openLibraryScore(path)
  }, alias.path)
  assert.equal(invalidBindings.status, 'error')
  await pick(alias.path)
  const previewOnly = await page.evaluate(async () => {
    const bridge = window.desktopEditorHost
    const preview = await bridge.importScore()
    if (preview.status !== 'ok') throw new Error('无法创建权限测试预览')
    const save = await bridge.saveScore(
      { fileId: preview.value.id, suggestedName: '试写.lxm', text: '{}' },
      {
        title: '试写',
        arranger: '',
        tonality: 'C 大调',
        meter: '4/4',
        measures: 4
      }
    )
    await bridge.discardScore(preview.value.id)
    return save
  })
  assert.equal(previewOnly.status, 'error')
  assert.match(previewOnly.message, /窗口授权/)
  await rename(alias.path, movedPath)
  await row('馆内别名').click()
  await editor().waitFor()
  await back().click()
  await row('馆内别名').waitFor()
  const moved = (await catalog()).find((entry) => entry.id === alias.id)
  assert.equal(moved.displayName, '馆内别名')
  assert.equal(moved.path, alias.path)
  assert.equal(moved.savedAt, alias.savedAt)
  assert.ok(moved.openedAt > 0)

  await button(page, '管理 馆内别名').click()
  await button(page, '从谱库移除…').click()
  await sheet('从谱库移除').getByText(alias.path, { exact: true }).waitFor()
  await button(sheet('从谱库移除'), '取消').click()
  await row('馆内别名').waitFor()
  await button(page, '管理 馆内别名').click()
  await button(page, '从谱库移除…').click()
  await button(sheet('从谱库移除'), '仅从谱库移除').click()
  await row('馆内别名').waitFor({ state: 'hidden' })
  assert.equal((await readJson(movedPath)).score.title, '理想')

  // 原生打开必须先预览；编辑器里换谱还需确认已应用未保存内容。
  await pick(movedPath)
  await nativeFile('打开…', 'CommandOrControl+O')
  const nativePreview = sheet('打开曲谱预览')
  await button(nativePreview, '取消').click()
  assert.equal(
    (await catalog()).some((item) => item.path === movedPath),
    false
  )
  await nativeFile('打开…', 'CommandOrControl+O')
  await button(nativePreview, '打开曲谱').click()
  await editor().waitFor()
  await page.getByText('已导入「理想.LXM」。', { exact: true }).waitFor()
  await page.getByRole('tab', { name: '歌曲', exact: true }).click()
  await setSongTitle('准备放弃的修改')
  await pick(secondOriginalPath)
  await nativeFile('打开…', 'CommandOrControl+O')
  await button(nativePreview, '打开曲谱').click()
  await button(leave(), '不保存并继续').click()
  await editor().locator('header').getByText('理想', { exact: true }).waitFor()
  assert.equal((await readJson(movedPath)).score.title, '理想')

  // 外部原件被修改后仍能另存和普通保存。取消、路径失败、成功输出均不改变库内快照和待保存状态。
  await page.getByRole('tab', { name: '歌曲', exact: true }).click()
  await setSongTitle('将要另存的编辑')
  const external = await readJson(secondOriginalPath)
  external.score.title = '外部改写'
  await writeFile(secondOriginalPath, JSON.stringify(external))
  const second = (await catalog()).find(
    (entry) => entry.path === secondOriginalPath
  )
  await saveTo(null)
  const cancelled = await page.evaluate(() =>
    window.desktopEditorHost.exportScore({ suggestedName: '副本', text: '{}' })
  )
  assert.equal(cancelled.status, 'cancelled')
  await saveTo(join(work, '不存在', '另存失败.lxm'))
  await nativeFile('另存为…', 'CommandOrControl+Shift+S')
  await page.getByText(/文件或所在文件夹已不存在/).waitFor()
  await saveTo(copyPath)
  // 顶栏导出入口与原生另存共用副本流程，成功后待保存状态、库内内容及原件都应保留。
  await button(page, '导出').click()
  await page
    .getByRole('menuitem', { name: '六线猫专用谱(.lxm)', exact: true })
    .click()
  await page.getByText('已另存「另存曲谱.lxm」。', { exact: true }).waitFor()
  assert.equal(
    await editor()
      .locator('[data-file-status]')
      .getAttribute('data-file-status'),
    'pending'
  )
  assert.equal((await readJson(copyPath)).score.title, '将要另存的编辑')
  assert.equal((await storedScore(second.id)).score.title, '理想')
  await back().click()
  await button(leave(), '继续编辑').click()
  await setSongTitle('会保全的编辑')
  await back().click()
  await leave().waitFor()
  await saveAndLeave().click()
  await row('会保全的编辑').waitFor()
  assert.equal((await readJson(secondOriginalPath)).score.title, '外部改写')
  assert.equal((await readJson(copyPath)).score.title, '将要另存的编辑')
  assert.equal((await storedScore(second.id)).score.title, '会保全的编辑')
  assert.ok(!(await catalog()).some((item) => item.path === copyPath))
  await button(
    await importPreview(secondOriginalPath, '确认登记'),
    '确认登记'
  ).click()
  await sheet('导入曲谱预览').waitFor({ state: 'hidden' })
  assert.equal((await storedScore(second.id)).score.title, '会保全的编辑')
  assert.equal(
    (await catalog()).find(({ id }) => id === second.id).title,
    '会保全的编辑'
  )
  await writeFile(secondOriginalPath, Buffer.from([0xff, 0xfe, 0x00]))
  await pick(secondOriginalPath)
  await nativeFile('打开…', 'CommandOrControl+O')
  await button(nativePreview, '打开曲谱').click()
  await editor()
    .locator('header')
    .getByText('会保全的编辑', { exact: true })
    .waitFor()
  await back().click()

  // 用已经存在的明确路径输出时仍走原生替换流程；自动补后缀导致撞名时会额外确认。
  await row('会保全的编辑').click()
  await editor().waitFor()
  await saveTo(copyPath.slice(0, -4))
  await electron.evaluate(({ dialog }) => {
    dialog.showMessageBox = async () => ({ response: 1 })
  })
  const cancelledCopy = await page.evaluate(() =>
    window.desktopEditorHost.exportScore({ suggestedName: '副本', text: '{}' })
  )
  assert.equal(cancelledCopy.status, 'cancelled', cancelledCopy.message)
  assert.equal((await readJson(copyPath)).score.title, '将要另存的编辑')
  await electron.evaluate(({ dialog }) => {
    dialog.showMessageBox = async () => ({ response: 0 })
  })
  await nativeFile('另存为…', 'CommandOrControl+Shift+S')
  await page.getByText('已另存「另存曲谱.lxm」。', { exact: true }).waitFor()
  assert.equal((await readJson(copyPath)).score.title, '会保全的编辑')
  await back().click()

  // 从真实 v7 形状读入，普通保存只升级库内副本。显式另存到旧文件仍会提示覆盖格式。
  const legacy = structuredClone(saved)
  legacy.schemaVersion = 7
  legacy.score.title = '旧练习'
  delete legacy.score.tempoBpm
  for (const track of legacy.score.tracks) {
    delete track.numberedMarks
    for (const measure of track.measures) delete measure.numberedVoice
  }
  await writeFile(legacyPath, JSON.stringify(legacy))
  const oldPreview = await importPreview(legacyPath)
  await oldPreview.getByText(/v7 旧谱/).waitFor()
  await button(oldPreview, '加入谱库').click()
  await row('旧练习').click()
  await editor().waitFor()
  await electron.evaluate(({ dialog }) => {
    globalThis.upgradeResponses = 0
    dialog.showMessageBox = async () => {
      globalThis.upgradeResponses++
      return { response: 1 }
    }
  })
  await nativeFile('保存', 'CommandOrControl+S')
  await page.getByText('已保存「旧练习.lxm」。', { exact: true }).waitFor()
  const legacyEntry = (await catalog()).find(({ title }) => title === '旧练习')
  assert.equal((await storedScore(legacyEntry.id)).schemaVersion, 8)
  assert.equal(await electron.evaluate(() => globalThis.upgradeResponses), 0)
  await saveTo(legacyPath)
  const cancelledLegacy = await page.evaluate(
    (text) =>
      window.desktopEditorHost.exportScore({ suggestedName: '旧练习', text }),
    JSON.stringify(await storedScore(legacyEntry.id))
  )
  assert.equal(cancelledLegacy.status, 'cancelled', cancelledLegacy.message)
  assert.equal(await electron.evaluate(() => globalThis.upgradeResponses), 1)
  assert.equal((await readJson(legacyPath)).schemaVersion, 7)
  await back().click()

  // 完全退出并断网重启同一份用户数据，已删旧记录不会从保留的旧索引文件复活。
  await row('旧练习').waitFor()
  await electron.close()
  electron = undefined
  await launch()
  await page.getByRole('heading', { name: '最近打开', exact: true }).waitFor()
  assert.equal(
    (await catalog()).some(({ id }) => id === oldIndexEntry.id),
    false
  )
  assert.equal((await storedScore(second.id)).score.title, '会保全的编辑')
  assert.ok((await page.locator('.library-recent').count()) <= 3)
  assert.equal(
    await page
      .locator('.library-recent .library-cover svg text')
      .first()
      .textContent(),
    'TAB'
  )
  await button(page, '管理 我的首份曲谱').click()
  const actions = page.locator('.library-manage-menu').getByRole('button')
  assert.deepEqual(await actions.allTextContents(), [
    '打开曲谱',
    '重命名显示名…',
    '从谱库移除…'
  ])
  await actions.first().click()
  await editor()
    .locator('header')
    .getByText('我的首份曲谱', { exact: true })
    .waitFor()
  await electron.evaluate(({ BrowserWindow }) => {
    const contents = BrowserWindow.getAllWindows()[0].webContents
    contents.print = (options, respond) => {
      globalThis.printOptions = options
      respond(false, 'Print job canceled')
    }
  })
  await nativeFile('打印…', 'CommandOrControl+P')
  const print = page.getByRole('dialog').filter({
    has: page.getByRole('heading', { name: 'A4 打印预览', exact: true })
  })
  await print.locator('[data-image-export-status=ready]').waitFor()
  await button(print, '打开打印窗口').click()
  await print.getByText('已取消打印，可重新打印。', { exact: true }).waitFor()
  assert.deepEqual(await electron.evaluate(() => globalThis.printOptions), {
    silent: false,
    printBackground: true,
    pageSize: 'A4',
    margins: { marginType: 'none' }
  })
  await button(print, '关闭预览').click()
  await page.getByRole('tab', { name: '歌曲', exact: true }).click()
  assert.equal(
    await page.getByLabel('曲谱速度', { exact: true }).inputValue(),
    '128'
  )
  await setSongTitle('断网重启后直存')
  await nativeFile('关闭窗口', 'CommandOrControl+W')
  await button(leave(), '继续编辑').click()
  if (process.platform === 'darwin') {
    await electron.evaluate(({ app, Menu }) => {
      const quit = Menu.getApplicationMenu().items[0].submenu.items.find(
        (item) => item.label === `退出${app.name}`
      )
      quit.click(quit)
    })
    await button(leave(), '继续编辑').click()
  }
  // 在 preload 的隔离世界中主动中止下一笔 IndexedDB 写事务，验证索引和内容都没有半提交，且关窗可重试。
  await electron.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].webContents.executeJavaScriptInIsolatedWorld(
      999,
      [
        {
          code: `
    (() => {
      const original = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function(stores, mode, options) {
        const transaction = original.call(this, stores, mode, options);
        if (mode === "readwrite") {
          IDBDatabase.prototype.transaction = original;
          queueMicrotask(() => transaction.abort());
        }
        return transaction;
      };
    })();
  `
        }
      ]
    )
  )
  await nativeFile('关闭窗口', 'CommandOrControl+W')
  await saveAndLeave().click()
  await leave()
    .getByRole('alert')
    .getByText(/无法将曲谱保存到本机谱库/)
    .waitFor()
  assert.equal((await storedScore(first.id)).score.title, '我的首份曲谱')
  assert.equal(
    (await catalog()).find(({ id }) => id === first.id).title,
    '我的首份曲谱'
  )
  const closeCopy = join(work, '关窗另存.lxm')
  await saveTo(closeCopy)
  await button(leave(), '另存为…').click()
  await leave()
    .getByRole('status')
    .getByText('已另存「关窗另存.lxm」。', { exact: true })
    .waitFor()
  assert.equal((await readJson(closeCopy)).score.title, '断网重启后直存')
  assert.equal((await storedScore(first.id)).score.title, '我的首份曲谱')
  const closed = page.waitForEvent('close')
  await saveAndLeave().click()
  await closed
  if (process.platform === 'darwin') await electron.close()
  electron = undefined
  await launch()
  await row('断网重启后直存').waitFor()
  assert.equal((await storedScore(first.id)).score.title, '断网重启后直存')
  await assert.rejects(stat(firstPath), { code: 'ENOENT' })
  await button(page, '管理 断网重启后直存').click()
  await button(page, '从谱库移除…').click()
  const removal = sheet('从谱库移除')
  await removal.getByText(/库内已保存的曲谱内容也会被移除/).waitFor()
  assert.equal(await removal.getByText(/外部原件/).count(), 0)
  await button(removal, '仅从谱库移除').click()
  await page
    .getByRole('status')
    .getByText('已从谱库移除。', { exact: true })
    .waitFor()

  assert.deepEqual(errors, [])
  assert.deepEqual(remoteRequests, [])
  console.log(
    'BUG-094 真实 Electron IndexedDB 谱库、旧索引、原件、另存、事务失败重试、关窗和离线重启通过。'
  )
  console.log(
    `BUG-095 《${sampleTitle}》离线入库、直接编辑、原条目保存和删除后重启通过。`
  )
} catch (error) {
  if (page && !page.isClosed()) {
    console.error(
      await page
        .locator(
          'dialog[open], [role="dialog"]:visible, [role="alert"]:visible'
        )
        .allTextContents()
    )
  }
  throw error
} finally {
  try {
    if (electron) {
      // 失败时可能还在编辑器保护框，用测试进程关闭临时窗口，确保错误能够及时上报。
      await electron
        .evaluate(({ BrowserWindow }) => {
          for (const window of BrowserWindow.getAllWindows()) window.destroy()
        })
        .catch(() => {})
      await electron.close()
    }
  } finally {
    await rm(work, { recursive: true, force: true })
  }
}
