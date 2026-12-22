/** 识谱子路由的公共前缀，上传接口直接使用该根路径。 */
export const recognitionPath = '/api/score-recognition'
// 注册路由时由子路由补齐前缀，返回给客户端的取件链接则需要包含完整路径。
// 两者共用同一段目录，避免已发布链接与取件入口不一致。
const filesPath = '/files'
export const downloadRoute = `${filesPath}/:file`
export const downloadPath = `${recognitionPath}${filesPath}`

// 上传校验通过后，从预占起整批共享同一截止时间。路由取消与成品结算都以此为准，
// 识别、合谱和复核不重新计时，防止超时释放额度后迟到的结果再次扣减额度。
export const recognitionTimeoutMs = 60 * 60 * 1000

// 连接建立即写入注释，随后按固定间隔保活。静默阈值和代理超时由
// scripts/sync-recognition-timeouts.mjs 同步，官网和 Nginx 可独立构建。
export const recognitionHeartbeatMs = 15_000
export const recognitionSilenceTimeoutMs = 60_000
export const recognitionProxyTimeoutMs = recognitionTimeoutMs + 60_000

// 单进程内首轮每页和定向复核共用同一组模型名额，与上传方式、用户和批次数无关。
export const maxModelConcurrency = 30

// 全批最多复核一次。排队与调用共用复核预算，剩余不足一次短补丁时跳过，留出发布时间。
export const reviewTimeoutMs = 90_000
export const reviewMinimumMs = 15_000
export const reviewPublishReserveMs = 10_000

// 每日额度按图片张数计算，账号和浏览器指纹分别统计，和模型并发数独立调整。
export const dailyPageLimit = 30

// 每天按北京时间零点重置额度。固定使用 UTC+8，避免部署机器时区影响跨日结算。
export const dayMs = 24 * 60 * 60 * 1000
export const beijingOffsetMs = 8 * 60 * 60 * 1000
