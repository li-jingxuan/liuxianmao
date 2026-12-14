// 浏览器在点击后的异步任务中读取 Blob，立即撤销地址会使部分下载拿不到内容。
export const downloadUrlLifetimeMs = 60_000
