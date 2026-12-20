# 安装、升级、停用、卸载与回滚

适用版本：**运行台 2.3.0**（包名 `@dsh-local/view-8eed0a62-9da0-4bb8-81db-37cc14b0727d`）· DSH `^0.3.0-rc.4`。

> 本插件是 profile 级 bundle：安装进某个 DSH profile（`desktop` 为桌面版默认 profile），只对该 profile 生效。它不改动任何会话数据；所有操作都可以通过「插件」页完成，或（Windows 上需先**完全退出 DSH**）通过 `dsh plugin --profile <name> …` CLI 完成。

## 0. 准备

- 已安装 DeepSeek Harness **0.3.0-rc.4 或 0.3.x 的后续版本**。DSH 版本不在 `engines.dsh`（`^0.3.0-rc.4`）范围内时，安装/启用会被拒绝并报 `incompatible-version`（带 `runtimeVersion` 与未满足的 `requirements`）。**不要**用 `dsh plugin … allow-version` 绕过——插件的事件解析依赖该版本的事件形状，越过护栏只会在运行时静默错值。
- 发布物：仓库根部的 `dist/dsh-local-view-8eed0a62-9da0-4bb8-81db-37cc14b0727d-2.3.0.tgz`（`npm pack` 产物，解包后的 `package/` 目录即 bundle 根目录，里面有 `package.json`、`cordis.patch.yml`、`index.js`、`client.js` 等）。
- 不需要 `npm install`，插件运行时**零第三方依赖**。

安装前自检（可选，推荐做一次）：

```sh
tar -tzf dsh-local-view-8eed0a62-9da0-4bb8-81db-37cc14b0727d-2.3.0.tgz | head -40
# 应包含 package/index.js、package/client.js、package/cordis.patch.yml、package/locale/*.json、package/docs/、package/test/、package/icon.svg
```

## 1. 首次安装

### 方式 A：从解包后的本地目录安装（桌面版推荐）

1. 在一个**固定、不会被清理**的目录解包 tarball：

   ```powershell
   New-Item -ItemType Directory -Force C:\dsh-plugins | Out-Null
   tar -xzf .\dist\dsh-local-view-8eed0a62-9da0-4bb8-81db-37cc14b0727d-2.3.0.tgz -C C:\dsh-plugins
   # 得到 C:\dsh-plugins\package\ —— 之后不要移动或删除这个目录
   ```

2. 打开 DSH 桌面版 → 左侧栏 **插件** → **添加插件** → **安装第三方插件**。
3. 在「包名或地址」填入解压后的目录绝对路径：`C:\dsh-plugins\package`，点 **安装**，确认。
   - 也可以填 npm 包名或 GitHub 仓库地址；本插件当前只以 tarball 分发。
   - 安装时不允许执行包脚本：本包没有 `postinstall` 之类的脚本，不会向你索取 build 权限。
4. 安装完成后在已安装列表里确认出现 **运行台**（英文界面：**DSH activity overview**）及其图标、说明；bundle 默认会被启用。
5. 左侧栏出现入口 **运行台**；点击打开页面。

> 提示：桌面版的插件页把该目录以 `link:` 形式记进 profile 的 `package.json`。所以解压目录必须长期保留；删掉它等于删除插件文件。

### 方式 B：直接安装 tarball（CLI）

先**完全退出 DSH**（托盘退出，不留后台进程），然后在终端执行：

```powershell
dsh plugin --profile desktop add C:\path\to\dsh-local-view-8eed0a62-9da0-4bb8-81db-37cc14b0727d-2.3.0.tgz
```

再启动 DSH。非桌面 profile 把 `desktop` 换成目标 profile 名即可（例如 `web`、`demo`）。桌面 profile 的 `dsh plugin` 要求 profile 已由应用初始化过，并且退出 DSH 后再运行。

### 方式 C：使用发布物解包目录（CLI，等价于方式 A）

```powershell
dsh plugin --profile desktop add C:\dsh-plugins\package
```

### 安装后确认

- 侧栏 → **插件** → 已安装插件中出现 **运行台**，图标是 36×36 的「屏中脉」：圆角屏框 + 屏中脉搏线（渐变 #4A86F0→#3466DE）。
- 点开插件详情：标题「运行台」、说明为 v2.2 能力介绍（此刻条 / 活动脉搏 / 会话卡 / 过程 / 折叠的用量与编队）、下方可见 `docs/DETAIL.md` 的详细文档。英文界面下标题为「Run desk」。
- 左侧栏入口 **运行台** 打开后：标题「运行台」、两个 tab「总览 / 过程」；顶部「此刻」摘要条、「活动脉搏」、按工作区的会话卡，页尾可展开「用量、编队与最近活动」。
- 若刚重启过且 `engines.dsh` 不匹配，插件页会显示不兼容信息而不是页面空白。

## 2. 升级

升级前先记下当前版本（插件详情里显示版本号；或看 `package.json` 的 `version`），并保留旧 tarball 以便回滚。**v2.3.0 的相对路径、storage key 与 v1.0.0 / v2 预览版完全一致**（`dsh.view-overview.refreshMs` / `.view` / `.session`），会话与设置不会迁移也不会丢。

### 2.1 从目录（link）安装升级到 2.3.0

如果旧版是以 `link:` 装的（本机此前即如此：`created-plugins\8eed0a62-…` 目录），按任一方式替换：

- **推荐（可回滚）**：在插件页对旧版点 **卸载** → 按 §1 方式 A 从新的解压目录重新安装。旧的 `link:` 目录在自己确认新版本可用后再删除。
- **原地覆盖（仅维护者）**：把 tarball 解出的 `package/` 内容覆盖进旧的 `link:` 目标目录（例如 `%USERPROFILE%\.dsh\profiles\desktop\created-plugins\8eed0a62-9da0-4bb8-81db-37cc14b0727d\`），然后在下一次启动 DSH 后自动生效，或在插件页对 **运行台** 重新开关一次以触发重新加载。覆盖前先备份整个旧目录。

把 `link:` 安装换成 tarball 安装属于「换安装位置」：插件管理器要求在安装新位置之前先卸载旧包（否则会报 *An installed package now resolves to another directory…*）。

### 2.2 从 tarball 升到更新版本（2.x → 2.x）

1. 确认新 tarball 的 `version` 更新，且其 `engines.dsh` 接受当前 DSH 版本。
2. 插件页 → **运行台** → **卸载**（见 §4）。
3. 按 §1 安装新版本（解包目录或 CLI add）。
4. 打开页面确认 tab、KPI、过程视图正常；`localStorage` 里的刷新间隔 / 当前视图 / 选中会话会沿用。

> 第三方 tarball 安装的 bundle 不会出现在官方插件的「可更新」列表里（那个更新通道只认 registry 或 git 精确 pin）；本插件也**没有发布到 npm registry**，所以升级即「卸载旧版 → 安装新版」。

### 2.3 升级前检查（可选）

```powershell
# 在包目录：确认语法、client 与 src 一致、元数据与资源完整
npm run check
npm run verify
npm test
```

## 3. 停用（临时关闭，不删文件）

- **桌面版**：左侧栏 **插件** → 已安装插件 → **运行台** → 把启用开关关掉（界面文案为「启用 {name}」的反向操作 / 关闭）。侧栏入口与页面随之消失；依赖仍保留在 profile 中，随时可以重新打开开关恢复。
- **CLI**（可选）：`plugin_manager` 工具 `set_bundle` 或直接编辑 profile 的 `dsh.profile.bundles` 移除该 bundle 名——不要手改 profile；优先用插件页。
- 停用不会删除任何设置；重新启用后 `localStorage` 里的 `dsh.view-overview.*` 仍在。
- 停用后 Host 路由随插件卸载而注销（`ctx.effect` 清理），不再提供 `/api/dsh-view-overview/snapshot`。

## 4. 卸载

### 桌面版

1. 左侧栏 **插件** → 已安装插件 → 找到 **运行台**。
2. 点 **卸载**（详情或在列表中），在确认框（「卸载「{name}」？」）里点 **卸载**。
3. 插件管理器会依次：从 `dsh.profile.bundles` 移除 → 卸载运行时贡献 → `pnpm remove` 依赖。侧栏入口与页面消失。
4. 卸载后，解压目录 / 旧 `link:` 目录**不会**被自动删除，请自行清理：`C:\dsh-plugins\package`（若用方式 A/B 安装）、以及旧版的 `created-plugins\8eed0a62-…` 目录。

### CLI

完全退出 DSH 后：

```powershell
dsh plugin --profile desktop remove @dsh-local/view-8eed0a62-9da0-4bb8-81db-37cc14b0727d
```

### 卸载后的残留

- **不残留会话数据**：插件从不写入会话、任务、profile 文本配置；卸载后唯一可能留下的是浏览器 `localStorage` 里的 3 个 UI 偏好键（`dsh.view-overview.refreshMs`、`dsh.view-overview.view`、`dsh.view-overview.session`）和你在磁盘上保留的 tarball / 解压目录。需要清除偏好在浏览器 devtools 里删除这三个键即可（`session` 键可能随重装指向一个不存在的会话，页面会回退到默认选择）。
- 旧安装目录里可能曾存在手工放入的 `_backup-v1-20261220/`：它**不在** tarball 里（`files` 不含），卸载后如果目录还在，可一并删除。

## 5. 回滚

### 5.1 回滚到上一个 2.x 版本

保留旧 tarball（例如 `…-2.3.0.tgz`）。按 §4 卸载当前版本 → 按 §1 安装旧 tarball（解包目录或 CLI add）→ 重启 / 重新启用。UI 偏好键不变，无需迁移。

### 5.2 回滚到 v1.0.0（旧版）或 v2 预览版

v1.0.0 与 v2 预览版从未打过 tarball；本机留有目录快照（本机路径）：

- v1.0.0：`overview-redesign\backup-v1\`（含 `package.json`、`index.js`、`client.js`、`cordis.patch.yml`、`locale/`、`docs/`、`icon.svg`）
- v2 预览版（2.3.0 之前）：`overview-redesign\backup-v2\`（同结构，另含 `_frontend_parts/`）

回滚步骤（任选其一）：

1. **替换 link 目录（本机最直接）**：卸载当前版本 → 把备份目录整个复制为一个固定目录（例如 `C:\dsh-plugins\view-overview-v1`）→ 在插件页以「本地目录」方式安装该目录；或把备份文件覆盖回复制到 profile 的 `created-plugins\8eed0a62-…` 目录并重新启用。
2. **在能访问旧版本包时**：如果有别人提供的 v1 tarball / 目录，按 §1 安装它即可。

> 回滚到 v1 后，旧版的功能（无 KPI、无活动脉搏、无过程视图）会回来；数据契约是向后兼容的（v2 只做字段新增），因此没有数据迁移步骤。

### 5.3 应急：DSH 升级后插件被拒绝加载

如果升级 DSH 后启动日志出现 `incompatible-version`：这不是插件坏了，而是 `engines.dsh` 主动拦截。**不要**运行 `dsh plugin --profile … allow-version` 强行放行。正确做法是：停用本插件（或卸载）→ 等本插件发布声明支持新 DSH 的版本 → 升级插件。插件被拒绝时，它不会挂载路由也不会渲染 UI，不影响 DSH 其它功能。

## 6. 故障排查

| 现象 | 可能原因与处理 |
|---|---|
| 插件页看不到条目 / 侧栏没有入口 | 确认已安装且启用；若刚覆盖文件，重启 DSH 或在插件页重新开关一次；确认安装目录没被移动 / 删除。 |
| 安装报 `incompatible-version` | 当前 DSH 版本不在 `^0.3.0-rc.4` 内。升级 / 换回兼容的 DSH，或使用支持该 DSH 的插件版本；不要 allow-version。 |
| 安装报 *An installed package now resolves to another directory…* | 已装的是旧 `link:` 副本。先卸载旧版，再从新目录 / tarball 安装。 |
| 安装报找不到 `pnpm` | DSH 插件管理需要 pnpm 在 PATH 上（或启动器提供的包管理器）。装好 pnpm 后重试，或使用桌面版自带管理器。 |
| 页面打开是空白 / 401 | 页面由 DSH 登录态保护；确认用同一 DSH 实例的地址访问。刷新页面；看 DSH 日志里 `dsh-view-overview` 的加载错误。 |
| 页面有数据但某个区块为空 | 该数据段在宿主不可用或快照尚未产生：例如没有任何 live 会话时总览为空态。空闲会话默认折叠，点「还有 N 个空闲会话」展开。 |
| 过程视图只有 8 步 | 这是默认值：每轮默认展开最后 8 步，点「显示更早步骤」继续；上限为最近 4 轮 / 40 步（界面会标注截断）。 |
| 升级后界面看起来没变 | 确认实际加载的是新版：插件详情里的版本号应为 `2.3.0`；若用 `link:` 覆盖安装，需重启 DSH 或重新开关 bundle 以重载 Host 与 Client。 |
| 卸载后想彻底清理 | 删除解压目录 / 旧 link 目录，以及浏览器 localStorage 的 `dsh.view-overview.*` 三个键（见 §4「卸载后的残留」）。 |

## 7. 本机现状备注（交付时）

- DSH 桌面版 (`desktop` profile) 之前以 `link:` 方式装了旧的 `created-plugins\8eed0a62-9da0-4bb8-81db-37cc14b0727d` 副本。要切到 2.3.0 的发布物，请按 §2.1：先在插件页卸载旧版（或备份旧目录），再从解包的 `dist` 目录安装；**不要让旧 link 目录与新的 tarball 安装同时存在**。
- 安装 / 升级 / 卸载由 lead 在本机真实 profile 上执行并验证；本文档描述的是 `dsh plugin` CLI 与插件页的公开行为（依据 DSH 0.3.0-rc.4 的 `@deepseek-ai/dsh-plugin-manager` 文档与 CLI 源码）。
- 本文件随包发布（`files` 含 `docs`）。`README.md` 是 `npm pack` 的默认说明页，本文件是安装运维手册。