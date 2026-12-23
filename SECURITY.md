# 安全政策 / Security policy

全景是本机 DSH 插件：会话 / 系统数据只读，不发起外部网络请求，不写会话日志，不收集遥测。唯一写路径是设置 tab 的「DSH 配置」——通过 DSH 官方 `settings.mutate()` 修改插件 schema 声明为 volatile 的字段（写入 profile patch）。

## 数据边界

- Host 注册两条需要 DSH 登录态的 exact fetch 路由（`cache-control: no-store`）：`GET /api/dsh-panorama/snapshot`（只读快照）与 `GET/POST /api/dsh-panorama/config`（DSH 配置）。
- 配置写入只允许 `settings.describe({ redactSecrets: true })` 暴露的 volatile 字段（Host 二次校验类型 / 范围 / 枚举）；POST 拒绝 `sec-fetch-site: cross-site`、要求 `application/json`；`role('secret')` 字段不下发（只有 `secretSet` 状态），并按 `apiKey` / `token` / `password` / `authorization` 等精确键名与 `clientToken` / `authSecret` 等字符串后缀名兜底剔除（含嵌套对象与 base / default；数值 / 布尔计数器不误伤），命中的字段降为 `secretSet` 只读且不可写入；revision 冲突返回 409，不覆盖并发改动。
- 配置读取只读当前 profile 的 `configEditor.configuration()`（不接受客户端路径）；`documentPath` / `profile` 为服务自带的事实，其余条目只展示 schema 脱敏摘要。
- 快照会显示 live 会话的标题、用户输入 / 助手文本 / 工具参数摘要、cwd、模型、Token 与耗时。任何能访问该 DSH 的已认证用户都能看到这些内容（DSH 按单用户主机设计，没有按会话的 ACL）。
- 不读取系统资源、凭据或其它插件私有数据；`automation` 不取 `prompt`，`mcp` 不取 `lastError`。
- 缺 service 或 service 抛错时，覆盖域返回 `available:false`（不当作 0）。

## 报告漏洞

请通过 [GitHub Issues](https://github.com/luocheng812/dsh-panorama/issues)（或维护者私下渠道）报告，附复现步骤与影响范围；确认前不要公开利用细节。

## 支持范围

- 全景 `0.1.0`（原型），DSH `^0.3.0-rc.4`，Windows 实测。
