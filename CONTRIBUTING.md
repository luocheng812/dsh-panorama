# 贡献指南 / Contributing

感谢参与全景（`dsh-panorama`）。仓库：<https://github.com/luocheng812/dsh-panorama>。

## 环境

- Node.js ≥ 20（运行时只用内置模块、零第三方依赖）。
- DSH `^0.3.0-rc.4`（在 DSH 插件页或 `dsh plugin --profile desktop add .` 安装本仓库目录可现场验证）。

## 快速开始

```sh
pnpm install --frozen-lockfile   # 开发依赖：eslint / prettier / typescript / @types/node / schemastery + react / react-dom / jsdom（仅测试，运行时不需要）
pnpm run build        # tsc 严格 emit：index.ts + host/*.ts → index.js + host/*.js；src/*.ts（25 片段，顺序见 src/manifest.json）→ client.js
pnpm run check        # build:check → format:check → typecheck → lint → test → verify:pack（等价于 CI）
pnpm run typecheck    # tsc -p tsconfig.json（strict：index.ts + host/*.ts + shared/*.ts + src/*.ts）+ tsconfig.tests.json（scripts/test .mjs）
pnpm test             # node --test test/ → 175 用例
```

## 约定

- 改 `src/*.ts`、`host/*.ts` 或 `index.ts` 后必须 `pnpm run build`；**不要手改 `client.js` / `index.js` / `host/*.js`**（都是生成物）。
- 新的行为加测试；UI 行为在真实 DSH 中核对（1440×900 首屏预算、键盘、亮/暗——浅 / 深色在 DSH 的 Settings → Appearance 里切）。
- UI 文案走 `src/i18n.ts` 的 zh/en 双字典；`meta.title` / `meta.description` 走 `locale/*.json`。
- 主题：颜色只能来自 DSH 的 `--dsw-alias-*` token；用 `color-mix(...)` 派生 alpha。不要加回 `data-theme`、主题 localStorage 或 `prefers-color-scheme` 监听——主题（浅/深/跟随系统/用户主题层）由 DSH 主题服务拥有。
- 规范门禁：动 `package.json#dsh`、`index.ts` 导出、`client.js` 入口、slot 注册或 CSS 时，先读 `docs/ARCHITECTURE.md` §6.3 对照表，并跑 `pnpm run check`（含 `verify:pack` 真实打包校验）。
- 版本：当前发布版本 **0.3.0**（tag `v0.3.0`，2026-12-25）；开发中改动先记 `CHANGELOG.md` 的 `[Unreleased]`，只有用户明确要求发版才升版本（见 docs/PUBLISHING.md §版本策略）。
- 只读边界：会话 / 系统数据只读；唯一写路径是 DSH 官方 `settings.mutate()`（volatile 字段，设置 tab 的「DSH 配置」）。不新增其它写 API、不发外部请求、不用 `dangerouslySetInnerHTML` / `eval`；密钥只下发 `secretSet`。
- 类型边界：快照的结构化契约唯一来源是 `shared/contract.ts`（Host 经 `host/types.ts` 的 `export *` 使用，Client 的 `src/types.d.ts` 从它派生宽容视图）；采集侧（overview / session / process / process-finalize / domains）的入参用 `unknown` + `rec()` / `arr()` 收窄、出参用契约接口。**全仓 TS / MJS 源码 `\bany\b` 为 0**，不要新增 `any` 标注；JS 测试的 JSDoc 用具体类型或 `*`。
- Client 片段顺序由 `src/manifest.json` 显式声明（`header.ts` 首、`config.ts` 尾）；新增片段要同时加进 manifest。
- 提交前跑一遍 `pnpm run check`（等价于 CI）。

## 提交与 PR

- 小步提交，信息用祈使句（如 `fix: …` / `docs: …`）；一个 PR 只做一件事。
- PR 描述写清：行为变化、验证方式、是否动过只读边界。
- 不要提交 `dist/`（tgz 与 release-manifest 属于发布产物，由 `pnpm run pack:dist` + `pnpm run manifest` 生成）。

## 发布（维护者）

**当前发布 0.3.0，不每轮 bump。** 日常改动只记 `CHANGELOG.md` 的 `[Unreleased]`；只有用户确认要正式发版时才走下面流程（详见 [docs/PUBLISHING.md](docs/PUBLISHING.md)）：

1. 用户确认后改 `package.json` 的 `version`（`src/header.ts` 的 `PANO_VERSION` 同步，测试会校验）+ 把 `CHANGELOG.md` 的 `[Unreleased]` 改成新版本段。
2. `pnpm run check`。
3. `pnpm run build && pnpm run pack:dist && pnpm run manifest` → 记 sha256。
4. `git commit -am "release: vX.Y.Z" && git tag -a vX.Y.Z -m "…" && git push --follow-tags`（发版提交如需过 version-guard：`DSH_ALLOW_VERSION_BUMP=1`）。
5. 正式发布时再移除 `package.json` 的 `private: true`，用 `pnpm publish --access public`（需 npm 登录态）。
