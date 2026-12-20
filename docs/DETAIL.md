# 运行台（Run desk）

左侧栏的「运行台」入口打开一个只读的实时值班台，回答三个问题：**此刻谁在跑、谁在等你、卡在哪一步？** 以及 **每个会话是怎么一步步走到现在的？** 它只覆盖当前 DSH 进程的 live 会话，不是整个 DSH 状态。

> v2.5.0 · 兼容 DSH `^0.3.0-rc.4`。安装、升级、停用、卸载、回滚见 [INSTALL.md](INSTALL.md)。

## 两个视图

- **总览**：顶部一条 68px 的「此刻」摘要（待你处理 → 活跃会话 → 近 30 分钟步数 / 工具 → 近 30 分钟 Token，带迷你趋势柱）；全宽「活动脉搏」30 分钟堆叠柱状图（模型步 / 工具调用 / 失败点；悬停或键盘逐分钟看明细）；按工作区列出「正在发生」会话卡——每张卡含当前阶段、本轮耗时 / 步数 / 工具 / Token、上下文水位、待处理提醒、子智能体与后台任务，并可点「查看过程」；筛选为 运行中 / 后台 / 全部；空闲会话经「空闲」筛选查看。Token 构成环图、耗时构成条、智能体编队树、上下文水位排行、后台任务与最近活动时间线收进页尾的折叠区（「用量、编队与最近活动」）。
- **过程**：三栏 master-detail。左：会话列表（按状态分组）；中：该会话最近轮次（Host 最多保留 4 轮 / 40 步）→ 每步的模型思考卡（输入 / 缓存读 / 输出 / 首 token / 耗时）与工具调用卡（工具名、参数摘要、耗时、失败标记、可展开）；右：本会话统计、Token 环图、上下文水位、模型、子智能体、后台任务。每轮默认只展开最后 8 步，可点「显示更早步骤」继续加载；最多保留最近 4 轮 / 40 步。

## KPI 的口径（重要）

| KPI              | 来源                     | 说明                                                     |
| ---------------- | ------------------------ | -------------------------------------------------------- |
| 活跃会话         | 会话状态汇总             | 运行 + 等待处理 + 后台运行（含子智能体）                 |
| 近 30 分钟步数   | 全局 `activity` 桶求和   | 与「活动脉搏」合计同源：模型步数、工具调用数、失败数一致 |
| 近 30 分钟 Token | 同一 30 分钟窗口的桶用量 | 输入 / 输出 / 缓存读 / 缓存写；与脉搏相邻一致            |
| 待你处理         | 待审批 + 待回答提问      | 审批 / 提问拆分在副文案中                                |

当快照不含 30 分钟用量（旧版 Host）时，Token KPI 才回退为「今日 Token」（`stats.tokensToday`，本地零点起）；有 30 分钟数据时标题为「近 30 分钟 Token」。右上环图/耗时条标注的统计范围（会话累计 / 今日）以界面标注为准。

## 数据与刷新

- Host 半部分在 DSH Connection 服务上注册只读路由 `GET /api/dsh-view-overview/snapshot`，由 DSH 自身事件日志（turn / step / tool / usage / job / approval 等）实时推导过程、耗时、Token 与活动分桶。
- 默认每 10 秒自动刷新（可选 关闭 / 5 秒 / 10 秒 / 30 秒；设置存浏览器 localStorage，键 `dsh.view-overview.refreshMs`）；也可点「立即刷新」。视图与选中会话也记在 localStorage（`dsh.view-overview.view`、`dsh.view-overview.session`）。
- 点击会话卡标题 / ↗ 打开对应会话；点击「查看过程」进入过程视图并选中该会话。
- 只读：不写会话、不停任务、不改任何插件或 profile 设置。

## 键盘与可访问性

- 视图 tab（总览 / 过程）用 ←/→ 切换并移动焦点，Home/End 跳首尾；Tab 键进入页面其它可交互元素。
- 活动脉搏是 `role=img` 的可聚焦图表（Tab 可到达）：聚焦即显示最近一分钟明细，←/→ 逐分钟、Home/End 跳首尾、Esc 清除；`prefers-reduced-motion` 下关闭动效。
- 屏幕阅读器状态播报只在内容变化时更新（不会每秒播报）。

## 数据范围与限制

- 只覆盖当前 DSH 进程内存中已加载的会话（含子智能体）；未加载的历史会话不出现；空闲会话折叠。不是整个 DSH 的状态：不含自动化任务（schedule）、MCP 连接、插件健康（plugin inventory）、系统资源与成本。
- v2.2 起快照 append 三个只读覆盖域：`automation`（`schedule.catalog()` 的计数 / 下一次 / items≤12，不取 prompt）、`plugins`（`pluginInventory.list()` 的 total/enabled/disabled/failed 与 diagnostics≤10）、`mcp`（`mcpManager.list()` 的 state 计数 / tools / items≤10，不取 lastError）。缺 service 时返回 `available:false`（不是 0）；UI 暂未消费这三域，需重启 DSH 才会出现在快照里。
- 过程数据取自每个会话最近 1600 条事件，最多 4 轮 / 40 步；更早的部分不显示，截断时界面会标注。**每轮默认展示最后 8 步**，其余可点开。
- 工具调用 `tool.children[]`（run_code 内部的嵌套子调用）保留在快照中，目前过程带与步骤卡只展示主调用。
- 阶段（正在思考 / 执行工具 / 等待你处理 …）为实时状态推导的展示值，并非持久化业务状态。
- 耗时的口径：步内模型 / 工具 / 等待 / 其他互斥求和；全局 30 分钟窗口内步骤耗时是**墙钟并集**（不会把跨会话重叠的毫秒相加），全局耗时合计 ≤ 60000ms/分钟。详见包内 `src/04c-data.js` 的 deriveView 与 index.js 的 collectOverview。
- 缺失字段一律优雅回退旧版字段。

## 隐私与安全

页面会显示：会话标题、用户输入 / 助手文本 / 工具参数的前 160–220 字摘要、cwd 绝对路径、模型与 Token、耗时。路由走 DSH 登录态，响应 `cache-control: no-store`；但任何能访问该 DSH 的已认证用户都能看到所有 live 会话（DSH 按单用户主机设计，无按会话 ACL）。插件不向外发送任何数据，也不发起外部网络请求。

## 设计与实现

- 实现：`index.js`（Host）+ `src/*.js` → `client.js`（浏览器，纯 React.createElement + CSS + 手写 SVG，无外部图表库）。Host 数据契约（v2 字段，向后兼容）在快照字段与 `04c-data.js` 中体现。
- 颜色全用 DSH 主题 alias token（`--dsw-alias-*`）并带 fallback，亮 / 暗主题自动适配。
- 构建与测试：`npm run build`（`scripts/build-client.mjs` 由 `src/*.js` 拼出 `client.js`）；`npm run check`；`npm test`（`test/` 内 `node:test` 用例随包发布）；`npm run verify`（元数据 / 导出 / locale / icon / 文档检查）；`npm run pack:dist` 产出 `dist/*.tgz`。
- 发布用回归测试在 `test/`（`node --test test/`）。
