import { randomUUID } from 'node:crypto'
import type { WebContents } from 'electron'
import type { LibraryEntry } from './library-types.cjs'

export type LibraryCatalog = { entries: unknown; sampleInstalled: boolean }

export type StorageRequest =
  | { kind: 'list' }
  | { kind: 'read'; id: string }
  | {
      kind: 'commit'
      entries: LibraryEntry[]
      score?: { id: string; bytes: ArrayBuffer }
      removeId?: string
      installSample?: true
    }

export class LibraryStorage {
  private pending:
    | { id: string; finish(success: boolean, data?: unknown): void }
    | undefined

  constructor(private readonly contents: WebContents) {}

  request(operation: StorageRequest): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const id = randomUUID()
      // 主进程串行处理谱库操作。只收同一窗口、同一次请求的回执，窗口销毁或页面重载时结束等待。
      const finish = (success: boolean, data?: unknown) => {
        this.pending = undefined
        if (success) resolve(data)
        else reject(new Error('IndexedDB operation failed'))
      }
      // 正在提交的事务没有人为超时，避免磁盘较慢时误报失败，随后重试却多建一条曲谱。
      this.pending = { id, finish }
      try {
        this.contents.send('desktop:library-storage', id, operation)
      } catch {
        finish(false)
      }
    })
  }

  reply(id: unknown, success: unknown, data: unknown) {
    const pending = this.pending
    if (pending && pending.id === id && typeof success === 'boolean')
      pending.finish(success, data)
  }

  reset() {
    this.pending?.finish(false)
  }
}
