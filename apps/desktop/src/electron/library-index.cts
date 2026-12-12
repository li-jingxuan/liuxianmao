import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { basename, extname, isAbsolute, join } from 'node:path'
import type { LibraryEntry, ScoreSummary } from './library-types.cjs'
import { FileProblem, fileSnapshot, requireCurrentVersion } from './files.cjs'
import type { LibraryCatalog, LibraryStorage } from './library-storage.cjs'

const INDEX_VERSION = 1
const INDEX_LIMIT = 16 * 1024 * 1024
export const LIBRARY_READ_ERROR =
  '无法读取本机谱库索引，请检查应用数据目录后重试。'
export const LIBRARY_WRITE_ERROR =
  '无法写入本机谱库索引，请检查应用数据目录后重试。'

type Registration = {
  path?: string
  name?: string
  summary: ScoreSummary
  fileTime: number
  openedAt?: number
  savedAt?: number
  relocateId?: string
  openedId?: string
  bytes?: ArrayBuffer
}

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function text(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length <= max
}

function date(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Math.abs(value) <= 8.64e15
  )
}

function validSummary(value: unknown): value is ScoreSummary {
  return (
    object(value) &&
    text(value.title, 256) &&
    text(value.arranger, 128) &&
    text(value.tonality, 48) &&
    text(value.meter, 20) &&
    /^\d+\/\d+$/.test(value.meter) &&
    typeof value.measures === 'number' &&
    Number.isSafeInteger(value.measures) &&
    value.measures >= 1
  )
}

export function scoreSummary(value: unknown): ScoreSummary {
  if (!validSummary(value))
    throw new FileProblem('曲谱摘要无效，请重新打开文件。')
  const { title, arranger, tonality, meter, measures } = value
  return { title, arranger, tonality, meter, measures }
}

function validId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value)
  )
}

function validEntry(value: unknown): value is LibraryEntry {
  if (!object(value)) return false
  const path = value.path
  return (
    validId(value.id) &&
    (value.stored === undefined || value.stored === true) &&
    (path === undefined
      ? value.stored === true && text(value.name, 1024)
      : text(path, 32767) &&
        isAbsolute(path) &&
        !path.includes('\0') &&
        extname(path).toLowerCase() === '.lxm' &&
        value.name === basename(path)) &&
    text(value.displayName, 128) &&
    date(value.savedAt) &&
    date(value.openedAt) &&
    validSummary(value)
  )
}

function pathKey(path: string) {
  // 父目录和现存文件的规范拼写由系统解析。Windows 同一路径还可能以大小写不同的方式返回。
  return process.platform === 'win32' ? path.toLowerCase() : path
}

export function sameLibraryPath(left: string, right: string) {
  return pathKey(left) === pathKey(right)
}

function requireEntry(entries: LibraryEntry[], id: unknown) {
  if (!validId(id)) throw new FileProblem('无效的谱库条目标识。')
  const entry = entries.find((item) => item.id === id)
  if (!entry) throw new FileProblem('这份曲谱已从谱库移除，请刷新列表后重试。')
  return entry
}

export class LibraryIndex {
  constructor(
    private readonly path: string,
    private readonly storage: LibraryStorage
  ) {}

  async list() {
    const { entries: stored, sampleInstalled } = (await this.storage.request({
      kind: 'list'
    })) as LibraryCatalog
    // 首次写入时把整份旧索引一起提交，保留 ID、别名和路径。空数组表示已经迁移并清空，不能从旧文件复活条目。
    const entries =
      stored === undefined
        ? await this.readLegacy()
        : this.validateEntries(stored)
    if (!sampleInstalled) await this.installSample(entries)
    return entries
  }

  private async installSample(entries: LibraryEntry[]) {
    // 仅首次登记《理想（示例）》。摘要曲名与构建产物一致，打开后沿用原谱的编辑和保存流程。
    // 主进程串行处理索引操作，同一事务失败时标记也会回滚，下次读取可重新初始化。
    const bytes = Uint8Array.from(
      await readFile(join(__dirname, 'ideal.lxm'))
    ).buffer
    const entry: LibraryEntry = {
      id: randomUUID(),
      displayName: '',
      name: '理想（示例）.lxm',
      stored: true,
      title: '理想（示例）',
      arranger: '六线猫',
      tonality: 'G 大调',
      meter: '4/4',
      measures: 42,
      savedAt: Date.now(),
      openedAt: 0
    }
    entries.push(entry)
    await this.commit(entries, { id: entry.id, bytes }, undefined, true)
  }

  async entry(id: unknown) {
    return requireEntry(await this.list(), id)
  }

  async readScore(entry: LibraryEntry) {
    if (!entry.stored) return undefined
    const bytes = await this.storage.request({ kind: 'read', id: entry.id })
    if (!(bytes instanceof ArrayBuffer))
      throw new FileProblem('无法读取这份曲谱的谱库内容。')
    return bytes
  }

  async register(registration: Registration) {
    const entries = await this.list()
    const {
      path,
      name,
      summary,
      fileTime,
      openedAt,
      savedAt,
      relocateId,
      openedId
    } = registration
    const samePath =
      path &&
      entries.find((entry) => entry.path && sameLibraryPath(entry.path, path))
    const previous =
      relocateId || openedId
        ? requireEntry(entries, relocateId ?? openedId)
        : samePath || undefined
    if (relocateId && samePath && samePath.id !== relocateId) {
      throw new FileProblem('这份文件已由另一条谱库记录登记，请重新选择。')
    }
    if (
      openedId &&
      previous?.path !== path &&
      !(previous?.path && path && sameLibraryPath(previous.path, path))
    ) {
      throw new FileProblem('此条目的文件位置已更新，请重新打开。')
    }
    // 旧条目在首次成功导入或打开时补齐内容。已有内部版本时重复导入只沿用原条目及摘要，
    // 防止外部旧文件覆盖后来编辑的内容。只有显式「保存」会更新已有内部版本及最近保存时间。
    const bytes =
      previous?.stored && savedAt === undefined && !relocateId
        ? undefined
        : registration.bytes
    const next: LibraryEntry = {
      ...(previous?.stored && !bytes ? previous : summary),
      id: previous?.id ?? randomUUID(),
      displayName: previous?.displayName ?? '',
      path,
      name: path ? basename(path) : (name ?? previous?.name ?? '未命名.lxm'),
      stored: bytes ? true : previous?.stored,
      savedAt: savedAt ?? previous?.savedAt ?? fileTime,
      openedAt: openedAt ?? previous?.openedAt ?? 0
    }
    if (previous) entries[entries.indexOf(previous)] = next
    else entries.push(next)
    await this.commit(entries, bytes ? { id: next.id, bytes } : undefined)
    return next
  }

  async rename(id: unknown, name: unknown) {
    if (typeof name !== 'string' || !name.trim() || name.length > 128)
      throw new FileProblem('请输入有效的显示名。')
    const entries = await this.list()
    requireEntry(entries, id).displayName = name.trim()
    await this.commit(entries)
  }

  async remove(id: unknown) {
    // 内部索引和内容一起移除。即使外部原件已离线，仍可直接移除条目。
    const entries = await this.list()
    const entry = requireEntry(entries, id)
    entries.splice(entries.indexOf(entry), 1)
    await this.commit(entries, undefined, entry.id)
  }

  private async readLegacy() {
    // 应用升级或首次启动没有索引是正常空库。未知版本、损坏内容和权限错误必须保留，避免空库覆盖旧记录。
    const version = await fileSnapshot(this.path)
    if (!version) return []
    if (version.size > INDEX_LIMIT)
      throw new FileProblem('本机谱库索引超过支持的大小。')
    const raw: unknown = JSON.parse(await readFile(this.path, 'utf8'))
    await requireCurrentVersion(this.path, version)
    if (
      !object(raw) ||
      raw.version !== INDEX_VERSION ||
      !Array.isArray(raw.entries)
    ) {
      throw new FileProblem(
        '本机谱库索引损坏或版本不兼容，请检查应用数据目录后重试。'
      )
    }
    // 旧索引不能声明已保存内部内容。即使旧条目带有额外字段，也只能从原件补齐内容。
    return this.validateEntries(
      raw.entries.map((entry: unknown) =>
        object(entry) ? { ...entry, stored: undefined } : entry
      )
    )
  }

  private validateEntries(entries: unknown): LibraryEntry[] {
    if (!Array.isArray(entries) || !entries.every(validEntry)) {
      throw new FileProblem(
        '本机谱库索引损坏或版本不兼容，请检查应用数据目录后重试。'
      )
    }
    const paths = entries.flatMap(({ path }) =>
      path === undefined ? [] : [pathKey(path)]
    )
    if (
      new Set(entries.map(({ id }) => id)).size !== entries.length ||
      new Set(paths).size !== paths.length
    ) {
      throw new FileProblem('本机谱库索引含重复记录，请检查后重试。')
    }
    return entries
  }

  private async commit(
    entries: LibraryEntry[],
    score?: { id: string; bytes: ArrayBuffer },
    removeId?: string,
    installSample?: true
  ) {
    if (Buffer.byteLength(JSON.stringify(entries), 'utf8') > INDEX_LIMIT)
      throw new FileProblem('本机谱库索引超过支持的大小。')
    await this.storage.request({
      kind: 'commit',
      entries,
      score,
      removeId,
      installSample
    })
  }
}
