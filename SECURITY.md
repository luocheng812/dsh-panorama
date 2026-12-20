# 安全政策 / Security policy

运行台是只读的本机 DSH 插件：它不发起外部网络请求，不写会话日志，不改 profile 设置，不收集遥测。

## 数据边界

- Host 只注册一条需要 DSH 登录态的 `GET /api/dsh-view-overview/snapshot` 路由（`cache-control: no-store`）。
- 快照会显示 live 会话的标题、用户输入 / 助手文本 / 工具参数摘要、cwd、模型、Token 与耗时。任何能访问该 DSH 的已认证用户都能看到这些内容（DSH 按单用户主机设计，没有按会话的 ACL）。
- 不读取系统资源、凭据或其它插件私有数据；`automation` 不取 `prompt`，`mcp` 不取 `lastError`。
- 缺 service 或 service 抛错时，覆盖域返回 `available:false`（不当作 0）。

## 报告漏洞

请通过 [GitHub Issues](https://github.com/luocheng812/dsh-run-desk/issues)（或维护者私下渠道）报告，附复现步骤与影响范围；确认前不要公开利用细节。

## 支持范围

- 运行台 `2.5.0`，DSH `^0.3.0-rc.4`，Windows 实测。
