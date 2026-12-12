# REQ-v2.0-006 注册登录服务端技术方案

六线猫使用手机号或邮箱验证码注册和登录。用户第一次验证通过时创建账号，再次验证同一手机号或邮箱时进入原账号。已登录的用户可以验证并绑定另一种联系方式，绑定后两个入口都能登录到同一个账号。

首版先接通阿里云短信认证，再接阿里云邮件推送。两条通道共用注册、绑定和登录态逻辑。方案只覆盖服务端 API，复用现有的 Koa、SQLite 和 Drizzle。 [服务端基础框架](../REQ-v2.0-004-轻量服务器基础框架/README.md)

## 表结构

四张表落在现有 `server.sqlite`，用 Drizzle 生成迁移。表内时间统一存 Unix 毫秒。 [现有表定义](../../../../apps/server/src/db/schema.ts)

### `auth_users` 账号

| 字段         | 类型与约束      | 用途          |
| ------------ | --------------- | ------------- |
| `id`         | `TEXT`，主键    | 六线猫账号 ID |
| `created_at` | `INTEGER`，必填 | 注册时间      |

### `auth_identities` 已验证的联系方式

| 字段            | 类型与约束                         | 用途                                  |
| --------------- | ---------------------------------- | ------------------------------------- |
| `user_id`       | `TEXT`，必填，关联 `auth_users.id` | 所属账号                              |
| `kind`          | `TEXT`，必填，`phone` 或 `email`   | 联系方式类型                          |
| `value_hash`    | `TEXT`，必填                       | 标准化联系方式的摘要，用来查账号      |
| `display_value` | `TEXT`，必填                       | 给 API 返回的脱敏值，如 `138****0000` |
| `verified_at`   | `INTEGER`，必填                    | 验证绑定时间                          |

用 `(kind, value_hash)` 作联合主键，保证一个手机号或邮箱只属于一个账号。对 `(user_id, kind)` 加唯一约束，首版每个账号可绑定一个手机号和一个邮箱。

### `auth_verification_requests` 验证码请求

| 字段                       | 类型与约束                               | 用途                                                |
| -------------------------- | ---------------------------------------- | --------------------------------------------------- |
| `id`                       | `TEXT`，主键，服务端随机生成             | 本次发码的请求 ID，短信也用它关联阿里云发码和验码   |
| `kind`、`target_hash`      | `TEXT`，均必填                           | 渠道及收件地址或号码的摘要                          |
| `purpose`                  | `TEXT`，必填，`login` 或 `bind`          | 验证后登录或绑定                                    |
| `user_id`                  | `TEXT`，绑定时必填并关联 `auth_users.id` | 发起绑定的账号                                      |
| `code_hash`                | `TEXT`，可空                             | 邮箱验证码摘要                                      |
| `status`                   | `TEXT`，必填                             | `sending` 正在发送，`ready` 可验证，`closed` 已结束 |
| `attempt_count`            | `INTEGER`，默认 `0`                      | 本次请求已提交的核验次数                            |
| `created_at`、`expires_at` | `INTEGER`，均必填                        | 发起时间及过期时间                                  |

手机号码统一成 `+86` 格式，邮箱去除首尾空白并统一大小写。联系方式和邮箱验证码均用服务端密钥计算摘要，验证码摘要包含请求 ID。因此客户端验码时要再提交一遍联系方式，数据库只需保存摘要和脱敏展示值。

### `auth_sessions` 登录会话

| 字段         | 类型与约束                         | 用途                         |
| ------------ | ---------------------------------- | ---------------------------- |
| `token_hash` | `TEXT`，主键                       | 随机会话值的摘要             |
| `user_id`    | `TEXT`，必填，关联 `auth_users.id` | 登录账号                     |
| `expires_at` | `INTEGER`，必填                    | 会话过期时间，首版建议 30 天 |

退出时删除当前会话。验证时直接检查记录的到期时间，过期请求和会话可以批量清理。

## API 与实现流程

| 接口                                                     | 提交内容                                | 成功结果                                                         |
| -------------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------- |
| `POST /api/auth/verification-requests`                   | `kind`、`value`，`purpose` 默认 `login` | `201`，返回 `requestId`、`expiresAt`、`resendAfter`              |
| `POST /api/auth/verification-requests/:requestId/verify` | `value`、`code`，六位验证码用字符串传递 | `200`，返回账号 ID 和脱敏后的联系方式。登录时同时下发会话 Cookie |
| `GET /api/auth/me`                                       | 会话 Cookie                             | `200`，返回相同的账号信息。没有有效会话时返回 `401`              |
| `POST /api/auth/logout`                                  | 会话 Cookie                             | `204`，删除当前会话并清除 Cookie，重复退出也可成功               |

1. **发送验证码。** 校验手机号或邮箱格式，再按联系方式和 IP 检查发送频率。对同一个目标，60 秒后才允许重发。服务端先写 `sending` 记录并关闭旧请求，再调用阿里云。验证码自发起发送起最多有效 5 分钟，阿里云受理后才把记录改为 `ready`。发送失败则关闭本次请求，返回 `502`。已注册和未注册的用户收到相同格式的发码响应。
2. **核验验证码。** 检查请求为 `ready` 且未过期，并确认提交的联系方式和本次请求一致。每个请求可核验 5 次，用完需重新发码。手机号交给阿里云核验，邮箱在服务端比对摘要。错误、过期和已使用统一返回 `400`。触发发送频率限制时返回 `429` 和可重试时间。
3. **注册或登录。** 核验通过后，在一次数据库事务里关闭请求、按联系方式查找或创建账号、写入会话。关闭时再次检查请求仍然可用，保证同一验证码只能完成一次操作。提交成功后才写 Cookie。发送和核验按同一联系方式串行处理，调用阿里云期间无需持有数据库事务。
4. **绑定另一种方式。** 已登录用户用 `purpose=bind` 发码。发码和验码时都检查登录状态，核验必须由发起绑定的账号完成。核验通过后把联系方式绑定到该账号，继续使用当前会话。已经绑定到本账号时直接返回成功。已属于别的账号，或本账号已有同类型的不同联系方式时，关闭本次请求并返回 `409`。

Nginx 将官网 HTTPS 下的 `/api/auth/` 转发到现有 Koa 服务。会话 Cookie 设置 `HttpOnly`、`Secure` 和 `SameSite=Lax`，修改状态的浏览器请求检查官网来源，认证响应禁用缓存。IP 限频取 Nginx 覆盖写入的客户端地址。短信再设一个全站日发送上限，控制试运行费用。服务日志保留请求 ID 和调用结果，联系方式、验证码、Cookie 和密钥不入日志。 [现有路由入口](../../../../apps/server/src/router/index.ts) · [Nginx 配置](../../../../deploy/aliyun-v2/nginx.conf)

## 阿里云接入

### 短信认证

个人实名认证账号可在「号码认证服务」开通「短信认证」，使用控制台提供的预置签名和验证码模板。六线猫服务端通过阿里云 Node.js SDK 调用两个接口。首版只发中国大陆号码。 [个人开发者接入指南](https://help.aliyun.com/zh/pnvs/use-cases/sms-verify-for-individual-developers)

- **发送。** 调用 `SendSmsVerifyCode`，传手机号、预置签名及模板。用 `##code##` 占位，让阿里云生成六位数字码，设置 `ValidTime=300`、`DuplicatePolicy=1`，重发时使旧码失效。将本地请求 ID 作为 `OutId`，设置 `ReturnVerifyCode=false`。 [发送接口](https://help.aliyun.com/zh/pnvs/developer-reference/api-dypnsapi-2017-05-25-sendsmsverifycode)
- **核验。** 调用 `CheckSmsVerifyCode`，传同一手机号、`OutId` 和用户提交的验证码。如配置了方案名，两次调用使用同一个值。阿里云返回 `Model.VerifyResult=PASS` 才算验码通过。`OutId` 用于关联调用，能否核验本次请求由本地的状态、有效期和联系方式检查决定。 [核验接口](https://help.aliyun.com/zh/pnvs/developer-reference/api-dypnsapi-2017-05-25-checksmsverifycode)

### 邮件推送

在 DirectMail 控制台配置发信域名和发信地址，按控制台提示完成 DNS 验证。服务端随机生成六位验证码，保存摘要，再调用 `SingleSendMail` 发出一封事务邮件，正文只写六线猫、验证码和有效时间。验码由六线猫服务端完成。 [发信配置](https://help.aliyun.com/zh/direct-mail/getting-started/simplified-procedure-of-configuring-email-delivery) · [单封发送接口](https://help.aliyun.com/zh/direct-mail/api-dm-2015-11-23-singlesendmail)

阿里云访问凭据、短信签名和模板、邮件发信地址及摘要密钥通过服务端运行配置注入。为阿里云调用授予所需接口权限即可。短信每月计费用量不超过 1,000 条时按 ¥0.06/条，核验免费。邮件按量 ¥2/千封。 [短信定价](https://help.aliyun.com/zh/pnvs/product-overview/product-pricing) · [邮件计费](https://help.aliyun.com/zh/direct-mail/billing-methods)

## 验收

- 手机号首次验码创建账号，再次验码取得同一账号。邮箱走相同流程，绑定后两种方式取得同一账号。
- 旧码、过期码和已使用的码均无法登录。并发提交同一正确验证码只成功一次。发送过快时服务端不会再次调用阿里云。
- 试绑另一个账号已占用的联系方式时返回冲突。退出后 `/api/auth/me` 返回 `401`。
- 用真实号码和邮箱各走一次发送与核验，确认预置短信签名、邮件送达及部署后的会话 Cookie。
