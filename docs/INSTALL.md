# 安装、升级、停用、卸载与回滚

适用版本：**全景 0.3.0**（包名 `dsh-panorama`）· DSH `^0.3.0-rc.4`。

> 本插件是 profile 级 bundle：安装进某个 DSH profile（`desktop` 为桌面版默认 profile），只对该 profile 生效。它不改动任何会话数据；所有操作都可以通过「插件」页完成，或（Windows 上需先**完全退出 DSH**）通过 `dsh plugin --profile <name> …` CLI 完成。

## 0. 准备

- 已安装 DeepSeek Harness **0.3.0-rc.4 或 0.3.x 的后续版本**。DSH 版本不在 `engines.dsh`（`^0.3.0-rc.4`）范围内时，安装/启用会被拒绝并报 `incompatible-version`（带 `runtimeVersion` 与未满足的 `requirements`）。**不要**用 `dsh plugin … allow-version` 绕过——插件的事件解析依赖该版本的事件形状，越过护栏只会在运行时静默错值。
- 安装源：本仓库目录 `D:\Projects\dsh-plugins\dsh-panorama`（当前桌面 profile 就是 `link:` 这种方式）；需要 tarball 时在仓库根跑 `pnpm run pack:dist` 重新打包（`dist/` 是 gitignore 的本地产物，不随仓库提交）。
- 不需要 `pnpm install`，插件运行时**零第三方依赖**。

安装前自检（可选，推荐做一次）：

```sh
pnpm run check        # 语法 + 类型 + lint + 175 用例 + 真实打包校验（verify:pack）
```

## 1. 首次安装

### 方式 A：从仓库目录安装（桌面版推荐，也是当前 profile 的方式）

1. 打开 DSH 桌面版 → 左侧栏 **插件** → **添加插件** → **安装第三方插件**。
2. 在「包名或地址」填入仓库目录的绝对路径：`D:\Projects\dsh-plugins\dsh-panorama`，点 **安装**，确认。
   - 安装时不允许执行包脚本：本包没有 `postinstall` 之类的脚本，不会向你索取 build 权限。
3. 安装完成后在已安装列表里确认出现 **全景**（英文界面：**Panorama**）及其图标、说明；bundle 默认会被启用。
4. 左侧栏出现入口 **全景**；点击打开页面。

> 提示：桌面版的插件页把该目录以 `link:` 形式记进 profile 的 `package.json`。所以这个目录必须长期保留；删掉它等于删除插件文件。源码改动后，对 **全景** 重新开关一次（或等下次 profile 重组）即可热重载。

### 方式 B：使用 tarball（需要时）

`dist/` 是 gitignore 的本地产物，**不随仓库提交**；仓库里不再保留旧 tarball（旧产物曾指向已修复的旧构建）。需要 tarball 时在仓库根重新生成并校验：

```powershell
pnpm run pack:dist     # pnpm pack --pack-destination dist → dist/dsh-panorama-0.3.0.tgz
pnpm run verify:pack   # 真实 pnpm pack → 解包 → 校验清单 / manifest / 入口 / 泄漏
```

然后任选一种安装：

```powershell
# 1) 桌面版插件页填 tarball 解包后的 package/ 目录路径
tar -xzf .\dist\dsh-panorama-0.3.0.tgz -C C:\dsh-plugins
# 2) 或完全退出 DSH 后，用 CLI 直接装 tarball
dsh plugin --profile desktop add C:\path\to\dsh-panorama-0.3.0.tgz
```

### 安装后确认

- 侧栏 → **插件** → 已安装插件中出现 **全景**，图标是 36×36 的「屏中脉 v4」：实心渐变圆角屏（#4A86F0→#2E58D6）+ 白色脉搏线 + 右上 live 白点。
- 点开插件详情：标题「全景」、说明是四个 tab。`locale/*.json` 没有声明 `meta.detail`，所以详情页正文回退为包 **README**（不是 `docs/DETAIL.md`；后者是仓库内的深度说明）。英文界面下标题为「Panorama」。
- 左侧栏入口 **全景** 打开后：标题「全景」、四个 tab「此刻 / 会话 / 系统 / 设置」（默认此刻）；页头有「立即刷新」与更新时间。**主题跟随 DSH 的 Settings → Appearance**（浅 / 深色 / 跟随系统），全景没有自己的主题开关。
- 「设置」tab 内还有 6 个子 tab：**偏好 / 模型与智能体 / 工具与权限 / 界面与交互 / 扩展与其它 / 只读摘要**。原先一页平铺的 DSH 配置表单按插件命名空间归类，默认仍先看到「偏好」；点子 tab 或用 ←/→ 切换，选择会记住。
- 若刚重启过且 `engines.dsh` 不匹配，插件页会显示不兼容信息而不是页面空白。

## 1.1 历史版本说明

本插件 2026-12-20 → 12-22 曾以 2.x / 3.x / 4.x 等工作标签迭代原型（改过名、拆过界面）；**2026-12-23 起统一为 `0.1.0`，2026-12-24 发布 `0.2.0`，2026-12-25 发布 `0.3.0`**，那些工作标签从未正式发版，也不再作为安装/升级目标。旧 tarball / 旧 tag 已清理；当前按 §1 从仓库目录安装（或需要时重新 `pnpm run pack:dist`）。若本机已装旧的 link 目录，直接覆盖 / 重装覆盖即可（storage 键仍兼容 `.dsh-panorama.refreshMs` / `.session` 与 `dsh.panorama.*`）。

## 2. 升级

当前版本是 **0.3.0**。升级指「用新 tarball 覆盖 / 重装」：记下插件详情里的版本号，保留旧 tarball 以便回滚。storage 键跨原型迭代保持不变（`dsh-panorama.refreshMs` / `.session`、`dsh.panorama.*`），会话与设置不会迁移也不会丢。

### 2.1 从目录（link）安装升级

如果旧版是以 `link:`（本地目录）方式安装的，按任一方式替换：

- **推荐（可回滚）**：在插件页对旧版点 **卸载** → 按 §1 方式 A 从新的解压目录重新安装。旧的 `link:` 目录在自己确认新版本可用后再删除。
- **原地覆盖（仅维护者）**：把 tarball 解出的 `package/` 内容覆盖进旧的 `link:` 目标目录（例如 profile 的 `created-plugins/<id>/` 目录），然后在下一次启动 DSH 后自动生效，或在插件页对 **全景** 重新开关一次以触发重新加载。覆盖前先备份整个旧目录。

把 `link:` 安装换成 tarball 安装属于「换安装位置」：插件管理器要求在安装新位置之前先卸载旧包（否则会报 _An installed package now resolves to another directory…_）。

### 2.2 用新 tarball 升级

1. 确认新 tarball 的 `version` 更新，且其 `engines.dsh` 接受当前 DSH 版本。
2. 插件页 → **全景** → **卸载**（见 §4）。
3. 按 §1 安装新版本（解包目录或 CLI add）。
4. 打开页面确认 tab、KPI、过程视图正常；`localStorage` 里的刷新间隔 / 当前视图 / 选中会话会沿用。

> 第三方 tarball 安装的 bundle 不会出现在官方插件的「可更新」列表里（那个更新通道只认 registry 或 git 精确 pin）；本插件也**没有发布到 npm registry**，所以升级即「卸载旧版 → 安装新版」。

### 2.3 升级前检查（可选）

```powershell
# 在包目录：确认语法、client 与 src 一致、元数据与资源完整
pnpm run check
```

## 3. 停用（临时关闭，不删文件）

- **桌面版**：左侧栏 **插件** → 已安装插件 → **全景** → 把启用开关关掉（界面文案为「启用 {name}」的反向操作 / 关闭）。侧栏入口与页面随之消失；依赖仍保留在 profile 中，随时可以重新打开开关恢复。
- **CLI**（可选）：`plugin_manager` 工具 `set_bundle` 或直接编辑 profile 的 `dsh.profile.bundles` 移除该 bundle 名——不要手改 profile；优先用插件页。
- 停用不会删除任何设置；重新启用后 `localStorage` 里的 `dsh-panorama.*` 仍在。
- 停用后 Host 路由随插件卸载而注销（`ctx.effect` 清理），不再提供 `/api/dsh-panorama/snapshot`。

## 4. 卸载

### 桌面版

1. 左侧栏 **插件** → 已安装插件 → 找到 **全景**。
2. 点 **卸载**（详情或在列表中），在确认框（「卸载「{name}」？」）里点 **卸载**。
3. 插件管理器会依次：从 `dsh.profile.bundles` 移除 → 卸载运行时贡献 → `pnpm remove` 依赖。侧栏入口与页面消失。
4. 卸载后，解压目录 / 旧 `link:` 目录**不会**被自动删除，请自行清理：`C:\dsh-plugins\package`（若用方式 A/B 安装）、以及旧版的 `link:` 目标目录。

### CLI

完全退出 DSH 后：

```powershell
dsh plugin --profile desktop remove dsh-panorama
```

### 卸载后的残留

- **不残留会话数据**：插件从不写入会话或任务；正常快照不写 profile 配置。**如果你在设置 tab 的「DSH 配置」卡中保存过改动**，这些改动按 DSH 官方 settings 服务的规则写在当前 profile 的 `cordis.patch.yml`（或 home patch）里，与官方设置页的改动同处一层——它们属于你的 profile 配置，卸载插件不会自动删除，需自行在 `~/.dsh/profiles/<profile>/cordis.patch.yml` 中删除对应行（改前先备份）
- 卸载后还可能留下浏览器 `localStorage` 里的 UI 偏好键（`dsh.panorama.tab` / `.defaultTab` / `.density`、`dsh-panorama.refreshMs`、`dsh-panorama.session`；主题键随主题改为宿主所有而不再写入）以及磁盘上的 tarball / 解压目录。需要清除偏好在浏览器 devtools 里删除这些键即可（`session` 键可能随重装指向一个不存在的会话，页面会回退到默认选择）。

## 5. 回滚

### 5.1 回滚到上一个快照

保留旧目录快照或旧 tarball（如需回滚到上一个原型快照）。按 §4 卸载当前版本 → 按 §1 安装旧快照 → 重启 / 重新启用。UI 偏好键不变，无需迁移。

### 5.2 回滚到更早版本

如果你保留了更早版本的 tarball 或可安装目录，按 §4 卸载当前版本，再按 §1 安装旧版本即可。UI 偏好键与数据契约向后兼容，无需迁移。

### 5.3 应急：DSH 升级后插件被拒绝加载

如果升级 DSH 后启动日志出现 `incompatible-version`：这不是插件坏了，而是 `engines.dsh` 主动拦截。**不要**运行 `dsh plugin --profile … allow-version` 强行放行。正确做法是：停用本插件（或卸载）→ 等本插件发布声明支持新 DSH 的版本 → 升级插件。插件被拒绝时，它不会挂载路由也不会渲染 UI，不影响 DSH 其它功能。

## 6. 故障排查

| 现象                                                             | 可能原因与处理                                                                                                                                                              |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 插件页看不到条目 / 侧栏没有入口                                  | 确认已安装且启用；若刚覆盖文件，重启 DSH 或在插件页重新开关一次；确认安装目录没被移动 / 删除。                                                                              |
| 安装报 `incompatible-version`                                    | 当前 DSH 版本不在 `^0.3.0-rc.4` 内。升级 / 换回兼容的 DSH，或使用支持该 DSH 的插件版本；不要 allow-version。                                                                |
| 安装报 _An installed package now resolves to another directory…_ | 已装的是旧 `link:` 副本。先卸载旧版，再从新目录 / tarball 安装。                                                                                                            |
| 安装报找不到 `pnpm`                                              | DSH 插件管理需要 pnpm 在 PATH 上（或启动器提供的包管理器）。装好 pnpm 后重试，或使用桌面版自带管理器。                                                                      |
| 页面打开是空白 / 401                                             | 页面由 DSH 登录态保护；确认用同一 DSH 实例的地址访问。刷新页面；看 DSH 日志里 `dsh-panorama` 的加载错误。                                                                   |
| 页面有数据但某个区块为空                                         | 该数据段在宿主不可用或快照尚未产生：例如没有任何 live 会话时总览为空态。空闲会话默认不混在「正在发生」里，点筛选「空闲」查看。                                              |
| 过程视图只有 8 步                                                | 这是默认值：每轮默认展开最后 8 步，点「显示更早步骤」继续；上限为最近 4 轮 / 40 步（界面会标注截断）。                                                                      |
| 升级后界面看起来没变                                             | 确认实际加载的是新版：插件详情里的版本号应为 `0.3.0`；若用本地目录覆盖安装，需重启 DSH 或重新开关 bundle 以重载 Host 与 Client。                                            |
| 卸载后想彻底清理                                                 | 删除解压目录 / 旧 link 目录，以及浏览器 localStorage 的本机偏好键；若曾在「DSH 配置」卡保存过改动，再核对 profile 的 `cordis.patch.yml` 中对应行（见 §4「卸载后的残留」）。 |
| 「DSH 配置」显示不可用或保存是 409                               | 不可用：当前 profile 未挂载 `settings` 服务，其它页面仍可用；409：配置已被其它窗口改动，点「重新读取」后重试。                                                              |
