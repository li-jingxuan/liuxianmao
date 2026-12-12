import { randomUUID } from 'node:crypto'
import type { BigIntStats } from 'node:fs'
import { realpath } from 'node:fs/promises'
import { basename, extname } from 'node:path'
import { dialog, type BrowserWindow } from 'electron'
import type {
  EditorHostFile,
  EditorHostResult
} from '@liuxianmao/lxm-editor-react' with { 'resolution-mode': 'import' }
import {
  canonicalTarget,
  FileProblem,
  FileReplacement,
  fileErrorMessage,
  fileSnapshot,
  OUTPUT_CHUNK_BYTES,
  OUTPUT_MAX_BYTES,
  readScore,
  requireCurrentVersion,
  SCORE_MAX_BYTES,
  suggestedFilename,
  withExtension
} from './files.cjs'
import {
  LIBRARY_READ_ERROR,
  LIBRARY_WRITE_ERROR,
  LibraryIndex,
  sameLibraryPath,
  scoreSummary
} from './library-index.cjs'
import type { LibraryOutcome, ScoreCandidate } from './library-types.cjs'

type ScoreTarget = { path: string; version: BigIntStats }
type CandidateMode =
  | { kind: 'open' | 'import' }
  | { kind: 'indexed' | 'relocate'; entryId: string }
type PreviewTarget = {
  file: ScoreCandidate
  mode: CandidateMode
  original?: ScoreTarget
}
type SaveBinding = { entryId?: string; path?: string }
type Registration = Parameters<LibraryIndex['register']>[0]
type PendingRegistration = {
  id: string
  target: ScoreTarget
  registration: Registration
}
type OutputTransfer = {
  id: string
  size: number
  written: number
  replacement: FileReplacement
}

const cancelled = { status: 'cancelled' } as const
const ok = <T,>(value: T): EditorHostResult<T> => ({ status: 'ok', value })
const fail = (message: string) => ({ status: 'error', message }) as const

function record(value: unknown): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    Object.getPrototypeOf(value) !== Object.prototype
  ) {
    throw new FileProblem('无效的桌面宿主请求。')
  }
  return value as Record<string, unknown>
}

export class WindowEditorHost {
  private readonly targets = new Map<string, SaveBinding>()
  private readonly pendingRegistrations = new Map<string, PendingRegistration>()
  private preview: PreviewTarget | null = null
  private working = false
  private disposed = false
  private output: OutputTransfer | null = null

  constructor(
    private readonly window: BrowserWindow,
    private readonly library: LibraryIndex
  ) {}

  openScore() {
    return this.chooseScore({ kind: 'open' })
  }

  importScore() {
    return this.chooseScore({ kind: 'import' })
  }

  relocateScore(id: unknown) {
    return this.run('无法读取新位置的曲谱，请重新选择文件。', async () => {
      const entry = await this.library.entry(id)
      if (!entry.path)
        throw new FileProblem('这份曲谱没有待重新定位的外部原件。')
      return this.selectScore({ kind: 'relocate', entryId: entry.id })
    })
  }

  openLibraryScore(id: unknown) {
    return this.run('无法读取曲谱文件，请检查原件后重试。', async () => {
      const entry = await this.library.entry(id)
      const mode = { kind: 'indexed', entryId: entry.id } as const
      const stored = await this.library.readScore(entry)
      if (stored)
        return this.prepareScore(
          {
            path: entry.path,
            name: entry.name,
            bytes: stored,
            registered: true
          },
          mode
        )
      if (!entry.path) throw new FileProblem('这份曲谱没有可用的原件路径。')
      await this.requireRegisteredPath(entry.path)
      const { bytes, version } = await readScore(entry.path)
      return this.prepareScore(
        { path: entry.path, name: entry.name, bytes, registered: true },
        mode,
        { path: entry.path, version }
      )
    })
  }

  private chooseScore(mode: CandidateMode) {
    return this.run('无法读取曲谱文件，请检查文件后重试。', async () => {
      return this.selectScore(mode)
    })
  }

  private async selectScore(mode: CandidateMode) {
    const title =
      mode.kind === 'import'
        ? '选择要导入的曲谱'
        : mode.kind === 'relocate'
          ? '定位本地文件'
          : '打开曲谱'
    const choice = await dialog.showOpenDialog(this.window, {
      title,
      properties: ['openFile'],
      filters: [{ name: '六线猫曲谱', extensions: ['lxm'] }]
    })
    if (choice.canceled || choice.filePaths.length !== 1 || this.disposed)
      return cancelled
    const selected = await canonicalTarget(choice.filePaths[0])
    if (!(await fileSnapshot(selected)))
      throw new FileProblem('曲谱已不存在，请重新选择。')
    // 先确认原件是普通文件，并用实际拼写去重。普通打开已有库内版本时，无需读取外部文件内容，
    // 即使它已被改写为无效数据，也不能影响当前谱库版本。
    const path = await realpath(selected)
    // 预览原件本身不依赖索引。导入、打开、重定位的实际登记在确认阶段进行。
    const entries = await this.library.list().catch(() => [])
    const existing = entries.find(
      (entry) => entry.path && sameLibraryPath(entry.path, path)
    )
    if (mode.kind === 'relocate' && existing && existing.id !== mode.entryId) {
      throw new FileProblem('这份文件已由另一条谱库记录登记，请重新选择。')
    }
    // 普通打开已登记路径时优先使用库内版本。导入仍预览用户选中的文件，确认时保留已有库内版本。
    if (mode.kind === 'open' && existing?.stored) {
      const stored = await this.library.readScore(existing)
      if (stored)
        return this.prepareScore(
          { path, name: existing.name, bytes: stored, registered: true },
          { kind: 'indexed', entryId: existing.id }
        )
    }
    const { bytes, version } = await readScore(selected)
    await requireCurrentVersion(path, version)
    return this.prepareScore(
      { path, name: basename(path), bytes, registered: !!existing },
      mode,
      { path, version }
    )
  }

  private prepareScore(
    candidate: Omit<ScoreCandidate, 'id'>,
    mode: CandidateMode,
    original?: ScoreTarget
  ) {
    if (this.disposed) return cancelled
    // 预览只获发一次性令牌，确认前不能用于保存。选择文件、打开旧谱取消时不改变原会话授权。
    const file = { ...candidate, id: randomUUID() }
    this.preview = { file, original, mode }
    return ok<ScoreCandidate>(file)
  }

  acceptScore(id: unknown, value: unknown) {
    return this.run('无法确认曲谱，请重新选择后重试。', async () => {
      const target = this.preview
      if (!target || target.file.id !== id)
        throw new FileProblem('曲谱预览已失效，请重新选择。')
      const { file: candidate, original, mode } = target
      const { path, name, bytes } = candidate
      const summary = scoreSummary(value)
      if (original) {
        await this.requireRegisteredPath(original.path)
        await requireCurrentVersion(original.path, original.version)
      }
      if (this.disposed || this.preview !== target) return cancelled
      const registration: Registration = {
        path,
        name,
        summary,
        bytes,
        fileTime: original ? Number(original.version.mtimeMs) : Date.now()
      }
      if (mode.kind !== 'import') registration.openedAt = Date.now()
      if (mode.kind === 'relocate') registration.relocateId = mode.entryId
      if (mode.kind === 'indexed') registration.openedId = mode.entryId

      const file = { id: candidate.id, name }
      let outcome: LibraryOutcome<EditorHostFile> = { file }
      let entryId = registration.openedId ?? registration.relocateId
      if (mode.kind === 'open' && original) {
        // 外部文件仍可只读打开，索引故障可重试。但显式保存始终要求库内事务成功。
        const opened = await this.registerFile(file, original, registration)
        outcome = opened.outcome
        entryId = opened.entryId
      } else {
        entryId = (await this.library.register(registration)).id
      }
      this.preview = null
      if (mode.kind !== 'import') this.targets.set(file.id, { path, entryId })
      return ok(outcome)
    })
  }

  discardScore(id: unknown) {
    if (this.preview?.file.id === id) this.preview = null
    return ok(undefined)
  }

  listLibrary() {
    return this.run(LIBRARY_READ_ERROR, async () =>
      ok(await this.library.list())
    )
  }

  renameLibraryScore(id: unknown, name: unknown) {
    return this.run(LIBRARY_WRITE_ERROR, async () => {
      await this.library.rename(id, name)
      return ok(undefined)
    })
  }

  removeLibraryScore(id: unknown) {
    return this.run(LIBRARY_WRITE_ERROR, async () => {
      await this.library.remove(id)
      return ok(undefined)
    })
  }

  retryRegistration(id: unknown) {
    return this.run(LIBRARY_WRITE_ERROR, async () => {
      if (typeof id !== 'string') throw new FileProblem('无效的谱库登记标识。')
      const pending = this.pendingRegistrations.get(id)
      if (!pending) return ok(undefined)
      await this.requireRegisteredPath(pending.target.path)
      await requireCurrentVersion(pending.target.path, pending.target.version)
      await this.library.register(pending.registration)
      this.pendingRegistrations.delete(id)
      return ok(undefined)
    })
  }

  saveScore(value: unknown, details: unknown) {
    return this.run(
      '无法将曲谱保存到本机谱库，请检查存储空间后重试。',
      async () => {
        const request = record(value)
        const { fileId } = request
        const { name, bytes } = this.scoreOutput(request)
        const summary = scoreSummary(details)
        let binding: SaveBinding | undefined
        if (fileId !== undefined) {
          if (typeof fileId !== 'string' || fileId.length !== 36)
            throw new FileProblem('曲谱文件标识无效。')
          binding = this.targets.get(fileId)
          if (!binding)
            throw new FileProblem(
              '此曲谱文件已失去窗口授权。请重新打开后再保存。'
            )
        }
        const path = binding?.path
        const savedAt = Date.now()
        // 不再依赖外部原件的路径状态或版本。窗口令牌只绑定稳定条目，首次保存的新谱才分配条目。
        // 事务失败会返回错误，编辑器保留待保存状态，关闭、换谱或返回谱库都不得继续。
        const entry = await this.library.register({
          path,
          name,
          summary,
          bytes,
          fileTime: savedAt,
          savedAt,
          openedAt: savedAt,
          openedId: binding?.entryId
        })
        const id = (fileId as string | undefined) ?? randomUUID()
        if (!this.disposed)
          this.targets.set(id, { entryId: entry.id, path: entry.path })
        const pending = path && this.registrationFor(path)
        if (pending) this.pendingRegistrations.delete(pending.id)
        return ok<LibraryOutcome<EditorHostFile>>({
          file: { id, name: entry.name },
          resolvedWarning: pending ? pending.id : undefined
        })
      }
    )
  }

  exportScore(value: unknown) {
    return this.run('无法另存曲谱，请检查所选位置后重试。', async () => {
      const { name, bytes } = this.scoreOutput(record(value))
      let selection = await this.chooseTarget(
        '另存曲谱',
        name,
        '.lxm',
        '六线猫曲谱'
      )
      if (!selection) return cancelled
      while (selection.expected && (await this.isLegacyScore(selection.path))) {
        const choice = await dialog.showMessageBox(this.window, {
          title: '升级曲谱格式',
          type: 'warning',
          message: '保存将用当前格式替换旧曲谱。',
          detail: '如需保留旧文件，请取消并另存为新文件。',
          buttons: ['升级并覆盖', '取消', '另存为…'],
          defaultId: 1,
          cancelId: 1,
          noLink: true
        })
        if (choice.response === 0) break
        if (choice.response !== 2) return cancelled
        selection = await this.chooseTarget(
          '另存曲谱',
          name,
          '.lxm',
          '六线猫曲谱'
        )
        if (!selection) return cancelled
      }
      if (this.disposed) return cancelled
      const { path, expected } = selection
      await this.requireRegisteredPath(path)
      const replacement = await FileReplacement.create(path, expected)
      try {
        await replacement.append(bytes)
        await replacement.commit()
        // 另存只输出快照，不登记目录文件，也不绑定为当前谱库条目。之后的普通保存仍落在原条目。
        return ok<EditorHostFile>({ id: randomUUID(), name: basename(path) })
      } finally {
        await replacement.discard()
      }
    })
  }

  private scoreOutput({ suggestedName, text }: Record<string, unknown>) {
    if (typeof text !== 'string') throw new FileProblem('无效的曲谱保存请求。')
    if (
      text.length > SCORE_MAX_BYTES ||
      Buffer.byteLength(text, 'utf8') > SCORE_MAX_BYTES
    ) {
      throw new FileProblem('曲谱文件超过 10 MiB。')
    }
    return {
      name: suggestedFilename(suggestedName, '.lxm'),
      bytes: new TextEncoder().encode(text).buffer
    }
  }

  beginOutput(value: unknown) {
    return this.run('无法选择导出位置，请检查路径后重试。', async () => {
      const { suggestedName, size } = record(value)
      if (
        typeof suggestedName !== 'string' ||
        typeof size !== 'number' ||
        !Number.isSafeInteger(size) ||
        size <= 0 ||
        size > OUTPUT_MAX_BYTES
      ) {
        throw new FileProblem('导出文件为空或超过支持的大小。')
      }
      const extension = extname(suggestedName).toLowerCase()
      if (extension !== '.png' && extension !== '.zip')
        throw new FileProblem('仅支持导出 PNG 或 ZIP 文件。')
      const selection = await this.chooseTarget(
        '导出曲谱',
        suggestedFilename(suggestedName, extension),
        extension,
        extension === '.png' ? 'PNG 图片' : 'ZIP 压缩包'
      )
      if (!selection || this.disposed) return cancelled
      const replacement = await FileReplacement.create(
        selection.path,
        selection.expected
      )
      if (this.disposed) {
        await replacement.discard()
        return cancelled
      }
      const id = randomUUID()
      this.output = { id, size, written: 0, replacement }
      return ok(id)
    })
  }

  outputChunk(id: unknown, bytes: unknown) {
    return this.run(
      '无法写入导出文件，请检查磁盘后重试。',
      async () => {
        const transfer = this.requireOutput(id)
        if (
          !(bytes instanceof ArrayBuffer) ||
          bytes.byteLength === 0 ||
          bytes.byteLength > OUTPUT_CHUNK_BYTES ||
          transfer.written + bytes.byteLength > transfer.size
        )
          throw new FileProblem('导出文件的数据块无效。')
        await transfer.replacement.append(bytes)
        transfer.written += bytes.byteLength
        return ok(undefined)
      },
      true
    )
  }

  finishOutput(id: unknown) {
    return this.run(
      '无法写入导出文件，请检查磁盘后重试。',
      async () => {
        const transfer = this.requireOutput(id)
        try {
          if (transfer.written !== transfer.size)
            throw new FileProblem('导出文件的数据不完整，请重试。')
          await transfer.replacement.commit()
          return ok(undefined)
        } finally {
          this.output = null
          await transfer.replacement.discard()
        }
      },
      true
    )
  }

  abortOutput(id: unknown) {
    return this.run(
      '无法取消导出文件。',
      async () => {
        if (this.output?.id === id) await this.discardOutput()
        return ok(undefined)
      },
      true
    )
  }

  print() {
    return this.run(
      '无法打开系统打印对话框，请检查打印设置后重试。',
      () =>
        new Promise<EditorHostResult>((resolve) => {
          // 编辑器负责准备并清理预览。原生打印仅发送当前窗口、已就绪的预览，并等待系统回执。
          this.window.webContents.print(
            {
              silent: false,
              printBackground: true,
              pageSize: 'A4',
              margins: { marginType: 'none' }
            },
            (success, reason) => {
              if (success) resolve(ok(undefined))
              else if (/cancel/i.test(reason)) resolve(cancelled)
              else
                resolve(
                  fail('系统打印失败，请检查打印机或系统打印设置后重试。')
                )
            }
          )
        })
    )
  }

  dispose() {
    this.disposed = true
    this.targets.clear()
    this.preview = null
    this.pendingRegistrations.clear()
    if (!this.working) void this.discardOutput()
  }

  private async chooseTarget(
    title: string,
    name: string,
    extension: string,
    filterName: string
  ) {
    const choice = await dialog.showSaveDialog(this.window, {
      title,
      defaultPath: name,
      filters: [{ name: filterName, extensions: [extension.slice(1)] }],
      properties: ['createDirectory']
    })
    if (choice.canceled || !choice.filePath || this.disposed) return null
    const extendedPath = withExtension(choice.filePath, extension)
    let path = await canonicalTarget(extendedPath)
    const expected = await fileSnapshot(path)
    if (expected) {
      path = await realpath(path)
      await requireCurrentVersion(path, expected)
    }
    if (expected && extendedPath !== choice.filePath) {
      // 系统只确认自身选中的名称。自动追加后缀产生的同名文件必须另行取得用户同意。
      const confirmation = await dialog.showMessageBox(this.window, {
        type: 'warning',
        message: `替换已有的“${basename(path)}”？`,
        buttons: ['替换', '取消'],
        defaultId: 1,
        cancelId: 1,
        noLink: true
      })
      if (confirmation.response !== 0) return null
    }
    return { path, expected }
  }

  private async requireRegisteredPath(path: string) {
    // 持久化授权指向原先解析过的目录，避免原目录换成符号链接后把稳定 ID 导向未选择的路径。
    if (!sameLibraryPath(await canonicalTarget(path), path)) {
      throw new FileProblem('原件所在目录已改变，请在谱库重新定位曲谱。')
    }
  }

  private async isLegacyScore(path: string) {
    // 另存也可能选中已有旧谱。原生替换确认仍保留，格式覆盖需要独立确认。
    try {
      const { bytes } = await readScore(path)
      const value: unknown = JSON.parse(
        new TextDecoder('utf-8', { fatal: true }).decode(bytes)
      )
      return (
        typeof value === 'object' &&
        value !== null &&
        'schemaVersion' in value &&
        [4, 5, 6, 7].includes(value.schemaVersion as number)
      )
    } catch {
      return false
    }
  }

  private registrationFor(path: string) {
    return [...this.pendingRegistrations.values()].find((item) =>
      sameLibraryPath(item.target.path, path)
    )
  }

  private async registerFile(
    file: EditorHostFile,
    target: ScoreTarget,
    registration: Registration
  ): Promise<{
    outcome: LibraryOutcome<EditorHostFile>
    entryId?: string
  }> {
    const previous = this.registrationFor(target.path)
    try {
      const { id } = await this.library.register(registration)
      if (previous) this.pendingRegistrations.delete(previous.id)
      return { outcome: { file, resolvedWarning: previous?.id }, entryId: id }
    } catch (error) {
      const id = previous?.id ?? randomUUID()
      if (!this.disposed)
        this.pendingRegistrations.set(id, { id, target, registration })
      const message = fileErrorMessage(error, LIBRARY_WRITE_ERROR)
      return {
        outcome: {
          file,
          warning: {
            id,
            message: `原件已打开「${file.name}」，但谱库登记失败。${message}`
          }
        }
      }
    }
  }

  private requireOutput(id: unknown) {
    if (!this.output || this.output.id !== id)
      throw new FileProblem('导出任务已结束，请重新导出。')
    return this.output
  }

  private async discardOutput() {
    const pending = this.output
    this.output = null
    await pending?.replacement.discard()
  }

  private async run<T>(
    fallback: string,
    operation: () => Promise<EditorHostResult<T>>,
    continuingOutput = false
  ) {
    // 单窗口同一时刻只处理一个原生操作。包括写入阶段，确保同一目标的多次保存不会交叉。
    if (this.disposed) return cancelled
    if (this.working || (!continuingOutput && this.output))
      return fail('另一个文件或打印操作还未完成，请稍后重试。')
    this.working = true
    try {
      return await operation()
    } catch (error) {
      return fail(fileErrorMessage(error, fallback))
    } finally {
      this.working = false
      if (this.disposed) await this.discardOutput()
    }
  }
}
