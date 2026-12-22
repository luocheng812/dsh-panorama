# 上架 DSH 插件平台（发布清单）

> 截至 v3.0.0：**公开身份 + 仓库 + 工程化已就位**（包名 `dsh-panorama`、GitHub 公开仓库、CI、ESLint/Prettier）；**仍差最后一步：npm publish / 索引**（需要发布账号的 npm 登录态，本机 `npm whoami` 未登录）。

## 现状（已就绪，3.0.0 实测）

- 包名 `dsh-panorama`（不再用本机 `@dsh-local/…` 临时名）；`cordis.patch.yml` 的 row id / name、client `PACKAGE` 同步。
- `package.json`：`repository` / `homepage` / `bugs` / 结构化 `author`；`engines.dsh ^0.3.0-rc.4`、`engines.node >=20`；MIT；`keywords` 含 `dsh-plugin`；不设 `private`。
- `dsh.bundle.patch` + `dsh.client`；`locale/{zh,en}.json` 有 `meta.title`/`meta.description`，`meta.detail` 省略 → 详情页回退 README（符合 dsh-doc「detail 只能是单图」）。
- 图标 `icon.svg`（36×36 v4 实底屏+白脉+live 点）；README 截图 `docs/screens/*.png`；`docs/ARCHITECTURE.md`、`DETAIL.md`、`INSTALL.md`。
- 规范：ESLint 9（0 error / 0 warning）、Prettier 3、`.editorconfig`；`pnpm run check` / `pnpm run lint` / `pnpm run format:check` / `pnpm test`（104/104）/ `pnpm run verify` 全绿。
- CI：`.github/workflows/ci.yml`（Node 20/22 × ubuntu/windows）。
- git：仓库 `D:\Projects\dsh-plugins\dsh-panorama`，远端 `https://github.com/luocheng812/dsh-panorama.git`，tag `v3.0.0`。

## 还差（需要发布账号的 npm 登录态）

1. `npm login`，然后 `npm publish --access public`（`prepublishOnly` 会跑 check + lint + format:check + test + verify）。
2. 发布后建 `market/index.json`（format 1；`plugins[].name` = npm 包名 `dsh-panorama`；`versions[].publishTimestamp` Unix 秒 + `source:{type:'npm'}` + `engines.dsh` 与包一致；icon 用 `icons/panorama.svg` 或 data URL）。
3. 把索引托管到静态主机（GitHub Pages / 对象存储），用户：插件 → 发现 → 添加索引源。
4. 可选的详情图（640×300 自包含 SVG ≤1 MiB）——若平台要详情图，再恢复 `meta.detail` 指向单图文档。

## 发布前自检

- `pnpm run verify`；`pnpm test`；`pnpm run lint`；`pnpm run format:check`；`pnpm pack --dry-run --json`。
- `git status` 干净；tag 指向 commit；tarball sha 写入 release notes 与 `dist/release-manifest.json`。
