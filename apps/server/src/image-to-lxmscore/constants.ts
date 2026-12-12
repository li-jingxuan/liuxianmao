/** 上传整批谱页的接口。 */
export const recognitionPath = '/api/score-recognition'
/** 下载地址的公共前缀，后面接成品编号和 .lxm 后缀。 */
export const downloadPath = `${recognitionPath}/files`
/** 上传并校验完成后开始计时，逐页识别、合谱和保存成品共用这段时间。 */
export const recognitionTimeoutMs = 300_000
/** 单个服务实例同时处理的批数，从开始接收上传一直计到本批结束。 */
export const maxActiveBatches = 2
/** 服务启动后定期检查过期成品，两次检查之间相隔这一时长。 */
export const cleanupIntervalMs = 60_000

/** 每次提交允许的谱页数。服务按图片在请求中的顺序编号。 */
export const maxImageCount = 5
/** 单张图片上传时的文件大小上限。 */
export const maxImageBytes = 10 * 1024 * 1024
/** 整个上传请求的大小上限，包含图片和表单本身占用的字节。 */
export const maxRequestBytes = 52 * 1024 * 1024
// 压缩文件可能只有几 KiB，完整解码时仍可能占用大量内存，因此逐页限制解码的像素数。
export const maxImagePixels = 25_000_000

/** 生成一个成品编号所用的随机字节数，编号会作为下载地址的一部分。 */
export const artifactIdBytes = 16
/** 成品从发布起可下载的时长。到期后取件接口立即拒绝，文件随后由定期任务清理。 */
export const artifactTtlMs = 30 * 60 * 1_000
/** 一次查询最多取出这么多条待清理记录，避免把所有过期条目一次读入内存。 */
export const cleanupBatchSize = 100

/** Krill 的接口基地址，SDK 会在其后追加 /responses。 */
export const krillBaseUrl = 'https://api.kbsfdxc.com/codex/v1'
/** MODEL 未设置或为空时使用的识谱模型。 */
export const defaultRecognitionModelId = 'gpt-6.2-astra'
