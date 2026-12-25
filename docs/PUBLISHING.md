# 上架 DSH 插件平台（发布清单）

> **当前发布 0.3.0**（tag `v0.3.0`，2026-12-25）：公开身份 + 仓库 + 工程化已就位（包名 `dsh-panorama`、GitHub 公开仓库、CI、ESLint/Prettier）；**尚未发布到 npm registry**（`package.json` 仍标 `private: true` 防止误发）。
>
> ## 版本策略（2026-12-24 起）
>
> - **当前发布 = 0.3.0**（2026-12-25，tag `v0.3.0`）；0.2.0 是 2026-12-24 的合规版，0.1.0 是 2026-12-23 的首个原型版本。此前 1.0.0 → 4.0.0 各工作标签只是原型迭代标记，已全部并入 0.1.0。
> - 不发版就不升版本号：改动写在 `CHANGELOG.md` 的 `[Unreleased]`；不每轮 bump，不打 tag，不建 Release，不重打 tarball。
> - 正式发布必须由用户确认；SemVer 级别：patch 修缺陷 / minor 向后兼容的新功能 / major 破坏性变更（极少）。0.2.0 → 0.3.0 是 minor：设置 tab 拆成 6 个分类子 tab（向后兼容的新功能，无数据契约破坏）；0.1.0 → 0.2.0 是 minor：移除主题开关（用户可见行为变化，但无数据契约破坏）。
> - 现有 tag：`v0.1.0`（2026-12-23 原型）、`v0.2.0`（2026-12-24）、`v0.3.0`（2026-12-25）；旧工作标签 v2.3.0–v4.0.0 已删除。
> - 版本号唯一源是 `package.json#version`；`scripts/verify-package.mjs` 用 `pkg.version` 动态校验 CHANGELOG / README，不再硬编码。

## 现状（已就绪，0.3.0）

- 包名 `dsh-panorama`（不再用本机 `@dsh-local/…` 临时名）；`cordis.patch.yml` 的 row id / name、client `PACKAGE` 同步。
- `package.json`：`repository` / `homepage` / `bugs` / 结构化 `author`；`engines.dsh ^0.3.0-rc.4`、`engines.node ^24.22.3 || >=26.13.1`（对齐 DSH 自身要求）；MIT；`keywords` 含 `dsh-plugin`。**原型期 `private: true`**（真正发布到 npm 时再移除）。
- `dsh.bundle.patch` + `dsh.client`；`locale/{zh,en}.json` 有 `meta.title`/`meta.description`，`meta.detail` 省略 → 详情页回退 README（符合 dsh-doc「detail 只能是单图」）。
- 图标 `icon.svg`（36×36 v4 实底屏+白脉+live 点）；README 头图 `docs/preview.svg`（自包含示意，非 `meta.detail`）；`docs/ARCHITECTURE.md`、`DETAIL.md`、`INSTALL.md`。
- 规范：ESLint 9（0 error / 0 warning）、Prettier 3、`.editorconfig`；`pnpm run check` / `pnpm run lint` / `pnpm run format:check` / `pnpm test`（175/175）/ `pnpm run verify` 全绿。
- CI：`.github/workflows/ci.yml`（Node 24/26 × ubuntu/windows）。
- git：仓库 `D:\Projects\dsh-plugins\dsh-panorama`，远端 `https://github.com/luocheng812/dsh-panorama.git`，tag `v0.3.0`（当前）、`v0.2.0`、`v0.1.0`。

## 还差（需要发布账号的 npm 登录态）

1. `pnpm login`（或 `npm login`），先移除 `package.json` 的 `private: true`，再 `pnpm publish --access public`（`prepublishOnly` 会跑 check + lint + format:check + test + verify）。
2. 发布后建 `market/index.json`（format 1；`plugins[].name` = npm 包名 `dsh-panorama`；`versions[].publishTimestamp` Unix 秒 + `source:{type:'npm'}` + `engines.dsh` 与包一致；icon 用 `icons/panorama.svg` 或 data URL）。
3. 把索引托管到静态主机（GitHub Pages / 对象存储），用户：插件 → 发现 → 添加索引源。
4. 可选的详情图（640×300 自包含 SVG ≤1 MiB）——若平台要详情图，再恢复 `meta.detail` 指向单图文档。

## 发布前自检

- `pnpm run verify`；`pnpm test`；`pnpm run lint`；`pnpm run format:check`；`pnpm pack --dry-run --json`。
- `git status` 干净；tag 指向 commit；tarball sha 写入 release notes 与 `dist/release-manifest.json`。
