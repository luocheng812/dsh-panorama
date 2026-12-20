# 贡献指南 / Contributing

感谢参与运行台（`dsh-run-desk`）。仓库：<https://github.com/luocheng812/dsh-run-desk>。

## 环境

- Node.js ≥ 20（运行时只用内置模块、零第三方依赖）。
- DSH `^0.3.0-rc.4`（在 DSH 插件页或 `dsh plugin --profile desktop add .` 安装本仓库目录可现场验证）。

## 快速开始

```sh
npm ci             # 开发依赖：eslint / @eslint/js / globals / prettier（运行时不需要）
npm run build      # src/*.js（13 片段）→ client.js
npm run check      # 语法 + client.js 与 src 一致性
npm run lint       # ESLint，0 warning 门槛
npm run format:check  # Prettier
npm test           # node --test test/ → 53 用例
npm run verify     # 元数据 / 导出 / locale / icon / 文档完整性
```

## 约定

- 改 `src/*.js` 后必须 `npm run build`；**不要手改 `client.js`**。
- 新的行为加测试；UI 行为在真实 DSH 中核对（1440×900 首屏预算、键盘、亮/暗）。
- UI 文案走 `src/01-i18n.js` 的 zh/en 双字典；`meta.title` / `meta.description` 走 `locale/*.json`。
- 版本：语义化版本 + `CHANGELOG.md`（Unreleased / 版本段）。
- 只读：不新增写 API、不发外部请求、不用 `dangerouslySetInnerHTML` / `eval`。
- 提交前跑一遍 `npm run check && npm run lint && npm run format:check && npm test && npm run verify`（等价于 CI）。

## 提交与 PR

- 小步提交，信息用祈使句（如 `fix: …` / `docs: …`）；一个 PR 只做一件事。
- PR 描述写清：行为变化、验证方式、是否动过只读边界。
- 不要提交 `dist/`（tgz 与 release-manifest 属于发布产物，由 `npm run pack:dist` + `npm run manifest` 生成）。

## 发布（维护者）

1. 改 `package.json` 的 `version` + `CHANGELOG.md` 加段。
2. `npm run check && npm run lint && npm run format:check && npm test && npm run verify`。
3. `npm run build && npm run pack:dist && npm run manifest` → 记 sha256。
4. `git commit -am "release: vX.Y.Z" && git tag vX.Y.Z && git push --follow-tags`。
5. npm 发布（待公开包名就绪）：`npm publish --access public`。详见 [docs/PUBLISHING.md](docs/PUBLISHING.md)。
