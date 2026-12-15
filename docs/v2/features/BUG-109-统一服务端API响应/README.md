# BUG-109 统一服务端 API 响应

[v2 发布入口与复核范围](../../design-baseline/README.md#发布入口与复核范围) · [账号接口](../REQ-v2.0-006-注册登录能力/README.md#服务端-api) · [识谱与额度](../REQ-v2.0-011-AI图片识谱登录与每日额度/server.md)

官网账号、图片识谱和联调接口原先直接返回业务数据，失败时有的接口返回字符串，有的返回错误对象。现在 `/api/` 的普通 JSON 响应统一由 [Koa 中间件](../../../../apps/server/src/middleware.ts) 输出。HTTP 状态、Cookie、`Allow` 和 `X-Request-Id` 保留原语义。

## 响应示例

成功时 `code` 为数字 `0`，`msg` 为空字符串，原业务结果放入 `data`。例如 `GET /api/test` 返回 HTTP 200，发码成功仍返回 HTTP 201。

```json
{ "code": 0, "data": { "message": "ok" }, "msg": "" }
```

失败时 `code` 与 HTTP 状态码一致，`msg` 提供可公开的提示，`data.errorCode` 区分同一状态下的不同业务原因。账号服务原先只有文案的错误使用 `AUTH_ERROR`，鉴权错误保留 `AUTH_REQUIRED` 等原业务码。限频或发码失败有冷却时间时提供 `data.resendAfter`，单位为秒。

```json
{
  "code": 429,
  "data": { "errorCode": "AUTH_ERROR", "resendAfter": 42 },
  "msg": "操作过于频繁"
}
```

普通识谱成功后从 `data.downloadUrl` 取件。普通识谱失败或 SSE 开始前被拒绝时，能定位到页的错误附在 `data.pages`，页内仍使用 `pageNumber`、`code` 和 `message`。SSE 开始后保持 `page`、`completed`、`failed` 的既有事件格式。`.lxm` 成功下载保留文件原始字节，下载失败仍返回统一 JSON。健康探针、退出登录和预检的 204 空响应沿用现有协议。

## 发布与验收

先发布[兼容新旧响应的官网](../../../../apps/website/lib/http/client.ts)，再切换服务端。旧页面仍按旧格式读取响应，切换后需刷新加载新版官网。其他直接调用 API 的客户端也需同步更新。

1. 在本地服务请求 `GET /api/test` 和 `GET /api/missing`，核对成功示例以及 HTTP 404、`code: 404`、`data.errorCode: NOT_FOUND`。用 `POST /api/test` 验证 405 和 `Allow`。
2. 在官网登录并刷新，检查发码、登录和 `/api/auth/me` 的 `data`。退出返回 204，随后未登录查询返回 401 和 `AUTH_REQUIRED`。
3. 在 `/editor` 登录后查询额度，确认 `data.remaining`。检查上传失败页号、SSE 进度、合谱和下载，额度不足时核对 HTTP 429 与 `QUOTA_INSUFFICIENT`。

本地已通过服务端路由、账号和识谱测试，官网 HTTP、账号、识谱协议、批次和工作区测试，以及 Chrome 通过 Next 开发代理运行的账号和识谱联调。联调用临时数据库，短信、邮件和识谱模型使用测试替身。
