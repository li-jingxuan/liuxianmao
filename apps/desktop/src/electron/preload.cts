import { contextBridge, ipcRenderer } from 'electron'
import type {
  EditorHostAction,
  EditorHostResult
} from '@liuxianmao/lxm-editor-react' with { 'resolution-mode': 'import' }
import type { DesktopBridge } from './library-types.cjs'
import type { LibraryCatalog, StorageRequest } from './library-storage.cjs'

const actions = new Set<EditorHostAction>([
  'open',
  'save',
  'saveAs',
  'print',
  'close'
])
const listeners = new Set<(action: EditorHostAction) => void>()
const outputChunkBytes = 4 * 1024 * 1024
let closeRequest: number | null = null
let lastDeliveredClose: number | null = null

ipcRenderer.on(
  'desktop:action',
  (_event, action: EditorHostAction, request: unknown) => {
    if (!actions.has(action) || listeners.size === 0) return
    if (action === 'close') {
      if (typeof request !== 'number' || request === lastDeliveredClose) return
      lastDeliveredClose = request
      closeRequest = request
    }
    for (const listener of listeners) listener(action)
  }
)

async function invoke<T>(
  channel: string,
  ...args: unknown[]
): Promise<EditorHostResult<T>> {
  try {
    return await ipcRenderer.invoke(channel, ...args)
  } catch {
    return { status: 'error', message: '桌面操作未完成，请重试。' }
  }
}

let libraryDb: Promise<IDBDatabase> | undefined

function openLibraryDb() {
  libraryDb ??= new Promise<IDBDatabase>((resolve, reject) => {
    // 安装包始终运行在持久化默认会话的 app://editor origin。隔离世界和页面共享该 origin 的 IndexedDB，
    // 数据库访问由 preload 响应主进程，页面只使用现有谱库 API，开发服务则使用自己的固定 origin。
    const opening = indexedDB.open('lxm-score-library', 1)
    opening.onupgradeneeded = () => {
      opening.result.createObjectStore('catalog')
      opening.result.createObjectStore('scores')
    }
    opening.onerror = () => reject(opening.error)
    opening.onblocked = () => reject(new Error('IndexedDB upgrade is blocked'))
    opening.onsuccess = () => {
      const db = opening.result
      db.onclose = () => {
        libraryDb = undefined
      }
      db.onversionchange = () => {
        db.close()
        libraryDb = undefined
      }
      resolve(db)
    }
  }).catch((error: unknown) => {
    libraryDb = undefined
    throw error
  })
  return libraryDb
}

async function accessLibrary(operation: StorageRequest) {
  const db = await openLibraryDb()
  return new Promise<unknown>((resolve, reject) => {
    if (operation.kind === 'commit') {
      // 同一事务提交索引和内容。严格持久化完成后才应答，避免关窗时留下有条目无曲谱的半份写入。
      const transaction = db.transaction(['catalog', 'scores'], 'readwrite', {
        durability: 'strict'
      })
      transaction.onabort = () => reject(transaction.error)
      transaction.oncomplete = () => resolve(undefined)
      try {
        const catalog = transaction.objectStore('catalog')
        catalog.put(operation.entries, 'entries')
        // 初始化标记与索引、谱件一起提交。正常删除只清理条目和谱件，保留初始化标记。
        if (operation.installSample) catalog.put(true, 'idealSampleInstalled')
        const scores = transaction.objectStore('scores')
        if (operation.score)
          scores.put(operation.score.bytes, operation.score.id)
        if (operation.removeId) scores.delete(operation.removeId)
      } catch (error) {
        transaction.abort()
        reject(error)
      }
      return
    }
    if (operation.kind === 'list') {
      const transaction = db.transaction('catalog', 'readonly')
      const catalog = transaction.objectStore('catalog')
      const entries = catalog.get('entries')
      const sampleInstalled = catalog.get('idealSampleInstalled')
      transaction.onabort = () => reject(transaction.error)
      transaction.oncomplete = () =>
        resolve({
          entries: entries.result,
          sampleInstalled: sampleInstalled.result === true
        } satisfies LibraryCatalog)
      return
    }
    const transaction = db.transaction('scores', 'readonly')
    const request = transaction.objectStore('scores').get(operation.id)
    transaction.onabort = () => reject(transaction.error)
    transaction.oncomplete = () => resolve(request.result)
  })
}

ipcRenderer.on(
  'desktop:library-storage',
  (_event, id: string, operation: StorageRequest) => {
    void accessLibrary(operation).then(
      (data) =>
        ipcRenderer.send('desktop:library-storage-result', id, true, data),
      () => ipcRenderer.send('desktop:library-storage-result', id, false)
    )
  }
)

// sandbox 下仅加载 Electron 自带模块。公开 API 固定动作和参数，IPC 事件及退出令牌留在 preload。
const host: DesktopBridge = {
  openScore: () => invoke('desktop:open'),
  saveScore: (request, summary) => invoke('desktop:save', request, summary),
  exportScore: (request) => invoke('desktop:score-export', request),
  acceptScore: (id, summary) => invoke('desktop:score-accept', id, summary),
  discardScore: (id) => invoke('desktop:score-discard', id),
  listLibrary: () => invoke('desktop:library-list'),
  importScore: () => invoke('desktop:library-import'),
  openLibraryScore: (id) => invoke('desktop:library-open', id),
  relocateScore: (id) => invoke('desktop:library-relocate', id),
  renameLibraryScore: (id, name) => invoke('desktop:library-rename', id, name),
  removeLibraryScore: (id) => invoke('desktop:library-remove', id),
  retryRegistration: (id) => invoke('desktop:library-retry', id),
  async writeOutput({ suggestedName, bytes }) {
    if (!(bytes instanceof ArrayBuffer))
      return { status: 'error', message: '导出文件的数据无效。' }
    const start = await invoke<string>('desktop:output-start', {
      suggestedName,
      size: bytes.byteLength
    })
    if (start.status !== 'ok') return start
    const id = start.value

    // 多页 ZIP 最多约 200 MiB，按小块顺序传输，避免单条 Chromium IPC 消息的大小限制。
    try {
      for (
        let offset = 0;
        offset < bytes.byteLength;
        offset += outputChunkBytes
      ) {
        const result = await invoke(
          'desktop:output-chunk',
          id,
          bytes.slice(offset, offset + outputChunkBytes)
        )
        if (result.status !== 'ok') return result
      }
      return await invoke('desktop:output-finish', id)
    } finally {
      await invoke('desktop:output-abort', id)
    }
  },
  print: () => invoke('desktop:print'),
  onAction(listener) {
    listeners.add(listener)
    if (listeners.size === 1) ipcRenderer.send('desktop:ready', true)
    return () => {
      listeners.delete(listener)
      if (listeners.size === 0) ipcRenderer.send('desktop:ready', false)
    }
  },
  resolveClose(allow) {
    if (closeRequest === null || typeof allow !== 'boolean') return
    ipcRenderer.send('desktop:close-result', closeRequest, allow)
    closeRequest = null
  }
}

contextBridge.exposeInMainWorld('desktopEditorHost', host)
