export const recognitionPath = '/api/score-recognition'
// 服务用 16 个随机字节生成小写十六进制编号。只允许这个根路径，拒绝域名、转义、查询和片段。
export const downloadPath =
  /^\/api\/score-recognition\/files\/[0-9a-f]{32}\.lxm$/
