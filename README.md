# 全景 · Panorama

> 给同时开很多会话与子智能体的人：一屏看清**谁在跑、谁在等你、什么快满了、时间与 Token 花在哪**。

`dsh-panorama` · **v0.1.0**（原型）· DSH `^0.3.0-rc.4` · MIT

全景是 DeepSeek Harness（DSH）的一个只读插件：把当前 DSH 进程里所有 live 会话、子智能体、后台任务与待处理事项汇总成一个**一套骨架 · 浅 / 深两主题 · 四个 tab** 的值班台。它**只读**——不会审批、停止、继续或修改任何会话。

## 界面

四个 tab 共享同一副骨架（页头 / 标签栏 / 内容 / 页脚），主题切换只替换 `--pano-*` token：

| 此刻（默认）                                     | 会话                                               |
| ------------------------------------------------ | -------------------------------------------------- |
| ![此刻 · 浅色](docs/screens/v4-light-now.png)    | ![会话 · 浅色](docs/screens/v4-light-sessions.png) |
| **系统**                                         | **设置**                                           |
| ![系统 · 浅色](docs/screens/v4-light-system.png) | ![设置 · 浅色](docs/screens/v4-light-settings.png) |

深色两主题：

| 此刻                                         | 会话                                              | 系统                                            | 设置                                              |
| -------------------------------------------- | ------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------- |
| ![此刻 · 深色](docs/screens/v4-dark-now.png) | ![会话 · 深色](docs/screens/v4-dark-sessions.png) | ![系统 · 深色](docs/screens/v4-dark-system.png) | ![设置 · 深色](docs/screens/v4-dark-settings.png) |

## 四个 tab

- **此刻（Now）**：4 格「此刻条」（待你处理 / 运行中 / 今天完成 / 异常）→ 只有阻塞的审批 / 提问才出现的「现在需要你」→ 单列会话列表（搜索 + 全部 / 运行中 / 空闲 pills；固定排序 需要你 → 运行中 → 后台 → 空闲）→ 右栏活动脉搏 / 今天 / 主线之外。会话卡一条含：状态点、标题、阶段、**上下文水位条**、后台 / 待办 / 子代理 / 工具失败数、模型、本轮耗时。点卡或「查看过程」进入**会话** tab 并选中该会话；点标题（或会话页的「打开会话 ↗」）才跳原生 DSH 会话。
- **会话（Sessions）**：三栏工作区。左「会话轨道」：搜索框 + 全部 / 运行中 / 空闲过滤，点行就地切换。中「本会话」：标题 + 状态 / 模型 / 轮次·步骤 / 上下文 + 轮次窗口（**默认最近 2 轮**，「加载更早」每次 +2 轮；最近一轮默认展开，步骤默认最近 8 步可展开更早；截断时脚注写清已读事件 / 窗口前 N）。右「检查器」固定四卡：**治理与协作 → 待办 → 目标 → 边界与压缩**（无数据时显示一行「这个会话还没有这项数据」）。
- **系统（System）**：12 个只读域收进 4 个可折叠组：**扩展**（插件 / MCP / 技能 / 模型）、**自动化**（定时 / 工作流）、**治理**（权限预设 / 团队任务 / 凭据状态）、**运行时**（终端 / 遥测 / 占座）。每组 `summary` 一行汇总（如「插件 282（255 启用 · 1 失败）· MCP 4/5 已连」），首组默认展开，其余点开。服务不可用时如实标注，不伪装成 0。
- **设置（Settings）**：主题（跟随系统 / 浅色 / 深色）、刷新间隔（10 / 30 / 60 秒；手动刷新随时可用）、默认 tab（此刻 / 会话 / 系统）、密度（舒适 / 紧凑）。只写本机 `localStorage`，**不改 DSH 配置**，页面无 fetch、无写请求。

页头常驻：主题分段（跟随系统 / 浅色 / 深色）、立即刷新、更新时间；标签栏右侧一行当前 tab 的说明；页脚写只读来源与刷新状态。

## 主题、刷新与记忆

- **主题**：`data-theme="light" | "dark"` 两套 `--pano-*` token；`auto` 跟随 `prefers-color-scheme` 并**实时**响应系统切换。无 hex，对比度按 WCAG AA 校过。
- **刷新**：默认每 10 秒自动刷新；可选 0（手动）/ 10 / 30 / 60 秒；也可点「立即刷新」。页面在后台 tab 时跳过自动轮询。
- **本机偏好**（`localStorage`）：`dsh.panorama.theme`、`dsh.panorama.tab`、`dsh.panorama.defaultTab`、`dsh.panorama.density`；刷新间隔 `dsh-panorama.refreshMs`；选中会话 `dsh-panorama.session`。写失败时静默回退到默认值。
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

另：设置页里的主题 / 刷新间隔 / 默认 tab / 密度仍是 **Client 本机偏好**（localStorage，只影响显示），不是 Host Config。

## 数据与边界

- **只读**：Host 只注册一条需要 DSH 登录态的 `GET /api/dsh-panorama/snapshot` 路由（`cache-control: no-store`），只调用读 API；不写会话、不停任务、不改 profile 设置，无外网请求。
- **数据范围**：只覆盖当前 DSH 进程内存中已加载的 live 会话（含子智能体）；重启即清空；未加载的历史会话不出现。快照 `schemaVersion` 为 3：每会话含 `todos` / `goal` / `subagents` / `boundaries` / `governance` / `deliverables`；顶层含 `automation` / `plugins` / `mcp` / `skills` / `models` / `permissions` / `team` / `workflows` / `terminals` / `telemetry` / `credentials`（凭据只列 key 名 + 是否 configured，绝不读值）。缺 service 时 `available:false`。
- **过程数据**：默认来自每个会话最近 1600 条事件（`readWindow` 可配）；轮次窗口默认最近 2 轮，可继续加载；每轮步骤默认最近 8 步；截断在界面标注。
- **隐私**：页面会显示会话标题、用户输入 / 助手文本 / 工具参数的前 160–220 字摘要、cwd 绝对路径、模型与耗时；任何能访问该 DSH 的已认证用户都能看到所有 live 会话（DSH 按单用户主机设计）。详见 [docs/DETAIL.md](docs/DETAIL.md)。

要求：DeepSeek Harness `0.3.0-rc.4` 或同一 `0.3.x` 系列（见 [`engines.dsh`](package.json)）。运行时**不新增第三方依赖**：唯一外部 import 是 DSH 自带的 `@deepseek-ai/schemastery`（peerDependency，用来声明 Host `Config` schema）。

从发布 tarball 安装（`dist/` 下）：

```sh
# 先解包到任意目录（文件夹里是 package/）
tar -xzf dsh-panorama-0.1.0.tgz -C C:\\dsh-plugins
# 打开 DSH → 侧栏「插件」→「添加插件」→「安装第三方插件」→ 填入解压后的目录路径
# 或在 DSH 完全退出后，用 CLI 直接安装 tarball：
dsh plugin --profile desktop add C:\\path\\to\\dsh-panorama-0.1.0.tgz
```

安装后侧栏出现「全景」入口（zh）/「Panorama」（en）。完整步骤、升级、停用、卸载与回滚见 **[docs/INSTALL.md](docs/INSTALL.md)**。

原生会话面板里还有一个只读「全景」窄条（`conversation.session.panel.section`，order 30）：上下文水位、待办完成数、子代理计数、目标状态；「在全景中查看」跳到全景的**会话** tab 并打开该会话。DSH 官方 Settings 壳里另有「全景」设置页（`settings.section` + `settings.section.icon`），与页内设置共用本机偏好。

## 兼容性与版本

| 项目     | 值                                                                                   |
| -------- | ------------------------------------------------------------------------------------ |
| 当前版本 | `0.1.0`（原型；[CHANGELOG](CHANGELOG.md)）                                           |
| DSH      | `engines.dsh: ^0.3.0-rc.4` —— 以运行版本为下界；`0.3.0-rc.4` 及以上、`0.4.0` 以下    |
| 平台     | DSH Desktop 的 Web UI（`dsh.client.platform = web`）；仅 Windows 实测                |
| 依赖     | 运行时 0 第三方依赖；开发依赖仅 eslint / prettier / typescript / @types/node（≥ 20） |
| 语言     | 简体中文、English                                                                    |

## 开发

```sh
pnpm install --frozen-lockfile
pnpm run build      # tsc 严格 emit：index.ts + host/*.ts → index.js + host/*.js；src/*.ts（14 片段）→ client.js
pnpm run check      # build:check → format:check → typecheck → lint → test → verify:pack
pnpm test           # node --test test/ —— Host 边界 / 真实日志回归 + 客户端静态断言
pnpm run verify:pack # 元数据 / 导出 / locale / icon / 文档完整性检查
pnpm run pack:dist  # pnpm pack --pack-destination dist
pnpm run manifest   # 为 dist 的 tarball 写 release-manifest.json（不在包内）
```

- `index.ts` + `host/*.ts` —— Host 半部分源码（严格 TypeScript，ES module）：入口 `index.ts` 只做装配（`name`/`inject`/`apply`），实现按职责拆进 `host/`（config / constants / types / util / views / activity / process / process-finalize / session / overview / domains）；`pnpm run build` 生成 `index.js` + `host/*.js`。
- `src/*.ts` —— Client 半部分源码（严格 TypeScript：纯 `React.createElement` + 内联 CSS + 手写 SVG，14 个片段共享一个浏览器全局作用域）；**不要直接改 `client.js`**，改 `src/` 后跑 `pnpm run build`。
- 产物 `index.js` / `host/*.js` / `client.js` 都是生成物：由 `tsc` 严格编译 + `prettier` 重排得到，`pnpm run build:check` 校验它们与 TS 源一致。
- `test/` —— `node:test` 测试，随包发布：**104 个用例**（Host 边界 / 幽灵轮次回归 / 真实日志口径 / 应用生命周期 + 客户端静态断言含 10 条 v4 断言 + `host-helpers.mjs` 共用夹具），`pnpm test` 全绿。
- `docs/` —— [`ARCHITECTURE.md`](docs/ARCHITECTURE.md)（架构与数据流）、[`DETAIL.md`](docs/DETAIL.md)（用户向功能说明）、[`INSTALL.md`](docs/INSTALL.md)（安装 / 升级 / 停用 / 卸载 / 回滚）、[`PUBLISHING.md`](docs/PUBLISHING.md)（上架清单）、`screens/`（v4 双主题实拍）。
- `scripts/` —— `build-client.mjs`、`check-syntax.mjs`、`verify-package.mjs`、`release-manifest.mjs`。

```sh
pnpm run lint        # ESLint 9（flat config）—— 0 error / 0 warning 门槛
pnpm run format:check # Prettier 3 格式检查
pnpm run typecheck   # tsc -p tsconfig.json（strict）覆盖 index.ts + host/*.ts + src/*.ts；tsconfig.tests.json 覆盖 scripts/test 的 .mjs（checkJs）
pnpm run build:host  # 仅重建 index.js + host/*.js（TS → tsc → prettier）
pnpm run build:client # 仅重建 client.js（src/*.ts → tsc → IIFE 包装 → prettier）
```

代码规范：ESLint（`eslint.config.mjs`）+ Prettier（`.prettierrc.json`）+ `.editorconfig`；CI（pnpm + frozen-lockfile）在 Node 20/22 × Ubuntu/Windows 上跑全套。仓库：[github.com/luocheng812/dsh-panorama](https://github.com/luocheng812/dsh-panorama)。

## 仓库结构

```
dsh-panorama/
├── index.ts            Host 入口（严格 TS，ESM）：name/inject/apply + 再导出 collectOverview
├── host/*.ts           Host 实现 11 模块：config / constants / types / util / views / activity / process / process-finalize / session / overview / domains
├── host/*.js           生成物：host/*.ts 经 tsc 编译 + prettier（勿手改）
├── index.js            生成物：index.ts 经 tsc 编译 + prettier（勿手改）
├── client.js           生成物：src/*.ts 14 片段经 tsc → IIFE 包装 → prettier（勿手改）
├── src/*.ts            Client 源码 14 片段（header / i18n / CSS / 数据 / 图表 / 会话卡 / 侧栏 / 过程 / 系统 / 页面）+ globals.d.ts
├── tsconfig*.json      严格类型检查（host+client）与 tests（.mjs checkJs）配置
├── cordis.patch.yml    bundle patch（dsh-panorama:overview）
├── locale/{zh,en}.json meta.title / meta.description
├── icon.svg            36×36 应用图标
├── docs/               ARCHITECTURE · DETAIL · INSTALL · PUBLISHING · screens/
├── test/               node:test 测试（104 用例）
├── scripts/            build / check / verify / release-manifest
└── .github/workflows/  ci.yml
```

## 许可

[MIT](LICENSE) © 2026 全景 contributors。
