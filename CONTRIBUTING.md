# 贡献指南 / Contributing

- Node.js ≥ 20（仅用内置模块；运行时零依赖）。
- 改 `src/*.js`（13 个片段）后跑 `npm run build` 生成 `client.js`；**不要手改 `client.js`**。
- 提交前请全绿：`npm run check`、`npm test`、`npm run verify`。
- 新的行为请加测试；UI 相关请在 `preview/`（或真实 DSH）里截图确认，并注明 1440×900 首屏预算（`sprint/s2-ia/check-ia.mjs` 是历史验收门槛）。
- 文案：UI 走 `src/01-i18n.js` 的 zh/en 双字典；`meta.title` / `meta.description` 走 `locale/*.json`。
- 版本：语义化版本 + `CHANGELOG.md` 的 Unreleased / 版本段落。
- 只读：不新增写 API、不发外部请求、不用 `dangerouslySetInnerHTML` / `eval`。
