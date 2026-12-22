# 全景 · Panorama

> 给同时开很多会话与子智能体的人：一屏看清**谁在跑、谁在等你、什么快满了、时间与 Token 花在哪**。

`dsh-panorama` · **v3.3.0** · DSH `^0.3.0-rc.4` · MIT

全景是 DeepSeek Harness（DSH）的一个只读插件：它把当前 DSH 进程里所有 live 会话、子智能体、后台任务与待处理事项汇总成一页「舰队指挥台」，并能下钻到单个会话最近几轮的步骤时间线。它**只读**——不会审批、停止、继续或修改任何会话。

## 界面

![全景总览（1440×900）](docs/screens/overview.png)

![全景过程视图](docs/screens/process.png)

![系统与扩展页](docs/screens/system.png)

## 它能做什么

- **此刻条四格**：需要你 / 运行中 / 今天完成 / 异常。待你处理 > 0 时首格可点，直接筛到等待处理；异常格聚合近 30 分钟工具失败，≥85% 上下文紧张的会话多时也可点筛到这些会话。
- **「现在需要你」**：只有阻塞的审批 / 提问才出现（空态整块不渲染），按已等时长倒序、最多 3 行，点行打开对应会话；超过 3 条给「查看全部」。
- **活动脉搏**：右栏 30 分钟堆叠柱图（模型步 / 工具调用 / 失败点，可按分钟悬停或键盘查看明细）。
- **会话列表**：单列、不按工作区分组；固定排序 需要你 → 运行中 → 后台 → 空闲（新→旧）。一张卡 = 一条会话，含当前阶段、本轮耗时 / 步数 / 工具 / Token、上下文水位、待处理提醒、子智能体与后台任务。筛选（等待处理 / 上下文紧张 / 后台 / 空闲）入口在「此刻条」与「全部会话」折叠里。
- **今天**：右栏本地日滚动口径 —— 会话 / 轮次、步骤 / 工具、失败、Token 输入 / 输出、模型 / 工具耗时占比。
- **主线之外**：后台任务、定时任务、子代理计数。
- **页尾 5 个折叠入口**：全部会话（含空闲、子代理与最近活动时间线）/ 后台任务 / 定时 · 目标 / 系统与扩展（覆盖边界 + 编队树）/ 用量明细（Token 构成环 + 耗时构成 + 上下文水位排行）。默认折叠，点开才展开。
- **L2 会话工作区**：从会话卡「查看过程」下钻（不再有全局「过程」tab）。顶部「此刻」四格（此刻 / 轮次·步骤 / 上下文 / 本轮用量）→ 轮次折叠 + 步骤时间线；右侧检查器：本会话统计、Token / 上下文、**待办（todo）**、**目标（goal）**、子智能体、后台任务、**边界与压缩**（compaction 次数、失败步骤、读入事件、worktree）。默认最近 8 步，可「显示更早步骤」。
- **系统与扩展页**：从页尾「系统与扩展」折叠或「打开系统与扩展页 →」进入（同一 main 内的二级视图，「← 全景」返回）。六域只读汇总：插件（含失败诊断）、MCP（连接状态 / 工具数）、定时与目标、技能、模型、占座登记（本插件注册的三个 slot 座位）。服务不可用时显示「该服务不可用」，不伪装成 0。
- **原生会话面板的「全景」窄条**：在 DSH 的会话面板（标题栏开关）里多一个只读「全景」section（`conversation.session.panel.section`，order 30）：上下文水位、待办完成数、子代理计数、目标状态；「在全景中查看」跳到全景并打开该会话的 L2 工作区。
- **目标（goal）进入 L1/L2**：读取 DSH 的 `goal` 投影（`goal/change`）——右栏「主线之外」之外，页尾「定时 · 目标」折叠列出每个目标（objective / phase / roundsStarted / maxGoalRounds / 阻塞原因），L2 检查器显示本会话当前目标；目标来自 `sessionProjections.getProjections(session).values.goal`，缺失时为 null 不伪造。
- **新数据域（schemaVersion 2）**：每会话新增 `todos`、`goal`、`subagents`（直接子代计数与列表）、`boundaries`（compactions / failedSteps / eventsRead / windowFromSeq / truncated / worktrees）；顶层新增 `skills`、`models` 只读域；`schemaVersion` 升至 2（追加，v1 客户端仍可读）。
- **可访问性**：脉搏可聚焦后用 ←/→ 逐分钟查看；折叠入口是原生 `<details>`（键盘可达）；`prefers-reduced-motion`；字号下限 12px；中 / 英双语；亮 / 暗主题自动适配（全部走 DSH 主题 token，无 hex 兜底）。
- **响应式**：1440 桌面（双栏 300px 证据栏，首屏 6 张完整会话卡）/ 1100（证据栏 280px）/ ≤1023 单栏 / 820 / ≤620 紧凑。

要求：DeepSeek Harness `0.3.0-rc.4` 或同一 `0.3.x` 系列（见 [`engines.dsh`](package.json)）。运行时不依赖任何第三方 npm 包。

从发布的 tarball 安装（`dist/` 下）：

```sh
# 先解包到任意目录（文件夹里是 package/）
tar -xzf dsh-panorama-3.3.0.tgz -C C:\\dsh-plugins
# 打开 DSH → 侧栏「插件」→「添加插件」→「安装第三方插件」→ 填入解压后的目录路径
# 或在 DSH 完全退出后，用 CLI 直接安装 tarball：
dsh plugin --profile desktop add C:\\path\\to\\dsh-panorama-3.3.0.tgz
```

安装后侧栏出现「全景」入口（zh）/「Panorama」（en）。图标是统一的「屏中脉 v4」：实心圆角屏 + 白色脉搏线 + 右上 live 点（侧栏用同骨的实心 currentColor 版）。完整步骤、升级、停用、卸载与回滚见 **[docs/INSTALL.md](docs/INSTALL.md)**。

## 兼容性与版本

| 项目     | 值                                                                                |
| -------- | --------------------------------------------------------------------------------- |
| 当前版本 | `3.3.0`（[CHANGELOG](CHANGELOG.md)）                                              |
| DSH      | `engines.dsh: ^0.3.0-rc.4` —— 以运行版本为下界；`0.3.0-rc.4` 及以上、`0.4.0` 以下 |
| 平台     | DSH Desktop 的 Web UI（`dsh.client.platform = web`）；仅 Windows 实测             |
| 依赖     | 运行时 0 第三方依赖；构建 / 测试仅用 Node.js 内置模块（≥ 20）                     |
| 语言     | 简体中文、English                                                                 |

> DSH 不满足 `engines.dsh` 时会以 `incompatible-version` 拒绝加载，不会静默出空页。请不要用 `allow-version` 越过兼容护栏；请等插件适配新 DSH 版本。

## 数据、隐私与限制

- **只读**：Host 只注册一条需要 DSH 登录态的 `GET /api/dsh-panorama/snapshot` 路由（`cache-control: no-store`），只调用读 API；不写会话、不停任务、不改 profile 设置。
- **会显示什么**：会话标题、用户输入 / 助手文本 / 工具参数的前 160–220 字摘要、cwd 绝对路径、模型、Token 与耗时。任何能访问该 DSH 的已认证用户都能看到**所有** live 会话（DSH 本身按单用户主机设计，没有按会话的 ACL）。在共享 / 远程部署前请先了解这一点。
- **数据边界**：只覆盖当前 DSH 进程内存中已加载的 live 会话，重启即清空；未加载的历史会话不出现。快照顶层还有只读的 `automation` / `plugins` / `mcp` / `skills` / `models` 五域（缺 service 时 `available:false`）与 `schemaVersion`（当前 2）；`today` 为本地日口径；每会话 `todos` / `goal` / `subagents` / `boundaries` 来自投影与事件窗口；`worktree` 来自 `worktree` 投影。过程视图基于每个会话最近 1600 条事件，最多显示最近 8 轮 / 40 步（界面会标注截断）。
- **无遥测**：插件不向外发送任何数据，也不发起任何外部网络请求。
- 口径细节见 [docs/DETAIL.md](docs/DETAIL.md) 与 [docs/PUBLISHING.md](docs/PUBLISHING.md)。

## 开发

```sh
pnpm install --frozen-lockfile
pnpm run build      # node scripts/build-client.mjs —— 由 src/*.js（14 个片段）生成 client.js
pnpm run check      # build:check → format:check → typecheck → lint → test → verify:pack
pnpm test           # node --test test/ —— Host 边界 / 真实日志回归 + 客户端静态断言
pnpm run verify:pack # 元数据 / 导出 / locale / icon / 文档完整性检查
pnpm run pack:dist  # pnpm pack --pack-destination dist
pnpm run manifest   # 为 dist 的 tarball 写 release-manifest.json（不在包内）
```

- `index.js` —— Host 半部分（ES module）：只读路由 + 事件日志 → 快照推导。
- `src/*.js` —— Client 半部分源码（纯 `React.createElement` + 内联 CSS + 手写 SVG）；**不要直接改 `client.js`**，改 `src/` 后跑 `pnpm run build`。
- `test/` —— `node:test` 测试，随包发布：**87 个用例**（Host 边界 / 幽灵轮次回归 / 真实日志口径 / 应用生命周期 + 客户端静态断言 + `host-helpers.mjs` 共用夹具），`pnpm test` 全绿。
- `docs/` —— [`ARCHITECTURE.md`](docs/ARCHITECTURE.md)（架构与数据流）、[`DETAIL.md`](docs/DETAIL.md)（用户向功能说明）、[`INSTALL.md`](docs/INSTALL.md)（安装 / 升级 / 停用 / 卸载 / 回滚）、[`PUBLISHING.md`](docs/PUBLISHING.md)（上架清单）。
- `scripts/` —— `build-client.mjs`、`check-syntax.mjs`、`verify-package.mjs`、`release-manifest.mjs`。

```sh
pnpm run lint        # ESLint 9（flat config）—— 0 error / 0 warning 门槛
pnpm run format:check # Prettier 3 格式检查
pnpm run typecheck   # tsc -p tsconfig.json（Host index.js + scripts/*.mjs；allowJs + checkJs，0 error）
```

代码规范：ESLint（`eslint.config.mjs`）+ Prettier（`.prettierrc.json`）+ `.editorconfig`；CI（pnpm + frozen-lockfile）在 Node 20/22 × Ubuntu/Windows 上跑全套。仓库：[github.com/luocheng812/dsh-panorama](https://github.com/luocheng812/dsh-panorama)。

## 仓库结构

```
dsh-panorama/
├── index.js            Host 半部分（ESM）：只读 route + 快照推导
├── client.js           生成物：src/*.js 的确定性拼接（勿手改）
├── src/*.js            Client 源码 14 片段（i18n / CSS / 数据 / 图表 / 卡片 / 过程 / 页面）
├── cordis.patch.yml    bundle patch（dsh-panorama:overview）
├── locale/{zh,en}.json meta.title / meta.description
├── icon.svg            36×36 应用图标
├── docs/               ARCHITECTURE · DETAIL · INSTALL · PUBLISHING · screens/
├── test/               node:test 测试（87 用例）
├── scripts/            build / check / verify / release-manifest
└── .github/workflows/  ci.yml
```

## 许可

[MIT](LICENSE) © 2026 全景 contributors。
