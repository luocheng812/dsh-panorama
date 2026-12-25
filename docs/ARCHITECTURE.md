# 架构（全景 / Panorama · v0.3.0）

> 以 0.3.0 为准。全景是 DSH 的只读跨会话值班台：Host 半部分读 DSH live 状态生成快照，Client 半部分渲染「一套骨架 · 跟随 DSH 主题 · 四个 tab（此刻 / 会话 / 系统 / 设置）」。

## 1. 一句话

**一个 DSH 原生「单包双端」插件**：`index.ts` + 12 个 `host/*.ts` → `index.js` + `host/*.js`（Host，ESM）向 DSH Connection 注册两条需登录态的 exact fetch 路由：只读的 `GET /api/dsh-panorama/snapshot` 与 `GET/POST /api/dsh-panorama/config`（只通过 DSH 官方 `settings.mutate()` 修改 schema 声明为 volatile 的字段）；`client.js`（浏览器）由 25 个 `src/*.ts` 片段经严格 TS 编译后确定性拼装而成，通过 DSH Client ModuleLoader 注册，占用 `sidebar.panellist`、`main`、`conversation.session.panel.section`、`settings.section` + `settings.section.icon` 五个 slot 注册点（3 个 slot 类型 + 2 个 settings 子槽）。会话 / 系统数据全程只读：不写会话、不审批、不停任务、无外网请求。

## 2. 分层

| 层          | 文件                                                                                                | 职责                                                                                                                                                                                                                                                                    |
| ----------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Host        | `index.ts` + `host/*.ts` → `index.js` + `host/*.js`（生成物）                                       | `apply(ctx)` 注册/释放路由；读取 live 会话事件、summary/usage/上下文/子智能体/后台任务；追加 `automation` / `plugins` / `mcp` 只读域；`dshconfig.ts` 读 / 校验 / 提交 DSH 配置                                                                                          |
| 路由        | `index.ts` → `index.js`（生成物）                                                                   | 两条 exact fetch：`GET /api/dsh-panorama/snapshot` 与 `GET/POST /api/dsh-panorama/config`；均 `requestBody: 'buffered'`、`cache-control: no-store`；owner-only 由 exact fetch 默认保证                                                                                  |
| Client 入口 | `src/page.ts`                                                                                       | `window.__ModuleLoader__.load({ id: 'dsh-panorama', factory })`；`apply(ctx)` 注册 locale、5 个 slot 注册点，返回 disposer                                                                                                                                              |
| 数据归一    | `src/data-core.ts` `data-summary.ts` `data-view.ts`                                                 | 事件 → 会话摘要、阶段、Token、上下文、活动桶、过程轮次                                                                                                                                                                                                                  |
| 组件        | `src/charts.ts` `session-card.ts` `sidebars.ts` `process-*.ts` `system-*.ts` `page*.ts` `config.ts` | 此刻条、需要你、今天/主线之外、脉搏、会话卡、会话轨道 + 时间线 + 四张检查器、四个 tab 的页骨架；`config.ts` 是设置 tab 的「DSH 配置」卡（暂存 / 校验 / 保存 / 冲突提示）；`page-settings.ts` 是设置子 tab 导航 + 配置分类表 + 只读摘要条目；旧 `06-sidecards.ts` 已删除 |
| 样式        | `src/css.ts`                                                                                        | 内联 CSS；`--pano-*` 全部映射宿主 `--dsw-alias-*`（alpha 用 `color-mix` 派生；无字面色、无自管主题）+ `[data-density=compact]`，含 `prefers-reduced-motion` 与 4 档响应式                                                                                               |
| i18n        | `src/i18n.ts` `locale/{zh,en}.json`                                                                 | UI 双语字典；locale 的 `meta.*` 供插件页展示                                                                                                                                                                                                                            |
| 构建        | `scripts/build-host.mjs` + `scripts/build-client.mjs`                                               | `tsc` 严格 emit → Prettier：`index.ts` + 12 个 `host/*.ts` → `index.js` + `host/*.js`；25 个 `src/*.ts` 片段按 `src/manifest.json` 的显式顺序（`header.ts` 首、`config.ts` 尾）拼接 → `client.js`（不手改产物）                                                         |

## 3. 数据流

```
DSH 内存中的 live sessions / events
        │  read APIs (connection / session services)
        ▼
index.js  apply(ctx) → GET /api/dsh-panorama/snapshot (owner-auth, no-store)
        │ JSON: schemaVersion=3, sessions (+todos/goal/subagents/boundaries/governance/deliverables), activity, stats.today, process, automation, plugins, mcp, skills, models, permissions, team, workflows, terminals, telemetry, credentials
        ▼
client.js  fetch → normalize (04*-data.js) → 一套骨架的四个 tab：此刻 / 会话 / 系统 / 设置
        │  用户动作：切 tab（hash）/ 选会话 / 调轮次窗口 / 搜会话 / 展开步骤 / 折叠系统组 / 改本机偏好
        │  设置 tab（6 子 tab：偏好 / 模型与智能体 / 工具与权限 / 界面与交互 / 扩展与其它 / 只读摘要）
        │    → GET /api/dsh-panorama/config → 按 DSH_CFG_CATEGORY 分类的表单（仅 volatile 字段）→ POST { ns, expectedRevision, ops } → settings.mutate()
        │  （会话 / 系统域只读；本机偏好只写 localStorage；DSH 配置只经官方 settings 服务原子写入）
        ▼
侧栏入口（sidebar.panellist）+ 主区（main）
```

## 3.1 Host Config（可选）

`host/config.ts` exports a native schemastery `Config` (named export + default bundle field) so the DSH Loader validates the plugin row's `config` and Plugin Manager can render it. Nine tunables with defaults and bounds: `readWindow` 1600、`maxTurns` 4、`maxSteps` 40、`maxToolsPerStep` 24、`maxToolChildren` 16、`previewMax` 160、`skillsMax` 60、`modelsMax` 60、`subagentTreeMax` 20（完整表见 README「Host Config」）。`resolveConfig()` also clamps for direct callers that bypass the Loader; `apply(ctx, config)` hands the resolved object to `collectOverview(ctx, now, injected, config)`.

`host/config.ts` imports `@deepseek-ai/schemastery` (peerDependency `>=3.20.0 <4`, devDependency 3.20.1) — the DSH main program already ships it; no new third-party runtime dependency.

## 4. 安全边界

- 两条 exact fetch 路由，均需 DSH 登录态（owner-only 由 exact fetch 默认保证）：`GET` snapshot（只读）与 `GET/POST` config（DSH 配置）；都 `cache-control: no-store`。
- 配置写入只走 `ctx.get('settings').mutate(ns, ops, expectedRevision)`：只允许 `settings.describe({ redactSecrets: true })` 暴露的 volatile 字段；Host 二次校验类型 / 范围 / 枚举；POST 拒绝 `sec-fetch-site: cross-site`、要求 `application/json`；`role('secret')` 字段不下发（只有 `secretSet`），并按键名兜底剔除 `apiKey` / `token` / `password` / `authorization` 等精确名与 `clientToken` / `authSecret` 等字符串后缀名（含嵌套值，数值/布尔计数器不误伤）；命中的字段为只读 `secret`，`validateDshConfigOps` 拒绝写入；conflict 返回 409 + expected/actual，不覆盖并发改动。
- `dshconfig.ts` 只读当前 profile 的 `configEditor.configuration()`，不接受客户端传路径；非 volatile 条目仅展示脱敏摘要（>20k 字符折叠为 omitted）。
- 快照只含读字段：标题、文本 / 工具参数摘要（160–220 字）、cwd、模型、Token、耗时；不取 `prompt` / `lastError`。
- `automation` / `plugins` / `mcp` 三域对 missing service 或抛错返回 `available:false`（不是 0）。
- Client 不写 DOM 之外的状态、不用 `dangerouslySetInnerHTML` / `eval`、不发外网请求；除本机偏好 `dsh.panorama.*` / `dsh-panorama.refreshMs` / `.session` 外，唯一的写路径是向同源 `/api/dsh-panorama/config` 发送 `{ns, expectedRevision, ops}`（`credentials: 'same-origin'`）。hash 仅用 `history.replaceState` / `hashchange`，不改 DSH 路由。
- 具体数据项与限制见 [DETAIL.md](DETAIL.md)；漏洞报告见 [../SECURITY.md](../SECURITY.md)。

## 5. 目录

```
index.ts                 Host 入口（严格 TS）：name / inject / apply + 再导出 collectOverview
host/                    Host 实现 12 个 TS 模块（config / constants / types / util / views / activity / process / process-finalize / session / overview / domains / dshconfig）+ 生成物 host/*.js；types.ts 只转出 shared/contract.ts 的契约
client.js                生成物（build-client 输出：src/*.ts → tsc → IIFE → prettier）
src/*.ts                    25 个 Client TS 片段，顺序由 src/manifest.json 显式声明（header → i18n → css → utils → data-* → charts → session-card → sidebars → process-* → system-* → page-* → page → config）+ globals.d.ts + manifest.json
cordis.patch.yml         bundle patch：插入 dsh-panorama:overview 行
locale/zh.json, en.json  meta.title / meta.description
icon.svg                 36×36 应用图标（屏中脉）
docs/                    ARCHITECTURE · DETAIL · INSTALL · PUBLISHING · preview.svg
test/                    175 个 node:test 用例（host-*.test.mjs + client-static.test.mjs + client-runtime.test.mjs + contract-parity.test.mjs + dsh-manifest.test.mjs）
scripts/                 build-host · build-client · check-syntax · verify-package · verify-packed · release-manifest
.github/workflows/ci.yml Node 24/26 × ubuntu/windows
```

## 6. 设计取舍

- **只读**是产品底线：快照读路径与所有会话 / 系统 UI 都不得触发“停止 / 审批 / 继续”等写动作；唯一例外是设置 tab 的 DSH 配置表单走官方 `settings.mutate()`。页面上的筛选与展开只改本地组件状态。
- **设置子 tab**：`SETTINGS_SUBTABS = ['prefs','models','tools','ui','ext','readonly']`（`src/header.ts`）；状态留在 `SettingsTab` / `DshConfigCard`，子 tab 只是过滤表单，切换不丢草稿；分类表 `DSH_CFG_CATEGORY` 属纯函数、无 fetch；未知命名空间经关键字兜底归「扩展与其它」。
- **snapshot 派生在 Host 做**：Client 只拿归一后的结构，避免把 DSH 事件格式泄漏到 UI；完整事件留在 Host 侧。
- **无打包器、无运行时依赖**：Client 是纯 `React.createElement` + 内联 CSS + 手写 SVG，25 个 TS 片段按 `src/manifest.json` 的显式顺序共享一个浏览器全局作用域（非 ESM），`tsc` 去掉类型后用 Prettier 重排并包进一个 IIFE。构建可复现、可读、可审计（`pnpm run build:check` 校验 `client.js == build(src/manifest.json)`，`index.js == build(index.ts)`）。
- **可访问性**：标签栏是 `role=tablist/tab/tabpanel` + roving tabindex（←/→ 切 tab 并移焦点）；系统组是原生 `<details>`；脉搏可聚焦后逐分钟键盘查看；字号下限 12px；reduced-motion 生效。
- **一套骨架 · 跟随 DSH 主题 · 四个 tab**（0.3.0）：颜色只来自宿主 `--dsw-alias-*` token（经 `--pano-*` 别名层），组件不按主题分支；浅 / 深色、跟随系统与用户主题层由 DSH 主题服务拥有。所有 tab 共用页头 / 标签栏 / 页脚；选中会话、密度、默认 tab 是本机偏好（localStorage 失败时回退默认）。
- **诚实边界**：缺 service 明确 `available:false` 而非 0；过程时间线明确标注截断。

## 6.1 类型契约

- **快照输出契约**：`shared/contract.ts` 是唯一来源（Host 通过 `host/types.ts` 的 `export *` 引用，Client 的 `src/types.d.ts` 从它派生宽容视图）——`Snapshot`、`SnapshotSession`、`SnapshotTurn` / `SnapshotStep` / `SnapshotTool`、`SnapshotActivity`、`SnapshotGovernance`、`SnapshotTimelineItem`，以及 `automation` / `permissions` / `team` / `workflows` / `terminals` / `telemetry` / `credentials` / `skills` / `models` / `plugins` / `mcp` 11 个系统域视图接口；`activity.buckets` 复用 `host/activity.ts` 的 `ActivityBucket`，`deliverables` 复用 `host/views.ts` 的 `DeliverablesView`。改快照字段只改 `shared/contract.ts` 一处。`host/types.ts` 是 3 行转出（`export * from '../shared/contract.js'`）。
- **11 个快照域 + slots = 12 张系统卡**：快照顶层带 11 个系统域（`automation` / `permissions` / `team` / `workflows` / `terminals` / `telemetry` / `credentials` / `skills` / `models` / `plugins` / `mcp`）；第 12 张「占座（slots）」卡不来自快照，而是 Client 在 `apply(ctx)` 里直接读 `ctx.slots.snapshot()` 得到的 `slotsInfo`（`PanoSlotsInfo`）。两者合起来是系统 tab 的 12 张 `SystemDomainCard`。
- **采集边界**：`host/overview.ts` 的 `OverviewServices` / `OverviewContext`、`host/session.ts` 的 `SessionEvent` / `SessionLike` / `SessionAnalysis`、`host/process.ts` 的 `ProcessTurnBuilder` / `ProcessStepBuilder` / `ProcessToolBuilder`、`host/process-finalize.ts` 的 `FinalizeState` / `FinalizeResult`、`host/domains.ts` 的 `DomainsContext`。DSH 服务与事件在边界用 `unknown` / `rec()` 收窄，之后按上述契约流转。
- **`any` 政策（全仓清零）**：`rec(value: unknown): Record<string, unknown> | null`、`arr(value: unknown): unknown[]`，调用点按契约收窄；host 12 模块 + `index.ts` 的类型标注无 `any`。Client 的 `src/*.ts`（共享浏览器全局作用域）也全部收紧：`src/types.d.ts` 从 `shared/contract.ts` 派生宽容的快照视图（`PanoSnapshot` / `PanoSession` / `PanoTurn` / `PanoStep` / `PanoTool` / `PanoActivity` 等，附 legacy 字段白名单），并提供 `PanoDerived` / `PanoConfig*` / `PanoReactLike` 与 `PanoH` 等最小 React-like 类型；`src/header.ts` 的 `React` 为 `PanoReactLike`，`h` 为 `PanoH`（子节点为 `unknown`），`src/globals.d.ts` 的 `__ModuleLoader__.load` 用 `PanoModule`。测试与脚本中的 `any` JSDoc 也改为 `*` / 精确类型，Schemastery 的 permissive schema 构造器在测试里动态取用。**全仓 TS / MJS 源码 `\bany\b` = 0**，新增代码不得引入 `any`；新增快照字段改 `shared/contract.ts` 即可，Client 视图自动跟随。

### 6.2 Host 拆分与依赖方向

- **四个上帝函数已拆成模块级 helper**：`host/overview.ts` 的 `collectOverview`（约 47 行）由 `readLiveAgents` / `readSessionHeaders` / `readWorkspaces` / `buildPathIndex` / `readJobs` / `resolveCoreServices` / `createOverviewRun` / `readProjectionDocs` / `countCompactions` / `collectDeliverables` / `collectSessionGovernance` / `computeActiveSince` / `collectSession` / `createStatsAcc` / `addSessionStats` / `mergeSessionActivity` / `attachSubagentSummaries` / `applyFleetActivitySpans` / `finalizeFleetActivity` / `buildStats` / `assembleWorkspaces` / `assembleJobs` 组成；`host/process.ts` 的 `collectProcessData`（约 36 行）按事件折叠拆出 `foldEvent` 及一组 `fold*` / `turnOf` / `stepOf`；`host/process-finalize.ts` 的 `finalizeProcess`（约 21 行）拆出 `serializeTool` / `serializeStep` / `serializeTurn` / `trimTurns` / `buildProcess` / `summarizeKeptTurns` / `resolveModel`；`host/domains.ts` 的 `collectDomains`（约 17 行）拆成 11 个 `collect*` 域读取函数（顺序不变）。
- **无运行时循环**：`modelFromValues` 移入纯函数 `host/util.ts`（`process.ts` 再导出保持公共 API），`process-finalize.ts` 只保留对 `process.js` 的 `import type`。生成物 `host/*.js` 的依赖图无环；此前唯一的 `process.ts ↔ process-finalize.ts` 运行时互引已解除。
- **回归兜底**：`test/host-split.test.mjs` 7 条单测覆盖原先未覆盖的 helper 路径（pending user prompt、隐式 turn 结束、model/selection、request/context、晚到 PTC 子调用、stale result、boundary-only 合成 turn、workspace/archived/job 组装）；既有 148 条用例不改断言。

### 6.3 DSH 插件规范对照（dsh-doc，2026-12-24 复核）

按 dsh-doc 的 bundle 清单逐项核对；`host/ shared/ src/ scripts/` 的分层是工程选择，不在 DSH 要求内。规范原文见已安装 DSH 的 `@deepseek-ai/dsh-agent-preset/skills/dsh-doc/references/`（`host-plugin.md`、`ui-plugin.md`、`practices.md`、`plugin-details.md`、`verification.md`）。

| DSH 要求                                                                                                  | 本项目落点                                                                                                                                                                                                                                                                    | 校验                                                                     |
| --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `package.json#dsh.bundle.patch` → `cordis.patch.yml` 插入插件行                                           | 一处 insert：`dsh-panorama:overview` → `dsh-panorama`                                                                                                                                                                                                                         | `verify-package.mjs`                                                     |
| Host 入口导出 `export function apply(ctx, config)`，可带 `inject` / `Config`，**只选一种导出形态**        | `index.ts` 只保留 named exports（`name` / `inject` / `apply` / `Config` / `collectOverview`），无 `export default`                                                                                                                                                            | `verify-package.mjs`、`dsh-manifest.test.mjs`                            |
| Client 入口 `dsh.client.platform: web` + `./client` 导出，`window.__ModuleLoader__.load({ id, factory })` | `client.js` 一个 IIFE、一个 factory，id = 包名                                                                                                                                                                                                                                | `client-static.test.mjs`、`verify-package.mjs`                           |
| `dsh.client.inject` 只做激活排序：列出本插件注册的 slot 的 owner 与所依赖服务的提供方                     | 6 个真实 owner：`dsh-client-locale`、`ui-layout`（`ctx.layout`）、`ui-renderer`（`ctx.slots`）、`ui-sidebar`（`sidebar.panellist`）、`ui-session-panel`（`conversation.session.panel.section`）、`ui-settings-general`（`settings.section` / `settings.section.icon` 声明方） | `verify-package.mjs` 精确比对 + 去重                                     |
| `dsh.client.external` 声明非 baseline 的模块请求                                                          | 不声明：运行时 `require` 只有 baseline `react`                                                                                                                                                                                                                                | `verify-package.mjs`                                                     |
| 不 `require` 任何 Harness Client 包（`dsh.client.inject` 仅排序）                                         | `client.js` 的 require 只有 `react`                                                                                                                                                                                                                                           | `verify-package.mjs`                                                     |
| 通过 `ctx.slots.inject(...)` / `ctx.slots.register(...)` 注册；在 `ctx.effect` 里返回清理                 | `page.ts` 5 个 slot + 字典 + slot disposers + `useSnapshot` 的 timer/abort 清理                                                                                                                                                                                               | `client-static.test.mjs`、`client-runtime.test.mjs`                      |
| 样式用宿主 `--dsw-alias-*` token；字面色只用于插画（迁移后对比度随宿主 token，未重新做 WCAG 实测）        | `--pano-*` 层 100% 映射 `--dsw-alias-*` 或 `color-mix(...)` 派生；**没有自管主题**：无 `data-theme`、无主题 localStorage、无 `prefers-color-scheme` 监听，浅/深色与用户主题层全由 DSH theme 服务决定。CSS 里 0 个字面色；`EntryIcon` 的 SVG mask 3 处 `#fff/#000` 属插画例外  | `client-static.test.mjs`（theme 测试）                                   |
| UI 文本走 `ctx.locale`；不写 `document.body`、不嵌 iframe、不读别的插件 DOM                               | `ctx.locale.register(NS, { zh, en })`；页面是 slot 内 React 组件                                                                                                                                                                                                              | `client-static.test.mjs`                                                 |
| `engines.dsh` 用运行版本为下界并带 prerelease                                                             | `^0.3.0-rc.4`（当前运行 0.3.0-rc.4）                                                                                                                                                                                                                                          | `verify-package.mjs`                                                     |
| 显示：locale `meta.title`/`meta.description`、`./icon`、详情文档                                          | `locale/zh.json` + `locale/en.json`、`icon.svg`（36 viewBox）、`docs/DETAIL.md`；`meta.detail` 省略 → README 回退（允许项）                                                                                                                                                   | `verify-package.mjs`                                                     |
| `files` 白名单覆盖运行时、patch、locale、icon、文档                                                       | 打包后实测 100 个条目、约 1.17 MB：运行时 + `locale/*.json` + `docs` + `icon.svg` + `src` / `host` / `shared` / `scripts` / `test` 源码                                                                                                                                       | `verify-packed.mjs`（真实 `pnpm pack` 后解包比对）、`verify-package.mjs` |
| 发布物必须经过实际打包校验                                                                                | `verify:pack` = `pnpm pack` 到临时目录 → 解包 → 断言清单、packed manifest 与入口形状、禁止 `node_modules` / `dist` / `.git` 泄漏                                                                                                                                              | `scripts/verify-packed.mjs`（`pnpm run check` 内）                       |
| Host 运行时导入可解析                                                                                     | `build-host.mjs` 同时 emit `shared/contract.js`，`host/types.js` 的 `export *` 不再断链                                                                                                                                                                                       | `verify-package.mjs`（import 全部 `host/*.js`）                          |

**2026-12-24 按标准收紧的清单**（未改版本号）：① Host 只留 named export，去掉混合 default export；② `dsh.client.inject` 精确对齐真实 owner（含 `ui-renderer` / `ui-session-panel` / `ui-settings-general`，去掉未使用的 `dsh-client-connection`）；③ **移除自管主题**——删 `src/page-theme.ts`（ThemeSwitch）、`data-theme` 与两套字面色板，CSS 只保留 `--dsw-alias-*` 及 `color-mix` 派生；④ `build-host.mjs` emit `shared/contract.js`，修复 `host/types.js` 断链；⑤ `verify:pack` 改为对真实打包 tarball 的校验，新增 `scripts/verify-packed.mjs`；⑥ 文档更正：`settings.section` owner 是 `ui-settings-general`；`docs/INSTALL.md` 不再声称详情页显示 `docs/DETAIL.md`（实际回退 README）；`docs/DETAIL.md` 去掉 `04c-data.ts` 等过期文件名；⑦ 补 `README.zh.md`（中文主 README 入口）与 `docs/preview.svg`（README 头图，非 `meta.detail`）。**

**刻意保留、不算违规**：`private: true`（原型未发 npm，本地 link 安装）；`meta.detail` 省略走 README 回退（dsh-doc 明确允许）；`docs/DETAIL.md` 是文字深度指南而非单图详情文档（与 dsh-doc 的单图约定不冲突，因为未声明）；自写 React 控件而非 `dsh-client-ui-primitives`（dsh-doc 明确禁止 require 该包）。

## 7. 测试与规范

- `pnpm test`：175 个用例（Host 生命周期、快照、边界/幽灵轮次回归、真实日志口径、覆盖域、DSH 配置读取 / 脱敏 / 校验 / 写入 / 冲突 / 嵌套 schema / 键名兜底脱敏、客户端静态断言含 DSH 配置卡、jsdom + React 19 的 `client-runtime` 交互断言、契约单一来源对拍、Host 拆分回归、DSH 清单合规）。
- `pnpm run lint`：ESLint 9 flat config（`eslint.config.mjs`），`--max-warnings=0`。
- `pnpm run format:check`：Prettier 3（`.prettierrc.json`；`src` 为拼接片段，不进 Prettier）。
- CI：`.github/workflows/ci.yml`（Node 24/26 × ubuntu/windows，对齐 DSH 0.3.0-rc.4 的 `engines.node`）跑 `pnpm run check + pnpm run coverage`；`verify:pack` 内含真实 `pnpm pack` 校验。
