# 架构（全景 / Panorama · v0.1.0 原型）

> 以 0.1.0 原型为准。全景是 DSH 的只读跨会话值班台：Host 半部分读 DSH live 状态生成快照，Client 半部分渲染「一套骨架 · 两套主题 · 四个 tab（此刻 / 会话 / 系统 / 设置）」。

## 1. 一句话

**一个 DSH 原生「单包双端」插件**：`index.ts` + 11 个 `host/*.ts` → `index.js` + `host/*.js`（Host，ESM）向 DSH Connection 注册一条只读、需登录态的 `GET /api/dsh-panorama/snapshot` 路由；`client.js`（浏览器）由 14 个 `src/*.ts` 片段经严格 TS 编译后确定性拼装而成，通过 DSH Client ModuleLoader 注册，占用 `sidebar.panellist`、`main`、`conversation.session.panel.section`、`settings.section` + `settings.section.icon` 四个 slot 类型。全程只读：不写会话、不审批、不改 profile 设置、无外网请求。

## 2. 分层

| 层          | 文件                                                                             | 职责                                                                                                                                                                         |
| ----------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Host        | `index.ts` + `host/*.ts` → `index.js` + `host/*.js`（生成物）                    | `apply(ctx)` 注册/释放路由；读取 live 会话事件、summary/usage/上下文/子智能体/后台任务；追加 `automation` / `plugins` / `mcp` 只读域                                         |
| 路由        | `index.ts` → `index.js`（生成物）                                                | 一条 `connection.fetch.register({ kind: 'exact', path: ROUTE, ownerAuthenticated: true, fetch })`；`cache-control: no-store`                                                 |
| Client 入口 | `src/10-page.ts`                                                                 | `window.__ModuleLoader__.load({ id: 'dsh-panorama', factory })`；`apply(ctx)` 注册 locale、2 个 slot，返回 disposer                                                          |
| 数据归一    | `src/04a-data.ts` `04b-data.ts` `04c-data.ts`                                    | 事件 → 会话摘要、阶段、Token、上下文、活动桶、过程轮次                                                                                                                       |
| 组件        | `src/05-charts.ts` `07-session.ts` `08-sidebars.ts` `09-process.ts` `10-page.ts` | 此刻条、需要你、今天/主线之外、脉搏、会话卡、会话轨道 + 时间线 + 四张检查器、四个 tab 的页骨架；`06-sidecards.ts` 在 0.1.0 起已退役（仅注释）                                |
| 样式        | `src/03-css.ts`                                                                  | 内联 CSS；0.1.0 在根上以 `[data-theme=light                                                                                                                                  | dark]`覆盖`--pano-*`（无 hex）+ `[data-density=compact]`，含 `prefers-reduced-motion` 与 4 档响应式 |
| i18n        | `src/01-i18n.ts` `locale/{zh,en}.json`                                           | UI 双语字典；locale 的 `meta.*` 供插件页展示                                                                                                                                 |
| 构建        | `scripts/build-host.mjs` + `scripts/build-client.mjs`                            | `tsc` 严格 emit → Prettier：`index.ts` + 11 个 `host/*.ts` → `index.js` + `host/*.js`；14 个 `src/*.ts` 片段（含 00-header/10-page 的 IIFE 外壳）→ `client.js`（不手改产物） |

## 3. 数据流

```
DSH 内存中的 live sessions / events
        │  read APIs (connection / session services)
        ▼
index.js  apply(ctx) → GET /api/dsh-panorama/snapshot (owner-auth, no-store)
        │ JSON: schemaVersion=2, sessions (+todos/goal/subagents/boundaries), activity, stats.today, process, automation, plugins, mcp, skills, models
        ▼
client.js  fetch → normalize (04*-data.js) → 一套骨架的四个 tab：此刻 / 会话 / 系统 / 设置
        │  用户动作：切 tab（hash）/ 选会话 / 调轮次窗口 / 搜会话 / 展开步骤 / 折叠系统组 / 改本机偏好
        │  （全部只读；设置只写本机 localStorage，不发送写请求）
        ▼
侧栏入口（sidebar.panellist）+ 主区（main）
```

## 3.1 Host Config（可选）

`host/config.ts` exports a native schemastery `Config` (named export + default bundle field) so the DSH Loader validates the plugin row's `config` and Plugin Manager can render it. Nine tunables with defaults and bounds: `readWindow` 1600、`maxTurns` 4、`maxSteps` 40、`maxToolsPerStep` 24、`maxToolChildren` 16、`previewMax` 160、`skillsMax` 60、`modelsMax` 60、`subagentTreeMax` 20（完整表见 README「Host Config」）。`resolveConfig()` also clamps for direct callers that bypass the Loader; `apply(ctx, config)` hands the resolved object to `collectOverview(ctx, now, injected, config)`.

`host/config.ts` imports `@deepseek-ai/schemastery` (peerDependency `>=3.20.0 <4`, devDependency 3.20.1) — the DSH main program already ships it; no new third-party runtime dependency.

## 4. 安全边界

- 单路由、`GET`、需要 DSH 登录态（owner-authenticated exact fetch）；`cache-control: no-store`。
- 快照只含读字段：标题、文本 / 工具参数摘要（160–220 字）、cwd、模型、Token、耗时；不取 `prompt` / `lastError`。
- `automation` / `plugins` / `mcp` 三域对 missing service 或抛错返回 `available:false`（不是 0）。
- Client 不写 DOM 之外的状态、不用 `dangerouslySetInnerHTML` / `eval`、不发外网请求、不写 `localStorage` 以外的存储（0.1.0 偏好键 `dsh.panorama.*` + 原 `dsh-panorama.refreshMs` / `.session`）。hash 仅用 `history.replaceState` / `hashchange`，不改 DSH 路由。
- 具体数据项与限制见 [DETAIL.md](DETAIL.md)；漏洞报告见 [../SECURITY.md](../SECURITY.md)。

## 5. 目录

```
index.ts                 Host 入口（严格 TS）：name / inject / apply + 再导出 collectOverview
host/                    Host 实现 11 个 TS 模块（config / constants / types / util / views / activity / process / process-finalize / session / overview / domains）+ 生成物 host/*.js
client.js                生成物（build-client 输出：src/*.ts → tsc → IIFE → prettier）
src/00-header.ts … 10-page.ts  14 个 Client TS 片段（顺序即执行顺序；09b-system.ts 为系统页 / 窄条 / 设置页）+ globals.d.ts
cordis.patch.yml         bundle patch：插入 dsh-panorama:overview 行
locale/zh.json, en.json  meta.title / meta.description
icon.svg                 36×36 应用图标（屏中脉）
docs/                    ARCHITECTURE · DETAIL · INSTALL · PUBLISHING · screens
test/                    104 个 node:test 用例（host-*.test.mjs + client-static.test.mjs，含 10 条 0.1.0 断言）
scripts/                 build-host · build-client · check-syntax · verify-package · release-manifest
.github/workflows/ci.yml Node 20/22 × ubuntu/windows
```

## 6. 设计取舍

- **只读**是产品底线：所有读路径都不得触发“停止 / 审批 / 继续”等写动作；页面上的筛选与展开只改本地组件状态。
- **snapshot 派生在 Host 做**：Client 只拿归一后的结构，避免把 DSH 事件格式泄漏到 UI；完整事件留在 Host 侧。
- **无打包器、无运行时依赖**：Client 是纯 `React.createElement` + 内联 CSS + 手写 SVG，14 个 TS 片段共享一个浏览器全局作用域（非 ESM），`tsc` 去掉类型后用 Prettier 重排并包进一个 IIFE。构建可复现、可读、可审计（`pnpm run build:check` 校验 `client.js == build(src/*.ts)`，`index.js == build(index.ts)`）。
- **可访问性**：标签栏是 `role=tablist/tab/tabpanel` + roving tabindex（←/→ 切 tab 并移焦点）；系统组是原生 `<details>`；脉搏可聚焦后逐分钟键盘查看；字号下限 12px；reduced-motion 生效。
- **一套骨架 · 两套主题 · 四个 tab**（0.1.0）：主题只覆盖根上的 `--pano-*` token，组件不分支；所有 tab 共用页头 / 标签栏 / 页脚；选中会话、主题、密度、默认 tab 都是本机偏好（localStorage 失败时回退默认）。
- **诚实边界**：缺 service 明确 `available:false` 而非 0；过程时间线明确标注截断。

## 7. 测试与规范

- `pnpm test`：104 个用例（Host 生命周期、快照、边界/幽灵轮次回归、真实日志口径、覆盖域、客户端静态断言含 0.1.0 四 tab）。
- `pnpm run lint`：ESLint 9 flat config（`eslint.config.mjs`），`--max-warnings=0`。
- `pnpm run format:check`：Prettier 3（`.prettierrc.json`；`src` 为拼接片段，不进 Prettier）。
- CI：`.github/workflows/ci.yml`（Node 20/22 × ubuntu/windows）跑 `pnpm run check + pnpm pack --dry-run`（check 内含 build:check → format:check → typecheck → lint → test → verify:pack）。
