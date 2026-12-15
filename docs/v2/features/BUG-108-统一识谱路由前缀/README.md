# BUG-108 统一识谱路由前缀

[图片识谱基线](../../design-baseline/editor.md#ai-图片识谱) · [服务路由](../REQ-v2.0-004-轻量服务器基础框架/README.md) · [飞书原单](https://pcnhehlhivqu.feishu.cn/wiki/UEivw1G7Liuaqnk20d1cqCoxnHb?sheet=0d8c47&range=A109:K109)

原实现分别为查额、上传、取件注册完整路径，每个入口都需要处理 `/api/score-recognition`。本次将公共前缀收进[识谱子路由](../../../../apps/server/src/image-to-lxmscore/routes.ts)。官网 `/editor` 的「开始 AI 识谱」、已有下载链接和登录要求均保持原样。开发环境查额返回 503 的问题由 [BUG-107](../BUG-107-本地识谱查额返回503/README.md) 单独处理。

## 实现与评审

`@koa/router` 的 `prefix()` 会改写已有路由。实测在主路由设置识谱前缀会将 `/healthz` 一并改为 `/api/score-recognition/healthz`。[主路由](../../../../apps/server/src/router/index.ts)只挂载设置过一次前缀的子路由，继续统一处理请求方法。查额和上传分别注册在 `/quota` 和 `/`，两者保留登录校验。取件路由 `/files/:file` 与返回给客户端的下载链接[共用目录定义](../../../../apps/server/src/image-to-lxmscore/constants.ts)，持链取件无需登录。

独立代码评审核对了 `@koa/router@15.7.1` 的子路由挂载、根路径匹配、鉴权范围、方法响应和下载日志模板，未发现需修改的问题。

## 验收

将[回归用例](../../../../apps/server/test/score-recognition.test.ts)分别用于 `c69649d` 和当前工作区，前缀隔离、查额与上传鉴权、JSON 交付与下载三项在两版均通过。测试使用本地 HTTP、临时数据库、真实成品文件和模拟识谱模型。

1. 登录后访问 `/healthz`、`/readyz`、`/api/test` 和 `/api/auth/me` 均返回 200。未带识谱前缀和重复前缀的路径返回 404。
2. `POST /api/score-recognition` 兼容尾斜杠。上传、查额和取件地址接受普通 `OPTIONS`，错误方法 `PUT` 返回 405，二者均给出正确的 `Allow`。
3. `GET /api/score-recognition/quota` 登录并带有效指纹可查额。上传成功后可匿名访问返回的 `/api/score-recognition/files/<编号>.lxm`，日志只记录路径模板。

当前工作区通过 26 项识谱测试及 7 项相关认证、探针和服务入口测试。构建、类型检查和 ESLint 均通过。

```sh
pnpm --filter @liuxianmao/server build
pnpm --filter @liuxianmao/server exec node --test test/score-recognition.test.ts
pnpm --filter @liuxianmao/server exec node --test --test-name-pattern='探针|未知路径与不允许|开发官网跨端口|启动入口按指纹|BUG-107' test/auth.test.ts test/server.test.ts
pnpm --filter @liuxianmao/server type-check
pnpm --filter @liuxianmao/server lint
```
