# Changelog

All notable changes to **全景 / Panorama** (`dsh-panorama`).

> **版本策略**：当前发布版本 **0.3.0**（2026-12-25，tag `v0.3.0`）。0.1.0 是 2026-12-23 的首个原型版本；2026-12-20 → 12-22 的 1.0.0–4.0.0 只是未发版的工作标签，已并入 0.1.0。开发中改动仍先写 `[Unreleased]`，只有用户明确要求发版才动 `package.json#version`、打 tag、建 Release。

## [Unreleased]

> 尚无未发布改动。

## [0.3.0] — 2026-12-25

### Added — 设置 tab 拆成 6 个分类子 tab（2026-12-25）

- **设置子 tab**：设置 tab 内新增 `role=tablist` 子导航 —— **偏好**（原三行本机偏好）· **模型与智能体** · **工具与权限** · **界面与交互** · **扩展与其它** · **只读摘要**。原先平铺的 43 个 DSH 配置表单（其中 39 个含可编辑字段）被按插件命名空间分到四个分类里，每类带数量徽标；子 tab 可点，也支持 ←/→ / Home / End 并移动焦点（roving tabindex）。默认进「偏好」；选择记在 `dsh.panorama.settingsSub`（`SETTINGS_SUBTABS` / `V4_SETTINGS_SUB_KEY`）。
- **分类**：`src/page-settings.ts` 的 `DSH_CFG_CATEGORY` 显式表（按当前 profile 的 43 个表单实测：模型与智能体 9 / 工具与权限 10 / 界面与交互 18 / 扩展与其它 6（其中 39 个含可编辑字段）；数量随 profile 变化）+ 保守关键字兜底 + `ext` 兜底，未知命名空间不会丢表单。只读摘要从原 `<details>` 挪到独立子 tab；空分类显示空态文案。
- **状态保留**：drafts / saving / messages / dirty 仍在 `DshConfigCard` 内、位于分类过滤之前；子 tab 只过滤 `forms`，切换不卸载配置卡、草稿不丢。`DshConfigCard` 新增 `sub` / `onCounts` 两个 prop，配置仍只由 `DshConfigCard` 取一次（挂载时 1 次 GET，切子 tab 不重复请求）。
- **i18n / 样式**：新增 `v4.settings.subtab.*`、`v4.settings.subnav`、`dshcfg.catCount`、`dshcfg.readonlyTitle`、`dshcfg.emptyCategory`、`dshcfg.noEntries`（zh/en 同步）；子 tab 样式只用 `--pano-*` token，字号遵守 12px 下限，620px 断点收紧。
- **测试 / 文档**：`client-static` +1 条（6 子 tab 结构、分类函数、状态位置、SettingsTab 无 fetch、i18n key 双 locale），`client-runtime` +2 条（分类过滤 / 草稿跨子 tab 保留 / 未知插件兜底；持久化 + 方向键）。172 → **175 用例**；README / DETAIL / ARCHITECTURE / INSTALL / CONTRIBUTING / AGENTS / PUBLISHING 计数同步。

## [0.2.0] — 2026-12-24

**合规与主题归位：按 DSH bundle 规范收紧，主题交给宿主。** 从 0.1.0 之后的 12 个提交收进这一个版本：DSH 配置卡、全仓去 `any`、契约单一来源、Host/Client 拆分、以及按 dsh-doc 的合规收紧。无数据契约破坏（schemaVersion 仍 3）；用户可见变化：设置 tab 的主题开关移除，主题统一由 DSH 的 Settings → Appearance 管。

### Changed — 按 DSH bundle 规范全面收紧（2026-12-24）

- **发版 0.2.0**：`package.json#version` 0.1.0 → 0.2.0；客户端页脚版本号改为 `src/header.ts` 的 `PANO_VERSION` 单一常量（`identity.test.mjs` 断言它与 `package.json#version` 一致）——之前 `page-settings.ts` 里的硬编码 `0.1.0` 会与版本脱节。新增 1 条测试（171 → 172）。
- **主题交给 DSH**：删除自管主题（`src/page-theme.ts` 的 ThemeSwitch、`data-theme` 属性、`dsh.panorama.theme` localStorage、`prefers-color-scheme` 监听、两套字面色板）。`src/css.ts` 的 `--pano-*` 层改为只映射宿主 `--dsw-alias-*`，alpha 用 `color-mix(...)` 派生；CSS 无字面色（SVG mask 的 `#fff/#000` 属插画例外）。设置 tab 只留刷新间隔 / 默认 tab / 密度三行；主题在 DSH Settings → Appearance 切换。片段数 26 → 25。
- **修 `host/types.js` 断链**：`build-host.mjs` 同时 emit `shared/contract.js`，`host/types.js` 的 `export * from '../shared/contract.js'` 不再 ERR_MODULE_NOT_FOUND；`verify:pack` 现在会 import `index.js` 与全部 12 个 `host/*.js`。
- **`dsh.client.inject` owner 更正**：`settings.section` / `settings.section.icon` 的实际声明方是 `@deepseek-ai/dsh-client-ui-settings-general`（不是 ui-settings），inject 列表与文档同步。
- **`verify:pack` 名实相符**：新增 `scripts/verify-packed.mjs` —— 真实 `pnpm pack` → 解包 → 校验文件清单 / packed manifest / 入口形状 / 禁止 `node_modules`、`dist`、`.git` 泄漏 / `files` 覆盖所有打包条目。`pnpm run verify:pack` 与 `pnpm run check` 都跑它。
- **移除过期发布物**：`dist/dsh-panorama-0.1.0.tgz`（12-23 旧构建：旧 inject 4 项、仍有 default export、缺 `host/dshconfig.js` 与 `shared/`）已移出仓库（备份在仓库外 `D:\Projects\dsh-plugins\_stale-dist-backup-*`），`docs/INSTALL.md` 的安装源改为仓库目录（当前 profile 即 link 安装），需要 tarball 时 `pnpm run pack:dist` + `verify:pack` 现打现验。
- **清理过期素材与旧叙事**：删除 8 张主题迁移前截图（`docs/screens/`，已移至仓库外备份）；新增自包含 `docs/preview.svg`（640×300 布局示意，README 头图，不是 `meta.detail`）；新增 `README.zh.md`（中文主 README 入口）；`package.json#files` 补 `README.zh.md` / `CONTRIBUTING.md` / `SECURITY.md`（修 `docs/ARCHITECTURE.md` 里打包后断链的 `../SECURITY.md`）。
- **Node 版本对齐 DSH**：`engines.node` 从 `>=20` 改为 `^24.22.3 || >=26.13.1`（与 DSH 0.3.0-rc.4 的 engines 相同）；CI matrix Node 20/22 → 24/26。`verify-package.mjs` 的 `pkg.version === '0.1.0'` 硬编码改为 SemVer 格式检查（版本号仍 0.1.0）。
- **UX 评审跟进**：清掉文案与 locale 中残留的「主题」/「四行」说法（`locale/{zh,en}.json`、`package.json#description`、`README.md`、`DETAIL.md`、`page-settings.ts` 注释、测试名）；删除已无 UI 使用的 `.dshpano-v4-seg*` 样式和 `--pano-surface-2` / `--pano-radius-sm`；`--pano-shadow` 改用宿主 `--dsw-alias-bg-mask-2`；README 不再声明 WCAG AA（迁移后对比度由宿主 token 决定，未做像素级复测）。
- **文档更正**：`ARCHITECTURE.md` §6.3 重写为当前事实（主题 token / inject owner / 打包校验）；`DETAIL.md` 去掉 `04c-data.ts` 等过期文件名、改主题说明；`INSTALL.md` 不再声称详情页显示 `docs/DETAIL.md`（实际 README 回退）、不再有主题切换；`PUBLISHING.md` / `CONTRIBUTING.md` 同步。172 用例全绿，`pnpm run check` 通过。

### Fixed — 对齐 dsh-doc 插件规范（2026-12-24）

- **Host 导出形态**：`index.ts` 去掉 `export default { name, inject, Config, apply, collectOverview }`，只保留 dsh-doc 规定的 `export function apply(ctx, config)` + 可选 `inject` / `Config` 命名导出（cordis `unwrapExports` 会优先取 `.default`，混用两种形态会让命名导出的身份/注入失效）。`index.js` 已重建。
- **`dsh.client.inject` 与真实依赖对齐**：原先只列 4 个（含未使用的 `dsh-client-connection`），改为真正用到的 6 个 owner —— `dsh-client-locale`、`dsh-client-ui-layout`、`dsh-client-ui-renderer`（`ctx.slots` 提供方）、`dsh-client-ui-sidebar`（`sidebar.panellist`）、`dsh-client-ui-session-panel`（`conversation.session.panel.section`）、`dsh-client-ui-settings`（`settings.section` / `.icon`）。`dsh.client.external` 不需要：运行时 `require` 只有 baseline `react`。
- **`scripts/verify-package.mjs` 增补规范门禁**：Host 入口必须是顶层 `apply` 函数、不得混入 default export、只 import `schemastery` peer；client manifest 的 inject 精确等于 6 个 owner 且无重复；`client.js` 恰好一个 `__ModuleLoader__.load`、id 等于包名、只 `require` react、不向 `document.body` 追加应用。
- **文档**：`docs/ARCHITECTURE.md` 新增 §6.3「DSH 插件规范对照」表（要求 → 落点 → 校验），并写明哪些是工程选择而非 DSH 要求。166 用例全绿，`pnpm run check` 通过；版本号仍 0.1.0。

### Changed — 架构拆分：Client 26 片段 + shared 契约 + Host 上帝函数（2026-12-24）

- **P0 清理**：删除退役空片段 `src/06-sidecards.ts`；修复 ARCHITECTURE 表格里 `[data-theme=light | dark]` 未转义竖线导致的裂行；删除 `src/types.d.ts` 中 3 个未用接口（`PanoModelInfo` / `PanoContextInfo` / `PanoHash`）；删除 `docs/screens/` 7 张旧版未引用截图（849 KB，仅保留 v4 的 8 张）；全文写明「11 个快照域 + Client 直读的 slots = 12 张系统卡」。
- **P1 Client 拆分（14 → 26 片段）**：新增 `src/manifest.json` 显式声明拼接顺序（不再按字母序 + 硬编码计数，`build-client.mjs` / `check-syntax.mjs` / `verify-package.mjs` 均校验 manifest 与磁盘一致）；去掉数字前缀（`header / i18n / css / utils / data-core / data-summary / data-view / charts / session-card / sidebars / config`）；原三个大片段按职责拆分：`09-process.ts` → `process-steps / process-turn / process-inspectors / process-rail / process-view`，`09b-system.ts` → `system-page / system-slim / system-settings`，`10-page.ts` → `page-overview / page-storage / page-theme / page-settings / page-runtime / page-hooks / page.ts`。`OverviewPage` 从 394 行降到约 198 行，快照轮询 / slots 清点 / 导航 / 外观偏好抽成 `useSnapshot` / `useSlotsInfo` / `usePageNav` / `useAppearance` 四个 hook。`test/client-static.test.mjs` 的 49 处按文件名读取与切片锚点、聚合断言同步；新增 manifest 完整性、全局作用域重名、单文件体量、hook 提取等静态守卫。
- **P2 类型契约单一来源**：快照 wire 契约从 `host/types.ts` 移到 `shared/contract.ts`（`host/types.ts` 只 `export *`）；`tsconfig.json` include shared，`build-client` 临时 tsconfig 的 rootDir 改为仓库根并纳入 shared 与它依赖的 host 类型；Client 的 `src/types.d.ts` 从同一份契约派生宽容视图（legacy 字段白名单保留），并新增 `test/contract-parity.test.mjs` 对拍（见下）。`package.json#files` 加 `shared`、eslint 忽略 shared。
- **P3 Host 拆分**：`host/overview.ts` 的 `collectOverview` 601 → 47 行，`host/process.ts` 的 `collectProcessData` 449 → 36 行，`host/process-finalize.ts` 的 `finalizeProcess` 365 → 21 行，`host/domains.ts` 的 `collectDomains` 344 → 17 行；拆出 60+ 个模块级 helper（见 ARCHITECTURE §6.2）。`modelFromValues` 移到 `host/util.ts`，解除 `process.ts ↔ process-finalize.ts` 唯一运行时循环（finalize 只保留 `import type`）。新增 `test/host-split.test.mjs` 7 条回归。
- **验证**：`pnpm run check` → 全部通过（build:check / format:check / typecheck / eslint / test / verify:pack）；166 用例全绿（原 148 + client-static 3 条拆分守卫 + client-runtime 1 条概览/切 tab 断言 + contract-parity 6 条 + host-split 7 条）；coverage **95.01% line / 81.79% branch / 95.72% funcs**（门禁 line ≥ 90 通过）。未改版本号（仍 0.1.0）、未打 tag、未重新打包。

### Changed — 全仓 any 清零：Client 严格类型 + host/util 收窄（2026-12-24）

- **Host**：`host/util.ts` 的 `rec(value: unknown): Record<string, unknown> | null` 与 `arr(value: unknown): unknown[]` 改为严格类型（不再返回 `any`），并逐调用点收窄：`host/overview.ts`、`host/domains.ts`、`host/session.ts`、`host/process.ts`、`host/process-finalize.ts`、`host/views.ts`、`host/activity.ts`、`host/dshconfig.ts` 共 9 个模块调整（约 150 处类型修正，无行为变化）。host + `index.ts` 的 `\bany\b` 为 0。
- **Client（303 → 0）**：新增 `src/types.d.ts`——快照 / 会话 / 轮次 / 步骤 / 工具 / 派生视图 / 活动脉搏 / 11 个系统域 / 配置卡 / 最小 React-like 类型（`PanoReactLike`、`PanoH`、`PanoT` 等）；`src/00-header.ts` 的 `React` / `h` 与 `src/globals.d.ts` 的 `__ModuleLoader__.load` 类型化；13 个片段（02-utils / 04a-04c-data / 05-charts / 07-session / 08-sidebars / 09-process / 09b-system / 10-page / 11-config）组件 props、state、refs、事件参数、回调均显式类型；`arrOf` / `isObj` 改为 `unknown` 收窄并新增 `recOf` / `strOf`。`pendingInfo` 的 `any` 字段改名为 `hasAny`（Client 内部字段，快照 schema 未变）。
- **测试 / 脚本**：`test/client-static.test.mjs` 中依赖 `any` 签名的源码正则同步为类型化签名；`test/host-helpers.mjs`、`host-v2.test.mjs`、`host-config.test.mjs`、`host-apply.test.mjs`、`host-dshconfig.test.mjs` 的 `/** @type {any} */` 改为 `*` 或精确类型；`scripts/verify-package.mjs` 注释措辞。Schemastery 的 permissive 字段测试改用动态构造器名，保留测试语义。
- **文档**：README「类型边界」、docs/ARCHITECTURE.md §6.1、CONTRIBUTING 的类型边界改为「全仓 TS / MJS 源码 `\bany\b` = 0」并说明 `src/types.d.ts` 的 Client 契约。
- 148 用例全绿，`pnpm run check`（build:check → format:check → typecheck → eslint → test → verify:pack）通过；未改版本号（仍 0.1.0）、未打 tag / 重新打包。


### Changed — index.ts 入口去 any + 真实 DSH 页面复核（2026-12-24）

- `index.ts`（2 → 0）：新增 `PanoramaApplyContext`（`get` / `effect` 可选面）与 `ConnectionService` / `RouteRegistration` 接口；`apply(ctx: PanoramaApplyContext, rawConfig?: Partial<PanoramaConfig>)`；`coreServices()` 标注 `OverviewServices` 返回类型；`ctx.get?.()` / `ctx.effect?.()` 改为可选调用（与既有测试里不完整的 proxy ctx 兼容）。**至此 `index.ts` + 12 个 `host/*.ts` 的类型标注 any 为 0**，仅 `host/util.ts` 的 `rec()` / `arr()` 两个通用收窄 helper 还有 3 处 `\bany\b`（含一条注释）。
- **文档**：README「开发」新增「类型边界」段并更新平台行的实测说明；ARCHITECTURE 新增「6.1 类型契约」（快照契约唯一来源 = `host/types.ts`、采集边界接口清单、any 政策）；CONTRIBUTING 的约定新增类型边界一条。
- **真实 DSH 页面复核（UIA 无障碍树）**：在运行中的 DSH 窗口（端口 53368）经辅助功能树打开侧栏「全景」→ 四个 tab 均正常渲染：**此刻**（已刷新 · 09:32:54、活动脉搏「共 639 步、657 次工具调用、0 次失败」、今天卡）；**会话**（会话轨道 9 行 + 子智能体 2 条、轮次「第 9 轮 运行中 4m 14s 40 步 · 39 次工具 · 15.1M tokens」、四张检查器卡「治理与协作 / 待办 / 目标 / 边界与压缩」）；**系统**（扩展组「插件 282（255 启用 · 0 失败）· MCP 0/0 已连 · 技能 12 · 模型 46」）；**设置**（「DSH 配置」卡：`40 个可编辑插件 · 共 240 个条目`、profile path、必填/已自定义标记、`apiKeyEnv` 等键名可编辑而 `apiKey` 类字段只读、secret 只显示「已配置 / 未配置」、展开「查看全部 240 个条目的配置摘要（脱敏）」后列出条目只读摘要）。实测**暂存→放弃**：把 `reasoningEffort` 的 high 改为 low 后「保存到 DSH」/「放弃改动」从 disabled 变可用，点「放弃改动」后值恢复 high、按钮回到 disabled。**未点「保存到 DSH」**，本轮没有写入任何 DSH 配置。截图调用仍返回 `WINDOW_CHANGED`，以上为无障碍树文本证据，不是像素截图；复核后已切回原会话。
- 148 用例全绿，`pnpm run check` 通过，coverage **93.90% line / 80.84% branch / 89.47% funcs**（`index.js` 100% line）。

### Added — 设置 tab 的「DSH 配置」：只读查看 + volatile 字段热更新（2026-12-24）

- **Host 配置面**：新增 `host/dshconfig.ts`（+ `host/dshconfig.js`）与 `GET/POST /api/dsh-panorama/config` 路由。`GET` 用 DSH 官方 `settings.describe({ redactSecrets: true })` 拿 volatile 字段的 schema / value / base / user / revision，并用 `configEditor.configuration()` 补齐不可配置条目的摘要；`POST` 只调用 `ctx.get('settings').mutate(ns, ops, expectedRevision)`，由 DSH `configEditor` 原子写入当前 profile patch 并热重载，失败自动回滚。
- **安全与并发**：只允许 schema 暴露的 volatile 字段（Host 再校验 type / min / max / 枚举）；`role('secret')` 字段不下发，只给 `secretSet` 状态，另按 `apiKey` / `token` / `password` / `authorization` 等键名兜底剔除；POST 拒绝 `sec-fetch-site: cross-site`、要求 `application/json`；revision 冲突返回 `409 {code:'conflict', expected, actual}`，不覆盖并发改动；缺 `settings` 时 `available:false`，POST 返回 503。
- **Client**：新增 `src/11-config.ts`（`.dshpano-cfg-*` 样式 + 中英 `dshcfg.*` 文案），设置 tab 在原有 4 行本机偏好卡下多出「DSH 配置」卡：字段表单（select / number / boolean / string、无效值提示、必填、已自定义标记）、暂存 / 放弃 / 保存 / 重新读取、冲突与保存失败提示、`<details>` 全部条目脱敏摘要；secret 字段仅显示「已配置 / 未配置」。卡片独立加载，不阻塞快照或其它 tab。
- **测试**：新增 `test/host-dshconfig.test.mjs` 21 条（描述 / 脱敏 / 嵌套 schema（dict/array/union/transform）/ 降级 / 请求校验 / 冲突 / 提供方错误映射）；`host-apply.test.mjs` 扩到 5 条（两条路由的注册 / 释放 / GET 降级 / POST 503）；`client-static.test.mjs` +6 条 DSH 配置卡断言；新增 `test/client-runtime.test.mjs` 6 条（jsdom + React 19 加载真实 `client.js`：settings 渲染、草稿保存的 POST 形状、无效草稿禁用保存、409 冲突、不可用空态、无多余写入）；全量 **145** 用例，`pnpm run coverage` 92.21% line / 81.09% branch。
- **开发依赖**：新增 `react` / `react-dom` / `jsdom` 仅用于 `test/client-runtime.test.mjs`（devDependencies，运行时 0 第三方依赖不变；`pnpm-lock.yaml` 更新）。
- **文档**：README 新增「DSH 配置」章节与边界说明；ARCHITECTURE / DETAIL / INSTALL / SECURITY / CONTRIBUTING / PUBLISHING 同步（路由 / 模块数 11→12、片段数 14→15、用例数 104→145、slot 注册点 5 个、schemaVersion 3、移除过时的 `ownerAuthenticated` 描述与「不改任何配置 / 无 fetch」措辞）。
- **清理**：删除临时探针 `.tmp-probe/`、空目录 `NVIDIA Corporation/umdlogs`、失效的旧身份产物 `dist/_pre-3.0.0/`；未重新打包、未 bump 版本。

### Changed — host/dshconfig.ts 去 any：结构化服务 / 视图类型（2026-12-24）

- `host/dshconfig.ts` 的 `any` 从 **28 → 0**：新增 `DshSettingsService` / `DshConfigEditorService` / `DshLoaderService` / `DshProfileContext` / `DshContextLike` / `DshRequestLike` 边界接口与导出的 `DshConfigFieldView` / `DshConfigFormView` / `DshConfigEntryView` / `DshConfigView`；`safeGet` 返回 `unknown`，`describeDshConfig(ctx: unknown)`、`validateDshConfigOps(described: unknown, …)`、`handleDshConfig(ctx: unknown, request: DshRequestLike)`，`buildFields` 产出 `DshConfigFieldView[]`，`readSchema` / `readEffective` / `readEntries` 入参 `unknown`，两个 `catch (error: any)` 改为 `errorInfo(error: unknown)` 结构读取（不再信任 error 形状）。行为不变，`test/host-dshconfig.test.mjs` 中对 `entry.config`（`unknown`）的断言加了少量 `any` cast。
- **host `\bany\b` 164 → 137**（dshconfig 28 → 0；余下 `session` 33 / `types` 31 / `domains` 22 / `process` 20 / `overview` 16 / `process-finalize` 10 等采集边界，已登记）；148 用例全绿，coverage **93.87% line / 81.23% branch / 89.36% funcs**（`dshconfig.js` 96.15% line / 86.31% branch）。

### Changed — 采集边界去 any：session / process / overview / process-finalize（2026-12-24）

- `host/process.ts`（20 → 0）：新增 `ProcessToolBuilder` / `ProcessToolChildBuilder` / `ProcessStepBuilder` / `ProcessTurnBuilder` / `ProcessApprovalWait` / `ProcessOptions` / `ProcessData`，`collectProcessData(events, options: ProcessOptions): ProcessData`、`emptyProcessData(now): ProcessData`、`addTodayCounts(target: SnapshotToday, …)`；`turnOf` / `stepOf` / `updateModel` 参数类型化（`name: unknown` 等）。
- `host/process-finalize.ts`（10 → 0）：导出 `FinalizeState` / `FinalizeResult`，`finalizeProcess(state: FinalizeState): FinalizeResult`；`serializeTool` 参数改 builder 类型，`FinalizedTurn` / `SnapshotStep` / `SnapshotTool` 显式返回。
- `host/session.ts`（33 → 0）：导出 `SessionEvent` / `SessionLike` / `BoundaryLike` / `SessionAnalysis`；`readSessionRange` / `readSessionEvents` / `readEventAtSeq` / `todayFromEvents` / `readTodayBeforeWindow` / `collectTimeline` / `analyzeSession` / `stageFor` / `summarizeProgress` 全部结构化；`JSON.parse` 前先确认参数是字符串。
- `host/overview.ts`（16 → 0）：`OverviewContext` / `OverviewServices` / `StatsAcc` 接口，`agents` / `sessions` / `jobs` 等核心服务用最小表面接口；`docs` / `boundary` / `analysis` / `processData` / `sessionsOut` / `timeline` / `statsAcc` 全部有类型；Session 先在字面量里放 `subagents` 占位、循环后再赋值。
- `host/views.ts`：`todoList` → `SnapshotTodo[] | null`、`goalView` → `SnapshotGoal | null`、`worktreeList` → `SnapshotWorktree[]`。
- **host any 82 → 3**（只剩 `util.ts` 的 `rec(): any` / `arr(): any[]` 两个通用收窄 helper 及其注释；试过改 `unknown`，会新增 135 处 TS 错误，保留 any 更合适）。148 用例全绿，`pnpm run check` 通过，coverage **93.90% line / 81.01% branch / 89.42% funcs**；行为不变（纯类型注释 + 局部收窄）。

### Changed — Snapshot 契约结构化：types.ts 31 → 0 any（2026-12-24）

- `host/types.ts` 重写为完整快照契约：新增 `SnapshotUsage` / `SnapshotStage` / `SnapshotPendingApproval` / `SnapshotPendingQuestion` / `SnapshotPending` / `SnapshotActivity` / `SnapshotTurn` / `SnapshotStep` / `SnapshotTool` / `SnapshotToolChild` / `SnapshotProcess` / `SnapshotToday` / `SnapshotTodo` / `SnapshotGoal` / `SnapshotBoundaries` / `SnapshotGovernance` / `SnapshotTimelineItem` / `SnapshotAutomation` / `SnapshotPermissions` / `SnapshotTeam` / `SnapshotWorkflows` / `SnapshotTerminals` / `SnapshotTelemetry` / `SnapshotCredentials` / `SnapshotSkills` / `SnapshotModels` / `SnapshotPlugins` / `SnapshotMcp` 等接口；`SnapshotStats` / `SnapshotSession` / `Snapshot` 的字段全部显式建模（`activity` 复用 `ActivityBucket`，`deliverables` 复用 `DeliverablesView`）。`types.js` 仍为空 stub。
- `host/domains.ts` 22 → 0：`collectDomains(ctx: DomainsContext, sessionsOut: SnapshotSession[], liveAgents: unknown[], cfg: PanoramaConfig)` 返回 11 个域各自的视图接口；`ctx.get?.()` 读取统一 `rec()` 收窄，`stateOf(v: unknown)` 不再用 any。
- `host/activity.ts`（1 → 0）+ `host/views.ts`（1 → 0）：新增 `ActivityTurnInput` / `ActivityTurnStep` / `ActivityTurnTool`，`buildActivity(…, keptTurns: ActivityTurnInput[])`；governance `attachments` 显式类型。
- **host any 137 → 82**（余下 `session` 33 / `process` 20 / `overview` 16 / `process-finalize` 10 / `util` 3，均为 DSH 事件与投影的采集边界，下一轮继续）。148 用例全绿，`pnpm run check` 通过，coverage **93.88% line / 81.42% branch / 89.36% funcs**；行为不变。

### Fixed — DSH 配置的密钥兜底与脱敏测试补强（2026-12-24）

- **发现并修复**：`buildFields` 原先只对 `role('secret')` 字段脱敏，`settings.describe({ redactSecrets: true })` 只按 schema 声明剥离密钥——作者若把 `apiKey` / `clientToken` 这类**键名像密钥**的普通 `string` / 可选联合字段声明为 volatile，其值会随表单载荷进入浏览器（实测可复现）。现在字段级与嵌套值都跑 `isSecretKeyName`：精确名（`apiKey` / `token` / `password` / `authorization` …）始终当密钥；`clientToken` / `authSecret` 这类后缀只在值不是 number / boolean 时当密钥（`promptToken` 这类数字计数器不受影响）。命中的字段变为 `type:'secret'`、只给 `secretSet`（由值是否存在或 DSH 的 secrets sidecar 决定）、`validateDshConfigOps` 拒绝写入，`hiddenFields` 列出被剔除的路径；`form.value` 的所有字符串（含 base / default 的嵌套对象）都经 `scrubSecrets`。
- **测试**：`host-dshconfig.test.mjs` 21 → **24** 条：新增键名兜底脱敏与禁止写入、用真实 schemastery `Schema` 实例（非 `toJSON()` 结果）触发 `redactBySchema` 的 object / array / dict 行走路径（此前测试只喂 JSON 快照，`walk()` 未被覆盖）、外层 transport 500 兜底；全量 **148** 用例，`pnpm run coverage` **93.83% line / 81.33% branch / 89.25% funcs**，`dshconfig.js` 覆盖 84.55% → **95.98% line**（86.04% branch）。同步 README / ARCHITECTURE / CONTRIBUTING / PUBLISHING 的用例数。

### Changed — host 边界类型收紧（2026-12-23）

- `host/util.ts`（20→2 个 any）：`isReplacementEvent` / `textOfContent` / `shortArgs` / `shortArgsAny` / `addUsage` / `usageFromAssistant` / `rawTextOfContent` / `userPreviewFromEvent` / `normalizeReason` / `streamTiming` 入参 `any → unknown`（内部 `rec()` 收窄）；新增 `Interval = [number, number]`，`mergeIntervals` / `clipIntervals` / `subtractIntervals` / `sumIntervals` 入参 `unknown`、返回 `Interval[]`。
- `host/views.ts`（8→1 个 any）：`todoList` / `goalView` / `worktreeList` / `deliverablesView` / `governanceFor` 入参 `unknown`；新增 `DeliverablesView` 接口（files / changes / totals 精确类型），`overview` 的 deliverables 用 `ReturnType<typeof deliverablesView>`。
- `host/activity.ts`（10→1 个 any）：新增 `ActivityBucket` / `ActivityBase` / `Activity` 接口；`emptyActivity(now: number): Activity`（补 totals 0）；`buildActivity(now, events: unknown, keptTurns)`；`activityTotals(buckets: unknown)`。
- `host/process.ts`（23→19）：`modelFromValues(values: unknown)`、`addTodayCounts(target, src: unknown)`、`emptyProcessData(now: number)`、`collectProcessData(events: unknown, …)`（内部 `arr()` 收窄）。
- **host any 172 → 134**（`types.ts` 31 动态字段与 `session`/`process`/`domains` 等采集边界仍保留 any，已登记）。110 tests 全绿；coverage 93.43%。
### Added — 嵌套 PTC 子调用可见（2026-12-23）

- **步骤卡展示 `tool.children[]`**：展开 run_code 等工具的步骤卡后，列出嵌套子调用（name / 摘要 / 耗时 / 失败标记，失败标红）；卡片上新增「子调用 n」徽标；中英双语 `process.children` / `process.childrenErr` / `process.childrenShort` 三个新键。不改 Host 快照结构（`tool.children[]` 原本就有）。
- **测试**：`client-static` 新增 1 条断言 + `host-v2` 新增 1 条（PTC 子调用进入快照、错误标记/耗时/上限），共 **110** 条；`pnpm run check` 全绿；coverage **93.43%**。
### Added — Host Config + 继续拆分（2026-12-23）

- **Host `Config`（schemastery）**：`host/config.ts` 导出真实 schema（`Config`，DSH Loader 可校验/在插件管理里展示），9 个可调项都有默认值与上下界：`readWindow`(1600) / `maxTurns`(4) / `maxSteps`(40) / `maxToolsPerStep`(24) / `maxToolChildren`(16) / `previewMax`(160) / `skillsMax`(60) / `modelsMax`(60) / `subagentTreeMax`(20)。`apply(ctx, config)` 解析（`resolveConfig` 对直调也做 clamp/回退）并传给 `collectOverview` / `collectProcessData` / `readSessionEvents` / `userPreviewFromEvent`。`index.ts` 导出 `Config`（named + default）。新增 peerDependency `@deepseek-ai/schemastery >=3.20.0 <4`（devDependency 3.20.1，lockfile 已更新）；不新增第三方运行时依赖（schemastery 是 DSH 主程序已装的包，profile 的 `node_modules/@deepseek-ai/schemastery` 存在）。
- **Host 模块 6 → 11**：`host/activity.ts`（空活动 / 30 分钟分桶 / 活动汇总，从 process 拆出）；`host/domains.ts`（11 个系统域的 `collectDomains`，从 overview 拆出）；`host/process-finalize.ts`（序列化 turn/step/tool + 裁剪 + summary + activity 调用，从 process 拆出）；`host/types.ts`（`Snapshot` / `SnapshotSession` / `SnapshotStats` 等结构类型，`collectOverview(): Promise<Snapshot>`，index 导出 `Snapshot` 类型）。所有模块 ≤600 行：process 540 / process-finalize 370 / overview 600 / domains 346 / session 477 / activity 134 / util 251 / config 70 / views 177 / constants 26 / types 188。
- **测试**：新增 `test/host-config.test.mjs`（4 条：Config schema 默认/越界、`resolveConfig` 钳制、`collectOverview` 读 `readWindow`/`maxTurns`/`maxSteps`、`apply` 把配置传到路由）；108/108 全绿。`client-static` 的治理域断言改为匹配 `...domains` 扩展（从 collectDomains 返回）。
- **文档**：README 增「Host Config（可选）」表 + patch 例子，模块表更新为 11；ARCHITECTURE / DETAIL 同步；CHANGELOG 本节。`pnpm run coverage`：all files **92.78%** line（含 config 100% / activity 98.46% / domains 95.20% / process-finalize 95.97%）。
### Changed — Host 模块化（2026-12-23）

- **Host 入口瘦身**：2,877 行的单文件 Host 拆成入口 + 6 个严格 TS 模块 —— `index.ts`（53 行，装配：`name` / `inject` / `apply` / 再导出 `collectOverview`）与 `host/constants.ts`（26）、`host/util.ts`（251）、`host/views.ts`（177）、`host/process.ts`（1,006）、`host/session.ts`（477）、`host/overview.ts`（932）。对外导出、路由、schemaVersion 3 与 0.1.0 版本均不变；`collectOverview` 语义与输出不变（104/104 tests）。
- **构建链**：`scripts/build-host.mjs` 一次 emit `index.js` + `host/*.js`（`--check` 校验 7 个产物）；`check-syntax` 增查 `host/*.js` 语法与 6 个 `host/*.ts` 模块数；`eslint` 的 `index.js` 规则扩到 `host/*.js`；`coverage` 门禁改为 `index.js + host/*.js`（line 92.54% ≥ 90%）；`package.json` 的 `files` 增补 `host`。
- **测试**：`client-static` 的 2 条 host 源断言改为聚合读取 `index.js` + `host/*.js`（同一条断言、同一语义）。

### Changed — TypeScript 迁移（2026-12-23）

- **Host 与 Client 全面 TypeScript（strict）**：`index.js` → `index.ts`（2,850+ 行，strict 0 error）；`src/*.js` 14 个片段 → `src/*.ts` + `src/globals.d.ts`（共享浏览器全局作用域，strict 0 error；事件/投影/React props 等外部数据边界显式标注 `any`，内部累加器、返回值与表项均已显式建模）。
- **构建链**：`pnpm run build` = `tsc` 严格编译（Host → 根 `index.js`；Client 14 片段 → 临时目录）→ IIFE 包装（`00-header` 版权头 + `use strict`）→ Prettier 重排 → `client.js`；新增 `scripts/build-host.mjs`、重写 `scripts/build-client.mjs`（含 `--check` 可复现校验）。产物 `index.js` / `client.js` 仍为根文件、`exports` 不变，运行时 0 依赖。
- **类型检查拆分为三份**：`tsconfig.json`（strict，`index.ts` + `src/**/*.ts`）、`tsconfig.tests.json`（scripts/test 的 `.mjs`，allowJs+checkJs）、构建脚本内临时生成 emit tsconfig（不入库）；`pnpm run typecheck` 串跑前两份。CI 的 `pnpm run check` 不变。
- **测试同步**：`client-static` / `identity` 读 `src/*.ts`（跳过 `.d.ts`），函数签名正则允许 TS 注解；客户端静态断言 53 条、全量 **104 tests** 全绿；`pnpm run coverage` 仍 92.42% line / 90% 门槛通过。
- **文档**：README / ARCHITECTURE / CONTRIBUTING 的 `src/*.js` → `src/*.ts`、typecheck 覆盖、构建说明同步；`pnpm run check` 全绿（build:check → format:check → typecheck → lint → test → verify:pack）。
- 破坏性变化：无（对外导出/路由/schemaVersion/0.1.0 版本均不变；`package.json` 的 `files` 增补 `index.ts`、`tsconfig*.json` 与 `src/globals.d.ts`）。

## [0.1.0] — 2026-12-23

**原型定版：一套骨架 · 浅 / 深两主题 · 四个 tab。** 前几轮的原型探索（见文末「原型迭代」）一并收进这一个版本；数据契约（schemaVersion 3）与只读边界不变。

### Added — 四个 tab（默认「此刻」）

- **此刻（Now）**：4 格此刻条 → ≥1 行的「现在需要你」（仅阻塞时出现）→ 单列会话列表（搜索 + 全部 / 运行中 / 空闲 pills，需你 → 运行中 → 后台 → 空闲）→ 右栏活动脉搏 / 今天 / 主线之外。6 个首屏区块，无页尾折叠、无 Token 环图 / 编队树 / 时间线。
- **会话（Sessions）**：三栏工作区 —— 左「会话轨道」（搜索 + 全部 / 运行中 / 空闲过滤，点行就地切换）；中「本会话」（标题 + 元信息 + 轮次窗口：默认最近 **2** 轮，可「加载更早」+2 轮，最近一轮默认展开；步骤卡与 flash）；右「检查器」四卡：治理与协作 → 待办 → 目标 → 边界与压缩（无数据时显示「这个会话还没有这项数据」）。
- **系统（System）**：12 个只读域收进 **4 个可折叠组** —— 扩展（plugins / mcp / skills / models）、自动化（automation / workflows）、治理（permissions / team / credentials）、运行时（terminals / telemetry / slots）；每组 `summary` 一行汇总，首组默认展开；服务不可用如实写「不可用」，不伪装 0。
- **设置（Settings）**：主题（跟随系统 / 浅色 / 深色）、刷新间隔（10 / 30 / 60 秒，0 = 手动）、默认 tab（此刻 / 会话 / 系统）、密度（舒适 / 紧凑）。只写本机 localStorage，不改 DSH 配置；页面无 fetch / 无写请求。

### Added — 主题、持久化与键盘

- `data-theme="light" | "dark"`：两套 `--pano-*` token（无 hex，按 WCAG AA 校过对比度）；`auto` 跟随 `prefers-color-scheme` 并实时响应系统切换。
- `data-density="comfortable" | "compact"`：紧凑 = 更多行（会话卡 / 轨道 / 设置行 / 系统组 / 此刻格）。
- 本机偏好键：`dsh.panorama.theme`、`dsh.panorama.tab`、`dsh.panorama.defaultTab`、`dsh.panorama.density`；刷新间隔仍为 `dsh-panorama.refreshMs`，选中会话仍为 `dsh-panorama.session`。hash 路由 `#now | #sessions | #system | #settings` 与 `#sessions/<id>`，`hashchange` 同步。
- 标签栏 `role=tablist` + `role=tab` + `role=tabpanel`（`aria-selected` / `aria-controls` / roving tabindex）；←/→ 切换并移动焦点；主题分段 `aria-pressed`；搜索框 `type=search` 带 label；系统组是原生 `<details>`。
- 动效只留 3 种（脉搏点、新条目 160ms 淡入、hover）；`prefers-reduced-motion` 下全关。字号下限仍 12px；zh / en 新增 74 个 `v4.*` key（两 locale 键集合相等）。

### Changed

- 旧「过程」drill-down / `dshpano-l2back` / `dsh-panorama.view` / `#process` 全部退场；从此刻点会话卡（或「查看过程」）→ 进入「会话」tab 并选中该会话；「打开会话 ↗」仍跳原生 DSH 会话。
- 会话卡更紧凑：阶段一行、上下文水位条、后台 / 待办 / 子代理 / 工具失败 / 模型一行；点卡进会话 tab，点标题/打开按钮进原生。
- 刷新间隔选项改为 0 / 10 / 30 / 60 秒（移除 5 秒）；默认仍 10 秒。
- 退役旧大块：Footer Fold（5 个）、FleetCard / JobsCard / CoverageCard / Timeline / TokenDonut / TokenCard / ContextCard / PendingBlock、InspectorTokenCard / InspectorContextCard / InspectorSubagentsCard / InspectorDeliverablesCard / InspectorStatsCard（右栏 7 卡 → 4 卡）。
- 系统页从 12 张并列卡改成 4 组；目标（goal）汇总不再有独立折叠，只在治理组摘要里给「计划模式 n 开」，会话目标仍在右栏。
- **修复**：`modelCount` 曾在其 `bodyEl` 之后的块里取值（暂时性死区），统一移到渲染前计算。
- 文档：README / DETAIL / ARCHITECTURE / CONTRIBUTING 更新到 0.1.0；截图 `docs/screens/v4-*.png` 为本次实拍。
- 测试 **104** 条全绿（客户端静态新增 10 条四 tab 断言，改 8 条旧断言为当前契约，host 用例未动）。

### 原型迭代（2026-12-20 → 12-22，未发布，已并入 0.1.0）

以下按时间顺序保留工作记录；其中的旧版本号只是当时的工作标签，不是发布版本。

### 原型迭代 · 2026-12-22（原 3.4.0 工作标记）

P2 治理域收口（剩余审计项）+ 覆盖率门禁。**schemaVersion 3**（追加式，旧读取者不受影响）。

### Added — P2 governance domains（只读）

- Per-session `governance`（来自 projection wire views + 同一 1600 事件窗口）：
  - `plan` ← `plan` projection（active/entered）；
  - `permissions` ← `permissions` projection（当前 preset）+ `sandboxMode` + `approvalState`（sandbox / approval）；
  - `team` ← `agentTeam` projection（enabled + 任务板计数 pending/inProgress/completed + ≤6 任务：subject/status/owner/blockedBy/writeScopes）；
  - `workflows` ← `tool-workflow/run-start|agent-start|agent-end|run-end` 事件（run 名称/成员数/状态 ≤4）；
  - `attachments` ← user/assistant/tool 消息里的 `part.attachment`（name/mediaType/bytes ≤8，**不含任何内容**）。
  - 缺失 projection → `available:false`（`projection-missing` / `service-unavailable`），不伪装成空。
- 顶层 domains：`permissions`（permissionPresets.catalog 只读：defaultPreset + 预设列表）、`team`（跨会话汇总）、`workflows`（事件派生汇总）、`terminals`（terminals.listBackends + 每 live agent 的 terminals.list(agent)；pid/status/type）、`telemetry`（**只读 sharing**：feedback-only / disabled）、`credentials`（**只列 key 名 + kind + configured**，绝不调 resolve、绝不显示值）。
- System 页新增 6 张卡：权限预设 / 团队任务板 / 工作流 / 终端 / 遥测 / 凭据状态（均带 available:false 的如实标注）。
- L2 右栏新增 **「治理与协作」** 卡（位于「产出」与「边界与压缩」之间）：计划模式、权限预设 + 沙箱 + 审批、团队任务（含 blocked 标注）、工作流、附件数；无数据不渲染。
- i18n zh/en 各 +46 键（454 → 516，集合相等）。
- 测试 **87 → 95**（host-v2 +4：per-session 投影/事件、缺失投影、顶层 domains、服务缺失；client-static +4：6 领域卡、L2 卡、i18n 双 locale、schema v3）。

### Added — 覆盖率门禁

- `pnpm run coverage`：`node --test --experimental-test-coverage --test-coverage-include=index.js --test-coverage-lines=90`；当前 index.js **line 92.61% / branch 79.28% / funcs 86.13%**（95 tests）。
- CI 在 Node 22 矩阵加 `pnpm run coverage`（Node 20 无该阈值参数，仍跑 `pnpm run check`）。

### Changed

- `SNAPSHOT_SCHEMA_VERSION = 3`（v2 字段全部保留）。
- README / DETAIL / ARCHITECTURE 更新至 3.4.0，用例 87 → 95。

### 原型迭代 · 2026-12-22（原 3.3.0 工作标记）

Phase 3.5 / 4.6：补齐 P1 缺口（deliverables + settings.section），修文档漂移，扩 typecheck 覆盖。

### Added — L2 「产出」检查器（deliverables / workspace changes）

- Host 每会话新增 `deliverables`（schemaVersion 2 内追加，向后兼容）：`{ available, files[{path,description}], changes[{seq,turn,total,added,deleted,files[{path,added,deleted}]}], totalFiles, totalAdded, totalDeleted }`。
  - `deliverables/presented` → 已交付文件（路径去重，≤20）；`workspace/changes` 事件 + host `workspaceChanges.summary(sessionId, seq)` → 每轮改动摘要（≤8 轮，最新在前）。
  - 服务或数据缺失：`available:true` 但空列表（不伪造 0 以外的数据）；无数据时卡片不渲染。
- L2 右栏在「边界与压缩」前新增 `InspectorDeliverablesCard`：已交付文件（文件名 + description）、本轮改动（第 N 轮 · n 个文件 · +a / −d + 前 4 个文件名）。
- i18n 新增 zh/en 键 `deliverables.*`。

### Added — Settings 页（`settings.section` + `settings.section.icon`，id `dsh-panorama`，order 60）

- 在 DSH 官方 Settings 壳里新增「全景」一节：自动刷新间隔（0 / 5 / 10 / 30 秒；与页头共享 localStorage 键 `dsh-panorama.refreshMs`）、指标口径（只读）、覆盖范围（只读）、只读说明。
- 只写 localStorage 显示偏好；不写会话、不停任务、不改插件/profile 设置。

### Changed / Fixed

- `tsconfig.json`：`include` 从 `["index.js"]` 扩到 `["index.js","scripts/**/*.mjs","test/**/*.mjs"]`（typecheck 文件数 1 → 19，0 error；`src/*.js` 拼接片段仍不独立检查）。
- 修文档漂移：CONTRIBUTING `ppnpm`×4 / 13 片段→14 / 61 用例→82；README / ARCHITECTURE 81 用例→82；ARCHITECTURE/DETAIL/PUBLISHING 的 `npm run`→`pnpm run`；PUBLISHING 53/53→82/82；`scripts/check-syntax.mjs` 报错文案 `npm run build`→`pnpm run build`；`src/01-i18n.js` 副标题与 coverage.hint 改成与 3.2 实际覆盖一致（不再说「不含自动化/MCP/插件」）；CHANGELOG 3.2.1 的「需重启才生效」更正为「plugin_manager 关→开即可热载」。
- 测试 82 → **87**：新增 client-static 3 条（deliverables 卡、settings.section 注册、i18n 键）+ host-v2 2 条（deliverables 读 presented + workspaceChanges.summary、服务缺失/空会话回退）。

### Tests

- `pnpm run check` 全绿；CI 见推送 run。


### 原型迭代 · 2026-12-22（原 3.2.1 工作标记）

修复：会话面板「全景」窄条里的「在全景中查看」在桌面版点击无效果。

### Fixed

- **桌面端深链失效**：实测桌面壳里 `localStorage.setItem` 写进去的 `dsh-panorama.pendingView` 在 LevelDB 里只有空值（写入未可靠落地）；此前靠 `pendingView` + `SEL_KEY` 两个 localStorage 键传参，`selectPanel('dsh-panorama')` 虽把主区切走，全景页读到的仍是旧视图/旧会话 —— 表现就是「点了没反应」。
  - 改为同浏览器 realm 的**内存请求通道**：`requestPanoramaSession(sessionId)` 写模块级 `viewRequest` 并派发 `dsh-panorama:view-request` 窗口事件；`readSavedView()` / `readSavedSession()` 在页面挂载时消费；已挂载的 `OverviewPage` 通过事件监听即时切到 `view='process'` 并选中该会话。
  - localStorage `pendingView` 读路径保留（网页载体仍可用），但不再依赖它。
- **窄条按钮的注入面无效**：`conversation.session.panel.section` 的注册不再声明 `inject`（该 slot 的 owner props 只带 `presentation / dismissOverlay`）；按钮直接调用模块内 `runtimeRef.openPanoramaSession(sessionId)`，拿不到时回退旧 props 路径。

### Tests

- 81 → **82**：新增 `slim deep link uses an in-memory view request, not desktop read-only localStorage`（静态断言内存通道、事件监听、无 inject 面、`openPanoramaSession` 不再写 localStorage）。
- 离线预览复核：点击窄条按钮 → 主区切到该会话的 L2（`轮次 / 步骤` 出现）。

### 生效方式（2026-12-22 19:00 实测更正）

- 此前`Known — 需重启才生效`的说法不准确：桌面版 client bundle 由 `dsh-client-hmr` 发布；用 `plugin_manager set_plugin` 把 `include:dsh-panorama:overview` 关→开（触发重新发布）后，页面即可加载新的 `client.js`，**无需整 App 重启**（18:43 实测：窄条「在全景中查看」→ L2 成功）。F5 单独不重读文件系统 bundle。

### 原型迭代 · 2026-12-22（原 3.2.0 工作标记）

Phase 3 · 新视野 + Phase 4 收口：系统与扩展二级页、L2 检查器的 todo / goal / 边界、原生会话面板「全景」窄条、schema v2 数据层。

### Added — Host 数据层（schemaVersion 2，追加、向后兼容）

- 每会话新增：`todos`（`todos` 投影，TodoItem[] | null）、`goal`（`goal` 投影，GoalProjection | null → 扁平化为 { id, revision, objective, phase, blockedReason, maxGoalRounds, roundsStarted, createdAt, updatedAt }）、`subagents`（直接子代：total / active / children≤20）、`boundaries`（compactions 按 compactionId 去重、failedSteps、eventsRead、windowFromSeq、truncated、worktrees 来自 `worktree` 投影）。
- 顶层新增只读域：`skills`（`ctx.skills.list()`：total / byProvider / items≤60；不可用 → available:false）、`models`（`ctx.llm.listProviders()` + `listModels()`：providers / items≤60）。
- `schemaVersion`：1 → **2**。v3.1.0 客户端读取新增字段为 undefined 时全部走旧路径，无需升级。
- `collectOverview(ctx, now, injected)` 现在接受已解析的核心服务（agents / sessions / sessionQuery / sessionProjections / jobs / workspaceRegistry）；`apply()` 每条快照解析一次，可选项域仍 try/catch `ctx.get`。

### Added — 系统与扩展二级页（view: system）

- 入口：L1 页尾「系统与扩展」折叠 → 「打开系统与扩展页 →」；「← 全景」返回。仍在同一 `main` 座位内，不新增 slot。
- 六域只读卡片：插件（总数 / 启用 / 失败 + 失败诊断）、MCP（total / connected / tools + items≤10）、定时与目标（schedule + goal 聚合）、技能、模型、占座登记（`ctx.slots.snapshot()` 压平，≤160 节点，显示 kind/scope/occupants 数量）。
- 服务缺失或抛错 → 卡片显示「该服务不可用 · reason」，不显示 0 冒充；空列表显示「没有数据」。

### Added — L2 会话工作区检查组

- 新卡片（固定顺序）：`InspectorTodoCard`（✓ / ◐ / ○ + 完成数 / 总数，≤12 条）、`InspectorGoalCard`（objective / phase / roundsStarted / maxGoalRounds / blockedReason）、`InspectorBoundariesCard`（压缩次数 / 失败步骤 / 读入事件 + 截断起点 / 工作树分支）。
- 空数据不渲染空卡（todos 为 null / goal 为 null / boundaries 缺省）。
- 右栏顺序：本会话统计 → 累计 Token → 上下文水位 → 待办 → 目标 → 子智能体 → 后台任务 → 边界与压缩。

### Added — 原生会话面板「全景」窄条

- 注册 `conversation.session.panel.section`（id `dsh-panorama`，order 30，位于环境 0 与 Forge 100 / 子代理 200 之间）——DSH 0.3.0-rc.4 的 `dsh-client-ui-session-panel` 默认启用；仅在官方会话面板打开时出现。
- 内容：上下文 % / 待办完成数 / 子代理 active·total / 目标 phase；「在全景中查看」→ `ctx.layout.selectPanel('dsh-panorama')` + 写入待打开会话，全景页读取后直接进入该会话的 L2 工作区。
- 只读（不审批、不写会话）；快照不可用 / 会话不在快照时给出说明文字。

### Added — L1

- 页尾「定时 · 目标」折叠合并 goal 列表（objective / phase / roundsStarted / maxGoalRounds / 阻塞原因 / 所属会话 → 点开 L2）。
- `deriveView` 新增 `goals` 与 `goalSummary`（按会话 goal 聚合）；无 goal 数据时 total=0，不伪造。
- 排版样式：系统页、slim 面板、todo / goal / boundary 卡片共新增 ~30 条纯 token 样式。

### Changed

- 客户端源码 13 → 14 片段（新增 `src/09b-system.js`）；`verify-package` 片段数断言同步。
- `scripts/verify-package.mjs` 版本断言 3.2.0。

### Tests

- 68 → **81**：新增 `test/host-v2.test.mjs`（7 个：projection 清洗 / null 语义 / compaction 去重 + 边界 / 子代理树上限 / skills、models 的 available:false 与错误隔离 / 注入服务不解 `ctx.get`），`client-static.test.mjs` +6（系统页、不可用域、检查组顺序、session panel 只读注册、goal 折叠、derive 回退）。

### 原型迭代 · 2026-12-22（原 3.1.0 工作标记）

Phase 2 · L1 全景首屏重做（12 块 → 6 块）+ L2 会话工作区。无破坏性 API 变更；快照新增字段均为追加。

### Changed — L1 首屏

- **此刻条四格**：需要你 / 运行中 / 今天完成 / 异常。去掉旧四张 KPI 大卡与第 5 个上下文紧张格；上下文紧张并入「异常」格（≥85% 时该格可点 → 筛到这些会话）。
- **「现在需要你」置顶列表**：仅当有阻塞的审批 / 提问时出现（空态不渲染），按已等时长倒序、最多 3 行，点行打开对应会话；超过 3 条给「查看全部」→ 筛到等待处理。
- **会话列表单列、不按工作区分组**：固定排序 需要你 → 运行中 → 后台 → 空闲（新→旧）；筛选条改为「当前筛选 + 清除」，不再堆一串 chips。
- **右栏 300px**：活动脉搏（图表高 56px，卡片 ~148px）、**今天**（本地日滚动口径：会话 / 轮次、步骤 / 工具、失败、Token 输入/输出、模型 / 工具耗时占比）、**主线之外**（后台任务 / 定时任务 / 子代理）。
- **页尾 5 个折叠入口**：全部会话（含空闲、子代理与最近活动） / 后台任务 / 定时 · 目标 / 系统与扩展 / 用量明细。旧单一 details 块（Token 环 + 编队 + 上下文排行 + 覆盖边界）拆进后两个入口，默认折叠。
- **删除旧的全局「过程」tab**：会话工作区改为从会话卡「查看过程」下钻的 L2，带「← 全景」返回；不再有 tablist（也就没有 tab 键盘切换）。
- 字号下限 12px（原来 3 处 10.5/11px）；CSS 里 16 个 hex 颜色兜底全部移除，颜色只走 `--dsw-alias-*` → `--pano-*` token。

### Added — L2 会话工作区

- 顶部「此刻」四格：此刻（等待审批 / 回答 / 运行中）、轮次 / 步骤、上下文 %、本轮用量；下方保留轮次折叠 + 步骤时间线 + 右侧检查器。
- 去掉三栏里的左侧会话列：返回全景后在单列会话列表里换会话（单卡片一个主目标）。

### Added — Host 数据层

- 快照新增 `schemaVersion: 1`。
- 新增本地日口径 `today`：`{ turns, steps, toolCalls, toolErrors, usage }`；逐会话也有 `session.today`。按本地零点切日，跨 1600 条读窗口的事件用二分 + 前缀扫描补齐（与 tokensToday 同路径），替代事件副本不重复计数。
- `stats.today` 为跨会话汇总；旧快照无 `today` 时 Client 只显示 tokensToday，不把未知的会话/轮次/步骤伪造成 0。

### Tests

- 61 → **68 个用例**（新增 Host「本地日 today 口径」1 个 + Client 静态契约 6 个：六块首屏 + 5 折叠、NeedsYou 条件与 3 行上限、Today 诚实口径、单列固定排序、token-only + 字号下限、schemaVersion + today）。

### 原型迭代 · 2026-12-22（原 3.0.0 工作标记）

改名 **全景 / Panorama**，统一五套身份；工程基线与蓝图对齐（用户拍板「dsh-panorama，继续推进」）。

### Changed — 改名（breaking）

- 包名 `dsh-run-desk` → **`dsh-panorama`**；GitHub 仓库同步改名（旧 URL 由 GitHub redirect）。
- 身份统一为一套：Host `name`、route `/api/dsh-panorama/snapshot`、`main` key / `sidebar.panellist` id `dsh-panorama`、Client module id `dsh-panorama`、locale NS `dshPanorama`、CSS 前缀 `dshpano-`、CSS 变量 `--pano-*`、storage key `dsh-panorama.*`、row `dsh-panorama:overview`。
- UI 名：中文「全景」/ English「Panorama」；`locale/{zh,en}.json` meta、i18n 字典、icon aria-label / gradient id 同步。
- **迁移**：旧 bundle `dsh-run-desk` 需卸载后安装 `dsh-panorama`（profile 条目重装）。旧 storage 键做了一次性回退（`dsh.view-overview.*` → `dsh-panorama.*`），用户偏好不丢；旧路由不再提供。

### Added — 工程基线

- pnpm：`packageManager: pnpm@12.18.0`、`pnpm-workspace.yaml`、`pnpm-lock.yaml`（替换 package-lock.json）。
- `tsconfig.json` + `pnpm run typecheck`（tsc 7，allowJs/checkJs，覆盖 Host `index.js`，0 error）。
- `pnpm run check` 一条龙：`build:check → format:check → typecheck → lint → test → verify:pack`；CI 改 `pnpm/action-setup@v4` + `--frozen-lockfile`。
- 版本 `2.5.0` → `3.0.0`；`verify:pack` 同步新名与版本。

### Fixed

- 2.5.0 改名遗留：`dsh-view-overview` / `dshViewOverview` / `dshov-` / `--ov-` / `dsh.view-overview.*` 全部归一到新名（历史 CHANGELOG 除外）。

### 原型迭代 · 2026-12-21（原 2.5.0 工作标记）

公开身份 + 仓库工程化（用户要求「作为一个插件弄个 git 仓库，并严格按 dsh-plugins 要求规范化：代码规范 lint、代码设计、文档」）。

### Changed

- 包名 `@dsh-local/view-8eed0a62-…` → **`dsh-run-desk`**（npm 包名、cordis.patch.yml row id/name、client PACKAGE 全部同步；旧名仅留迁移说明）。
- `package.json` 补 `repository` / `homepage` / `bugs` / 结构化 `author`；不再使用本机 link 名。
- 仓库迁至 `D:\Projects\dsh-plugins\dsh-run-desk`（与 dsh-vidglean 等并列的 dsh-plugins 容器约定），并推 GitHub `luocheng812/dsh-run-desk`。

### Added — 代码规范

- **ESLint 9**（flat config `eslint.config.mjs`）：js recommended + node/browser globals；`npm run lint` = `eslint . --max-warnings=0`，当前 **0 error / 0 warning**。
- **Prettier 3**（`.prettierrc.json`、`.prettierignore`）+ `.editorconfig`；`npm run format:check`。
- 清掉 v2.4 遗留的 **27 个 no-unused-vars + 1 个 no-dupe-keys**：删除死代码（`cx`、`turnStepCount`、`sessionModelId`、`unionDuration`、`anyErr`、`oMs`、`turned`、`endAt` 等）与 2.3 遗留的 idle 折叠开关（`showIdle/setShowIdle/onToggleIdle`，已被 idle 筛选 chip 取代）；测试里的未用 import / 重复 key 修正。
- `.github/workflows/ci.yml`：Node 20/22 × ubuntu/windows 矩阵，跑 `check + lint + format:check + test + verify + npm pack --dry-run`。

### Added — 文档

- `docs/ARCHITECTURE.md`（Host/Client 分层、数据流、路由、安全边界、目录）；`CONTRIBUTING.md` 补开发/提交/发布；`SECURITY.md` 补范围；README 加仓库/许可证/开发命令。
- `docs/PUBLISHING.md` 更至 2.5.0（公开名 / 仓库已就位；npm publish 与索引仍待发布账号）。

### Migration

- 本机 profile 里旧 bundle 条目需改用新包名（uninstall 旧 `@dsh-local/…` → install `dsh-run-desk`）；旧 bundle 删除前不删用户 UI 偏好键（storage key 未变）。


### 原型迭代 · 2026-12-20（原 2.4.0 工作标记）

图标真正换面（用户反馈 v2.3 的屏中脉仍像旧图）：从「细线描边屏框」改为**实底屏 + 白色脉搏 + 右上 live 点**（v4）。

### Changed

- icon.svg：实心渐变圆角屏（x3.6 y6 28.8×24 rx8.2，`#4A86F0→#2E58D6`）+ 白色包络脉搏线（stroke 2.9）+ 右上白点（27.2,11.6 r1.7）；36×36，aria-label 运行台。
- EntryIcon（侧栏 24×24）：同骨的实心 currentColor 屏 + mask 掏空脉搏与点（跟随主题背景，亮/暗均正确）；不再依赖 var(--ov-surface) 取色。
- 取舍：从「轻描边、克制」改为「实底、识别快」——与邻居（多为彩色实底）同级音量，18px 下轮廓一眼可辨。


### 原型迭代 · 2026-12-20（原 2.3.0 工作标记）

发布就绪（Sprint 3）：清完 v2.2 遗留，精修图标，并按 DSH 插件规范补齐工程化与可上架材料。

### Added

- **覆盖边界卡（页尾折叠）**：快照里的只读 automation / plugins / mcp 三域现在有 UI（计数与 failed 名单）；缺 service 显示 available:false 并注明不等于 0。
- **上下文预警**：任何顶层会话 ctx ≥85% 时「此刻」条多出 amber「上下文紧张 N」段（最高值 + 标题），点击筛到这些会话；新增「上下文紧张」筛选 chip。
- **待你处理可点**：pending>0 时「此刻」条首段变成按钮，点击筛到等待处理（含真正阻塞的审批/提问）。
- **多模型**：≥2 种模型时 toolbar 显示「模型 · N 种」，每张会话卡回带自己的 model chip；单模型仍是 toolbar 一行。
- 过程视图右栏删掉与中间 step 重复的「最近活动」；新增静态回归测试（50→53 条）。
- 工程化：build/ 初始化 git 仓库、.github/workflows/ci.yml、CONTRIBUTING.md、SECURITY.md；package engines.node >=20、prepublishOnly。

### Changed

- 图标精修 v3：「屏中脉」更干净的屏框与脉搏线（36×36 stroke 2.3/2.6，侧栏同骨 currentColor）；见 sprint/s3-icon/ICON-V3.md。
- 移除已退场的死代码：Ribbon、KpiCard、Sparkline、SplitBar（client.js 264→257 KB）。
- 覆盖边界文案统一：页头副标题 + 折叠区覆盖边界卡。

### Fixed

- 过程视图右侧「最近活动」5 条里 3 条与 step 文本逐字重复（P0-7 遗留）。
- 多模型时 toolbar 只显示「当前模型」的误导；现在明确显示模型种数。
- 上下文水位高（≥85%）只在卡内小 chip，现在「此刻」条有可见预警入口。
### Audit follow-up (same day)

- 删除 `meta.detail`（DSH 规范：详情文档应为单图一行；长文回归 README），locale 描述从 en 778 / zh 319 字符缩到 en 562 / zh 216；
- 修复过程视图 `flashKey` 自循环（`focusSeenRef` guard）与 `flashTurn` 声明顺序；`scrollIntoView` 跟随 reduced-motion；
- 空闲会话恢复可达：新增「空闲」筛选 chip（不再有不可达分支）；
- README 新增 2 张界面截图 `docs/screens/{overview,process}.png`；文档轮次上限改 4 轮（与 Host `PROCESS_MAX_TURNS` 一致）、用例数改 53；
- git：commit `7522730` + tag `v2.3.0`；`.github/workflows/ci.yml`、`CONTRIBUTING.md`、`SECURITY.md`。

### 原型迭代 · 2026-12-20（原 2.2.0 工作标记）

品牌、信息架构与状态覆盖：由品牌 / IA / 覆盖审计三位专家梳理后落地（研究报告见工作区 sprint/s2-brand、sprint/s2-ia、sprint/s2-coverage）。

### Changed

- **产品改名「运行台 / Run desk」**：侧栏入口、页头、i18n、locale、包描述、文档统一；移除设计代号 “Pulse & Trace”（只保留在历史 CHANGELOG）。
- **统一图标「屏中脉」**：icon.svg（36×36，圆角屏框 + 屏中脉搏线，渐变 #4A86F0→#3466DE）与侧栏 EntryIcon（24×24 currentColor，2/3 同骨）是同一个符号；对比度亮/暗底 ≥3:1。替换此前「详情一折线 / 侧栏六方块」两套不一致的图标。
- **总览信息架构收敛（1440×900 一屏）**：4 张 KPI 卡 → 1 条 68px「此刻」条（待你处理 → 活跃会话 → 近 30 分钟步数 → Token）；活动脉搏 177→111px；右栏撤出总览，Token 构成/耗时/编队/上下文水位/后台任务/最近活动移入页尾折叠 details；会话卡 195–259→92–143px（去模型 chip、去流程带、去重复时钟），首屏完整可见卡 1→5（1440×900；sprint/s2-ia/check-ia-after.json 21/21 通过）；整页滚动高 2551→1437。
- 顶栏与筛选：运行中 7 / 后台 1 / 全部 8 口径修正（此前「运行中 8」把后台算进来）；顶部只显示一次「当前模型」；去掉重复的 feed 计数、toolbar 汇总、空闲 toggle、等待 0 chip；标题/链接按钮点击区 ≥24px。
- **副标题如实写覆盖边界**：只覆盖当前进程的 live 会话；不含自动化任务、MCP、插件健康、系统资源。

### Added

- **Host 新增 3 个只读覆盖域（append-only 顶层键，缺 service 时 available:false，不混同于 0）**：
  - automation：ctx.get('schedule').catalog() — total / active / paused / ended / nextRunAt / executionActive / items≤12（不含 prompt）。
  - plugins：ctx.get('pluginInventory').list() — total / enabled / disabled / failed / diagnostics≤10。
  - mcp：ctx.get('mcpManager').list() — connected / connecting / reconnecting / waiting-* / failed / tools / items≤10（不返回 lastError）。
- README / DETAIL 更新覆盖范围与 v2.2 IA 说明；version 2.2.0；新增 docs 更新、验证与截图证据。

### Known limits

- 新域仅在真实 DSH 运行中的 Host 可用；本地离线 validate 的 mock ctx 没有这三个 service，因此那里是 available:false（需重启 DSH 生效）。
- 仍未覆盖：系统资源、成本金额、provider 健康、历史/归档会话、PTC 子调用 UI。

### 原型迭代 · 2026-12-20（原 2.1.0 工作标记）

首个**打包发布**的版本：v2「Run desk」重设计（作为 2.0.0 基线）+ Sprint 1 的数据可信度修复、交互与可访问性修复、产品化外壳。

### Added

- **产品化外壳**：`README.md`、`CHANGELOG.md`、`LICENSE`（MIT）、`docs/INSTALL.md`（安装 / 升级 / 停用 / 卸载 / 回滚）、新 icon（Run desk 折线 + 圆点，36×36，替代 v1 图标）；locale `zh`/`en` 的 `meta.description` 改为 v2 能力说明。
- `package.json`：`version` 2.1.0、`license`、`author`、`keywords`、`engines.dsh: ^0.3.0-rc.4`、`exports[./package.json]`、`scripts`（build / check / verify / test / pack:dist）；`files` 现在包含 `test/`、`scripts/`、`src/`、`README.md`、`CHANGELOG.md`、`LICENSE`、`docs/`。
- 可复现构建与校验：`scripts/build-client.mjs`（由 `src/*.js` 生成 `client.js`）、`scripts/check-syntax.mjs`、`scripts/verify-package.mjs`；`test/` 内的 `node:test` 回归测试随包发布。
- `.gitignore`；`src/` 13 个客户端源码片段（`client.js` 是生成物）。
- 文档：`docs/DETAIL.md` 增加 KPI 口径表、键盘操作、隐私与安全、数据限制；新增 `docs/INSTALL.md`。

### Fixed — 数据可信度（Host）

- **幽灵轮次 / 假耗时**：compaction / surface 重写事件（`surfaceOp.op === 'replace'`）不再当作普通时间线事件回灌；`tool/result` 的 replace 副本只补充已有调用的结果，绝不新建 turn / step / tool；重复 tool call 同 id 不重复计数，首个 result 决定结束时间。
- **近 30 分钟 KPI 与脉搏口径统一**：`stats.steps30m / toolCalls30m / toolErrors30m / tokens30 / tokens30m` 直接来自活动脉搏同一组 30 个桶；前端 KPI 读活动桶（`activity.totalSteps` 等），不再读「保留过程（最近 4 轮 / 40 步）」的 `stats.steps`。旧 Host 仍按 legacy 字段回退。
- **全局 activity 的毫秒不再跨会话相加**：按全局 30 分钟窗口把各会话的模型 / 工具 / 等待区间做**并集**再分桶，每分钟桶内 `modelMs + toolMs + waitingMs ≤ 60000`；桶内 `steps`/`tools`/`tokens` 仍为计数合计。
- **今日 Token 不再只算 1600 条窗口**：`tokensToday` 统计本地零点起的全部 `assistant/message` usage；窗口之前的部分用二分查找定位当天起点后只读这一段缺失前缀（replace 副本不计）。
- 读取窗口改为半开区间 `[seq-1600, seq)`，正好 1600 个事件（此前多为 1601 个）。
- 用户预览、最近活动、今日 Token 等不再采用 replace 副本的旧 turn / step 文本。
- `model.contextWindow` 缺失时回退 `sessionProjections.contextPressure.contextWindow` / 分析得到的上下文窗口，减少 9/14 为 null 的情况。
- 单个会话的 projection 解析异常不再拖垮整份快照（降级为该会话空过程）。
- `extract` 的 `ctx.get` 兜底与坏数据降级保持；活动桶右边界取整口径与 `data-contract.md` 对齐。

### Fixed — 交互与可访问性（Client）

- **ActivityPulse hover 闭包**：每一根的 mouseenter/mousemove/mouseleave 用当根索引；悬停稳定显示对应分钟明细（此前因 `for (var k…)` 闭包总指向最后一桶）。
- **活动脉搏键盘可达**：图表可聚焦（`role=img`、`tabIndex=0`），聚焦即显示明细；←/→ 逐分钟、Home/End 跳首尾、Esc 清除；提示条 `aria-live=polite`。
- **tab 键盘焦点**：←/→/Home/End 切换视图时直接把焦点移到目标 tab（修复焦点留在 `tabIndex=-1` 的旧 tab 上导致键盘丢焦）；`aria-selected` / `aria-controls` / `tabIndex` 正确。
- **620px 窄屏**：`dshov-turn-user` 不再 nowrap 撑破（≤620 改为 2 行折行）；≤900 过程视图改为单列，**主内容在前、会话列表在下**（不再让左列表挡住主栏）；≤620 收紧留白、隐藏工作区路径与冗余标签；≤1200 时总览右栏改为按宽度的自适应多列。
- **过程长卷**：每轮默认只展开最后 **8** 步（`DEFAULT_VISIBLE_STEPS`），可「显示更早步骤（+N 步）」分页加载、「收起更早步骤」；最多仍为最近 4 轮 / 40 步；工具栏与轮次头会标注「默认显示最近 N 步」和截断。
- **屏幕阅读器**：每秒更新的相对时间不再放进 `aria-live`；改为只在刷新完成 / 新错误时播报的 `role=status` 隐藏文本。
- **细节**：步骤卡 chevron 按钮命中区扩大到 ≥32px；过程带以「步」为单位聚簇并按相同类型合并相邻段（如 run_code ×8、思考 ×4），段数超限时把更早的段折叠为开头的 `+N 步`（不再出现不可读的裸 `+67`）；过程带点击带上 turn + step 锚点；硬编码的总耗时 / 流式时间 / 推理强度等标签本地化；后台任务元信息改为可读文字而非「图标 + 数字」。
- **空快照的过程视图**：无任何会话时显示「当前还没有会话」，不再误报「会话已不在当前列表中」。
- **带宽/长卷细节**：过程带折叠段的 `+N` 改为 `+N 步` 的可读提示（`band.older` / `band.olderTitle`），悬停说明更明确。
- 新增文案与提示：`process.showEarlier` / `showEarlierAria` / `collapseEarlier`、`process.stepWindowHint`、`activity.kbHint`、`state.refreshed` 等，中英同步。

### Changed

- **工作区验证工具（不随包发布）**：`preview/validate-host.mjs` 默认不再改写 `preview/snapshot.json`（改为写 `validate-host-result.json` 报告），并在 problems > 0 时以非零退出码结束；`data-contract.md` 补充 `stats.steps30m / toolCalls30m / toolErrors30m / tokens30 / tokens30m`、activity 的 `totalSteps / totalTools / totalErrors / totalTokens`、`tokensToday` 全量口径、replace 语义、全局并集与半开读取窗口。
- **版本语义**：v1.0.0（旧版）→ 2.0.0（v2 Run desk 重设计，作为本 CHANGELOG 的基线记录）→ 2.1.0（本次修复 + 外壳 + 首次打包）。v2.0.0 起与 v1 的数据契约保持向后兼容（只增字段）。
- 新 icon；`locale/zh.json` 标题不变「运行台」，`en` 为「DSH activity overview」；meta.description 改为 v2 文案。
- 包名**保持不变**（`@dsh-local/view-8eed0a62-9da0-4bb8-81db-37cc14b0727d`）以兼容已装 profile 的 bundle 选择与 `cordis.patch.yml`；未改 `cordis.patch.yml`。

### Known limitations

- 只读、只覆盖当前 DSH 进程内存中已加载的会话；重启即清空，未加载的历史会话不出现。
- 过程视图每个会话读取最近 1600 条事件、最多 4 轮 / 40 步；`tool.children[]` 嵌套子调用暂不展示。
- 无服务端缓存 / ETag / 增量，每次请求全量重算；100+ live 会话时 payload 与计算开销会上升。
- 仅 zh/en 两个语言；仅 Windows 实测；未发布 npm registry（以 tarball 分发）。

### 原型迭代 · 2026-12-20（原 2.0.0 工作标记）

v2「**Run desk**」重设计基线（先于发布物完成；未单独打包发布）。

### Added

- **总览**：4 张带 sparkline / 占比条的 KPI；全宽 30 分钟「活动脉搏」堆叠柱图（模型步 / 工具调用 / 失败点）；按工作区的会话卡与 26px 过程带；空闲会话折叠；右栏 Token 构成环图、耗时构成条（模型 / 工具 / 等待 / 其他）、智能体编队树、上下文水位排行、后台任务、最近活动时间线。
- **过程视图**：三栏 master-detail——会话列表；最近轮次（最多 4 轮）与步骤时间线（模型卡：输入 / 缓存读 / 输出 / 首 token / 耗时；工具卡：名称 / 参数摘要 / 耗时 / 失败 / 可展开）；右侧本会话统计、Token、上下文、子智能体、后台任务、最近事件。
- **Host 数据层**：按轮 / 步骤精确推导 `modelMs` / `toolMs` / `waitingMs` / `otherMs`（互斥闭合）、`ttftMs`、`tokensToday`、`processSummary`、`activity` 30 桶（含每分钟工具 calls 汇总）与全局 `stats.activity`；v1 字段全部保留。
- 主题化配色（只用 `--dsw-alias-*` token + fallback，亮 / 暗自动适配）；中英双语；`prefers-reduced-motion`；过程带点击直达过程视图；会话卡点击打开原会话。

### Changed

- 整体重写浏览器端：`src/*.js` 13 个源码片段拼接为单文件 `client.js`（纯 `React.createElement` + 内联 CSS + 手写 SVG，零第三方图表库）。
- 告警、加载骨架、错误重试、stale 横幅、空态等状态文案与样式统一。

### 原型迭代 · 2026-12-20（原 1.0.0 工作标记）

初始内部版本：只读跨会话总览（会话 / 子智能体 / 后台任务 / 待处理 / 最近活动时间线），本机 `link:` 安装，未打包。