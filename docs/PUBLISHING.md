# 上架 DSH 插件平台（发布清单）

> 截至 v2.3.0：**运行时规范、打包、测试已通过；上架仍差「公开发布身份」**（包名 / npm 发布 / 公开仓库）。

## 现状（已就绪）

- `dsh.bundle.patch` + `dsh.client` 声明；`engines.dsh ^0.3.0-rc.4`；`engines.node >=20`；MIT；`keywords` 含 `dsh-plugin`。
- `locale/zh.json` / `locale/en.json` 的 `meta.title`、`meta.description`；`meta.detail` 刻意省略 → 详情页回退 README（符合 dsh-doc「detail 只能是单图」的约定）。
- 图标 `icon.svg`（36×36 v3）、README 截图 `docs/screens/*.png`；`docs/DETAIL.md`、`docs/INSTALL.md`。
- `npm run check` / `npm test`（53/53）/ `npm run verify` 全绿；CI 工作流 `.github/workflows/ci.yml`。
- git：`build/` 仓库 main，commit `7522730` + tag `v2.3.0`；`dist/release-manifest.json` 记 sha256。

## 还需要你（或发布账号）完成的 5 步

1. **决定公开包名**（当前 `@dsh-local/view-8eed0a62-…` 是本机 link 安装的临时名）。例如 `dsh-plugin-run-desk`（先 `npm view <name>` 确认未被占用，再确认与社区已有 `dsh-run-deck` 区分）。改名要同步：`package.json.name`、`cordis.patch.yml` 的 `id` / `name`、`src/10-page.js` 的 `PACKAGE`（= ModuleLoader id）、README/INSTALL 命令、`scripts/verify-package.mjs:13`。改名后重跑 build/test/verify/pack。
2. **建公开仓库并 push**：`git remote add origin <https://github.com/<you>/<repo>.git>`、`git push -u origin main`、`git push --tags`；给仓库加 `dsh-plugin` topic。然后在 `package.json` 补 `repository` / `homepage` / `bugs`。
3. **发布 npm（或 git source）**：`npm publish --access public`；或市场索引用 git source（`source.type='git'`, 40 位 commit, path）。不设 `private`。
4. **写并托管索引 `index.json`**（format 1，`plugins[].name` 是 npm 包名，`versions[].publishTimestamp` 秒 + `source` + 与包一致的 `engines.dsh`）。用户：插件 → 发现 → 添加索引源。最小骨架：

```json
{
  "format": 1,
  "title": { "en": "Run desk", "zh": "运行台" },
  "plugins": [{
    "name": "<npm 包名>",
    "title": { "en": "Run desk", "zh": "运行台" },
    "description": { "en": "...", "zh": "..." },
    "icon": "icons/run-desk.svg",
    "author": "Run desk contributors",
    "repository": { "url": "https://github.com/<you>/<repo>" },
    "versions": [{ "version": "2.3.0", "publishTimestamp": 1797000000, "source": { "type": "npm" }, "engines": { "dsh": "^0.3.0-rc.4" } }]
  }]
}
```

5. **审核**：确认 `npm pack --dry-run` 的内容与 `dist/release-manifest.json` 一致；平台若要求详情图，新建 `docs/preview.{zh,en}.svg`（640×300 自包含，无 text/script/remote）并恢复 `meta.detail: docs/DETAIL.md` 为一行 `![...](preview.zh.svg)` 的文档。

## 发布前自检

- `node scripts/verify-package.mjs`；`node --test test/`；`node scripts/check-syntax.mjs`；`npm pack --dry-run --json`。
- `git status` 干净；tag 指向 commit；tarball sha 写入 release notes。
- `preview/`（离线 harness）仅工作区使用，不随包发布；README 引用 `docs/screens` 与包内文件。
