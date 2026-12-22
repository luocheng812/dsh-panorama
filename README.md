# 全景 · Panorama

> 给同时开很多会话与子智能体的人：一屏看清**谁在跑、谁在等你、什么快满了、时间与 Token 花在哪**。

`dsh-panorama` · **v3.0.0** · DSH `^0.3.0-rc.4` · MIT

全景是 DeepSeek Harness（DSH）的一个只读插件：它把当前 DSH 进程里所有 live 会话、子智能体、后台任务与待处理事项汇总成一页「舰队指挥台」，并能下钻到单个会话最近几轮的步骤时间线。它**只读**——不会审批、停止、继续或修改任何会话。

## 界面

![全景总览（1440×900）](docs/screens/overview.png)

![全景过程视图](docs/screens/process.png)

## 它能做什么

- **「此刻」条**：一条 68px 摘要 —— 待你处理 → 活跃会话（运行 / 等待 / 后台）→ 近 30 分钟步数与工具 → 近 30 分钟 Token。pending>0 时首段可点，直接筛到等待处理；**上下文紧张**时多一段 amber 预警（≥85%，点击筛到这些会话）。
- **活动脉搏**：全宽 30 分钟堆叠柱图（模型步 / 工具调用 / 失败点，可按分钟悬停或键盘查看明细）。
- **正在发生**：按工作区分组的会话卡。一张卡 = 一条会话，含当前阶段、本轮耗时 / 步数 / 工具 / Token、上下文水位、待处理提醒、子智能体与后台任务；空闲会话经筛选「空闲」查看；筛选为 运行中 / 后台 / 等待处理 / 上下文紧张 / 空闲 / 全部。≥2 种模型时每卡回带自己的模型 chip，toolbar 显示「模型 · N 种」。
- **页尾折叠区（用量、编队与最近活动）**：覆盖边界卡（automation / plugins / mcp 只读域，missing service 显示 available:false）、Token 构成环图、耗时构成条、智能体编队树、上下文水位排行、后台任务、最近活动时间线；点开才展开。
- **过程视图**：三栏 master-detail。左：会话列表；中：该会话最近轮次（最多 4 轮；Host 只保留 4 轮 / 40 步）→ 步骤时间线（模型卡：输入 / 缓存读 / 输出 / 首 token / 耗时；工具卡：工具名、参数摘要、耗时、失败标记、可展开）；右：本会话统计、Token / 上下文、模型、子智能体、后台任务（最近活动只在 step 卡里，不再重复）。
- **可访问性**：键盘可切 tab（←/→/Home/End）、活动脉搏可聚焦后用 ←/→ 逐分钟查看；`prefers-reduced-motion`；中 / 英双语；亮 / 暗主题自动适配（全部走 DSH 主题 token）。
- **响应式**：1440 桌面、≤900 收窄、≤620 单栏。

要求：DeepSeek Harness `0.3.0-rc.4` 或同一 `0.3.x` 系列（见 [`engines.dsh`](package.json)）。运行时不依赖任何第三方 npm 包。

从发布的 tarball 安装（`dist/` 下）：

```sh
# 先解包到任意目录（文件夹里是 package/）
tar -xzf dsh-panorama-3.0.0.tgz -C C:\\dsh-plugins
# 打开 DSH → 侧栏「插件」→「添加插件」→「安装第三方插件」→ 填入解压后的目录路径
# 或在 DSH 完全退出后，用 CLI 直接安装 tarball：
dsh plugin --profile desktop add C:\\path\\to\\dsh-panorama-3.0.0.tgz
```

安装后侧栏出现「全景」入口（zh）/「Panorama」（en）。图标是统一的「屏中脉 v4」：实心圆角屏 + 白色脉搏线 + 右上 live 点（侧栏用同骨的实心 currentColor 版）。完整步骤、升级、停用、卸载与回滚见 **[docs/INSTALL.md](docs/INSTALL.md)**。

## 兼容性与版本

| 项目     | 值                                                                                |
| -------- | --------------------------------------------------------------------------------- |
| 当前版本 | `3.0.0`（[CHANGELOG](CHANGELOG.md)）                                              |
| DSH      | `engines.dsh: ^0.3.0-rc.4` —— 以运行版本为下界；`0.3.0-rc.4` 及以上、`0.4.0` 以下 |
| 平台     | DSH Desktop 的 Web UI（`dsh.client.platform = web`）；仅 Windows 实测             |
| 依赖     | 运行时 0 第三方依赖；构建 / 测试仅用 Node.js 内置模块（≥ 20）                     |
| 语言     | 简体中文、English                                                                 |

> DSH 不满足 `engines.dsh` 时会以 `incompatible-version` 拒绝加载，不会静默出空页。请不要用 `allow-version` 越过兼容护栏；请等插件适配新 DSH 版本。

## 数据、隐私与限制

- **只读**：Host 只注册一条需要 DSH 登录态的 `GET /api/dsh-panorama/snapshot` 路由（`cache-control: no-store`），只调用读 API；不写会话、不停任务、不改 profile 设置。
- **会显示什么**：会话标题、用户输入 / 助手文本 / 工具参数的前 160–220 字摘要、cwd 绝对路径、模型、Token 与耗时。任何能访问该 DSH 的已认证用户都能看到**所有** live 会话（DSH 本身按单用户主机设计，没有按会话的 ACL）。在共享 / 远程部署前请先了解这一点。
- **数据边界**：只覆盖当前 DSH 进程内存中已加载的 live 会话，重启即清空；未加载的历史会话不出现。**不含**自动化任务（schedule）、MCP 连接、插件健康（plugin inventory）与系统资源/成本；v2.2 的快照已 append 只读的 `automation` / `plugins` / `mcp` 三个顶层域（除 service 与列表外不取 prompt / lastError，缺 service 时 `available:false` 且 total 0；在页尾折叠区的「覆盖边界」卡展示）。过程视图基于每个会话最近 1600 条事件，最多显示最近 4 轮 / 40 步（界面会标注截断）；每一轮默认只展开最近 8 步，可点「显示更早步骤」继续加载。
- **无遥测**：插件不向外发送任何数据，也不发起任何外部网络请求。
- 口径细节见 [docs/DETAIL.md](docs/DETAIL.md) 与 [docs/PUBLISHING.md](docs/PUBLISHING.md)。

## 开发

```sh
pnpm install --frozen-lockfile
pnpm run build      # node scripts/build-client.mjs —— 由 src/*.js（13 个片段）生成 client.js
pnpm run check      # build:check → format:check → typecheck → lint → test → verify:pack
pnpm test           # node --test test/ —— Host 边界 / 真实日志回归 + 客户端静态断言
pnpm run verify:pack # 元数据 / 导出 / locale / icon / 文档完整性检查
pnpm run pack:dist  # pnpm pack --pack-destination dist
pnpm run manifest   # 为 dist 的 tarball 写 release-manifest.json（不在包内）
```

- `index.js` —— Host 半部分（ES module）：只读路由 + 事件日志 → 快照推导。
- `src/*.js` —— Client 半部分源码（纯 `React.createElement` + 内联 CSS + 手写 SVG）；**不要直接改 `client.js`**，改 `src/` 后跑 `pnpm run build`。
- `test/` —— `node:test` 测试，随包发布：**61 个用例**（Host 边界 / 幽灵轮次回归 / 真实日志口径 / 应用生命周期 + 客户端静态断言 + `host-helpers.mjs` 共用夹具），`pnpm test` 全绿。
- `docs/` —— [`ARCHITECTURE.md`](docs/ARCHITECTURE.md)（架构与数据流）、[`DETAIL.md`](docs/DETAIL.md)（用户向功能说明）、[`INSTALL.md`](docs/INSTALL.md)（安装 / 升级 / 停用 / 卸载 / 回滚）、[`PUBLISHING.md`](docs/PUBLISHING.md)（上架清单）。
- `scripts/` —— `build-client.mjs`、`check-syntax.mjs`、`verify-package.mjs`、`release-manifest.mjs`。

```sh
pnpm run lint        # ESLint 9（flat config）—— 0 error / 0 warning 门槛
pnpm run format:check # Prettier 3 格式检查
pnpm run typecheck   # tsc -p tsconfig.json（Host index.js；allowJs + checkJs，0 error）
```

代码规范：ESLint（`eslint.config.mjs`）+ Prettier（`.prettierrc.json`）+ `.editorconfig`；CI（pnpm + frozen-lockfile）在 Node 20/22 × Ubuntu/Windows 上跑全套。仓库：[github.com/luocheng812/dsh-panorama](https://github.com/luocheng812/dsh-panorama)。

## 仓库结构

```
dsh-panorama/
├── index.js            Host 半部分（ESM）：只读 route + 快照推导
├── client.js           生成物：src/*.js 的确定性拼接（勿手改）
├── src/*.js            Client 源码 13 片段（i18n / CSS / 数据 / 图表 / 卡片 / 过程 / 页面）
├── cordis.patch.yml    bundle patch（dsh-panorama:overview）
├── locale/{zh,en}.json meta.title / meta.description
├── icon.svg            36×36 应用图标
├── docs/               ARCHITECTURE · DETAIL · INSTALL · PUBLISHING · screens/
├── test/               node:test 测试（61 用例）
├── scripts/            build / check / verify / release-manifest
└── .github/workflows/  ci.yml
```

## 许可

[MIT](LICENSE) © 2026 全景 contributors。
