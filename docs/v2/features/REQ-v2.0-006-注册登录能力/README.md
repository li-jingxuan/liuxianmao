# REQ-v2.0-006 注册登录服务端技术方案

六线猫支持中国大陆手机号或邮箱登录。验证码正确时，已有账号直接登录，未注册的联系方式自动注册并登录。登录后可首次设置密码，以后用同一手机号或邮箱加密码登录，也可继续用验证码登录。

例如，手机注册后再用新邮箱验码登录，会得到独立的邮箱账号。额外绑定和账号合并留到后续个人中心。006 首版仅支持首次设密，[REQ-v2.0-008](../REQ-v2.0-008-登录注册、密码修改功能界面设计与实现/README.md#官网验收) 已增加修改用户名和凭当前密码改密。忘记密码可用验证码登录，暂不提供密码重置。

服务端复用[现有 Koa 框架](../REQ-v2.0-004-轻量服务器基础框架/README.md)，先接阿里云短信认证，再接邮件推送。

## 表结构

在[现有表定义](../../../../apps/server/src/db/schema.ts)中增加三张表，用 Drizzle 生成 SQLite 迁移，写入 `server.sqlite`。时间统一存 Unix 毫秒。

### `auth_users` 账号

| 字段                                        | 类型与约束                 | 用途                                                  |
| ------------------------------------------- | -------------------------- | ----------------------------------------------------- |
| `id`                                        | `TEXT`，主键               | 账号 ID                                               |
| `username`、`avatar_url`                    | `TEXT`，可空               | 用户名仅供展示，头像预留，均不参与登录                |
| `phone`、`email`                            | `TEXT`，各自可空、分别唯一 | 已验证的手机号、邮箱，至少一项非空                    |
| `password_hash`                             | `TEXT`，可空               | 未设置时为 `NULL`，设置后只存带随机盐的 Argon2id 哈希 |
| `created_at`、`updated_at`、`last_login_at` | `INTEGER`，必填            | 注册、最近更新、最近成功登录时间                      |

发码和登录统一校验格式，手机号转为 `+86` 格式，邮箱去首尾空白并转小写。缺失项存 `NULL`，用 `CHECK (phone IS NOT NULL OR email IS NOT NULL)` 约束账号。

### `auth_verification_requests` 验证码请求

| 字段                       | 类型与约束                | 用途                                              |
| -------------------------- | ------------------------- | ------------------------------------------------- |
| `id`                       | `TEXT`，主键              | 服务端随机生成的发码请求 ID                       |
| `kind`、`target`           | `TEXT`，必填              | `phone` 或 `email`，以及标准化后的联系方式        |
| `code_hash`                | `TEXT`，仅邮件必填        | 请求 ID 和验证码的带密钥摘要                      |
| `status`                   | `TEXT`，必填              | `sending` 发送中，`ready` 可验证，`closed` 已结束 |
| `attempt_count`            | `INTEGER`，必填，默认 `0` | 已确认的错码次数                                  |
| `created_at`、`expires_at` | `INTEGER`，必填           | 发起时间和过期时间                                |

`phone`、`email` 和 `target` 直接存明文，便于查询和去重，数据库或备份泄露时会暴露完整联系方式。限制两者的访问权限，接口只展示脱敏值，定期删除过期验证码请求和会话。

### `auth_sessions` 登录会话

| 字段         | 类型与约束                         | 用途                     |
| ------------ | ---------------------------------- | ------------------------ |
| `token_hash` | `TEXT`，主键                       | 随机会话值的摘要         |
| `user_id`    | `TEXT`，必填，关联 `auth_users.id` | 登录账号                 |
| `expires_at` | `INTEGER`，必填                    | 登录成功后固定 30 天到期 |

每次登录创建独立会话。鉴权时检查到期时间，访问和设置密码都不续期。退出只删除当前会话。

## 服务端 API

按 [BUG-109](../BUG-109-统一服务端API响应/README.md) 统一 JSON 响应。下表列出 HTTP 状态和成功时 `data` 内的业务字段。失败提示读取 `msg`，重发间隔读取 `data.resendAfter`。退出成功仍为空响应。

请求体用 `application/json`。`kind` 和 `target` 也可换为 `{"kind":"email","target":"me@example.com"}`。`expiresAt` 为 Unix 毫秒，`resendAfter` 为剩余冷却秒数。六位验证码按字符串传递。

| 接口                             | 用途                   | 请求示例                                                                                   | 成功响应                                                              |
| -------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| `POST /api/auth/send-code`       | 发送登录验证码         | `{"kind":"phone","target":"13800000000"}`                                                  | `201` `{"requestId":"r1","expiresAt":1800000300000,"resendAfter":60}` |
| `POST /api/auth/login`           | 验码登录，首次自动注册 | `{"method":"code","requestId":"r1","code":"012345"}`                                       | `200` 用户信息，写入会话 Cookie                                       |
| `POST /api/auth/set-password`    | 首次设置密码           | 会话 Cookie 和 `{"password":"ExamplePass2026"}`                                            | `200` `{"hasPassword":true}`                                          |
| `POST /api/auth/login`           | 已有账号密码登录       | `{"method":"password","kind":"phone","target":"13800000000","password":"ExamplePass2026"}` | `200` 用户信息，写入会话 Cookie                                       |
| `GET /api/auth/me`               | 只查询当前用户         | 会话 Cookie，无请求体                                                                      | `200` 用户信息                                                        |
| `POST /api/auth/set-username`    | 修改展示名             | 会话 Cookie 和 `{"username":"指尖小调"}`                                                   | `200` 更新后的用户信息                                                |
| `POST /api/auth/change-password` | 修改已有密码           | 会话 Cookie 和 `{"currentPassword":"ExamplePass2026","newPassword":"ExamplePass2027"}`     | `200` `{"hasPassword":true}`                                          |
| `POST /api/auth/logout`          | 退出当前会话           | 会话 Cookie，无请求体                                                                      | 清除 Cookie，重复退出也返回 `204`，无响应体                           |

两种登录、`/me` 和 `/set-username` 返回相同结构，例如 `{"id":"u1","username":null,"phone":"138****0000","email":null,"hasPassword":false}`。`username` 未设置时为 `null`，`hasPassword` 表示是否已设置密码。查询、改名、首次设密和改密均要求有效会话，否则返回 `401`。

## 处理规则

登录必须明确指定 `method` 为 `code` 或 `password`，缺失或非法返回 `400`。发码和登录按联系方式、IP 限频，短信另设全站日上限。限频返回 `429` 和 `resendAfter`，不调用阿里云，也不影响旧码。

1. **发码。** 同一目标的发码和验码串行处理，调用阿里云时不占用数据库事务。通过检查后关闭旧请求，写入 `sending`。有效期 5 分钟、冷却 60 秒，均从发起时计算。仅阿里云受理成功后改为 `ready`，响应不区分是否注册。发送失败关闭新请求，返回 `502` 和 `resendAfter`，不恢复旧码，冷却继续。
2. **验证码登录。** 按 `requestId` 读取 `kind` 和 `target`，只核验未过期的 `ready` 请求。无效请求或错码返回 `400`，第 5 次错码关闭请求。阿里云核验超时或结果不明返回 `502`，不计错、不关闭、不登录。验码通过后，在登录事务中仅对仍有效的请求执行 `ready` 到 `closed` 的条件更新。未更新到记录返回 `400`，成功才按目标查找或创建账号。
3. **首次设置密码。** 账号只取自会话。新密码须为 8 至 32 个 Unicode 码点，不能全为空白，否则返回 `400`。登录和改密时核验当前密码仍允许旧版最长 128 个码点。仅在 `password_hash IS NULL` 时写入哈希并更新 `updated_at`。重复或并发设置只有首次成功，已设置返回 `409`，保留原密码和会话。
4. **密码登录。** 按联系方式查已有账号并校验密码。账号不存在、未设密码或密码错误统一返回 `401` `{"code":401,"data":{"errorCode":"AUTH_ERROR"},"msg":"账号或密码错误"}`，不注册、不发码。
5. **修改用户名。** 去首尾空白后须为 1 至 20 个 Unicode 码点，否则返回 `400`。允许重名。
6. **修改密码。** 未设密返回 `409`。当前密码错误、新旧相同或新密码不符合首次设密规则返回 `400`。成功时在同一事务中更新密码并撤销同账号其他会话，当前会话不续期。首次设密保留所有会话。改名和改密分别按账号、IP 限频，超限返回 `429` 和 `resendAfter`。

两种登录均在同一 SQLite 事务内更新 `last_login_at`、`updated_at` 并创建会话。写入失败则整体回滚，包括本次验证码请求的关闭和新账号创建。提交成功后才下发 Cookie。

## 官网 HTTPS 接入

在 [Nginx 配置](../../../../deploy/aliyun-v2/nginx.conf) 中为 `/api/auth/` 增加到 [Koa 路由](../../../../apps/server/src/router/index.ts) 的转发，覆盖写入 `X-Forwarded-Proto` 和 `X-Forwarded-For`。确保 Koa 只接受可信代理转发后，在 [服务入口](../../../../apps/server/src/server.ts) 开启 `app.proxy`，让 Koa 识别外部 HTTPS 并使用代理传入的客户端 IP 限频。

会话 Cookie 设置 `HttpOnly`、`Secure`、`SameSite=Lax` 和 `Path=/api`，与会话同时到期。[识谱登录与每日额度](../REQ-v2.0-011-AI图片识谱登录与每日额度/server.md)接入后，`/api/auth/me` 将旧路径 `/api/auth` 的有效会话迁移到 `/api`，不续期，退出时清除两条路径。修改状态的浏览器请求检查官网来源，认证响应禁用缓存。密码及其哈希绝不回传或记入日志。日志只记请求 ID 和结果，不记联系方式、验证码、Cookie 或密钥。

## 阿里云接入

### 短信认证

本地开发在 `apps/server/.env` 中配置 `AUTH_ACCESS_KEY_ID`、`AUTH_ACCESS_KEY_SECRET` 和 `AUTH_SMS_SIGN`。签名名称从[赠送签名配置](https://dypns.console.aliyun.com/smsCertParamsConfig/sign)选择，登录注册模板 `AUTH_SMS_TEMPLATE` 默认使用 `100001`。修改环境文件后重启服务端，检查 `auth.channels` 的 `smsConfigured` 和 `missingSmsConfig`。该日志只表示本地通道初始化结果，不能确认云端权限或短信送达。

签名或凭据为空时，手机号发码返回 `503 发码服务未配置`，不会调用阿里云或写入短信冷却记录。已初始化通道但上游发送失败时返回 `502 验证码发送失败`。请勿在日志或工单中粘贴密钥。

按[个人开发者指南](https://help.aliyun.com/zh/pnvs/use-cases/sms-verify-for-individual-developers)开通短信认证，用预置签名和模板调用 [SendSmsVerifyCode](https://help.aliyun.com/zh/pnvs/developer-reference/api-dypnsapi-2017-05-25-sendsmsverifycode)。阿里云生成六位数字码，有效期 300 秒，重发使旧码失效。用请求 ID 作为 `OutId` 关联发码和 [CheckSmsVerifyCode](https://help.aliyun.com/zh/pnvs/developer-reference/api-dypnsapi-2017-05-25-checksmsverifycode) 核验，仅 `Model.VerifyResult=PASS` 算通过。

### 邮件推送

本地首次配置可参考 [apps/server/.env.example](../../../../apps/server/.env.example)。邮件和短信共用阿里云凭据，邮件另需填写 `AUTH_MAIL_FROM` 和 `AUTH_MAIL_KEY`。前者是已启用的发信地址，后者是独立的随机摘要密钥，至少 32 个字符。可用 `openssl rand -hex 32` 生成一次并妥善保存。更换密钥会使未使用的邮箱验证码失效。邮件标题和正文由服务端直接传入，无需配置邮件模板。

在 DirectMail 完成[发信域名、地址和 DNS 配置](https://help.aliyun.com/zh/direct-mail/getting-started/simplified-procedure-of-configuring-email-delivery)。服务端安全随机生成六位数字码，保存摘要，用 [SingleSendMail](https://help.aliyun.com/zh/direct-mail/api-dm-2015-11-23-singlesendmail) 发送验证码和有效期，验码时比对摘要。

服务端运行配置注入阿里云凭据、短信签名和模板、发信地址及邮件验证码摘要密钥。凭据仅授予所需接口权限。费用见[短信定价](https://help.aliyun.com/zh/pnvs/product-overview/product-pricing)和[邮件计费](https://help.aliyun.com/zh/direct-mail/billing-methods)。

## API 验收

- 官网 HTTPS 下用真实手机和邮箱分别收码。未受理或未验码成功不建账号，首次验码登录得到独立账号，再次登录回到各自原账号。登录和 `/me` 返回一致，联系方式脱敏，初始 `hasPassword` 为 `false`。
- 60 秒内重发返回 `429`，旧码仍有效。冷却后重发使旧码失效，即使发送失败返回 `502` 也不恢复，仍需等待本次冷却。
- 核验超时不计错，第 5 次错码、过期或已用后均不能登录。并发提交同一正确码只创建一个会话，会话写入失败时请求关闭和新账号创建一并回滚。
- 无会话设置密码返回 `401`，不合规返回 `400`，首次成功后 `/me` 显示 `hasPassword` 为 `true`。重复设置返回 `409`。手机和邮箱账号分别用原密码或验证码登录均能回到各自账号。
- 未注册、未设密码、密码错误均返回相同的 `401`，不新增账号或会话。确认库内只存密码哈希，响应和日志均无密码或哈希。
- 确认 `Secure` Cookie 可回传。重复退出均返回 `204`，随后 `/me` 返回 `401`，其他会话不受影响。登录满 30 天即失效，期间访问或设置密码不续期。
