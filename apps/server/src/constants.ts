// 进程应在 Compose 的 20 秒宽限期内完成关闭，留出时间写最后一条日志。
export const shutdownTimeoutMs = 15_000

// 服务启动时立即清理一次，随后按同一周期回收账号、识谱额度和过期成品记录。
export const cleanupIntervalMs = 60_000
