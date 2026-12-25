# 全景 · Panorama — 中文说明

> 本文件是 [README.md](README.md) 的中文版入口标记：本项目主 README 本身以中文撰写，完整内容（界面、四个 tab、Host Config、DSH 配置、数据边界、安装、兼容性、开发指南、仓库结构）请直接阅读 **[README.md](README.md)**。

保留此文件是为了满足「插件交付物含 README.zh.md」的清单约定，避免与英文版 README 产生两份需要同步维护的长文档。

## 关键信息速查

- 当前版本：`package.json#version` = `0.3.0`（tag `v0.3.0`，2026-12-25；只有用户明确要求发布才升版本号）。
- 兼容性：`engines.dsh: ^0.3.0-rc.4`（以运行中的 DSH 0.3.0-rc.4 为下界，带 prerelease）。
- 安装：DSH 桌面版 → 左侧栏「插件」→「添加插件」→「安装第三方插件」→ 填仓库目录绝对路径（当前 profile 就是 `link:` 安装）。详见 [docs/INSTALL.md](docs/INSTALL.md)。
- 规范：严格按照 dsh-doc 的 bundle 插件规范；对照表见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) §6.3；门禁见 `scripts/verify-package.mjs`、`scripts/verify-packed.mjs`、`test/dsh-manifest.test.mjs`。
- 主题：由 DSH 主题服务拥有（`--dsw-alias-*` token）；全景不自管主题。
- 文档地图：[ARCHITECTURE.md](docs/ARCHITECTURE.md)（架构 / 规范对照）· [DETAIL.md](docs/DETAIL.md)（功能与边界详解）· [INSTALL.md](docs/INSTALL.md)（安装升级）· [PUBLISHING.md](docs/PUBLISHING.md)（上架清单）· [CHANGELOG.md](CHANGELOG.md)（未发布改动）。
