# 架构（运行台 / Run desk · v2.5.0）

> 以 2.5.0 为准。运行台是 DSH 的只读跨会话值班台：Host 半部分读 DSH live 状态生成快照，Client 半部分在侧栏渲染「总览 / 过程」。

## 1. 一句话

**一个 DSH 原生「单包双端」插件**：`index.js`（Host，ESM）向 DSH Connection 注册一条只读、需登录态的 `GET /api/dsh-view-overview/snapshot` 路由；`client.js`（浏览器）由 13 个 `src/*.js` 片段确定性拼接而成，通过 DSH Client ModuleLoader 注册，占用 `sidebar.panellist` 与 `main` 两个 slot。全程只读：不写会话、不 approva、不改 profile 设置、无外网请求。

## 2. 分层

| 层          | 文件                                                                                  | 职责                                                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Host        | `index.js`                                                                            | `apply(ctx)` 注册/释放路由；读取 live 会话事件、summary/usage/上下文/子智能体/后台任务；追加 `automation` / `plugins` / `mcp` 只读域 |
| 路由        | `index.js`                                                                            | 一条 `connection.fetch.register({ kind: 'exact', path: ROUTE, ownerAuthenticated: true, fetch })`；`cache-control: no-store`         |
| Client 入口 | `src/10-page.js`                                                                      | `window.__ModuleLoader__.load({ id: 'dsh-run-desk', factory })`；`apply(ctx)` 注册 locale、2 个 slot，返回 disposer                  |
| 数据归一    | `src/04a-data.js` `04b-data.js` `04c-data.js`                                         | 事件 → 会话摘要、阶段、Token、上下文、活动桶、过程轮次                                                                               |
| 组件        | `src/05-charts.js` `06-sidecards.js` `07-session.js` `08-sidebars.js` `09-process.js` | 此刻条、脉博、会话卡、覆盖边界、过程时间线、stats 卡                                                                                 |
| 样式        | `src/03-css.js`                                                                       | 内联 CSS；全部走 DSH `--dsw-alias-*` / `--ov-*` token，含 `prefers-reduced-motion`                                                   |
| i18n        | `src/01-i18n.js` `locale/{zh,en}.json`                                                | UI 双语字典；locale 的 `meta.*` 供插件页展示                                                                                         |
| 构建        | `scripts/build-client.mjs`                                                            | `src/*.js` 按文件名排序、两空行连接 → `client.js`（不手改产物）                                                                      |

## 3. 数据流

```
DSH 内存中的 live sessions / events
        │  read APIs (connection / session services)
        ▼
index.js  apply(ctx) → GET /api/dsh-view-overview/snapshot (owner-auth, no-store)
        │ JSON: sessions, activity, totals, process, automation, plugins, mcp
        ▼
client.js  fetch → normalize (04*-data.js) → render Overview / Process
        │  用户动作：切视图 / 筛会话 / 展开步骤（全部只读，不发送写请求）
        ▼
侧栏入口（sidebar.panellist）+ 主区（main）
```

## 4. 安全边界

- 单路由、`GET`、需要 DSH 登录态（owner-authenticated exact fetch）；`cache-control: no-store`。
- 快照只含读字段：标题、文本 / 工具参数摘要（160–220 字）、cwd、模型、Token、耗时；不取 `prompt` / `lastError`。
- `automation` / `plugins` / `mcp` 三域对 missing service 或抛错返回 `available:false`（不是 0）。
- Client 不写 DOM 之外的状态、不用 `dangerouslySetInnerHTML` / `eval`、不发外网请求、不写 `localStorage` 以外的存储。
- 具体数据项与限制见 [DETAIL.md](DETAIL.md)；漏洞报告见 [../SECURITY.md](../SECURITY.md)。

## 5. 目录

```
index.js                 Host 半部分
client.js                生成物（build-client 输出）
src/00-header.js … 10-page.js  13 个 Client 片段（顺序即执行顺序）
cordis.patch.yml         bundle patch：插入 dsh-run-desk:overview 行
locale/zh.json, en.json  meta.title / meta.description
icon.svg                 36×36 应用图标（屏中脉 v4）
docs/                    ARCHITECTURE · DETAIL · INSTALL · PUBLISHING · screens
test/                    53 个 node:test 用例（host-*.test.mjs + client-static.test.mjs）
scripts/                 build-client · check-syntax · verify-package · release-manifest
.github/workflows/ci.yml Node 20/22 × ubuntu/windows
```

## 6. 设计取舍

- **只读**是产品底线：所有读路径都不得触发“停止 / 审批 / 继续”等写动作；页面上的筛选与展开只改本地组件状态。
- **snapshot 派生在 Host 做**：Client 只拿归一后的结构，避免把 DSH 事件格式泄漏到 UI；完整事件留在 Host 侧。
- **无打包器**：Client 是纯 `React.createElement` + 常量字符串拼接，构建可复现、可读、可审计（`npm run check` 校验 `client.js == src`）。
- **可访问性**：tab 键盘 ←/→/Home/End；脉搏可聚焦后逐分钟键盘查看；reduced-motion 生效。
- **诚实边界**：缺 service 明确 `available:false` 而非 0；过程时间线明确标注截断。

## 7. 测试与规范

- `npm test`：53 个用例（Host 生命周期、快照、边界/幽灵轮次回归、真实日志口径、覆盖域、客户端静态断言）。
- `npm run lint`：ESLint 9 flat config（`eslint.config.mjs`），`--max-warnings=0`。
- `npm run format:check`：Prettier 3（`.prettierrc.json`；`src` 为拼接片段，不进 Prettier）。
- CI：`.github/workflows/ci.yml`（Node 20/22 × ubuntu/windows）跑 `check + lint + format:check + test + verify + npm pack --dry-run`。
