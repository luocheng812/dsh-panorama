# dsh-panorama — 项目开发规范（AGENTS.md）

本文件是项目的硬性工程约束。改代码、改清单、改文档之前先读它；与用户级 `~/.agents/AGENTS.md` 冲突时以本文件为准。

## 标准基线

本项目是 **DSH bundle 插件**，必须按已安装 DSH 的 `dsh-doc` 规范开发，而不是「能装上、能跑」即可：

- 权威来源：`@deepseek-ai/dsh-agent-preset/skills/dsh-doc/references/` 下的 `host-plugin.md`、`ui-plugin.md`、`practices.md`、`plugin-details.md`、`verification.md`、`dsh-version.md`、`artwork.md`；模板在 `templates/decoration/`。规范对照表见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) §6.3。
- 官方硬要求（摘要）：
  - `package.json` 声明 `dsh.bundle.patch` → `cordis.patch.yml`（一处 insert，row `dsh-panorama:overview`，name 等于包名）。
  - Host 入口 `index.ts` **只选一种导出形态**：顶层 `export function apply(ctx, config)` + 可选 `inject` / `Config` named exports；**不得**再混入 `export default`。
  - Client 入口 `dsh.client.platform: web` + `./client`；`client.js` 恰好一个 `window.__ModuleLoader__.load({ id, factory })`，id = 包名；运行时 `require` 只允许 baseline `react`；不得 require 任何 DSH Client 包（`dsh.client.inject` 仅排序激活）。
  - `dsh.client.inject` 只列本插件真正依赖的 client graph rows（slot owner + 所用服务提供方）：当前为 `dsh-client-locale`、`ui-layout`、`ui-renderer`（`ctx.slots`）、`ui-sidebar`（`sidebar.panellist`）、`ui-session-panel`（`conversation.session.panel.section`）、`ui-settings-general`（`settings.section` / `.icon`）。改 slot 注册时必须同步。
  - 注册一律走 `ctx.slots.inject(...)` → `ctx.slots.register(...)`，并在 `ctx.effect` 返回 disposer；文本走 `ctx.locale.register`；不写 `document.body`、不嵌 iframe、不读别的插件 DOM。
  - 样式**只能**用宿主 `--dsw-alias-*` token（本项目经 `--pano-*` 别名层），alpha 用 `color-mix(...)` 派生；CSS 不得出现字面色（SVG mask 的 `#fff/#000` 属插画例外）。**主题由 DSH 主题服务拥有**：不要加回 `data-theme`、主题 localStorage、`prefers-color-scheme` 监听或自管配色；主题在 DSH Settings → Appearance 切换。
  - `engines.dsh` 以运行中的 DSH 版本为下界并保留 prerelease：`^0.3.0-rc.4`；`engines.node` 对齐 DSH 运行时：`^24.22.3 || >=26.13.1`。
  - 显示资源：`locale/{zh,en}.json` 的 `meta.title` / `meta.description`、`./icon`（36×36 自包含 SVG ≤256 KiB）、`./locale/*.json` 导出；`meta.detail` 省略 → README 回退（允许项）。
  - `files` 白名单必须覆盖运行时、patch、locale、icon、文档；打包后内容必须经真实 `pnpm pack` 校验（`verify:pack`）。
- 明确不是 DSH 硬要求、但属于本项目工程选择的：`host/ shared/ src/ scripts/` 分层、自研 `build-*.mjs` 构建（产出格式符合 ModuleLoader 协议）、中文主 README + `README.zh.md` 入口、`docs/preview.svg` 头图（不是 `meta.detail`）。

## 必须遵守的工程纪律

- 改 `index.ts` / `host/*.ts` / `src/*.ts` 后必须 `pnpm run build`；**不要手改** `index.js`、`host/*.js`、`client.js`、`shared/contract.js`。
- **不要改版本号**，除非用户明确说发版：只写 `CHANGELOG.md` 的 `[Unreleased]`；不打 tag、不建 Release、不重新打包当发布物。`package.json#version` 是唯一来源（当前 0.2.0，tag `v0.2.0`）。
- 不提交 `dist/`（gitignore 的本地产物）。旧 `dist/*.tgz` 曾过期并被移除；需要 tarball 时现跑 `pnpm run pack:dist`，再 `pnpm run verify:pack`。
- 全仓 TS/MJS 源码 `\bany\b` 为 0；不新增 `any`。
- Client 片段顺序由 `src/manifest.json` 显式声明（当前 25 个）；新增/删除片段要同步 manifest、`test/client-static.test.mjs`、`scripts/check-syntax.mjs`、`scripts/verify-package.mjs`。
- 只读边界：会话 / 系统数据只读；唯一写路径是 DSH 官方 `settings.mutate()`（volatile 字段）；不新增写 API、不发外部请求、不用 `dangerouslySetInnerHTML` / `eval`。
- 新行为加测试；涉及 UI 的改动用真实 DSH 窗口验证（无法验证时如实报告未验证）。
- 收尾必须：`pnpm run check` 全绿（build:check → format:check → typecheck → lint → 172 tests → verify:pack 真实打包）→ `git diff` 自查 → 提交 → 等 CI success。

## 校验命令

```sh
pnpm run build       # tsc 严格 emit：index.ts + host/*.ts + shared → index.js + host/*.js + shared/contract.js；src 25 片段 → client.js
pnpm run check       # 全套门禁（CI 等价）
pnpm run verify      # 源码树 manifest / 文档 / 资源 / Host import / theme token 校验
pnpm run verify:pack # 真实 pnpm pack → 解包 → 校验文件清单 / packed manifest / 入口 / 泄漏
pnpm run coverage    # line ≥90 门槛
```

## 相关文档

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) §6.3 —— dsh-doc 对照表（要求 → 落点 → 校验）
- [CONTRIBUTING.md](CONTRIBUTING.md) —— 贡献流程与约定
- [docs/PUBLISHING.md](docs/PUBLISHING.md) —— 版本策略与发布清单
- [CHANGELOG.md](CHANGELOG.md) —— `[Unreleased]` 改动记录
