import { ModelQueue as SharedQueue } from '../model-runtime/queue.ts'
import { recognitionTimeoutError } from './quota.ts'

/** 保留旧调用签名与图片错误语义，生产只在 server.ts 创建这一个共享实例。 */
export class ModelQueue extends SharedQueue {
  constructor() {
    super(recognitionTimeoutError)
  }
}
