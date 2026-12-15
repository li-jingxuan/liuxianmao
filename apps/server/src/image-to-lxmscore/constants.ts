/** 识谱子路由的公共前缀，上传接口直接使用该根路径。 */
export const recognitionPath = '/api/score-recognition'
// 注册路由时由子路由补齐前缀，返回给客户端的取件链接则需要包含完整路径。
// 两者共用同一段目录，避免已发布链接与取件入口不一致。
const filesPath = '/files'
export const downloadRoute = `${filesPath}/:file`
export const downloadPath = `${recognitionPath}${filesPath}`
