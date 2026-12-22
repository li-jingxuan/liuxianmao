export const recognitionPath = '/api/score-recognition'
// 读流开始即生效，任意非空数据（含注释心跳）刷新静默计时。由
// scripts/sync-recognition-timeouts.mjs 同步，官网无需依赖服务端源码。
export const recognitionSilenceTimeoutMs = 60_000
// 服务用 16 个随机字节生成小写十六进制编号。只允许这个根路径，拒绝域名、转义、查询和片段。
export const downloadPath =
  /^\/api\/score-recognition\/files\/[0-9a-f]{32}\.lxm$/
