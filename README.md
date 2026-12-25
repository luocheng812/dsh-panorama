# 全景 · Panorama

> 给同时开很多会话与子智能体的人：一屏看清**谁在跑、谁在等你、什么快满了、时间与 Token 花在哪**。

`dsh-panorama` · **v0.3.0** · DSH `^0.3.0-rc.4` · MIT

全景是 DeepSeek Harness（DSH）的一个只读观测插件：把当前 DSH 进程里所有 live 会话、子智能体、后台任务与待处理事项汇总成一个**一套骨架 · 跟随 DSH 主题 · 四个 tab** 的值班台。会话与系统域始终**只读**——不会审批、停止、继续或修改任何会话；设置 tab 额外提供一块「DSH 配置」面板，只通过 DSH 官方 `settings` 服务热更新插件 schema 声明为 `volatile` 的字段（详见下文）。

## 界面

![全景四个 tab 的布局示意（此刻 / 会话 / 系统 / 设置）](docs/preview.svg)

四个 tab 共享同一副骨架（页头 / 标签栏 / 内容 / 页脚），配色全部来自 DSH 宿主主题 token（`--dsw-alias-*`）。这是一张自包含示意插图，不是宿主截图；`locale/*.json` 没有声明 `meta.detail`，插件详情页正文回退为 README，不使用这张图。

## 四个 tab

- **此刻（Now）**：4 格「此刻条」（待你处理 / 运行中 / 今天完成 / 异常）→ 只有阻塞的审批 / 提问才出现的「现在需要你」→ 单列会话列表（搜索 + 全部 / 运行中 / 空闲 pills；固定排序 需要你 → 运行中 → 后台 → 空闲）→ 右栏活动脉搏 / 今天 / 主线之外。会话卡一条含：状态点、标题、阶段、**上下文水位条**、后台 / 待办 / 子代理 / 工具失败数、模型、本轮耗时。点卡或「查看过程」进入**会话** tab 并选中该会话；点标题（或会话页的「打开会话 ↗」）才跳原生 DSH 会话。
- **会话（Sessions）**：三栏工作区。左「会话轨道」：搜索框 + 全部 / 运行中 / 空闲过滤，点行就地切换。中「本会话」：标题 + 状态 / 模型 / 轮次·步骤 / 上下文 + 轮次窗口（**默认最近 2 轮**，「加载更早」每次 +2 轮；最近一轮默认展开，步骤默认最近 8 步可展开更早；截断时脚注写清已读事件 / 窗口前 N）。右「检查器」固定四卡：**治理与协作 → 待办 → 目标 → 边界与压缩**（无数据时显示一行「这个会话还没有这项数据」）。
- **系统（System）**：12 个只读域收进 4 个可折叠组：**扩展**（插件 / MCP / 技能 / 模型）、**自动化**（定时 / 工作流）、**治理**（权限预设 / 团队任务 / 凭据状态）、**运行时**（终端 / 遥测 / 占座）。每组 `summary` 一行汇总（如「插件 282（255 启用 · 1 失败）· MCP 4/5 已连」），首组默认展开，其余点开。服务不可用时如实标注，不伪装成 0。
- **设置（Settings）**：顶上一排 **6 个子 tab**，按分类拆开原先的长页：**偏好**（全景自己的刷新间隔 / 默认 tab / 密度，只写本机 `localStorage`；主题在 DSH 的 Settings → Appearance 里改）· **模型与智能体** · **工具与权限** · **界面与交互** · **扩展与其它**（这四类把当前 profile 的 **「DSH 配置」**的 43 个表单按插件命名空间分好：模型与智能体 9 / 工具与权限 10 / 界面与交互 18 / 扩展与其它 6，其中 39 个含可编辑字段；数量随 profile 变化，未知插件落到「扩展与其它」，不会丢）· **只读摘要**（全部条目的脱敏配置）。配置表单仍列出 volatile 字段（下拉 / 数字 / 布尔 / 文本），改动先暂存、点「保存到 DSH」才由 DSH 官方 `settings` 服务原子写入并热应用；切子 tab 不丢草稿。子 tab 带数量徽标，可点也可用 ←/→ / Home / End，选择记在 `dsh.panorama.settingsSub`。密钥字段只显示「已配置 / 未配置」，永不进入浏览器。

页头常驻：立即刷新、更新时间；标签栏右侧一行当前 tab 的说明；页脚写只读来源与刷新状态。

## 主题、刷新与记忆

- **主题**：由 DSH 宿主主题服务拥有——浅 / 深色、跟随系统、用户主题覆盖层都走 `--dsw-alias-*` token。本插件不自管主题、无 `data-theme`、无主题 localStorage；CSS 无字面色（SVG mask 的 `#fff/#000` 是插画例外）。
- **刷新**：默认每 10 秒自动刷新；可选 0（手动）/ 10 / 30 / 60 秒；也可点「立即刷新」。页面在后台 tab 时跳过自动轮询。
- **本机偏好**（`localStorage`）：`dsh.panorama.tab`、`dsh.panorama.defaultTab`、`dsh.panorama.density`；刷新间隔 `dsh-panorama.refreshMs`；选中会话 `dsh-panorama.session`。写失败时静默回退到默认值。
- **URL hash**：`#now | #sessions | #system | #settings` 与 `#sessions/<id>`；`hashchange` 同步（前进 / 后退 / 手改地址）。
- **键盘**：标签栏 `role=tablist`，←/→ 切换并移动焦点，roving tabindex；活动脉搏可聚焦后逐分钟 ←/→ / Home / End；系统组是原生 `<details>`；`prefers-reduced-motion` 下动效全关；字号下限 12px；中 / 英双语。

## Host Config（可选）

Host 读取量可以在插件行的 `config` 里调（不改代码、不写 profile 设置）；全部有默认值，缺省时行为与之前完全一致。DSH 插件管理和 Loader 会按 schemastery schema 校验。

| 键                | 默认 | 范围     | 作用                                              |
| ----------------- | ---- | -------- | ------------------------------------------------- |
| `readWindow`      | 1600 | 50–10000 | 每会话从日志尾部读取的事件数（过程 / 时间线窗口） |
| `maxTurns`        | 4    | 1–20     | 每会话过程视图保留的轮次数                        |
| `maxSteps`        | 40   | 1–200    | 每会话过程视图保留的步骤数                        |
| `maxToolsPerStep` | 24   | 1–100    | 每步保留的工具调用数                              |
| `maxToolChildren` | 16   | 0–64     | 每个工具保留的 PTC 嵌套子调用数                   |
| `previewMax`      | 160  | 20–2000  | 消息预览截断字符数                                |
| `skillsMax`       | 60   | 0–200    | 「系统」页技能条数上限                            |
| `modelsMax`       | 60   | 0–200    | 「系统」页模型条数上限                            |
| `subagentTreeMax` | 20   | 0–50     | 每会话列出的直接子智能体数                        |

例：在 profile 的 `cordis.patch.yml` 里覆盖插件行的 config（整块替换，非深合并）：

```yaml
- id: 'dsh-panorama:overview'
  name: 'dsh-panorama'
  config:
    readWindow: 2400
    maxSteps: 60
```

另：设置页里的刷新间隔 / 默认 tab / 密度仍是 **Client 本机偏好**（localStorage，只影响显示），不是 Host Config；主题由 DSH 的 Settings → Appearance 管。

## DSH 配置（设置 tab）

设置 tab 的「DSH 配置」子 tab 让你直接查看并修改（模型与智能体 / 工具与权限 / 界面与交互 / 扩展与其它）当前 profile 里被插件作者声明为**可热更新**的配置，而不是让用户手改 YAML：

- **能编辑什么**：`settings.describe()` 暴露的 `volatile` 字段（例如主题字号、聊天偏好、默认模型、MCP 服务器列表等，取决于当前加载了哪些插件）。普通（非 volatile）字段与复杂对象 / 数组只读展示，不提供编辑。
- **写入路径**：`POST /api/dsh-panorama/config` → `ctx.get('settings').mutate(ns, ops, expectedRevision)`；由 DSH 的 `configEditor` 在 profile patch 层原子落盘并热重载，失败自动回滚。Panorama 自己**不直接改任何 YAML 文件**。
- **并发**：读取时带上 `revision`，保存时原样回传；若期间被其它窗口 / 官方设置页改过，返回 `409 conflict`，页面提示重新读取，不会覆盖别人的改动。
- **安全**：路由与快照一样只对 owner 的已登录请求开放（DSH exact fetch + 同源 `credentials: same-origin`）；POST 额外拒绝 `sec-fetch-site: cross-site`，只接受 `application/json`，只允许 `set` / `unset` 当前命名空间确实暴露的可编辑字段并校验类型 / 范围 / 枚举。`role('secret')` 字段在 Host 侧被 schema 脱敏，前端只收到 `secretSet` 布尔值；`apiKey` / `token` / `password` / `authorization` 等精确键名，以及 `clientToken` / `authSecret` 这类后缀名（仅字符串/联合值，数值计数如 `promptToken` 不受影响）另做保守兜底：字段降为只读 `secretSet` 状态、禁止写入，`hiddenFields` 列出被剔除的嵌套路径。
- **只读摘要**：`configEditor.configuration()` 里没有 volatile 字段的条目在设置 tab 的**「只读摘要」**子 tab 里以 `<details>` 列表展示 schema 感知脱敏后的配置（单字段超过上限则标注 omitted），供核查。
- **分类**：DSH 配置按命名空间前缀与内置映射分成 **模型与智能体 / 工具与权限 / 界面与交互 / 扩展与其它** 四个子 tab（`DSH_CFG_CATEGORY` 显式表 + 保守关键字兜底，未知命名空间归「扩展与其它」）；每个子 tab 的计数徽标来自当前 payload 的 forms，预览图与列表都不写死插件数量。
- **降级**：当前 profile 没挂 `settings` / `configEditor` 时，卡片如实显示「配置服务不可用」，页面其余部分不受影响。
- **回滚**：改动写入的是标准 profile patch；可在 DSH 的官方配置界面改回，或删除 `~/.dsh/profiles/<profile>/cordis.patch.yml` 中对应行后重启（先备份）。

## 数据与边界

- **只读 + 可热更新的 DSH 配置**：Host 注册两条需要 DSH 登录态的 exact fetch 路由——`GET /api/dsh-panorama/snapshot`（只调用读 API）与 `GET/POST /api/dsh-panorama/config`（唯一写入口，只经 DSH `settings.mutate()` 改 volatile 字段，见上节）。两条都 `cache-control: no-store`；不写会话、不停任务、不审批、无外网请求。
- **配置范围**：只读当前 profile 的插件配置；`role('secret')` 字段及 secret 类键名不回传，只有 `secretSet`；非 volatile 字段不可通过本插件写入。
- **数据范围**：只覆盖当前 DSH 进程内存中已加载的 live 会话（含子智能体）；重启即清空；未加载的历史会话不出现。快照 `schemaVersion` 为 3：每会话含 `todos` / `goal` / `subagents` / `boundaries` / `governance` / `deliverables`；顶层含 `automation` / `plugins` / `mcp` / `skills` / `models` / `permissions` / `team` / `workflows` / `terminals` / `telemetry` / `credentials`（凭据只列 key 名 + 是否 configured，绝不读值）。缺 service 时 `available:false`。
- **过程数据**：默认来自每个会话最近 1600 条事件（`readWindow` 可配）；轮次窗口默认最近 2 轮，可继续加载；每轮步骤默认最近 8 步；截断在界面标注。
- **隐私**：页面会显示会话标题、用户输入 / 助手文本 / 工具参数的前 160–220 字摘要、cwd 绝对路径、模型与耗时；任何能访问该 DSH 的已认证用户都能看到所有 live 会话（DSH 按单用户主机设计）。详见 [docs/DETAIL.md](docs/DETAIL.md)。

要求：DeepSeek Harness `0.3.0-rc.4` 或同一 `0.3.x` 系列（见 [`engines.dsh`](package.json)）。运行时**不新增第三方依赖**：唯一外部 import 是 DSH 自带的 `@deepseek-ai/schemastery`（peerDependency，用来声明 Host `Config` schema）。

从发布 tarball 安装（`dist/` 下）：

```sh
# 先解包到任意目录（文件夹里是 package/）
tar -xzf dsh-panorama-0.3.0.tgz -C C:\\dsh-plugins
# 打开 DSH → 侧栏「插件」→「添加插件」→「安装第三方插件」→ 填入解压后的目录路径
# 或在 DSH 完全退出后，用 CLI 直接安装 tarball：
dsh plugin --profile desktop add C:\\path\\to\\dsh-panorama-0.3.0.tgz
```

安装后侧栏出现「全景」入口（zh）/「Panorama」（en）。完整步骤、升级、停用、卸载与回滚见 **[docs/INSTALL.md](docs/INSTALL.md)**。

原生会话面板里还有一个只读「全景」窄条（`conversation.session.panel.section`，order 30）：上下文水位、待办完成数、子代理计数、目标状态；「在全景中查看」跳到全景的**会话** tab 并打开该会话。DSH 官方 Settings 壳里另有「全景」设置页（`settings.section` + `settings.section.icon`），与页内设置共用本机偏好；「DSH 配置」分类子 tab 目前只在全景自己的「设置」tab 内提供。

## 兼容性与版本

| 项目     | 值                                                                                                                                                                                                                                                                                                                         |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 当前版本 | `0.3.0`（[CHANGELOG](CHANGELOG.md)）                                                                                                                                                                                                                                                                                       |
| DSH      | `engines.dsh: ^0.3.0-rc.4` —— 以运行版本为下界；`0.3.0-rc.4` 及以上、`0.4.0` 以下                                                                                                                                                                                                                                          |
| 平台     | DSH Desktop 的 Web UI（`dsh.client.platform = web`）；仅 Windows 实测（2026-12-25 在真实 DSH 窗口用 UIA 无障碍树复核了设置 tab 的 6 个分类子 tab、分类过滤、只读摘要与数量徽标；2026-12-24 复核了四个主 tab 与 DSH 配置卡的暂存→放弃流程；未点「保存到 DSH」；截图因窗口捕获时尺寸变化未取得，**视觉样式未做像素级复核**） |
| 依赖     | 运行时 0 第三方依赖；开发依赖 eslint / prettier / typescript / @types/node / schemastery，以及仅用于客户端运行时测试的 react / react-dom / jsdom                                                                                                                                                                           |
| 语言     | 简体中文、English                                                                                                                                                                                                                                                                                                          |

## 开发

```sh
pnpm install --frozen-lockfile
pnpm run build      # tsc 严格 emit：index.ts + host/*.ts → index.js + host/*.js；src/*.ts（25 片段）→ client.js
pnpm run check      # build:check → format:check → typecheck → lint → test → verify:pack
pnpm test           # node --test test/ —— Host 边界 / 真实日志回归 + 客户端静态断言
pnpm run verify:pack # 真实 pnpm pack → 解包 → 校验清单 / manifest / 入口 / 泄漏（verify-packed.mjs）
pnpm run pack:dist  # 仅正式发版时：pnpm pack --pack-destination dist
pnpm run manifest   # 为 dist 的 tarball 写 release-manifest.json（不在包内）
```

- `index.ts` + `host/*.ts` —— Host 半部分源码（严格 TypeScript，ES module）：入口 `index.ts` 只做装配（`name`/`inject`/`apply`），实现按职责拆进 `host/`（config / constants / types / util / views / activity / process / process-finalize / session / overview / domains / dshconfig）；`pnpm run build` 生成 `index.js` + `host/*.js`。`host/dshconfig.ts` 是 DSH 配置的读取、脱敏、请求校验与 `settings.mutate()` 调用。
- `src/*.ts` —— Client 半部分源码（严格 TypeScript：纯 `React.createElement` + 内联 CSS + 手写 SVG，25 个片段共享一个浏览器全局作用域，拼接顺序由 `src/manifest.json` 显式声明；`config.ts` 是设置 tab 的「DSH 配置」卡；页面类拆成 `page*.ts`、过程类拆成 `process-*.ts`、系统类拆成 `system-*.ts`）；**不要直接改 `client.js`**，改 `src/` 后跑 `pnpm run build`。
- 产物 `index.js` / `host/*.js` / `client.js` 都是生成物：由 `tsc` 严格编译 + `prettier` 重排得到，`pnpm run build:check` 校验它们与 TS 源一致。
- **类型边界**：快照的完整输出契约唯一来源是 `shared/contract.ts`（`Snapshot` / `SnapshotSession` / `SnapshotTurn` / `SnapshotStep` / 11 个系统域视图接口等；`host/types.ts` 只做 `export *` 转出）；采集侧（overview / session / process / process-finalize / domains）用结构化接口接收 DSH 的服务与事件、返回这些契约；`host/util.ts` 的 `rec()` 返回 `Record<string, unknown> | null`、`arr()` 返回 `unknown[]`，调用点显式收窄，host 与 `index.ts` 已无 `any` 标注。Client 的 `src/types.d.ts` 从同一份契约派生宽容视图（legacy 字段白名单 + 派生视图 / 配置卡 / 最小 React-like 运行时类型；25 个片段与 `globals.d.ts` 均纳入严格类型检查）。**全仓 `\bany\b`（TS / MJS 源码）为 0**；新增快照字段只改 `shared/contract.ts`。
- `test/` —— `node:test` 测试，随包发布：**175 个用例**（Host 边界 / 幽灵轮次回归 / 真实日志口径 / 应用生命周期 / DSH 配置 24 条 + 客户端静态断言 65 条 + jsdom 运行时断言 9 条 + 契约对拍 6 条 + Host 拆分回归 7 条 + DSH 清单合规 5 条 + `host-helpers.mjs` 共用夹具），`pnpm test` 全绿。`test/client-runtime.test.mjs` 用 jsdom + React 19 加载真实 `client.js`，验证设置页渲染、草稿保存的 POST 形状、无效草稿拦截、409 冲突与不可用空态。
- `shared/contract.ts` —— Host 与 Client 共用的快照 wire 契约（`Snapshot` / `SnapshotSession` / `SnapshotTurn` / `SnapshotStep` / 11 个系统域视图接口等）。`host/types.ts` 只做转出，Client 的 `src/types.d.ts` 由它派生宽容视图；改快照字段只改这一处。
- [`AGENTS.md`](AGENTS.md) —— 项目开发规范（DSH 标准基线 + 工程纪律，改代码前先读）。
- `docs/` —— [`ARCHITECTURE.md`](docs/ARCHITECTURE.md)（架构与数据流）、[`DETAIL.md`](docs/DETAIL.md)（用户向功能说明）、[`INSTALL.md`](docs/INSTALL.md)（安装 / 升级 / 停用 / 卸载 / 回滚）、[`PUBLISHING.md`](docs/PUBLISHING.md)（上架清单）、`preview.svg`（布局示意）。
- `scripts/` —— `build-client.mjs`、`build-host.mjs`、`check-syntax.mjs`、`verify-package.mjs`、`verify-packed.mjs`、`release-manifest.mjs`。

```sh
pnpm run lint        # ESLint 9（flat config）—— 0 error / 0 warning 门槛
pnpm run format:check # Prettier 3 格式检查
pnpm run typecheck   # tsc -p tsconfig.json（strict）覆盖 index.ts + host/*.ts + src/*.ts；tsconfig.tests.json 覆盖 scripts/test 的 .mjs（checkJs）
pnpm run build:host  # 仅重建 index.js + host/*.js（TS → tsc → prettier）
pnpm run build:client # 仅重建 client.js（src/*.ts → tsc → IIFE 包装 → prettier）
```

代码规范：ESLint（`eslint.config.mjs`）+ Prettier（`.prettierrc.json`）+ `.editorconfig`；CI（pnpm + frozen-lockfile）在 Node 24/26 × Ubuntu/Windows 上跑全套（与 DSH 0.3.0-rc.4 的 `engines.node` 一致）。仓库：[github.com/luocheng812/dsh-panorama](https://github.com/luocheng812/dsh-panorama)。

## 仓库结构

```
dsh-panorama/
├── index.ts            Host 入口（严格 TS，ESM）：name/inject/apply + 再导出 collectOverview
├── host/*.ts           Host 实现：config / constants / types / util / views / activity / process / process-finalize / session / overview / domains / dshconfig
├── host/*.js           生成物：host/*.ts 经 tsc 编译 + prettier（勿手改）
├── index.js            生成物：index.ts 经 tsc 编译 + prettier（勿手改）
├── client.js           生成物：src/*.ts 25 片段（manifest 排序）经 tsc → IIFE 包装 → prettier（勿手改）
├── src/*.ts            Client 源码 25 片段（header / i18n / CSS / 数据 / 图表 / 会话卡 / 侧栏 / 过程 / 系统 / 页面 / DSH 配置）+ manifest.json + globals.d.ts
├── shared/contract.ts  Host 与 Client 共用的快照 wire 契约（单一来源）
├── tsconfig*.json      严格类型检查（host+client）与 tests（.mjs checkJs）配置
├── cordis.patch.yml    bundle patch（dsh-panorama:overview）
├── locale/{zh,en}.json meta.title / meta.description
├── icon.svg            36×36 应用图标
├── README.zh.md        中文 README 入口（内容以 README.md 为准）
├── docs/               ARCHITECTURE · DETAIL · INSTALL · PUBLISHING · preview.svg
├── test/               node:test 测试（175 用例）
├── scripts/            build / check / verify / release-manifest
└── .github/workflows/  ci.yml
```

## 许可

[MIT](LICENSE) © 2026 全景 contributors。
