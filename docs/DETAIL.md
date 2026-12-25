# 全景（Panorama）

左侧栏的「全景」入口打开一个只读的实时值班台，回答三个问题：**此刻谁在跑、谁在等你、卡在哪一步？** 以及 **每个会话是怎么一步步走到现在的？** 它只覆盖当前 DSH 进程的 live 会话，不是整个 DSH 状态。

> v0.3.0 · 兼容 DSH `^0.3.0-rc.4`。安装、升级、停用、卸载、回滚见 [INSTALL.md](INSTALL.md)。

## 四个 tab（v0.3.0）

一个骨架、四个 tab（配色全部来自 DSH 宿主主题 token）；默认打开「此刻」。「上一个 tab」与密度 / 默认 tab 存本机 `localStorage`（`dsh.panorama.tab` / `.defaultTab` / `.density`）；hash 路由 `#now | #sessions | #system | #settings`、`#sessions/<id>`。

- **此刻**：4 格此刻条（待你处理 / 运行中 / 今天完成 / 异常）→ 仅阻塞时出现的「现在需要你」→ 单列会话列表（搜索 + 全部 / 运行中 / 空闲 pills）→ 右栏活动脉搏 / 今天 / 主线之外。会话卡一行阶段，一行上下文水位条 + 后台 / 待办 / 子代理 / 工具失败 / 模型。点卡或「查看过程」进入**会话** tab；点标题进原生 DSH 会话。
- **会话**：三栏 —— 左「会话轨道」（搜索 + 全部 / 运行中 / 空闲，点行就地切换）；中「本会话」（标题 + 状态 / 模型 / 轮次·步骤 / 上下文；轮次窗口默认最近 **2** 轮，「加载更早」+2 轮，最近一轮默认展开；每轮默认最近 8 步可再展开）；右「检查器」四卡 —— **治理与协作 → 待办 → 目标 → 边界与压缩**。无数据的卡显示一行提示而不是消失。
- **系统**：12 个只读域收进 4 个可折叠组 —— **扩展**（插件 / MCP / 技能 / 模型）、**自动化**（定时 / 工作流）、**治理**（权限预设 / 团队任务 / 凭据状态）、**运行时**（终端 / 遥测 / 占座）。`summary` 一行汇总；首组默认展开。
- **设置**：顶上一排 **6 个子 tab**：**偏好**（刷新间隔 / 默认 tab / 密度，只写本机 `localStorage`；主题由 DSH 的 Settings → Appearance 管）· **模型与智能体** · **工具与权限** · **界面与交互** · **扩展与其它**（这四类把「DSH 配置」的可编辑插件按命名空间分类，每类带数量徽标）· **只读摘要**（全部条目的脱敏配置）。子 tab 可点，也可用 ←/→ / Home / End 切换（roving tabindex），选择存 `dsh.panorama.settingsSub`。默认进「偏好」；切子 tab 不会卸载配置卡，所以草稿与保存状态都保留。
- **DSH 配置（设置 tab 的四个分类子 tab）**：读取当前 profile 的 `settings.describe()`，把每个插件被 schema 声明为 `volatile` 的字段渲染成表单（下拉 / 数字 / 布尔 / 文本框）；改动先暂存，点「保存到 DSH」才提交 `{ns, expectedRevision, ops}` 给 `POST /api/dsh-panorama/config`，由 DSH 官方 `settings.mutate()` 原子落盘并热应用。冲突（其它窗口已改）会提示重新读取；密钥字段只显示「已配置 / 未配置」。分类由 `page-settings.ts` 的 `DSH_CFG_CATEGORY` 显式表决定（当前 profile：模型与智能体 9 / 工具与权限 10 / 界面与交互 18 / 扩展与其它 6 个表单；数量随 live profile 的插件增减而变；未知命名空间走保守关键字兜底，最后落「扩展与其它」，不会丢表单）；只读摘要子 tab 用 `<details>` 列出全部条目的脱敏配置。服务缺失时显示不可用，不影响其余页面。
- **原生会话面板窄条**：`conversation.session.panel.section`（order 30）；「在全景中查看」进入**会话** tab 并选中该会话（内存事件 + `dsh-panorama.pendingView` 兜底）。
- **DSH 官方 Settings 壳的「全景」页**：`settings.section` + `settings.section.icon`，与页内「设置」tab 共用本机偏好。

## 主题与可访问性

- **颜色全部来自 DSH 宿主主题 token**：`--pano-*` 层逐项映射 `--dsw-alias-*`，alpha 变体用 `color-mix(...)` 派生；CSS 无字面色（图标 SVG mask 的 `#fff/#000` 属插画例外）。浅 / 深色、跟随系统与用户主题覆盖层由 DSH theme 服务统一决定，本插件不自管主题、无 `data-theme`、无主题 localStorage 键。
- `data-density="compact"` 收紧会话卡 / 轨道 / 设置行 / 系统组 / 此刻格的行距。
- 主标签栏 `role=tablist` + `role=tab` + `role=tabpanel`（`aria-selected` / `aria-controls` / roving tabindex），←/→ 切换并移动焦点。
- 设置子 tab 也是 `role=tablist` + `role=tab` + `role=tabpanel`（`#dshpano-settab-<id>` / `#dshpano-setpanel`），支持 ←/→ / Home / End，带 `aria-selected`、`aria-controls` 与数量徽标（徽标文字计入 tab 的可访问名称，如「模型与智能体 9」）。
- 活动脉搏 `role=img` 可聚焦：←/→ 逐分钟、Home/End 首尾、Esc 清除。
- 系统组是原生 `<details>`；设置选项用 `aria-pressed`；搜索框 `type=search`。
- `prefers-reduced-motion` 下动效全关；字号下限 12px；屏幕阅读器状态只随刷新更新，不会每秒播报。

## KPI 的口径（重要）

| KPI              | 来源                     | 说明                                                     |
| ---------------- | ------------------------ | -------------------------------------------------------- |
| 活跃会话         | 会话状态汇总             | 运行 + 等待处理 + 后台运行（含子智能体）                 |
| 近 30 分钟步数   | 全局 `activity` 桶求和   | 与「活动脉搏」合计同源：模型步数、工具调用数、失败数一致 |
| 近 30 分钟 Token | 同一 30 分钟窗口的桶用量 | 输入 / 输出 / 缓存读 / 缓存写；与脉搏相邻一致            |
| 待你处理         | 待审批 + 待回答提问      | 审批 / 提问拆分在副文案中                                |

当快照不含 30 分钟用量（旧版 Host）时，Token KPI 才回退为「今日 Token」（`stats.tokensToday`，本地零点起）。「今天」卡的 Token 行为输入 / 输出合计。「耗时占比」不再单独占一行（v4 把它从「今天」卡里拿掉了；单步耗时可在会话时间线的步骤卡里看）。

## 数据与刷新

- Host 半部分在 DSH Connection 服务上注册只读路由 `GET /api/dsh-panorama/snapshot`，由 DSH 自身事件日志（turn / step / tool / usage / job / approval 等）实时推导过程、耗时、Token 与活动分桶。
- 默认每 10 秒自动刷新（可选 手动 / 10 / 30 / 60 秒；设置存浏览器 localStorage，键 `dsh-panorama.refreshMs`）；也可点「立即刷新」。选中会话记在 `dsh-panorama.session`；tab / 默认 tab / 密度 / 设置子 tab 记在 `dsh.panorama.*`（子 tab 键 `dsh.panorama.settingsSub`）。
- 「此刻」点会话卡或「查看过程」→ 进入**会话** tab 并选中该会话；点会话标题或「打开会话 ↗」→ 跳原生 DSH 会话。
- 边界：不写会话、不停任务、不审批、不发外网请求；唯一写路径是设置 tab 的「DSH 配置」→ `settings.mutate()`（仅 volatile 字段，revision 防并发）。全景显示偏好只写本机 `localStorage`。
- DSH 配置的读取：`GET /api/dsh-panorama/config` 返回 `{available, writable, profile, documentPath, total, editableCount, forms, entries}`；`forms[].fields[]` 只含 schema 字段元数据（type / value / options / min / max / step / default / inherited / overridden / secretSet），不含任何 secret 值（`role('secret')` 与键名兜底命中者均为 `type:'secret'`，只给 `secretSet`；被剔除的嵌套路径在 `forms[].hiddenFields`）；`entries[]` 为全部条目的脱敏摘要。写入：`POST` 同路径，body `{ns, expectedRevision, ops:[{op:'set',path:[key],value}|{op:'unset',path:[key]}]}`；返回 `{ok:true, ns}` 或 `{ok:false,error:{code,message,...}}`（`conflict` 409）。

## 键盘与可访问性

- 四个主 tab（此刻 / 会话 / 系统 / 设置）用 ←/→ 切换并移动焦点（roving tabindex）；设置内 6 个子 tab 同样支持 ←/→ / Home / End；Tab 键进入页面其它可交互元素。子 tab 输入框内的 ←/→ 不会被劫持。
- 活动脉搏是 `role=img` 的可聚焦图表（Tab 可到达）：聚焦即显示最近一分钟明细，←/→ 逐分钟、Home/End 跳首尾、Esc 清除；`prefers-reduced-motion` 下关闭动效。
- 屏幕阅读器状态播报只在内容变化时更新（不会每秒播报）。

- **v0.3.0**：设置 tab 拆成 6 个分类子 tab（偏好 / 模型与智能体 / 工具与权限 / 界面与交互 / 扩展与其它 / 只读摘要），DSH 配置表单按命名空间归类并带数量徽标；草稿跨子 tab 保留，子 tab 选择存 `dsh.panorama.settingsSub`；分类表 `DSH_CFG_CATEGORY` + 关键字兜底，未知插件落「扩展与其它」。
- **v0.2.0**：四 tab、宿主主题 token、密度、hash、本机偏好；v3 时代的页尾折叠、Token 环图 / 编队树 / 时间线、L2 返回条与专属统计 / Token / 上下文 / 子代理 / 产出 / 统计检查器全部退役；右栏只留「治理与协作 → 待办 → 目标 → 边界与压缩」。设置 tab 新增「DSH 配置」，只通过 DSH 官方 `settings.mutate()` 写入 volatile 字段。
- 数据契约仍是 schemaVersion 3：治理域（`governance` + 6 个顶层域）与 `deliverables` 原样保留；只是展示方式换成「系统」的 4 个组。`pnpm run coverage`（index.js + host/*.js line ≥90%）继续是门禁。
- 整个 DSH 配置能力边界：只读 `settings.describe({ redactSecrets: true })` 与 `configEditor.configuration()`；不改 `cordis.patch.yml` / `cordis.yml` 原文，不新增 / 删除 / 停用插件行，不切插件。
- DSH 官方 Settings 壳里的「全景」设置页（`settings.section` + `settings.section.icon`）仍保留，与页内「设置」tab 共享刷新间隔等本机偏好。

## 数据范围与限制

- 只覆盖当前 DSH 进程内存中已加载的会话（含子智能体）；未加载的历史会话不出现。**v4 起空闲会话和子智能体在「此刻」的会话列表里仍然可见**（不再折叠进页尾）。不是整个 DSH 的状态：系统资源与成本不在范围内。
- 快照的只读覆盖域：`automation`、`plugins`（含 diagnostics≤10）、`mcp`（state 计数 / tools / items≤10，不取 lastError）、`skills`、`models`、`permissions`、`team`、`workflows`、`terminals`、`telemetry`、`credentials`（只列 key 名 + configured，绝不读值）；每会话 `todos` / `goal` / `subagents` / `boundaries` / `governance` / `deliverables`。缺 service 时返回 `available:false`（不是 0）。
- 过程数据取自每个会话最近 1600 条事件，最多 40 步；轮次窗口默认最近 **2** 轮，可继续加载更早轮次；**每轮默认展示最后 8 步**，其余可点开；截断时界面会标注「窗口前 N」。
- 工具调用 `tool.children[]`（run_code 内部的嵌套子调用，最多 `maxToolChildren` 个）会在步骤卡上显示「子调用 n」徽标；展开工具卡后列出每个子调用的 name / 摘要 / 耗时 / 失败标记（错误会标红）。
- 阶段（正在思考 / 执行工具 / 等待你处理 …）为实时状态推导的展示值，并非持久化业务状态。
- 耗时的口径：步内模型 / 工具 / 等待 / 其他互斥求和；全局 30 分钟窗口内步骤耗时是**墙钟并集**（不会把跨会话重叠的毫秒相加），全局耗时合计 ≤ 60000ms/分钟。详见包内 `src/data-view.ts` 的 deriveView 与 `host/overview.ts` 的 collectOverview。
- 缺失字段一律优雅回退旧版字段。

## 隐私与安全

页面会显示：会话标题、用户输入 / 助手文本 / 工具参数的前 160–220 字摘要、cwd 绝对路径、模型与 Token、耗时。路由走 DSH 登录态，响应 `cache-control: no-store`；但任何能访问该 DSH 的已认证用户都能看到所有 live 会话（DSH 按单用户主机设计，无按会话 ACL）。插件不向外发送任何数据，也不发起外部网络请求。

## 设计与实现

- 实现：`index.ts`（Host 入口，strict TS）+ `host/*.ts`（Host 实现模块：config / constants / types / util / views / activity / process / process-finalize / session / overview / domains / dshconfig）+ `src/*.ts` → `client.js`（浏览器，纯 React.createElement + CSS + 手写 SVG，无外部图表库）。Host 读取量由 `Config` 可调（见 README「Host Config」），默认行为不变。Host 数据契约（schemaVersion 3，追加式、向后兼容）唯一来源是 `shared/contract.ts`。
- 颜色：只读 DSH 的 `--dsw-alias-*` 主题 token（经 `--pano-*` 别名层）；不再有自管主题或字面色板。浅 / 深色与用户主题覆盖由 DSH 的主题服务决定。
- 构建与测试：`pnpm run build`（`tsc` 严格编译 `index.ts` + `host/*.ts` + `src/*.ts`，`scripts/build-host.mjs` + `scripts/build-client.mjs` 生成 `index.js` + `host/*.js` / `client.js`）；`pnpm run check`；`pnpm test`（`test/` 内 `node:test` 用例随包发布）；`pnpm run verify`（元数据 / 导出 / locale / icon / 文档检查）；`pnpm run pack:dist` 产出 `dist/*.tgz`。
- 发布用回归测试在 `test/`（`node --test test/`）。
