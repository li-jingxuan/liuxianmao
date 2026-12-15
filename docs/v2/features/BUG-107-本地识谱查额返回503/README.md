# BUG-107 本地识谱查额返回 503

[图片识谱基线](../../design-baseline/editor.md#ai-图片识谱) · [每日额度规则](../REQ-v2.0-011-AI图片识谱登录与每日额度/server.md) · [飞书原单](https://pcnhehlhivqu.feishu.cn/wiki/UEivw1G7Liuaqnk20d1cqCoxnHb?sheet=0d8c47&range=A108:K108)

本地官网从 `localhost:3200` 向 `localhost:3100` 查询图片识谱额度。即使已登录且携带合法指纹，旧版开发环境只配置模型密钥时也会返回 `503 QUOTA_UNAVAILABLE`。服务入口缺少独立的 `RECOGNITION_FINGERPRINT_KEY`，没有装配额度服务。

## 修复与边界

[服务入口](../../../../apps/server/src/server.ts)优先使用显式配置。仅 `--dev` 缺省时，[配置模块](../../../../apps/server/src/config.ts)在 `DATA_DIR` 下创建并复用 `dev-recognition-fingerprint.key`。默认目录为 `apps/server/.data/`。请保留该文件，日内更换密钥会改变浏览器指纹摘要。若文件损坏或无法读写，日志会记录 `score_recognition.dev_key_unavailable`，查额和上传返回 503，账号和持链取件仍可用。

常规启动及容器仍要求显式配置指纹密钥。调用模型仍需 `API_KEY`。登录、指纹格式、每日双重额度和结算规则不变。

## 评审与检查

独立代码评审未发现阻塞问题。根据评审建议，首次创建密钥时采用独占写入，并为并发读取保留短暂重试。回归覆盖八次并发初始化，还分别用本地密钥和显式密钥预占 2 张和 3 张，确认服务实际使用了预期密钥。服务端构建、类型检查、ESLint、格式检查及启动、额度、识谱三组测试通过。未调用真实短信或模型服务。

## 验收

1. 本地无需手配指纹密钥。运行 `pnpm --filter @liuxianmao/server dev`，在官网 `/editor` 登录并点击「开始 AI 识谱」。检查 `GET /api/score-recognition/quota` 返回 200，页面显示当日可用张数。
2. 同一浏览器当天已有识谱占用时，重启开发服务后再次查额，确认浏览器占用仍有效。
3. [真实进程回归](../../../../apps/server/test/server.test.ts)使用临时数据库、模拟发码和真实测试会话。修复前首次查额返回 503，修复后返回 200 和 30 张。另一账号在同一浏览器预占 2 张后，重启仍返回 28 张。显式配置优先，常规启动缺配置、开发密钥损坏均返回 `503 QUOTA_UNAVAILABLE`。

```sh
pnpm --filter @liuxianmao/server build
pnpm --filter @liuxianmao/server exec node --test --test-name-pattern=BUG-107 test/server.test.ts
```
