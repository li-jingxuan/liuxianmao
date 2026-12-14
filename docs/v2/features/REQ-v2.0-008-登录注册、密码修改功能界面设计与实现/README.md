# REQ-v2.0-008 登录/注册、密码修改功能界面设计与实现

[官网发布入口](../../design-baseline/README.md#发布入口与复核范围) · [首页与写谱会话](../../design-baseline/editor.md#工作台与会话) · [飞书 v2.0 第 9 行](https://pcnhehlhivqu.feishu.cn/wiki/UEivw1G7Liuaqnk20d1cqCoxnHb?sheet=YI8cBH&range=A9:K9) · [打开离线交互稿](index.html)

**官网已实现登录、注册、修改用户名和密码管理。** 离线稿中的「待接入」仅对应原型评审阶段。正式页面通过 [SiteNav](../../../../apps/website/components/marketing/site-chrome.tsx) 挂载[账号入口](../../../../apps/website/components/marketing/account/account-entry.tsx)，由[账号弹窗](../../../../apps/website/components/marketing/account/auth-dialog.tsx)调用[认证接口](../../../../apps/website/lib/auth/api.ts)。

## 代码入口与状态归属

- [认证接口](../../../../apps/website/lib/auth/api.ts)通过[公共 HTTP 模块](../../../../apps/website/lib/http/client.ts)提交 JSON 请求，支持同源代理与带 Cookie 的跨端口直连。账号模块设置 20 秒超时，分别解释访客、登录失败、操作限频和退出确认。联系方式归一化和新密码校验见[输入规则](../../../../apps/website/lib/auth/validation.ts)。
- [会话管理](../../../../apps/website/components/marketing/account/use-account-session.ts)负责刷新身份、跨标签页同步和退出。[验证码记录](../../../../apps/website/components/marketing/account/use-auth-attempts.ts)跟随导航存活，按联系方式保留重发时间和错码次数。关窗只清空输入草稿，切换账号后丢弃旧记录。
- 首页和下载页只在浏览器有登录提示时查询 `/api/auth/me`。`localStorage` 只记录是否需要恢复，不保存账号资料或凭据，身份由服务端确认。退出成功或确认会话失效后清除提示。查询失败时显示可点击的「登录 / 注册」，下次刷新仍可恢复。清除或禁用本地存储后需要重新登录。
- [表单逻辑](../../../../apps/website/components/marketing/account/use-auth-form.ts)负责提交、错误提示和焦点。[提交校验](../../../../apps/website/components/marketing/account/validation.ts)按当前表单模式构造请求参数，确认密码仅在本地比较。

## 本地开发

仓库根目录运行 `pnpm exec turbo run dev --filter=@liuxianmao/website --filter=@liuxianmao/server`。需要同时启动 Next 和 Koa。仅启动官网无法完成发码。

- 从 `http://localhost:3000` 访问时，开发页面默认直连 `http://localhost:3100`。JSON 请求先由服务端响应 `OPTIONS` 预检，再执行 `POST /api/auth/send-code`。发码通道未配置时服务端返回 503。
- 从 `http://127.0.0.1:3000` 访问或显式设置 `NEXT_PUBLIC_API_BASE_URL=''` 时走 Next 同源代理。开发代理默认转发到 `127.0.0.1:3100`，自定义后端端口时同步设置官网的 `LXM_DEV_SERVER_PORT`。跨端口直连可显式设置 `NEXT_PUBLIC_API_BASE_URL`，页面和接口应使用相同主机名。
- `--dev` 仅在本机回环使用独立的 `lxm-dev` Cookie。生产沿用官网 HTTPS 和 `__Secure-lxm`。在[浏览器联调脚本](../../../../apps/website/tests/auth-integration.browser.mjs)后追加 `--dev-cors` 或 `--dev-proxy` 可分别验收直连和代理，省略参数则验收官网 HTTPS。三种模式都使用临时数据库和模拟收发。

## 官网验收

1. 用新浏览器环境访问首页 `/` 和下载页 `/download`，确认不自动请求 `/api/auth/me`，写谱和下载无需登录。点「登录 / 注册」，用大陆手机号或邮箱获取验证码。新联系方式验码通过后自动注册，已有账号直接登录，均留在原页。手机和邮箱对应独立账号。
2. 未设置用户名时导航显示脱敏联系方式。点账号 →「修改用户名」→「保存」，刷新或切换到下载页后仍显示新名字。用户名仅供展示，登录仍用手机号或邮箱。
3. 首次设密可跳过。点账号 →「设置密码」或「修改密码」，在 [Ant Design 密码表单](../../../../apps/website/components/marketing/account/password-form.tsx)输入 7 或 33 个字符后移开焦点，应立即提示长度错误。新密码为 8 至 32 个字符且不能全为空白，确认密码失焦时检查是否一致。退出后用「密码登录」重新登录，仍可切回验证码登录。
4. 用两个独立浏览器会话登录同一账号。在一个会话点「修改密码」，输错当前密码应能原地重试。成功后本页保持登录，另一个会话刷新后需重新登录。确认旧密码失效、新密码可用。
5. 登录后刷新只查询一次 `/me`。模拟 403、503 或网络中断，确认「登录 / 注册」直接打开弹窗，恢复网络后刷新可显示原账号。退出成功或 `/me` 返回 401 后，再刷新不应发起查询。见[导航回归用例](../../../../apps/website/tests/marketing-auth.browser.mjs)。

服务端认证测试 14 项已通过。官网重构后通过[认证接口与输入](../../../../apps/website/tests/marketing-auth.test.ts) 5 项、[限频状态](../../../../apps/website/tests/auth-attempts.test.ts) 7 项、[表单校验](../../../../apps/website/tests/auth-form-validation.test.ts) 3 项、类型检查和 Chrome 模拟响应检查（1440 × 900、1440 × 768、1680 × 1050）。

[本地跨端联调](../../../../apps/website/tests/auth-integration.browser.mjs)已通过。Chrome 1440 × 900 下，官网 Next 开发页面分别通过本机跨端口直连、Next 同源代理和同源 HTTPS 连接真实 Koa 和临时 SQLite。跨端口发码时 Koa 收到浏览器的 `OPTIONS` 并返回 204，随后 `POST /api/auth/send-code` 返回 201。短信和邮件通道均为模拟，未访问生产环境或实际发码。

- 首页和下载页均返回 200。手机和邮箱分别自动注册，改名后刷新仍显示各自的用户名。首次设密和密码登录成功。
- 改密后当前会话和独立邮箱账号保持登录，同一手机号的另一会话访问 `/me` 返回 401。旧密码登录返回 401，新密码登录成功。退出返回 204，刷新后显示游客入口。

## 离线交互稿（历史评审）

基于 `v2.0` 分支 `c4a5eaf`，对应飞书 D9 的登录、注册与密码修改需求及 F9 的交互稿要求。

在本地仓库中用浏览器打开 `index.html`，视口宽度从 1440px 起。直接引用官网公开素材，无需启动服务。浅蓝色演示区只供评审，点击示例即可填入。请勿输入真实信息。页面不联网、不发码、不写入浏览器存储，示例账号和展示名仅在本页内存中保留，刷新即可复原。

### 从哪里登录

[首页](../../../../apps/website/app/page.tsx)与[下载页](../../../../apps/website/app/download/page.tsx)共用 [SiteNav](../../../../apps/website/components/marketing/site-chrome.tsx)。在「编辑器下载」右边加「登录 / 注册」，沿用[官网样式](../../../../apps/website/components/marketing/site.module.scss)的 440px 对话框与品牌蓝。原有写谱和下载入口不要求登录。原型只演示这两页的账号流程，编辑与文件下载保留入口示意。

登录后回到原页。按本轮反馈，导航优先展示用户名，未设置时显示脱敏手机号或邮箱。菜单保留完整用户名和脱敏联系方式，首项是「修改用户名」，其后是密码操作和退出。登录响应无法判断是否首次注册，统一提示「登录成功」。手机和邮箱分别对应独立账号。

### 评审路径

1. 首页点「登录 / 注册」→「示例手机」→「获取验证码」→「填入 012345」→「登录 / 注册」。首个演示码保留前导零，重发时用最新显示的码。换「新邮箱」也可走自动注册。
2. 点右上角账号 →「修改用户名」→ 输入「指尖小调」→「保存」。导航和菜单同步更新。再次打开会预填原名，取消、关闭或按 Esc 均放弃草稿。可在「模拟状态」选择保存失败，核对草稿保留后重试。长名在导航省略，菜单可读全名。
3. 点账号 →「设置密码」→「填入新密码 Guitar2026」→「设置密码」。退出后切到下载页，选「密码登录」。切换至「示例邮箱」应显示独立账号，换回手机应保留原名。忘记密码可切回验证码登录。
4. 点「模拟状态」尝试错码重输、超时重试、跳过冷却后重发、登录过期和其他设备先设置密码。按 Tab 移动，左右键切换登录方式，上下键选择账号菜单项，Enter 提交，Esc 返回账号入口。
5. 已设密码的账号菜单中点标有「待接入」的「修改密码」。填入当前密码和新密码，确认后模拟修改。退出可用新示例密码重新登录。刷新还原全部示例。

### 原型自验

Chromium 离线验收通过。1440 × 900 检查无名账号、预填、取消、保存、失败重试、空白与超限提示。1440 × 768 检查键盘操作及 20 字长名，导航省略且菜单可读全名。1680 × 1050 检查下载页编辑和原地返回。换账号后名字互不影响，刷新恢复默认状态。

已回归手机与邮箱验码、密码登录、设密、模拟改密及退出，覆盖发码失败、限频、超时、过期、连续五次错码与首次设密冲突。未发现横向溢出、外部请求、控制台报错或浏览器存储写入。以上结果仅覆盖原型，不含线上联调。

## 官网接口与恢复方式

[REQ-v2.0-006](../REQ-v2.0-006-注册登录能力/README.md) · [认证路由](../../../../apps/server/src/auth/routes.ts#L76) · [认证逻辑](../../../../apps/server/src/auth/service.ts) · [服务端用例](../../../../apps/server/test/auth.test.ts)

| 操作           | `/api/auth` 下的现有接口                                       | 交互与恢复方式                                                                                                                                        |
| -------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 获取验证码     | `POST /send-code`，`kind`、`target`                            | 中国大陆手机号或邮箱。按 `resendAfter` 倒计时，通常 60 秒，按 `expiresAt` 判断 5 分钟有效期。429 保留旧码，502 发送失败使旧码失效，503 提示稍后再试。 |
| 验证码登录     | `POST /login`，`method=code`、`requestId`、六位字符串 `code`   | 验码通过才登录或自动注册。错码 5 次或过期后重新获取，核验超时可重试原码。                                                                             |
| 密码登录       | `POST /login`，`method=password`、`kind`、`target`、`password` | 未注册、未设密码、密码错误统一提示账号或密码错误。切回验证码时保留联系方式。                                                                          |
| 账号状态与退出 | `GET /me`、`POST /logout`                                      | 优先显示用户名，未设置时显示脱敏手机号或邮箱。按 `hasPassword` 区分设密和改密。退出仅结束当前会话。                                                   |
| 首次设置       | `POST /set-password`，仅传 `password`                          | 8 至 32 个字符且不能全为空白，重复输入仅作本地校验。401 重新登录，409 保留原密码并更新菜单。                                                          |

登录、`/me` 和保存用户名均返回含 `username` 的用户信息，未设置时为 `null`。`POST /set-username` 提交 `username`，去首尾空白后须为 1 至 20 个 Unicode 码点，可重名。

`POST /change-password` 提交 `currentPassword`、`newPassword`，确认密码仅在本地比对。当前密码错误、新旧相同或新密码不合规返回 400，尚未设密返回 409。成功返回 `{"hasPassword":true}`，保留当前会话且不续期，撤销同账号其他会话。忘记密码可用验证码登录，暂不提供密码重置。
