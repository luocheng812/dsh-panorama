/**
 * 全景 — browser half (v2.2 · Panorama).
 *
 * Adds one sidebar entry and one keyed main page. The page is a read-only
 * view over DSH's own live state; data comes from this package's Host route
 * (GET /api/dsh-panorama/snapshot). Clicking a session navigates through
 * the host's normal session-opening service.
 *
 * v4: four tabs — 此刻 (now) / 会话 (sessions) / 系统 (system) / 设置 (settings) —
 * over one skeleton. Colours are DSH --dsw-alias-* theme tokens only; the host
 * theme service owns light/dark, system preference and user theme layers.
 * Plain browser JavaScript delivered through the DSH client ModuleLoader: no
 * build step and no runtime imports beyond react.
 */
;(function () {
  'use strict'

  // Set by the ModuleLoader factory below (require('react') is available
  // there). Rendering only happens after apply(), so these are always ready.
  var React = null
  var h = null
  var PACKAGE = 'dsh-panorama'
  var PANO_VERSION = '0.2.0'
  var PANEL_ID = 'dsh-panorama'
  var NS = 'dshPanorama'
  var SNAPSHOT_URL = 'api/dsh-panorama/snapshot'
  var CONFIG_URL = 'api/dsh-panorama/config'
  var DEFAULT_REFRESH_MS = 10000
  var REFRESH_OPTIONS = [0, 10000, 30000, 60000]
  var V4_TABS = ['now', 'sessions', 'system', 'settings']
  // Settings sub-tabs: preferences first (short), then DSH config categories,
  // then the read-only entries digest. Order is also the tab order.
  var SETTINGS_SUBTABS = ['prefs', 'models', 'tools', 'ui', 'ext', 'readonly']
  var V4_TURN_PAGE = 2
  var V4_TAB_KEY = 'dsh.panorama.tab'
  var V4_DEFAULT_TAB_KEY = 'dsh.panorama.defaultTab'
  var V4_DENSITY_KEY = 'dsh.panorama.density'
  var V4_SETTINGS_SUB_KEY = 'dsh.panorama.settingsSub'
  var MAX_STEPS = 40
  var DEFAULT_VISIBLE_STEPS = 8
  var EARLIER_STEP_PAGE = 8

  var zh = {
    'entry.label': '全景',
    'view.overview': '总览',
    'view.process': '过程',
    'view.tablist': '全景视图',
    'toolbar.model': '当前模型 · {model}',
    'toolbar.modelTitle': '所有会话当前使用 {model}',
    'page.eyebrow': 'DSH · PANORAMA',
    'page.title': '全景',
    'page.subtitle': '此刻谁在跑、谁在等你、卡在哪一步。只覆盖当前进程的 live 会话；自动化任务、MCP、插件、技能、模型见「系统与扩展」页；不含系统资源与成本。',
    'header.autoRefresh': '自动刷新',
    'header.off': '关闭',
    'header.seconds': '{n} 秒',
    'header.refreshNow': '立即刷新',
    'header.refreshing': '刷新中…',
    'header.updatedAt': '更新于 {time}',
    'header.justNow': '刚刚更新',
    'header.secondsAgo': '{n} 秒前更新',
    'header.minutesAgo': '{n} 分钟前更新',
    'header.stale': '上次刷新失败，显示 {time} 的快照',
    'header.staleUnknown': '上次刷新失败，显示此前读取的快照',
    'summary.runningSessions': '活跃会话',
    'summary.runningHint': '运行 {running} · 等待 {waiting}',
    'summary.runningHintBackground': '运行 {running} · 等待 {waiting} · 后台 {background}',
    'summary.subagents': '子智能体',
    'summary.subagentsActive': '活跃 {n} 个',
    'summary.subagentsIdle': '当前没有活跃的子智能体',
    'summary.subagentsTotal': '共 {total} 个，其中活跃 {n} 个',
    'summary.jobs': '后台任务',
    'summary.jobsHint': '运行中 {running} · 停止中 {stopping}',
    'summary.jobsNone': '当前没有后台任务',
    'summary.pending': '待处理',
    'summary.pendingHint': '审批 {approvals} · 提问 {questions}',
    'summary.pendingNone': '没有待你处理的事项',
    'summary.idleNote': '另有 {n} 个空闲会话未列出。',
    'kpi.active': '活跃会话',
    'kpi.activeHint': '运行 {running} · 等待 {waiting} · 后台 {background}',
    'kpi.steps30': '近 30 分钟步数',
    'kpi.stepsHint': '工具 {tools} 次 · 失败 {errors}',
    'kpi.stepsHintNoErr': '工具 {tools} 次 · 无失败',
    'kpi.tokens30': '近 30 分钟 Token',
    'kpi.tokensToday': '今日 Token',
    'kpi.tokensHint': '输入 {input} · 输出 {output} · 缓存命中 {pct}%',
    'kpi.tokensHintSteps': '共 {n} 次模型步',
    'kpi.tokensHintTotal': '窗口内合计 {n} tokens',
    'kpi.pending': '待你处理',
    'kpi.pendingNone': '没有待你处理的事项',
    'kpi.nowAria': '此刻状态',
    'details.summary': '用量、编队与最近活动（{n}）',
    'details.hint': '点开查看 Token 构成、耗时、智能体编队、上下文水位与最近 80 条活动。',
    'kpi.pendingHint': '审批 {approvals} · 提问 {questions}',
    'kpi.pendingGo': '待你处理 {n} 项 — 点此查看',
    'kpi.contextTight': '上下文紧张 {n}',
    'kpi.contextTightHint': '有会话上下文水位 ≥85%，点此只看它们',
    'kpi.contextPeak': '最高',
    'feed.filter.tight': '上下文紧张',
    'toolbar.models': '模型 · {n} 种',
    'toolbar.modelsTitle': '当前有 {n} 种模型在跑；每张会话卡标出各自模型',
    'session.modelLabel': '模型 {model}',
    'coverage.title': '覆盖边界',
    'coverage.sub': '快照中的只读域',
    'coverage.unavailable': '未接入（available:false）',
    'coverage.autoValue': 'active {active} / total {total} · paused {paused}',
    'coverage.pluginsValue': 'enabled {enabled} / total {total} · failed {failed}',
    'coverage.mcpValue': 'connected {connected} / total {total} · tools {tools}',
    'coverage.automation': '自动化任务',
    'coverage.plugins': '插件健康',
    'coverage.mcp': 'MCP 连接',
    'coverage.hint': '这三域是快照里的只读域；缺 service 时 available:false（不等于 0）。',
    'activity.title': '活动脉搏',
    'activity.subtitle': '最近 30 分钟 · 每分钟',
    'activity.legend.model': '模型步',
    'activity.legend.tools': '工具调用',
    'activity.legend.errors': '失败',
    'activity.empty': '最近 30 分钟没有新的步骤',
    'activity.aria': '最近 30 分钟活动：共 {steps} 步、{tools} 次工具调用、{errors} 次失败',
    'activity.ariaPeak': '最近 30 分钟活动：共 {steps} 步、{tools} 次工具调用、{errors} 次失败，峰值在 {time}',
    'activity.tooltipTime': '{from} – {to}',
    'activity.tooltipSteps': '模型步 {n}',
    'activity.tooltipTools': '工具调用 {n}',
    'activity.tooltipErrors': '失败 {n}',
    'activity.tooltipTokens': 'Token {n}',
    'activity.now': '现在',
    'activity.kbHint': '聚焦后可用左右方向键逐分钟查看明细',
    'activity.minutesAgo': '{n} 分钟前',
    'activity.total': '合计 {steps} 步 · {tools} 工具 · {errors} 失败',
    'activity.calls': '调用',
    'workspaces.count': '{n} 个会话',
    'workspaces.waiting': '{n} 项等待处理',
    'workspaces.unnamed': '未归入工作区',
    'workspaces.untitled': '未命名工作区',
    'feed.title': '正在发生',
    'feed.filter.all': '全部',
    'feed.filter.running': '运行中',
    'feed.filter.background': '后台',
    'feed.filter.waiting': '等待处理',
    'feed.filter.idle': '空闲',
    'feed.empty.title': '现在没有正在运行的会话',
    'feed.empty.body': '开始一段对话或派生子智能体后，这里会显示它正在做什么、做到哪一步。',
    'feed.emptyFilter': '这个筛选下没有会话。',
    'feed.idleMore': '还有 {n} 个空闲会话',
    'feed.idleHide': '收起空闲会话',
    'band.aria': '查看 {title} 的过程：第 {turn} 轮，{steps} 步，{tools} 次工具',
    'band.thinking': '思考',
    'band.toolsN': '{tool} ×{n}',
    'band.thinkingN': '思考 ×{n}',
    'band.waitingN': '等待 ×{n}',
    'band.tooltipAgg': '步骤 {from}–{to} · {label} · 共 {time}',
    'band.tooltipAggError': '步骤 {from}–{to} · {label} · 共 {time} · 失败',
    'band.older': '{n} 步之前',
    'band.olderTitle': '更早 {n} 步被折叠',
    'band.tooltipModel': '步骤 {n} · 模型思考 · {time}',
    'band.tooltipTool': '步骤 {n} · {tool} · {time}',
    'band.tooltipToolError': '步骤 {n} · {tool} · {time} · 失败',
    'band.tooltipStep': '步骤 {n} · {tool} · 共 {time}',
    'band.tooltipStepError': '步骤 {n} · {tool} · 共 {time} · 失败',
    'band.running': '进行中',
    'empty.title': '当前没有活跃的会话',
    'empty.body': '开始一段对话或派生子智能体后，它们会按工作区出现在这里。',
    'timeline.title': '最近活动',
    'timeline.subtitle': '来自各会话的最新进展',
    'timeline.empty': '还没有可显示的活动。开始对话后，这里会出现最新进展。',
    'timeline.more': '显示更多（还有 {n} 条）',
    'timeline.less': '收起',
    'timeline.open': '打开会话',
    'jobs.title': '后台任务',
    'jobs.unownedTitle': '未归属会话',
    'jobs.ownerTitle': '所属会话：{title}',
    'jobs.running': '运行中',
    'jobs.stopping': '正在停止',
    'jobs.completed': '已完成',
    'jobs.killed': '已终止',
    'jobs.failed': '失败',
    'jobs.since': '已运行 {time}',
    'jobs.open': '打开所属会话',
    'stage.waitingApproval': '等待你确认 · {tool}',
    'stage.waitingQuestion': '等待你回答',
    'stage.waiting': '等待你处理',
    'stage.tool': '正在执行工具',
    'stage.model': '正在思考并生成',
    'stage.thinking': '正在思考',
    'stage.background': '后台任务运行中',
    'stage.queued': '排队中',
    'stage.idle': '空闲',
    'status.running': '运行中',
    'status.waiting': '等待处理',
    'status.background': '后台运行',
    'status.idle': '空闲',
    'session.noTitle': '未命名会话',
    'session.idTitle': '会话 ID：{id}',
    'session.open': '打开会话：{title}',
    'session.openCta': '打开会话',
    'session.openHint': '在对话中打开',
    'session.subagent': '子智能体',
    'session.subagentShort': '子智能体 · {id}',
    'session.elapsed': '已用 {time}',
    'session.elapsedTitle': '当前活动已持续的时间',
    'session.tokens': '{n} tokens',
    'session.tokensTitle': '累计 Token：输入 {input} · 输出 {output} · 缓存读取 {cacheRead} · 缓存写入 {cacheWrite}',
    'session.context': '上下文 {pct}%',
    'session.contextTitle': '当前上下文压力：约 {pressure} / {window} tokens',
    'session.progressTitle': '最近进展',
    'session.pendingTitle': '待你处理',
    'session.jobsTitle': '后台任务',
    'session.lastActivity': '最近活动 {ago}',
    'session.noProgress': '还没有可显示的进展',
    'session.queued': '排队消息：{text}',
    'session.startedAt': '{time} 开始',
    'session.turnMeta': '本轮 {time} · {steps} 步 · {tools} 次工具 · {tokens} tokens',
    'session.steps': '{n} 步',
    'session.tools': '{n} 次工具',
    'session.subagentsCount': '{total} 个子智能体 · {active} 运行中',
    'session.viewProcess': '查看过程',
    'session.openProcess': '查看 {title} 的过程',
    'session.stageElapsed': '已进行 {time}',
    'session.toolErrors': '{n} 次工具失败',
    'session.jobRunning': '{n} 个后台任务运行中',
    'pending.approval': '等待确认 · {tool}',
    'pending.approvalFallback': '需要你确认的工具调用',
    'pending.question': '等待回答 · {title}',
    'pending.questionContinued': '已继续工作，仍可回答 · {title}',
    'pending.questionUntitled': '需要你回答的问题',
    'pending.act': '打开会话处理',
    'state.waitingSince': '已等待 {time}',
    'state.goHandle': '去处理',
    'tokens.title': 'Token 构成',
    'tokens.today': '今日',
    'tokens.sessionTotal': '会话累计',
    'tokens.todayLabel': '今日 Token',
    'tokens.totalLabel': '会话累计',
    'tokens.input': '输入',
    'tokens.output': '输出',
    'tokens.cacheRead': '缓存读取',
    'tokens.cacheWrite': '缓存写入',
    'tokens.empty': '还没有 Token 用量；发起一轮对话后这里会显示构成。',
    'tokens.aria': '{label} Token 共 {total}：未缓存输入 {input}，输出 {output}，缓存读取 {cacheRead}，缓存写入 {cacheWrite}',
    'timeMix.title': '耗时构成',
    'timeMix.note': '模型 / 工具 / 等待 / 其他占步骤时间',
    'timeMix.model': '模型',
    'timeMix.tools': '工具',
    'timeMix.waiting': '等待',
    'timeMix.other': '其他',
    'timeMix.total': '合计 {time}',
    'timeMix.empty': '还没有耗时记录',
    'timeMix.all': '合计',
    'fleet.title': '智能体编队',
    'fleet.count': '{total} 个子智能体 · {active} 运行中',
    'fleet.empty': '没有子智能体在工作。派生子代理后，这里会显示它们的编队。',
    'fleet.more': '另有 {n} 个未显示',
    'context.title': '上下文水位',
    'context.tight': '上下文紧张',
    'context.aria': '上下文约 {pressure} / {window} tokens（{pct}%）',
    'context.subtitle': '按占用从高到低',
    'process.sessions': '会话',
    'process.open': '打开会话',
    'process.turnN': '第 {n} 轮',
    'process.turnDone': '已完成',
    'process.turnRunning': '运行中',
    'process.turnOpen': '未收尾',
    'process.turnError': '有错误',
    'process.turnMeta': '{steps} 步 · {tools} 次工具 · {tokens} tokens',
    'process.rollup': '前 {n} 轮已折叠 · 展开查看',
    'process.olderOnly': '还有 {n} 轮未显示（仅最近窗口）',
    'process.stepN': '步骤 {n}',
    'process.modelRole': '模型',
    'process.modelName': '思考与生成',
    'process.modelNameRunning': '思考与生成中…',
    'process.modelDone': '完成',
    'process.noUsage': '这一步没有模型用量记录',
    'process.toolRole': '工具',
    'process.toolError': '失败',
    'process.toolRunning': '运行中 · {time}',
    'process.toolDone': '完成',
    'process.toolSummaryEmpty': '没有参数摘要',
    'process.tokensIn': '输入 {n}',
    'process.cacheReadPct': '缓存读取 {n}（{pct}%）',
    'process.out': '输出 {n}',
    'process.cacheWrite': '缓存写入 {n}',
    'process.ttft': '首 token {time}',
    'process.modelTime': '模型 {time}',
    'process.toolTime': '工具 {time}',
    'process.waitingTime': '等待 {time}',
    'process.empty.title': '这个会话还没有可展示的过程',
    'process.empty.body': '开始一轮对话或等待事件到达后，这里会出现 思考 → 工具 → 结果 的时间线。',
    'process.empty.legacy': '状态来自旧版数据：暂时只能显示最近进展。',
    'process.truncated': '仅展示最近 {n} 步（事件窗口截断）',
    'process.missing.title': '这个会话已不在当前列表中',
    'process.missing.body': '它可能已被归档或删除。',
    'process.backOverview': '回到总览',
    'process.stats.title': '本会话',
    'process.stats.turns': '轮次',
    'process.stats.steps': '步骤',
    'process.stats.tools': '工具调用',
    'process.stats.failed': '失败',
    'process.stats.model': '模型耗时',
    'process.stats.tool': '工具耗时',
    'process.recent': '最近事件',
    'process.subagents': '子智能体',
    'process.turnEnd': '本轮结束 · {time} · {tokens} tokens',
    'process.ongoing': '仍在进行…',
    'process.turnUser': '用户',
    'process.stepDuration': '步骤耗时',
    'process.callId': '调用 ID',
    'process.children': '嵌套子调用 · {n}',
    'process.childrenErr': '{n} 个失败',
    'process.childrenShort': '子调用 {n}',
    'process.startEnd': '起止时间',
    'process.fullSummary': '参数摘要',
    'process.modelLabel': '模型',
    'process.inProgress': '进行中',
    'process.turnFallbackUser': '（没有用户输入预览）',
    'process.moreSteps': '仅显示最后 {n} 步（这一轮共 {total} 步）',
    'process.showEarlier': '显示更早步骤（+{n} 步，当前从 S{from} 起）',
    'process.showEarlierAria': '显示更早步骤：当前从 S{from} 到 S{to}',
    'process.collapseEarlier': '收起更早步骤，仅看最后 {n} 步',
    'process.noSessions.title': '当前还没有会话',
    'process.noSessions.body': '开始一段对话后，过程视图会显示每个轮次与步骤的时间线。',
    'process.stepWindowHint': '默认显示最近 {n} 步',
    'process.reasoningEffort': '推理强度：{level}',
    'process.streamSpan': '流式时间',
    'tokens.totalValue': '合计',
    'session.processing': '过程数据生成中…',
    'session.jobsCount': '{n} 个后台任务',
    'state.refreshed': '已刷新 · {time}',
    'process.stepWait': '等待 {time}',
    'kind.user': '用户消息',
    'kind.assistant': '助手回复',
    'kind.tool-call': '工具调用',
    'kind.tool-error': '工具失败',
    'kind.approval': '等待审批',
    'kind.title': '标题更新',
    'kind.job': '后台任务开始',
    'kind.job-end': '后台任务结束',
    'kind.turn': '轮次',
    'kind.event': '进展',
    'duration.hm': '{h} 小时 {m} 分',
    'duration.ms': '{m} 分 {s} 秒',
    'duration.hs': '{h} 小时 {s} 秒',
    'duration.h': '{h} 小时',
    'duration.m': '{m} 分',
    'duration.s': '{s} 秒',
    'time.justNow': '刚刚',
    'time.secondsAgo': '{n} 秒前',
    'time.minutesAgo': '{n} 分钟前',
    'time.hoursAgo': '{n} 小时前',
    'time.daysAgo': '{n} 天前',
    'error.title': '无法读取运行状态',
    'error.http': '请求失败（HTTP {status}）',
    'error.invalid': 'DSH 返回的数据格式不正确。',
    'error.network': '无法连接到本机 DSH，请确认 DSH 仍在运行。',
    'error.unknown': '读取运行状态时出现了未知错误。',
    'error.retry': '重试',
    loading: '正在读取 DSH 的实时状态…',
    'state.loading': '正在读取 DSH 的实时状态…',
    'state.stale': '上次刷新失败，显示 {time} 的快照',
    'state.staleUnknown': '上次刷新失败，显示此前读取的快照',
    'state.retry': '重试',
    'state.activeSummary': '{n} 活跃会话',
    'state.subagentSummary': '{n} 子智能体',
    'state.pendingSummary': '{n} 待处理',
    'footer.auto': '只读数据，由本机 DSH 实时提供；每 {seconds} 秒自动刷新。',
    'footer.manual': '只读数据，由本机 DSH 实时提供；当前为手动刷新。',
    'footer.interval': '当前设置：{label}',
    'footer.staleHint': '下方是上次成功读取的快照；可点击“立即刷新”重试。',
    // ── Phase 2 · L1 首屏（此刻条 / 需要你 / 今天 / 主线之外 / 页尾折叠） ──
    'now.running': '运行中',
    'now.runningHint': '子代理 {subagents} · 后台任务 {jobs}',
    'now.doneToday': '今天完成',
    'now.doneHint': '近 30 分钟：步骤 {steps} · 工具 {tools}',
    'now.turnsUnit': '轮',
    'now.sessionsUnit': '个会话',
    'now.itemsUnit': '项',
    'now.error': '异常',
    'now.errorUnit': '次工具失败',
    'now.errorHint': '近 30 分钟 {n} 次工具失败',
    'now.errorNone': '近 30 分钟无工具失败',
    'now.errorTight': '{n} 个会话上下文紧张',
    'needs.title': '现在需要你',
    'needs.sub': '{n} 件事 · 其余全部自动进行',
    'needs.approval': '等你批准 {tool}',
    'needs.approvalReason': '等你批准 {tool} · {reason}',
    'needs.question': '在问你：{title}',
    'needs.waited': '已等 {time}',
    'needs.more': '查看全部 {n} 件',
    'needs.all': '全部待处理',
    'needs.aria': '现在需要你处理的事项',
    'today.title': '今天',
    'today.sub': '滚动 24h',
    'today.sessions': '会话 / 轮次',
    'today.steps': '步骤 / 工具',
    'today.errors': '失败',
    'today.tokens': 'Token（输入 / 输出）',
    'today.mix': '耗时占比（模型 / 工具）',
    'today.mixNote': '耗时取自保留进程窗口',
    'today.unavailable': '此快照未提供按天计数',
    'outside.title': '主线之外',
    'outside.jobs': '后台任务',
    'outside.jobsValue': '{running} 运行中 · {total} 个',
    'outside.auto': '定时任务',
    'outside.autoValue': '{active} 个 · 下次 {time}',
    'outside.autoNone': '没有启用的定时任务',
    'outside.subs': '子代理',
    'outside.subsValue': '{active} 活跃 / {total} 个',
    'fold.all': '全部会话（{n}）',
    'fold.jobs': '后台任务（{n}）',
    'fold.schedule': '定时 · 目标（{n}）',
    'fold.system': '系统与扩展',
    'fold.usage': '用量明细',
    'fold.hint': '默认折叠；点开按需查看。',
    'fold.sessions.all': '所有会话（含空闲与子代理）',
    'fold.sessions.idle': '空闲会话',
    'fold.sessions.subs': '子代理',
    'fold.sessions.empty': '没有会话。',
    'fold.auto.empty': '没有定时任务（或定时服务不可用）。',
    'fold.auto.unavailable': '快照未提供定时数据。',
    'fold.auto.active': '启用',
    'fold.auto.paused': '暂停',
    'fold.auto.ended': '已结束',
    'fold.system.note': '插件、MCP 与定时来自只读的宿主服务；服务不可用时如实标注。',
    'feed.titleSessions': '会话',
    'feed.total': '共 {n} 个',
    'feed.sortHint': '排序：需要你 → 运行中 → 后台 → 空闲',
    'feed.emptyAll': '还没有会话',
    'l2.back': '← 全景',
    'l2.aria': '会话工作区',
    'now.l2Wait': '此刻',
    'now.awaitApproval': '等待审批 {n}',
    'now.awaitQuestion': '等待回答 {n}',
    'now.l2Turn': '轮次 / 步骤',
    'now.stepsUnit': '步',
    'now.l2Context': '上下文',
    'now.l2Usage': '本轮用量',
    // ── v3.2.0 Phase 3: system page, L2 inspectors, session-panel slim ──
    'system.back': '← 全景',
    'system.aria': '系统与扩展',
    'system.title': '系统与扩展',
    'system.sub': '插件、MCP、技能、模型与占座登记——只读；服务不可用时如实标注。',
    'system.open': '打开系统与扩展页 →',
    'system.unavailable': '该服务不可用',
    'system.empty': '没有数据',
    'system.plugins.title': '插件',
    'system.plugins.meta': '共 {n} · 启用 {on} · 失败 {bad}',
    'system.plugins.failed': '失败条目',
    'system.mcp.title': 'MCP',
    'system.mcp.meta': '共 {n} · 已连接 {on} · 工具 {tools}',
    'system.skills.title': '技能',
    'system.skills.meta': '共 {n} 个 · {providers} 个来源',
    'system.models.title': '模型',
    'system.models.meta': '{providers} 个提供方 · {n} 个模型',
    'system.automation.title': '定时与目标',
    'system.automation.meta': '定时 {n} · 启用 {on} · 目标 {goals}',
    'system.slots.title': '占座登记',
    'system.slots.meta': '{n} 个 slot 节点',
    'system.slots.note': '本插件注册的座位：sidebar.panellist · main · conversation.session.panel.section · settings.section · settings.section.icon',
    'system.slots.empty': '无法读取槽位注册表',
    'system.counts': '域',
    // v3.4 P2 governance domains
    'system.permissions.title': '权限预设',
    'system.permissions.meta': '{n} 个预设 · 默认 {def}',
    'system.permissions.note': '只读目录；切预设请用官方 /permission 或设置。',
    'system.team.title': '团队任务板',
    'system.team.meta': '{sessions} 个会话启用 · {n} 项 · 待办 {pending} / 进行中 {prog} / 完成 {done}',
    'system.team.note': '来自 agentTeam 投影；无投影时如实标注。',
    'system.workflows.title': '工作流',
    'system.workflows.meta': '{n} 次运行 · {active} 进行中',
    'system.workflows.note': '来自 tool-workflow/* 事件窗口（无独立列表服务）。',
    'system.terminals.title': '终端',
    'system.terminals.meta': '后端 {backends} · 会话 {n} · 活跃 {live}',
    'system.terminals.note': '来自 terminals 服务（实验性终端包）；未启用则为空。',
    'system.telemetry.title': '遥测',
    'system.telemetry.meta': '共享模式：{mode}',
    'system.telemetry.note': '只读取共享模式，不显示端点与记录。',
    'system.telemetry.mode.feedback-only': '仅反馈',
    'system.telemetry.mode.disabled': '已关闭',
    'system.credentials.title': '凭据状态',
    'system.credentials.meta': '{n} 条记录 · {scopes} 个作用域',
    'system.credentials.note': '只列键名：已配置 / 未配置；绝不读取或显示值。',
    'system.credentials.configured': '已配置',
    'system.credentials.unconfigured': '未配置',
    'system.credentials.unknown': '未知',
    'system.credentials.scope': '作用域',
    'system.credentials.empty': '没有凭据记录（或服务未挂载）。',
    'system.governance.title': '治理',
    'system.governance.plan.on': '计划模式 · 开',
    'system.governance.plan.off': '计划模式 · 关',
    'system.governance.perm': '权限 {preset} · {sandbox} / {approval}',
    'system.governance.team': '团队 {pending} 待办 / {prog} 进行中 / {done} 完成',
    'system.governance.workflow': '{n} 个运行 {active} 进行中',
    'system.governance.attach': '{n} 个附件',
    'l2.governance.title': '治理与协作',
    'l2.governance.plan': '计划模式',
    'l2.governance.on': '开',
    'l2.governance.off': '关',
    'l2.governance.permission': '权限预设',
    'l2.governance.sandbox': '沙箱',
    'l2.governance.approval': '审批',
    'l2.governance.team': '团队任务',
    'l2.governance.tasks': '{pending} 待办 · {prog} 进行中 · {done} 完成',
    'l2.governance.workflows': '工作流',
    'l2.governance.attachments': '附件',
    'l2.governance.taskOwner': '负责人',
    'l2.governance.taskBlocked': '被阻塞',
    'l2.governance.missing': '未挂载 / 无投影',
    'goal.title': '目标',
    'goal.phase.active': '进行中',
    'goal.phase.paused': '已暂停',
    'goal.phase.blocked': '被阻塞',
    'goal.phase.complete': '已完成',
    'goal.rounds': '第 {n} / {max} 轮',
    'goal.none': '没有目标',
    'goal.blocked': '阻塞原因',
    'goal.roundsUnit': '轮',
    'todo.title': '待办',
    'todo.progress': '{done}/{total} 完成',
    'todo.status.completed': '完成',
    'todo.status.in_progress': '进行中',
    'todo.status.pending': '待办',
    'todo.empty': '没有待办',
    'boundaries.title': '边界与压缩',
    'boundaries.compactions': '压缩',
    'boundaries.failedSteps': '失败步骤',
    'boundaries.events': '读入事件',
    'boundaries.eventsValue': '{n} 条{cut}',
    'boundaries.cut': '（已截断，窗口前 {n}）',
    'boundaries.worktrees': '工作树',
    'boundaries.worktreesNone': '无工作树',
    'boundaries.worktreesUnavailable': '未提供 worktree 投影',
    'deliverables.title': '产出',
    'deliverables.presented': '已交付文件',
    'deliverables.changes': '本轮改动',
    'deliverables.none': '本窗口内无交付/改动记录',
    'deliverables.filesCount': '{n} 个文件',
    'deliverables.changeValue': '第 {turn} 轮 · {n} 个文件 · +{a} / −{d}',
    'settings.nav': '全景',
    'settings.title': '全景 · 显示与刷新',
    'settings.sub': '这些都是本机浏览器里的显示偏好，不会写入会话，也不会上传。',
    'settings.refresh': '自动刷新间隔',
    'settings.refreshHint': '全景与 L2 会话工作区每多少秒自动拉一次快照（也可在页头选择）。',
    'settings.metricsTitle': '指标口径',
    'settings.metricsBody': 'Token 来自会话日志的 usage 之和，不是账单金额；耗时是步骤内模型 / 工具 / 等待 / 其他互斥求和；全局 30 分钟耗时是墙钟并集，不把跨会话重叠的毫秒相加。',
    'settings.scopeTitle': '覆盖范围',
    'settings.scopeBody': '只覆盖当前 DSH 进程里已加载的 live 会话（含子智能体）；历史 / 归档会话不出现。系统资源、成本金额与 provider 健康不看。',
    'settings.readonlyNote': '本页只改本机刷新间隔：不写会话、不停任务；DSH 配置请到全景「设置」tab 的「DSH 配置」卡（走官方 settings 服务）。',
    'settings.refreshSaved': '已保存刷新间隔：{label}',
    'settings.off': '关闭',
    'settings.sec': '{n} 秒',
    'subagents.title': '子代理',
    'subagents.active': '{active} 活跃 / 共 {n}',
    'slim.title': '全景',
    'slim.loading': '读取快照…',
    'slim.error': '快照暂不可用',
    'slim.missing': '该会话不在当前快照中',
    'slim.context': '上下文',
    'slim.todos': '待办',
    'slim.subagents': '子代理',
    'slim.goal': '目标',
    'slim.open': '在全景中查看',
    'slim.note': '只读摘要 · 点击查看完整工作区',
    'slim.emptyContext': '无上下文数据',
    'slim.phase': '目标状态',
    'slim.todoCount': '{done}/{total}',
    'slim.none': '—',
    'fold.goals': '目标（{n}）',
    'fold.goals.empty': '没有目标。',
    'fold.goals.open': '所属会话',
    'fold.schedule.goals': '目标',
    'v4.tagline': '此刻谁在跑 · 谁在等你 · 卡在哪',
    'v4.tab.now': '此刻',
    'v4.tab.sessions': '会话',
    'v4.tab.system': '系统',
    'v4.tab.settings': '设置',
    'v4.meta.now': '每 {seconds} 秒自动刷新',
    'v4.meta.manual': '手动刷新',
    'v4.meta.sessions': '查看一个会话怎么走到现在 · 只读',
    'v4.meta.system': 'DSH 装了 / 开了什么 · 只读',
    'v4.meta.settings': '偏好 · 仅全景',
    'v4.sessions.search': '搜索会话…',
    'v4.sessions.searchAria': '搜索会话',
    'v4.sessions.railAria': '会话列表',
    'v4.sessions.empty': '没有匹配的会话',
    'v4.sessions.earlier': '加载更早（还有 {n} 轮）',
    'v4.sessions.earlierAria': '加载更早的轮次，还有 {n} 轮',
    'v4.sessions.end': '已经到最早一轮',
    'v4.sessions.emptyCard': '这个会话还没有这项数据',
    'v4.sessions.readonly': '只读',
    'v4.sessions.idleLine': '空闲 · 上一轮已完成',
    'v4.sessions.todosN': '待办 {n}',
    'v4.sessions.subagentsN': '子代理 {n}',
    'v4.sessions.turnsCount': '共 {n} 轮',
    'v4.sessions.turnsShown': '显示最近 {shown} / {total} 轮',
    'v4.sessions.stepsTotal': '共 {n} 步',
    'v4.sessions.eventsRead': '已读 {n} 事件',
    'v4.sessions.windowFrom': '窗口前 {n}',
    'v4.sessions.backNow': '回到此刻',
    'v4.sessions.quote': '本轮输入',
    'v4.system.head': '4 组 · 只读 · 点一行展开',
    'v4.system.group.ext': '扩展',
    'v4.system.group.automation': '自动化',
    'v4.system.group.governance': '治理',
    'v4.system.group.runtime': '运行时',
    'v4.system.unavailable': '不可用',
    'v4.system.ext.plugins': '插件 {total}（{on} 启用 · {bad} 失败）',
    'v4.system.ext.mcp': 'MCP {on}/{total} 已连',
    'v4.system.ext.skills': '技能 {n}',
    'v4.system.ext.models': '模型 {n}',
    'v4.system.auto.schedule': '定时 {total}（{active} 启用 · {paused} 暂停）',
    'v4.system.auto.workflows': '工作流 {total}（{active} 运行）',
    'v4.system.gov.permissions': '权限预设 {preset}',
    'v4.system.gov.plan': '计划模式 {n} 开',
    'v4.system.gov.team': '团队任务 {n}',
    'v4.system.gov.cred': '凭据 {n} 个',
    'v4.system.runtime.terminals': '终端 {live} 个运行',
    'v4.system.runtime.telemetry': '遥测 {mode}',
    'v4.system.runtime.slots': '占座 {n}',
    'dshcfg.title': 'DSH 配置',
    'dshcfg.sub': '当前 profile 的活跃插件 · 只编辑被声明为可热更新的字段',
    'dshcfg.loading': '正在读取 DSH 配置…',
    'dshcfg.loadFailed': '读取 DSH 配置失败：{message}',
    'dshcfg.unavailable': '当前 profile 未提供配置服务（{reason}）。快照与其他页面仍可使用。',
    'dshcfg.reload': '重新读取',
    'dshcfg.count': '{n} 个可编辑插件 · 共 {total} 个条目',
    'dshcfg.profile': 'profile {name}',
    'dshcfg.intro': '只列出 schema 声明为 volatile（可热更新）的字段；保存由 DSH 的 settings 服务原子写入当前 profile 的 patch 并自动回滚失败。',
    'dshcfg.readonly': '当前 DSH 配置服务不可写，以下内容只读。',
    'dshcfg.readonlyHint': '其余条目只展示脱敏后的配置摘要，不提供编辑。密钥类字段不会离开 Host。',
    'dshcfg.noEditable': '当前 profile 没有可热更新的可编辑字段。',
    'dshcfg.noFields': '该命名空间没有可编辑字段。',
    'dshcfg.revision': '修订 {n}',
    'dshcfg.required': '必填',
    'dshcfg.overridden': '已自定义',
    'dshcfg.default': '默认',
    'dshcfg.invalid': '值无效：请检查类型与取值范围。',
    'dshcfg.complex': '复杂值（对象/数组），此处只读展示。',
    'dshcfg.save': '保存到 DSH',
    'dshcfg.saving': '保存中…',
    'dshcfg.discard': '放弃改动',
    'dshcfg.saved': '已保存，DSH 已热应用。',
    'dshcfg.conflict': '配置已被其他窗口修改（期望修订 {expected}，当前 {actual}）。请重新读取后再改。',
    'dshcfg.saveFailed': '保存失败。',
    'dshcfg.live': '可热更新',
    'dshcfg.readonlyTag': '只读摘要',
    'dshcfg.liveHint': '该条目有可热更新字段，请在上方表单编辑。',
    'dshcfg.secretSet': '已配置',
    'dshcfg.secretUnset': '未配置',
    'dshcfg.secretNote': '密钥不入浏览器，此处只读状态；请在官方设置或凭据界面修改。',
    'dshcfg.emptyCategory': '这个分类下没有可热更新的配置。',
    'dshcfg.catCount': '本类 {n} 个插件 · 共 {total} 个条目',
    'dshcfg.readonlyTitle': '全部 {n} 个配置条目 · 脱敏摘要',
    'dshcfg.noEntries': '当前 profile 没有可查看的配置条目。',
    'v4.settings.title': '设置',
    'v4.settings.sub': '偏好 · 只影响全景的显示；DSH 配置可在此直接查看与热更新',
    'v4.settings.subnav': '设置分类',
    'v4.settings.subtab.prefs': '偏好',
    'v4.settings.subtab.models': '模型与智能体',
    'v4.settings.subtab.tools': '工具与权限',
    'v4.settings.subtab.ui': '界面与交互',
    'v4.settings.subtab.ext': '扩展与其它',
    'v4.settings.subtab.readonly': '只读摘要',
    'v4.settings.foot': '偏好仅存本机 · DSH 配置写入由官方服务原子完成',
    'v4.foot.readonly': '会话快照只读 · 来自本机 DSH 实时数据',
    'v4.settings.sec10': '10 秒',
    'v4.settings.sec30': '30 秒',
    'v4.settings.sec60': '60 秒',
    'v4.settings.refresh': '刷新间隔',
    'v4.settings.refreshDesc': '快照轮询间隔；手动刷新随时可用',
    'v4.settings.defaultTab': '默认 tab',
    'v4.settings.defaultTabDesc': '没有上次记录时，打开全景先看哪一页',
    'v4.settings.density': '密度',
    'v4.settings.densityDesc': '舒适 = 更多留白；紧凑 = 更多行',
    'v4.settings.densityComfortable': '舒适',
    'v4.settings.densityCompact': '紧凑',
    'v4.foot.shortcut': 'tab 可用键盘 ← / → 切换'
  }
  var en = {
    'entry.label': 'Panorama',
    'view.overview': 'Overview',
    'view.process': 'Process',
    'view.tablist': 'Panorama views',
    'toolbar.model': 'Model · {model}',
    'toolbar.modelTitle': 'All sessions use {model}',
    'page.eyebrow': 'DSH · PANORAMA',
    'page.title': 'Panorama',
    'page.subtitle':
      'Who is running, who is waiting, where it is stuck — live sessions in this process only. Automations, MCP, plugins, skills and models live on the System & extensions page; no system resources or cost.',
    'header.autoRefresh': 'Auto refresh',
    'header.off': 'Off',
    'header.seconds': '{n}s',
    'header.refreshNow': 'Refresh now',
    'header.refreshing': 'Refreshing…',
    'header.updatedAt': 'Updated {time}',
    'header.justNow': 'Updated just now',
    'header.secondsAgo': 'Updated {n}s ago',
    'header.minutesAgo': 'Updated {n}m ago',
    'header.stale': 'Last refresh failed — showing the {time} snapshot',
    'header.staleUnknown': 'Last refresh failed — showing the last good snapshot',
    'summary.runningSessions': 'Active sessions',
    'summary.runningHint': '{running} running · {waiting} waiting',
    'summary.runningHintBackground': '{running} running · {waiting} waiting · {background} in background',
    'summary.subagents': 'Subagents',
    'summary.subagentsActive': '{n} active',
    'summary.subagentsIdle': 'No active subagents',
    'summary.subagentsTotal': '{total} total, {n} active',
    'summary.jobs': 'Background jobs',
    'summary.jobsHint': '{running} running · {stopping} stopping',
    'summary.jobsNone': 'No background jobs right now',
    'summary.pending': 'Waiting on you',
    'summary.pendingHint': '{approvals} approvals · {questions} questions',
    'summary.pendingNone': 'Nothing needs your attention',
    'summary.idleNote': '{n} idle sessions are not shown.',
    'kpi.active': 'Active sessions',
    'kpi.activeHint': 'Running {running} · waiting {waiting} · background {background}',
    'kpi.steps30': 'Steps · last 30 min',
    'kpi.stepsHint': 'Tools {tools} · errors {errors}',
    'kpi.stepsHintNoErr': 'Tools {tools} · no errors',
    'kpi.tokens30': 'Tokens · last 30 min',
    'kpi.tokensToday': "Today's tokens",
    'kpi.tokensHint': 'In {input} · out {output} · cache hit {pct}%',
    'kpi.tokensHintSteps': '{n} model steps',
    'kpi.tokensHintTotal': '{n} tokens in this window',
    'kpi.pending': 'Waiting on you',
    'kpi.pendingNone': 'Nothing needs your attention',
    'kpi.nowAria': 'Right now',
    'details.summary': 'Usage, fleet & recent activity ({n})',
    'details.hint': 'Open for token mix, time composition, agent fleet, context pressure and the last 80 events.',
    'kpi.pendingHint': 'Approvals {approvals} · questions {questions}',
    'kpi.pendingGo': 'Waiting on you: {n} — click to view',
    'kpi.contextTight': 'Context tight: {n}',
    'kpi.contextTightHint': 'Sessions at ≥85% context pressure — click to filter',
    'kpi.contextPeak': 'peak',
    'feed.filter.tight': 'Context tight',
    'toolbar.models': 'Models · {n}',
    'toolbar.modelsTitle': '{n} models in use; each session card shows its own model',
    'session.modelLabel': 'Model {model}',
    'coverage.title': 'Coverage boundary',
    'coverage.sub': 'read-only domains in the snapshot',
    'coverage.unavailable': 'not available (available:false)',
    'coverage.autoValue': 'active {active} / total {total} · paused {paused}',
    'coverage.pluginsValue': 'enabled {enabled} / total {total} · failed {failed}',
    'coverage.mcpValue': 'connected {connected} / total {total} · tools {tools}',
    'coverage.automation': 'Automations',
    'coverage.plugins': 'Plugin health',
    'coverage.mcp': 'MCP connections',
    'coverage.hint': 'These three domains are read-only snapshot domains; a missing service is available:false (not zero).',
    'activity.title': 'Activity pulse',
    'activity.subtitle': 'Last 30 minutes · per minute',
    'activity.legend.model': 'Model steps',
    'activity.legend.tools': 'Tool calls',
    'activity.legend.errors': 'Errors',
    'activity.empty': 'No new steps in the last 30 minutes',
    'activity.aria': 'Activity in the last 30 minutes: {steps} steps, {tools} tool calls, {errors} errors',
    'activity.ariaPeak': 'Activity in the last 30 minutes: {steps} steps, {tools} tool calls, {errors} errors; peak at {time}',
    'activity.tooltipTime': '{from} – {to}',
    'activity.tooltipSteps': 'Model steps {n}',
    'activity.tooltipTools': 'Tool calls {n}',
    'activity.tooltipErrors': 'Errors {n}',
    'activity.tooltipTokens': 'Tokens {n}',
    'activity.now': 'Now',
    'activity.kbHint': 'Focus and use the left and right arrow keys to inspect each minute',
    'activity.minutesAgo': '{n}m ago',
    'activity.total': 'Total {steps} steps · {tools} tools · {errors} errors',
    'activity.calls': 'calls',
    'workspaces.count': '{n} sessions',
    'workspaces.waiting': '{n} waiting',
    'workspaces.unnamed': 'Other sessions',
    'workspaces.untitled': 'Untitled workspace',
    'feed.title': 'Happening now',
    'feed.filter.all': 'All',
    'feed.filter.running': 'Running',
    'feed.filter.background': 'Background',
    'feed.filter.waiting': 'Waiting',
    'feed.filter.idle': 'Idle',
    'feed.empty.title': 'No sessions are running right now',
    'feed.empty.body': 'Start a conversation or spawn a subagent and this page will show what it is doing, step by step.',
    'feed.emptyFilter': 'No sessions match this filter.',
    'feed.idleMore': '{n} idle sessions',
    'feed.idleHide': 'Hide idle sessions',
    'band.aria': 'View process for {title}: turn {turn}, {steps} steps, {tools} tools',
    'band.thinking': 'Think',
    'band.toolsN': '{tool} ×{n}',
    'band.thinkingN': 'Think ×{n}',
    'band.waitingN': 'Wait ×{n}',
    'band.tooltipAgg': 'Steps {from}–{to} · {label} · {time} total',
    'band.tooltipAggError': 'Steps {from}–{to} · {label} · {time} total · failed',
    'band.older': '{n} steps earlier',
    'band.olderTitle': '{n} earlier steps collapsed',
    'band.tooltipModel': 'Step {n} · model thinking · {time}',
    'band.tooltipTool': 'Step {n} · {tool} · {time}',
    'band.tooltipToolError': 'Step {n} · {tool} · {time} · failed',
    'band.tooltipStep': 'Step {n} · {tool} · {time} total',
    'band.tooltipStepError': 'Step {n} · {tool} · {time} total · failed',
    'band.running': 'In progress',
    'empty.title': 'No active sessions right now',
    'empty.body': 'Start a conversation or spawn a subagent and it will show up here, grouped by workspace.',
    'timeline.title': 'Recent activity',
    'timeline.subtitle': 'Latest progress across sessions',
    'timeline.empty': 'No activity yet. Start a conversation and the latest progress will appear here.',
    'timeline.more': 'Show more ({n} remaining)',
    'timeline.less': 'Show less',
    'timeline.open': 'Open session',
    'jobs.title': 'Background jobs',
    'jobs.unownedTitle': 'No owner session',
    'jobs.ownerTitle': 'Owner session: {title}',
    'jobs.running': 'Running',
    'jobs.stopping': 'Stopping',
    'jobs.completed': 'Completed',
    'jobs.killed': 'Killed',
    'jobs.failed': 'Failed',
    'jobs.since': 'Running {time}',
    'jobs.open': 'Open owner session',
    'stage.waitingApproval': 'Waiting for approval · {tool}',
    'stage.waitingQuestion': 'Waiting for your answer',
    'stage.waiting': 'Waiting on you',
    'stage.tool': 'Running a tool',
    'stage.model': 'Thinking and generating',
    'stage.thinking': 'Thinking',
    'stage.background': 'Working in the background',
    'stage.queued': 'Queued',
    'stage.idle': 'Idle',
    'status.running': 'Running',
    'status.waiting': 'Waiting',
    'status.background': 'In background',
    'status.idle': 'Idle',
    'session.noTitle': 'Untitled session',
    'session.idTitle': 'Session ID: {id}',
    'session.open': 'Open session: {title}',
    'session.openCta': 'Open session',
    'session.openHint': 'Open in conversation',
    'session.subagent': 'Subagent',
    'session.subagentShort': 'Subagent · {id}',
    'session.elapsed': '{time} elapsed',
    'session.elapsedTitle': 'Time spent in the current activity',
    'session.tokens': '{n} tokens',
    'session.tokensTitle': 'Total tokens: input {input} · output {output} · cache read {cacheRead} · cache write {cacheWrite}',
    'session.context': 'Context {pct}%',
    'session.contextTitle': 'Current context pressure: about {pressure} / {window} tokens',
    'session.progressTitle': 'Recent progress',
    'session.pendingTitle': 'Waiting on you',
    'session.jobsTitle': 'Background jobs',
    'session.lastActivity': 'Last activity {ago}',
    'session.noProgress': 'No progress to show yet',
    'session.queued': 'Queued message: {text}',
    'session.startedAt': 'Started {time}',
    'session.turnMeta': 'This turn: {time} · {steps} steps · {tools} tools · {tokens} tokens',
    'session.steps': '{n} steps',
    'session.tools': '{n} tools',
    'session.subagentsCount': '{total} subagents · {active} active',
    'session.viewProcess': 'View process',
    'session.openProcess': 'View process for {title}',
    'session.stageElapsed': 'running {time}',
    'session.toolErrors': '{n} tool errors',
    'session.jobRunning': '{n} background jobs running',
    'pending.approval': 'Approval needed · {tool}',
    'pending.approvalFallback': 'Tool call needs your approval',
    'pending.question': 'Answer needed · {title}',
    'pending.questionContinued': 'Work continued, still answerable · {title}',
    'pending.questionUntitled': 'A question for you',
    'pending.act': 'Open session to respond',
    'state.waitingSince': 'Waiting {time}',
    'state.goHandle': 'Handle now',
    'tokens.title': 'Token breakdown',
    'tokens.today': 'Today',
    'tokens.sessionTotal': 'Session total',
    'tokens.todayLabel': "Today's tokens",
    'tokens.totalLabel': 'Session total',
    'tokens.input': 'Input',
    'tokens.output': 'Output',
    'tokens.cacheRead': 'Cache read',
    'tokens.cacheWrite': 'Cache write',
    'tokens.empty': 'No token usage yet. Start a turn to see the breakdown.',
    'tokens.aria': '{label} tokens total {total}: uncached input {input}, output {output}, cache read {cacheRead}, cache write {cacheWrite}',
    'timeMix.title': 'Time breakdown',
    'timeMix.note': 'Model / tools / waiting / other share of step time',
    'timeMix.model': 'Model',
    'timeMix.tools': 'Tools',
    'timeMix.waiting': 'Waiting',
    'timeMix.other': 'Other',
    'timeMix.total': 'Total {time}',
    'timeMix.empty': 'No timing recorded yet',
    'timeMix.all': 'Total',
    'fleet.title': 'Agent fleet',
    'fleet.count': '{total} subagents · {active} active',
    'fleet.empty': 'No subagents are working. Spawned subagents will appear here.',
    'fleet.more': '{n} more not shown',
    'context.title': 'Context level',
    'context.tight': 'Context tight',
    'context.aria': 'Context about {pressure} / {window} tokens ({pct}%)',
    'context.subtitle': 'Highest usage first',
    'process.sessions': 'Sessions',
    'process.open': 'Open session',
    'process.turnN': 'Turn {n}',
    'process.turnDone': 'Done',
    'process.turnRunning': 'Running',
    'process.turnOpen': 'Open',
    'process.turnError': 'Has errors',
    'process.turnMeta': '{steps} steps · {tools} tools · {tokens} tokens',
    'process.rollup': '{n} earlier turns are hidden — expand',
    'process.olderOnly': '{n} earlier turns not shown (recent window only)',
    'process.stepN': 'Step {n}',
    'process.modelRole': 'Model',
    'process.modelName': 'Thinking & generating',
    'process.modelNameRunning': 'Thinking & generating…',
    'process.modelDone': 'Done',
    'process.noUsage': 'No model usage recorded for this step',
    'process.toolRole': 'Tool',
    'process.toolError': 'Failed',
    'process.toolRunning': 'Running · {time}',
    'process.toolDone': 'Done',
    'process.toolSummaryEmpty': 'No argument summary',
    'process.tokensIn': 'In {n}',
    'process.cacheReadPct': 'Cache read {n} ({pct}%)',
    'process.out': 'Out {n}',
    'process.cacheWrite': 'Cache write {n}',
    'process.ttft': 'First token {time}',
    'process.modelTime': 'Model {time}',
    'process.toolTime': 'Tools {time}',
    'process.waitingTime': 'Waiting {time}',
    'process.empty.title': 'No process to show for this session yet',
    'process.empty.body': 'Start a turn or wait for events — thinking → tools → results will appear here.',
    'process.empty.legacy': 'State comes from legacy data; only recent progress is available.',
    'process.truncated': 'Showing the last {n} steps (event window truncated)',
    'process.missing.title': 'This session is no longer listed',
    'process.missing.body': 'It may have been archived or removed.',
    'process.backOverview': 'Back to overview',
    'process.stats.title': 'This session',
    'process.stats.turns': 'Turns',
    'process.stats.steps': 'Steps',
    'process.stats.tools': 'Tool calls',
    'process.stats.failed': 'Failed',
    'process.stats.model': 'Model time',
    'process.stats.tool': 'Tool time',
    'process.recent': 'Recent events',
    'process.subagents': 'Subagents',
    'process.turnEnd': 'Turn ended · {time} · {tokens} tokens',
    'process.ongoing': 'Still running…',
    'process.turnUser': 'User',
    'process.stepDuration': 'Step duration',
    'process.callId': 'Call ID',
    'process.children': 'Nested calls · {n}',
    'process.childrenErr': '{n} failed',
    'process.childrenShort': 'Subcalls {n}',
    'process.startEnd': 'Start → end',
    'process.fullSummary': 'Argument summary',
    'process.modelLabel': 'Model',
    'process.inProgress': 'In progress',
    'process.turnFallbackUser': '(no user preview)',
    'process.moreSteps': 'Showing the last {n} steps (this turn has {total})',
    'process.showEarlier': 'Show earlier steps (+{n}, from S{from})',
    'process.showEarlierAria': 'Show earlier steps: currently S{from} to S{to}',
    'process.collapseEarlier': 'Collapse earlier steps, show only the last {n}',
    'process.noSessions.title': 'No sessions yet',
    'process.noSessions.body': 'Start a conversation and the process view will show the timeline of each turn and step.',
    'process.stepWindowHint': 'Shows the latest {n} steps by default',
    'process.reasoningEffort': 'Reasoning effort: {level}',
    'process.streamSpan': 'Stream span',
    'tokens.totalValue': 'Total',
    'session.processing': 'Building process data…',
    'session.jobsCount': '{n} background jobs',
    'state.refreshed': 'Refreshed · {time}',
    'process.stepWait': 'Wait {time}',
    'kind.user': 'User message',
    'kind.assistant': 'Assistant reply',
    'kind.tool-call': 'Tool call',
    'kind.tool-error': 'Tool error',
    'kind.approval': 'Approval requested',
    'kind.title': 'Title updated',
    'kind.job': 'Job started',
    'kind.job-end': 'Job finished',
    'kind.turn': 'Turn',
    'kind.event': 'Activity',
    'duration.hm': '{h}h {m}m',
    'duration.ms': '{m}m {s}s',
    'duration.hs': '{h}h {s}s',
    'duration.h': '{h}h',
    'duration.m': '{m}m',
    'duration.s': '{s}s',
    'time.justNow': 'just now',
    'time.secondsAgo': '{n}s ago',
    'time.minutesAgo': '{n}m ago',
    'time.hoursAgo': '{n}h ago',
    'time.daysAgo': '{n}d ago',
    'error.title': 'Could not read activity',
    'error.http': 'Request failed (HTTP {status})',
    'error.invalid': 'DSH returned an unexpected response.',
    'error.network': 'Could not reach local DSH. Check that DSH is still running.',
    'error.unknown': 'Something went wrong while reading activity.',
    'error.retry': 'Try again',
    loading: 'Reading live DSH state…',
    'state.loading': 'Reading live DSH state…',
    'state.stale': 'Last refresh failed — showing the {time} snapshot',
    'state.staleUnknown': 'Last refresh failed — showing the last good snapshot',
    'state.retry': 'Retry',
    'state.activeSummary': '{n} active',
    'state.subagentSummary': '{n} subagents',
    'state.pendingSummary': '{n} pending',
    'footer.auto': 'Read-only data, served live by local DSH and refreshed every {seconds}s.',
    'footer.manual': 'Read-only data, served live by local DSH. Auto refresh is off.',
    'footer.interval': 'Current setting: {label}',
    'footer.staleHint': 'Below is the last successfully loaded snapshot; use Refresh now to try again.',
    // ── Phase 2 · L1 first screen (now strip / needs you / today / beyond / folds) ──
    'now.running': 'Running',
    'now.runningHint': 'subagents {subagents} · background jobs {jobs}',
    'now.doneToday': 'Done today',
    'now.doneHint': 'Last 30 min: steps {steps} · tools {tools}',
    'now.turnsUnit': 'turns',
    'now.sessionsUnit': 'sessions',
    'now.itemsUnit': 'items',
    'now.error': 'Errors',
    'now.errorUnit': 'tool failures',
    'now.errorHint': '{n} tool failures in the last 30 min',
    'now.errorNone': 'No tool failures in the last 30 min',
    'now.errorTight': '{n} sessions with tight context',
    'needs.title': 'Needs you now',
    'needs.sub': '{n} items · everything else is running on its own',
    'needs.approval': 'Waiting for approval: {tool}',
    'needs.approvalReason': 'Waiting for approval: {tool} · {reason}',
    'needs.question': 'Asking you: {title}',
    'needs.waited': 'waiting {time}',
    'needs.more': 'View all {n}',
    'needs.all': 'All pending',
    'needs.aria': 'Items that need you now',
    'today.title': 'Today',
    'today.sub': 'Rolling 24h',
    'today.sessions': 'Sessions / turns',
    'today.steps': 'Steps / tools',
    'today.errors': 'Failures',
    'today.tokens': 'Tokens (in / out)',
    'today.mix': 'Time share (model / tools)',
    'today.mixNote': 'Time from the retained process window',
    'today.unavailable': 'This snapshot has no per-day counts',
    'outside.title': 'Beyond the main line',
    'outside.jobs': 'Background jobs',
    'outside.jobsValue': '{running} running · {total} total',
    'outside.auto': 'Scheduled tasks',
    'outside.autoValue': '{active} active · next {time}',
    'outside.autoNone': 'No active scheduled tasks',
    'outside.subs': 'Subagents',
    'outside.subsValue': '{active} active / {total}',
    'fold.all': 'All sessions ({n})',
    'fold.jobs': 'Background jobs ({n})',
    'fold.schedule': 'Schedules · goals ({n})',
    'fold.system': 'System & extensions',
    'fold.usage': 'Usage details',
    'fold.hint': 'Collapsed by default; open on demand.',
    'fold.sessions.all': 'All sessions (incl. idle and subagents)',
    'fold.sessions.idle': 'Idle sessions',
    'fold.sessions.subs': 'Subagents',
    'fold.sessions.empty': 'No sessions.',
    'fold.auto.empty': 'No scheduled tasks (or the schedule service is unavailable).',
    'fold.auto.unavailable': 'This snapshot has no schedule data.',
    'fold.auto.active': 'active',
    'fold.auto.paused': 'paused',
    'fold.auto.ended': 'ended',
    'fold.system.note': 'Plugins, MCP and schedule are read-only host domains; unavailable services are labelled honestly.',
    'feed.titleSessions': 'Sessions',
    'feed.total': '{n} total',
    'feed.sortHint': 'Order: needs you → running → background → idle',
    'feed.emptyAll': 'No sessions yet',
    'l2.back': '← Panorama',
    'l2.aria': 'Session workspace',
    'now.l2Wait': 'Right now',
    'now.awaitApproval': 'Waiting for approval ×{n}',
    'now.awaitQuestion': 'Waiting for answer ×{n}',
    'now.l2Turn': 'Turns / steps',
    'now.stepsUnit': 'steps',
    'now.l2Context': 'Context',
    'now.l2Usage': 'This turn tokens',
    // ── v3.2.0 Phase 3: system page, L2 inspectors, session-panel slim ──
    'system.back': '← Panorama',
    'system.aria': 'System & extensions',
    'system.title': 'System & extensions',
    'system.sub': 'Plugins, MCP, skills, models and slot seats — read-only; unavailable services are labelled honestly.',
    'system.open': 'Open system & extensions →',
    'system.unavailable': 'Service unavailable',
    'system.empty': 'No data',
    'system.plugins.title': 'Plugins',
    'system.plugins.meta': '{n} total · {on} enabled · {bad} failed',
    'system.plugins.failed': 'Failed entries',
    'system.mcp.title': 'MCP',
    'system.mcp.meta': '{n} total · {on} connected · {tools} tools',
    'system.skills.title': 'Skills',
    'system.skills.meta': '{n} total · {providers} sources',
    'system.models.title': 'Models',
    'system.models.meta': '{providers} providers · {n} models',
    'system.automation.title': 'Schedules & goals',
    'system.automation.meta': '{n} schedules · {on} active · {goals} goals',
    'system.slots.title': 'Slot seats',
    'system.slots.meta': '{n} slot nodes',
    'system.slots.note': 'Seats registered by this plugin: sidebar.panellist · main · conversation.session.panel.section · settings.section · settings.section.icon',
    'system.slots.empty': 'Slot registry unavailable',
    'system.counts': 'domains',
    // v3.4 P2 governance domains
    'system.permissions.title': 'Permission presets',
    'system.permissions.meta': '{n} presets · default {def}',
    'system.permissions.note': 'Read-only catalog; switch presets via the official /permission command or Settings.',
    'system.team.title': 'Team task board',
    'system.team.meta': '{sessions} sessions enabled · {n} tasks · pending {pending} / in progress {prog} / done {done}',
    'system.team.note': 'From the agentTeam projection; labelled when no projection exists.',
    'system.workflows.title': 'Workflows',
    'system.workflows.meta': '{n} runs · {active} active',
    'system.workflows.note': 'From the tool-workflow/* event window (no independent list service).',
    'system.terminals.title': 'Terminals',
    'system.terminals.meta': '{backends} backends · {n} sessions · {live} live',
    'system.terminals.note': 'From the terminals service (experimental terminal bundle); empty when not enabled.',
    'system.telemetry.title': 'Telemetry',
    'system.telemetry.meta': 'Sharing mode: {mode}',
    'system.telemetry.note': 'Reads only the sharing mode; no endpoints or records.',
    'system.telemetry.mode.feedback-only': 'feedback only',
    'system.telemetry.mode.disabled': 'disabled',
    'system.credentials.title': 'Credential status',
    'system.credentials.meta': '{n} records · {scopes} scopes',
    'system.credentials.note': 'Key names and configured status only; values are never read or shown.',
    'system.credentials.configured': 'configured',
    'system.credentials.unconfigured': 'not configured',
    'system.credentials.unknown': 'unknown',
    'system.credentials.scope': 'scope',
    'system.credentials.empty': 'No credential records (or the service is not mounted).',
    'system.governance.title': 'Governance',
    'system.governance.plan.on': 'Plan mode · on',
    'system.governance.plan.off': 'Plan mode · off',
    'system.governance.perm': 'Permission {preset} · {sandbox} / {approval}',
    'system.governance.team': 'Team {pending} pending / {prog} in progress / {done} done',
    'system.governance.workflow': '{n} runs · {active} active',
    'system.governance.attach': '{n} attachments',
    'l2.governance.title': 'Governance & collaboration',
    'l2.governance.plan': 'Plan mode',
    'l2.governance.on': 'on',
    'l2.governance.off': 'off',
    'l2.governance.permission': 'Permission preset',
    'l2.governance.sandbox': 'Sandbox',
    'l2.governance.approval': 'Approval',
    'l2.governance.team': 'Team tasks',
    'l2.governance.tasks': '{pending} pending · {prog} in progress · {done} done',
    'l2.governance.workflows': 'Workflows',
    'l2.governance.attachments': 'Attachments',
    'l2.governance.taskOwner': 'Owner',
    'l2.governance.taskBlocked': 'Blocked by',
    'l2.governance.missing': 'Not mounted / no projection',
    'goal.title': 'Goal',
    'goal.phase.active': 'active',
    'goal.phase.paused': 'paused',
    'goal.phase.blocked': 'blocked',
    'goal.phase.complete': 'complete',
    'goal.rounds': 'round {n} / {max}',
    'goal.none': 'No goal',
    'goal.blocked': 'Blocked reason',
    'goal.roundsUnit': 'rounds',
    'todo.title': 'Todo',
    'todo.progress': '{done}/{total} done',
    'todo.status.completed': 'done',
    'todo.status.in_progress': 'in progress',
    'todo.status.pending': 'pending',
    'todo.empty': 'No todos',
    'boundaries.title': 'Boundaries & compaction',
    'boundaries.compactions': 'Compactions',
    'boundaries.failedSteps': 'Failed steps',
    'boundaries.events': 'Events read',
    'boundaries.eventsValue': '{n} events{cut}',
    'boundaries.cut': ' (truncated; window starts at {n})',
    'boundaries.worktrees': 'Worktrees',
    'boundaries.worktreesNone': 'No worktrees',
    'boundaries.worktreesUnavailable': 'No worktree projection',
    'deliverables.title': 'Deliverables',
    'deliverables.presented': 'Presented files',
    'deliverables.changes': 'Workspace changes',
    'deliverables.none': 'No deliverables or changes in this window',
    'deliverables.filesCount': '{n} files',
    'deliverables.changeValue': 'turn {turn} · {n} files · +{a} / −{d}',
    'settings.nav': 'Panorama',
    'settings.title': 'Panorama · display & refresh',
    'settings.sub': 'These are display preferences in this browser; nothing is written to sessions or uploaded.',
    'settings.refresh': 'Auto-refresh interval',
    'settings.refreshHint': 'How often the overview and the L2 workspace fetch a new snapshot (also selectable in the header).',
    'settings.metricsTitle': 'Metric definitions',
    'settings.metricsBody':
      'Tokens are the sum of session-log usage, not billing. Durations are mutually exclusive model / tool / waiting / other sums; the global 30-minute duration is a wall-clock union, never double-counting overlapping sessions.',
    'settings.scopeTitle': 'Coverage',
    'settings.scopeBody':
      'Live sessions loaded in this DSH process only (including subagents); history / archived sessions are absent. No system resources, cost or provider health.',
    'settings.readonlyNote':
      'This page only changes the local refresh interval: it never writes sessions or stops jobs. For DSH config use the Panorama Settings tab → DSH config card (official settings service).',
    'settings.refreshSaved': 'Saved refresh interval: {label}',
    'settings.off': 'Off',
    'settings.sec': '{n}s',
    'subagents.title': 'Subagents',
    'subagents.active': '{active} active / {n} total',
    'slim.title': 'Panorama',
    'slim.loading': 'Reading snapshot…',
    'slim.error': 'Snapshot unavailable',
    'slim.missing': 'This session is not in the current snapshot',
    'slim.context': 'Context',
    'slim.todos': 'Todos',
    'slim.subagents': 'Subagents',
    'slim.goal': 'Goal',
    'slim.open': 'Open in Panorama',
    'slim.note': 'Read-only summary · click to open the full workspace',
    'slim.emptyContext': 'No context data',
    'slim.phase': 'Goal phase',
    'slim.todoCount': '{done}/{total}',
    'slim.none': '—',
    'fold.goals': 'Goals ({n})',
    'fold.goals.empty': 'No goals.',
    'fold.goals.open': 'Session',
    'fold.schedule.goals': 'Goals',
    'v4.tagline': 'Who is running · who is waiting · where it stalls',
    'v4.tab.now': 'Now',
    'v4.tab.sessions': 'Sessions',
    'v4.tab.system': 'System',
    'v4.tab.settings': 'Settings',
    'v4.meta.now': 'Auto refresh every {seconds}s',
    'v4.meta.manual': 'Manual refresh',
    'v4.meta.sessions': 'How one session got here · read-only',
    'v4.meta.system': 'What DSH has installed and enabled · read-only',
    'v4.meta.settings': 'Preferences · Panorama only',
    'v4.sessions.search': 'Search sessions…',
    'v4.sessions.searchAria': 'Search sessions',
    'v4.sessions.railAria': 'Session list',
    'v4.sessions.empty': 'No matching session',
    'v4.sessions.earlier': 'Load earlier ({n} more)',
    'v4.sessions.earlierAria': 'Load earlier turns, {n} more',
    'v4.sessions.end': 'Reached the earliest turn',
    'v4.sessions.emptyCard': 'This session has no data for this yet',
    'v4.sessions.readonly': 'Read-only',
    'v4.sessions.idleLine': 'Idle · last turn finished',
    'v4.sessions.todosN': 'Todos {n}',
    'v4.sessions.subagentsN': 'Subagents {n}',
    'v4.sessions.turnsCount': '{n} turns',
    'v4.sessions.turnsShown': 'Showing latest {shown} / {total} turns',
    'v4.sessions.stepsTotal': '{n} steps',
    'v4.sessions.eventsRead': '{n} events read',
    'v4.sessions.windowFrom': 'window from {n}',
    'v4.sessions.backNow': 'Back to Now',
    'v4.sessions.quote': 'Turn input',
    'v4.system.head': '4 groups · read-only · click a row to expand',
    'v4.system.group.ext': 'Extensions',
    'v4.system.group.automation': 'Automation',
    'v4.system.group.governance': 'Governance',
    'v4.system.group.runtime': 'Runtime',
    'v4.system.unavailable': 'unavailable',
    'v4.system.ext.plugins': 'Plugins {total} ({on} enabled · {bad} failed)',
    'v4.system.ext.mcp': 'MCP {on}/{total} connected',
    'v4.system.ext.skills': 'Skills {n}',
    'v4.system.ext.models': 'Models {n}',
    'v4.system.auto.schedule': 'Schedules {total} ({active} active · {paused} paused)',
    'v4.system.auto.workflows': 'Workflows {total} ({active} running)',
    'v4.system.gov.permissions': 'Permission preset {preset}',
    'v4.system.gov.plan': 'Plan mode on in {n}',
    'v4.system.gov.team': 'Team tasks {n}',
    'v4.system.gov.cred': 'Credentials {n}',
    'v4.system.runtime.terminals': 'Terminals running {live}',
    'v4.system.runtime.telemetry': 'Telemetry {mode}',
    'v4.system.runtime.slots': 'Slots {n}',
    'dshcfg.title': 'DSH config',
    'dshcfg.sub': 'Active plugins in this profile · only fields declared live are editable',
    'dshcfg.loading': 'Reading DSH configuration…',
    'dshcfg.loadFailed': 'Could not read DSH configuration: {message}',
    'dshcfg.unavailable': 'This profile exposes no configuration service ({reason}). Snapshot and other views still work.',
    'dshcfg.reload': 'Reload',
    'dshcfg.count': '{n} editable plugin(s) · {total} entries',
    'dshcfg.profile': 'profile {name}',
    'dshcfg.intro':
      "Only schema-declared volatile (live) fields are listed. Saving is an atomic write to this profile patch by DSH's own settings service, with automatic rollback on failure.",
    'dshcfg.readonly': 'The DSH settings service is not writable; everything below is read-only.',
    'dshcfg.readonlyHint': 'Other entries show a redacted config summary only — no editing. Secret fields never leave the Host.',
    'dshcfg.noEditable': 'This profile has no live-editable fields.',
    'dshcfg.noFields': 'This namespace has no editable fields.',
    'dshcfg.revision': 'rev {n}',
    'dshcfg.required': 'required',
    'dshcfg.overridden': 'customized',
    'dshcfg.default': 'default',
    'dshcfg.invalid': 'Invalid value: check the type and range.',
    'dshcfg.complex': 'Complex value (object/array); shown read-only here.',
    'dshcfg.save': 'Save to DSH',
    'dshcfg.saving': 'Saving…',
    'dshcfg.discard': 'Discard',
    'dshcfg.saved': 'Saved — DSH applied it live.',
    'dshcfg.conflict': 'Configuration changed elsewhere (expected rev {expected}, now {actual}). Reload before editing.',
    'dshcfg.saveFailed': 'Save failed.',
    'dshcfg.live': 'live-editable',
    'dshcfg.readonlyTag': 'read-only summary',
    'dshcfg.liveHint': 'This entry has live-editable fields; use the form above.',
    'dshcfg.secretSet': 'configured',
    'dshcfg.secretUnset': 'not set',
    'dshcfg.secretNote': 'Secrets never reach the browser; only their status is shown here. Edit them in the official settings or credentials UI.',
    'dshcfg.emptyCategory': 'No live-editable configuration in this category.',
    'dshcfg.catCount': '{n} plugin(s) in this category · {total} entries total',
    'dshcfg.readonlyTitle': 'All {n} configuration entries · redacted digest',
    'dshcfg.noEntries': 'This profile has no configuration entries to show.',
    'v4.settings.title': 'Settings',
    'v4.settings.sub': 'Preferences · display only; DSH config is viewable and live-editable here',
    'v4.settings.subnav': 'Settings categories',
    'v4.settings.subtab.prefs': 'Preferences',
    'v4.settings.subtab.models': 'Models & agents',
    'v4.settings.subtab.tools': 'Tools & permissions',
    'v4.settings.subtab.ui': 'Interface & interaction',
    'v4.settings.subtab.ext': 'Extensions & other',
    'v4.settings.subtab.readonly': 'Read-only digest',
    'v4.settings.foot': 'Preferences stay local · DSH config writes go through the official service',
    'v4.foot.readonly': 'Session snapshot is read-only · live data from local DSH',
    'v4.settings.sec10': '10s',
    'v4.settings.sec30': '30s',
    'v4.settings.sec60': '60s',
    'v4.settings.refresh': 'Refresh interval',
    'v4.settings.refreshDesc': 'Snapshot polling interval; manual refresh stays available',
    'v4.settings.defaultTab': 'Default tab',
    'v4.settings.defaultTabDesc': 'Where to open when there is no remembered tab',
    'v4.settings.density': 'Density',
    'v4.settings.densityDesc': 'Comfortable = more air; Compact = more rows',
    'v4.settings.densityComfortable': 'Comfortable',
    'v4.settings.densityCompact': 'Compact',
    'v4.foot.shortcut': 'Switch tabs with ← / →'
  }

  var CSS_TEXT = `
.dshpano-root {
  /* Every colour below is a host theme token (--dsw-alias-*), or a color-mix
     derived from one. Light/dark switching and user theme overrides come from
     the host theme service; this plugin keeps no palette and no theme state. */
  --pano-bg: var(--dsw-alias-bg-base);
  --pano-surface: var(--dsw-alias-bg-layer-1);
  --pano-well: var(--dsw-alias-bg-module-platform);
  --pano-line: var(--dsw-alias-border-l2);
  --pano-line-strong: var(--dsw-alias-border-l3);
  --pano-text: var(--dsw-alias-label-primary);
  --pano-text-2: var(--dsw-alias-label-secondary);
  --pano-text-3: var(--dsw-alias-label-tertiary);
  --pano-accent: var(--dsw-alias-state-business-primary);
  --pano-model: var(--dsw-alias-chart-messages);
  --pano-tools: var(--dsw-alias-chart-tools);
  --pano-other: var(--dsw-alias-chart-system);
  --pano-ok: var(--dsw-alias-state-success-primary);
  --pano-warn: var(--dsw-alias-state-warn-primary);
  --pano-err: var(--dsw-alias-state-error-primary);
  --pano-idle: var(--dsw-alias-state-idle-primary);
  --pano-done: var(--dsw-alias-state-done-primary);
  --pano-mono: var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace);
  --pano-radius: 16px;
  --pano-accent-weak: color-mix(in srgb, var(--pano-accent) 11%, var(--pano-surface));
  --pano-accent-line: color-mix(in srgb, var(--pano-accent) 38%, var(--pano-line));
  --pano-warn-weak: color-mix(in srgb, var(--pano-warn) 14%, var(--pano-surface));
  --pano-err-weak: color-mix(in srgb, var(--pano-err) 12%, var(--pano-surface));
  --pano-hover: var(--dsw-alias-interactive-bg-hover);
  --pano-shadow: 0 1px 2px var(--dsw-alias-bg-mask-2);
  height: 100%;
  overflow-x: hidden;
  overflow-y: auto;
  box-sizing: border-box;
  background: var(--pano-bg);
  color: var(--pano-text);
  font-family: var(--dsw-font-family, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei UI', 'Microsoft YaHei', sans-serif);
  font-size: 13px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}
.dshpano-root *, .dshpano-root *::before, .dshpano-root *::after { box-sizing: border-box; }
.dshpano-root button, .dshpano-root select { font-family: inherit; }
.dshpano-root button { -webkit-tap-highlight-color: transparent; }
.dshpano-root :focus-visible { outline: 2px solid var(--pano-accent); outline-offset: 2px; }
.dshpano-num { font-variant-numeric: tabular-nums; }
.dshpano-sr { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.dshpano-mono { font-family: var(--pano-mono); font-size: 12px; }
.dshpano-shell {
  width: 100%;
  max-width: 1380px;
  margin: 0 auto;
  padding: 24px clamp(16px, 2.4vw, 32px) 40px;
}

/* ── Header ─────────────────────────────────────────────── */
.dshpano-header { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px 28px; margin-bottom: 14px; }
html[data-platform='darwin'] .dshpano-header { padding-top: var(--dsh-frame-top-clearance, 0px); }
.dshpano-heading { min-width: 0; flex: 1 1 360px; }
.dshpano-eyebrow { display: inline-flex; align-items: center; gap: 7px; margin: 0 0 3px; color: var(--pano-text-2); font-size: 12px; font-weight: 600; letter-spacing: .07em; }
.dshpano-live-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--pano-ok); box-shadow: 0 0 0 3px color-mix(in srgb, var(--pano-ok) 18%, transparent); flex: none; }
.dshpano-title { margin: 0 0 4px; font-size: 27px; line-height: 34px; font-weight: 650; letter-spacing: -.02em; color: var(--pano-text); }
.dshpano-subtitle { margin: 0; max-width: 720px; color: var(--pano-text-2); font-size: 13px; line-height: 20px; }
.dshpano-controls { display: flex; flex-direction: column; align-items: flex-end; gap: 5px; flex: 0 1 auto; min-width: 0; }
.dshpano-controls-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; }
.dshpano-select-wrap { display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 4px 0 10px; border: 1px solid var(--pano-line); border-radius: 9px; background: var(--pano-surface); color: var(--pano-text-2); font-size: 12px; white-space: nowrap; }
.dshpano-select { height: 26px; max-width: 112px; padding: 0 2px; border: 0; border-radius: 6px; background: transparent; color: var(--pano-text); font-size: 12px; cursor: pointer; }
.dshpano-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 32px; padding: 0 12px; border: 1px solid var(--pano-line); border-radius: 9px; background: var(--pano-surface); color: var(--pano-text); font-size: 12.5px; font-weight: 500; line-height: 1; white-space: nowrap; cursor: pointer; transition: background-color .12s ease, border-color .12s ease; }
.dshpano-btn:hover { background: var(--pano-hover); border-color: var(--pano-line-strong); }
.dshpano-btn:disabled { cursor: default; opacity: .65; }
.dshpano-btn-ghost { height: 28px; border-color: transparent; background: transparent; color: var(--pano-text-2); font-size: 12px; }
.dshpano-btn-ghost:hover { background: var(--pano-hover); border-color: transparent; color: var(--pano-text); }
.dshpano-updated { min-height: 17px; color: var(--pano-text-2); font-size: 12px; line-height: 17px; font-variant-numeric: tabular-nums; text-align: right; }
.dshpano-spin { animation: dshpano-spin .9s linear infinite; }
@keyframes dshpano-spin { to { transform: rotate(360deg); } }

/* ── Toolbar & tabs ─────────────────────────────────────── */
.dshpano-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 16px; margin: 4px 0 16px; padding-bottom: 12px; border-bottom: 1px solid var(--pano-line); }
.dshpano-tabs { display: inline-flex; align-items: center; gap: 3px; padding: 3px; border-radius: 10px; background: var(--pano-well); border: 1px solid var(--pano-line); }
.dshpano-tab { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 13px; border: 0; border-radius: 7px; background: transparent; color: var(--pano-text-2); font-size: 13px; font-weight: 600; cursor: pointer; white-space: nowrap; }
.dshpano-tab:hover { color: var(--pano-text); }
.dshpano-tab[aria-selected="true"] { background: var(--pano-surface); color: var(--pano-text); box-shadow: var(--pano-shadow); }
.dshpano-tab-count { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 18px; padding: 0 5px; border-radius: 999px; background: var(--pano-accent-weak); color: var(--pano-text); font-size: 12px; font-weight: 600; }
.dshpano-toolbar-summary { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; color: var(--pano-text-2); font-size: 12px; }
.dshpano-sum-item { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
.dshpano-sum-dot { width: 6px; height: 6px; border-radius: 50%; flex: none; }
.dshpano-sum-dot.is-accent { background: var(--pano-accent); }
.dshpano-sum-dot.is-tools { background: var(--pano-tools); }
.dshpano-sum-dot.is-warn { background: var(--pano-warn); }

/* stale banner */
.dshpano-stale { display: flex; align-items: flex-start; gap: 10px; margin: 0 0 14px; padding: 10px 12px; border-radius: 12px; border: 1px solid color-mix(in srgb, var(--pano-warn) 40%, var(--pano-line)); background: var(--pano-warn-weak); color: var(--pano-text); font-size: 12.5px; }
.dshpano-stale-glyph { flex: none; margin-top: 2px; color: var(--pano-warn); }
.dshpano-stale-text { flex: 1 1 auto; min-width: 0; }
.dshpano-stale-text small { display: block; color: var(--pano-text-2); font-size: 12px; margin-top: 1px; }

/* ── KPI ─────────────────────────────────────────────── */
.dshpano-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-bottom: 14px; }
.dshpano-kpi { position: relative; min-width: 0; min-height: 116px; padding: 12px 16px 12px; border-radius: 14px; background: var(--pano-surface); border: 1px solid var(--pano-line); display: flex; flex-direction: column; gap: 2px; overflow: hidden; }
.dshpano-kpi.is-pending-hot { background: var(--pano-warn-weak); border-color: color-mix(in srgb, var(--pano-warn) 42%, var(--pano-line)); }
.dshpano-kpi-label { display: flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 500; color: var(--pano-text-2); line-height: 18px; }
.dshpano-kpi-icon { display: inline-flex; opacity: .82; }
.dshpano-kpi-value-row { display: flex; align-items: baseline; gap: 6px; }
.dshpano-kpi-value { font-size: 31px; line-height: 38px; font-weight: 650; letter-spacing: -.02em; color: var(--pano-text); font-variant-numeric: tabular-nums; }
.dshpano-kpi-unit { font-size: 12px; color: var(--pano-text-2); }
.dshpano-kpi-hint { font-size: 12px; color: var(--pano-text-2); line-height: 18px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-height: 18px; }
.dshpano-kpi-viz { margin-top: auto; padding-top: 7px; height: 32px; display: flex; align-items: flex-end; }
.dshpano-kpi-split { display: flex; width: 100%; height: 7px; gap: 2px; border-radius: 4px; overflow: hidden; background: color-mix(in srgb, var(--pano-line) 70%, transparent); }
.dshpano-kpi-split-seg { height: 100%; border-radius: 2px; min-width: 2px; }
.dshpano-kpi-split-seg.is-accent { background: var(--pano-accent); }
.dshpano-kpi-split-seg.is-warn { background: var(--pano-warn); }
.dshpano-kpi-split-seg.is-ok { background: var(--pano-ok); }
.dshpano-kpi-split-seg.is-warn-soft { background: color-mix(in srgb, var(--pano-warn) 55%, transparent); }
.dshpano-spark { display: block; width: 100%; height: 26px; overflow: visible; }
.dshpano-spark-bar { fill: var(--pano-model); opacity: .8; }
.dshpano-spark-bar.is-latest { opacity: 1; }
.dshpano-spark-bar.is-tokens { fill: var(--pano-tools); }
.dshpano-kpi-pulse-dot { display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: var(--pano-warn); animation: dshpano-pulse 2s ease-in-out infinite; flex: none; }

/* ── Panels / cards ───────────────────────────────────── */
.dshpano-card { background: var(--pano-surface); border: 1px solid var(--pano-line); border-radius: var(--pano-radius); padding: 15px 17px; min-width: 0; }
.dshpano-card-tight { padding: 12px 14px; }
.dshpano-card-head { display: flex; align-items: center; justify-content: space-between; gap: 8px 12px; margin-bottom: 10px; flex-wrap: wrap; }
.dshpano-card-head-main { display: flex; align-items: center; gap: 8px; min-width: 0; flex-wrap: wrap; }
.dshpano-card-glyph { display: inline-flex; color: var(--pano-text-2); }
.dshpano-card-title { font-size: 14px; font-weight: 600; line-height: 20px; letter-spacing: -.01em; color: var(--pano-text); margin: 0; }
.dshpano-card-sub { font-size: 12px; color: var(--pano-text-2); line-height: 18px; }
.dshpano-card-mini-title { font-size: 13.5px; font-weight: 600; line-height: 20px; margin: 0; color: var(--pano-text); }
.dshpano-divider { border: 0; border-top: 1px solid color-mix(in srgb, var(--pano-line) 70%, transparent); margin: 13px 0 11px; }

/* ── Activity pulse ───────────────────────────────────── */
.dshpano-pulse-card { margin-bottom: 16px; padding: 14px 18px 12px; }
.dshpano-pulse-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px 20px; flex-wrap: wrap; margin-bottom: 6px; }
.dshpano-pulse-title-wrap { min-width: 0; }
.dshpano-pulse-title-line { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.dshpano-pulse-title { font-size: 14px; font-weight: 600; letter-spacing: -.01em; margin: 0; }
.dshpano-pulse-sub { font-size: 12px; color: var(--pano-text-2); }
.dshpano-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 5px 13px; font-size: 12px; color: var(--pano-text-2); }
.dshpano-legend-item { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
.dshpano-swatch { width: 8px; height: 8px; border-radius: 2px; flex: none; display: inline-block; }
.dshpano-swatch.is-model { background: var(--pano-model); }
.dshpano-swatch.is-tools { background: var(--pano-tools); }
.dshpano-swatch.is-err { border-radius: 50%; background: var(--pano-err); }
.dshpano-swatch.is-warn { background: var(--pano-warn); }
.dshpano-swatch.is-ok { background: var(--pano-ok); }
.dshpano-swatch.is-done { background: var(--pano-done); }
.dshpano-swatch.is-other { background: var(--pano-other); }
.dshpano-pulse-body { display: grid; grid-template-columns: 30px minmax(0, 1fr); column-gap: 6px; position: relative; }
.dshpano-pulse-yaxis { position: relative; height: 102px; }
.dshpano-pulse-ytick { position: absolute; right: 0; transform: translateY(50%); font-size: 12px; line-height: 16px; color: var(--pano-text-2); font-variant-numeric: tabular-nums; }
.dshpano-pulse-plot { position: relative; height: 102px; }
.dshpano-pulse-svg { display: block; width: 100%; height: 102px; overflow: visible; }
.dshpano-pgrid { stroke: var(--pano-line); stroke-width: 1; vector-effect: non-scaling-stroke; }
.dshpano-pbar-steps { fill: var(--pano-model); }
.dshpano-pbar-tools { fill: var(--pano-tools); }
.dshpano-pbar-err { fill: var(--pano-err); stroke: var(--pano-surface); stroke-width: 1.5; }
.dshpano-pbar-hover { fill: var(--pano-accent); opacity: .08; }
.dshpano-phit { fill: transparent; cursor: default; }
.dshpano-pulse-xaxis { position: relative; height: 20px; grid-column: 2; }
.dshpano-pulse-xtick { position: absolute; top: 3px; font-size: 12px; line-height: 16px; color: var(--pano-text-2); white-space: nowrap; font-variant-numeric: tabular-nums; }
.dshpano-pulse-empty { position: absolute; inset: 0; display: grid; place-items: center; font-size: 12px; color: var(--pano-text-2); pointer-events: none; }
.dshpano-pulse-tip { position: absolute; z-index: 20; top: -4px; transform: translate(-50%, -100%); background: var(--pano-surface); border: 1px solid var(--pano-line-strong); border-radius: 10px; padding: 8px 10px; box-shadow: var(--pano-shadow); font-size: 12px; line-height: 18px; white-space: nowrap; pointer-events: none; color: var(--pano-text); }
.dshpano-pulse-tip-row { display: flex; align-items: center; gap: 8px; }
.dshpano-pulse-tip-title { font-weight: 600; font-variant-numeric: tabular-nums; }
.dshpano-pulse-tip-meta { color: var(--pano-text-2); }

/* ── Overview grid ────────────────────────────────────── */
.dshpano-grid { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 16px; align-items: start; }
.dshpano-main { min-width: 0; }
.dshpano-side { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.dshpano-feed-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 14px; margin-bottom: 10px; }
.dshpano-feed-title-line { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.dshpano-feed-title { font-size: 15px; font-weight: 600; margin: 0; letter-spacing: -.01em; }
.dshpano-feed-sub { font-size: 12px; color: var(--pano-text-2); }
.dshpano-filters { display: flex; flex-wrap: wrap; gap: 6px; }
.dshpano-filter { display: inline-flex; align-items: center; gap: 5px; height: 28px; padding: 0 10px; border-radius: 999px; border: 1px solid var(--pano-line); background: var(--pano-surface); color: var(--pano-text-2); font-size: 12px; font-weight: 500; cursor: pointer; white-space: nowrap; }
.dshpano-filter:hover { color: var(--pano-text); border-color: var(--pano-line-strong); }
.dshpano-filter[aria-pressed="true"] { background: var(--pano-accent-weak); border-color: color-mix(in srgb, var(--pano-accent) 42%, var(--pano-line)); color: var(--pano-text); font-weight: 600; }
.dshpano-filter-num { font-variant-numeric: tabular-nums; font-weight: 600; }
.dshpano-ws { margin-bottom: 16px; }
.dshpano-ws-head { display: flex; align-items: center; gap: 7px; padding: 2px 2px 8px; flex-wrap: wrap; }
.dshpano-ws-icon { display: inline-flex; color: var(--pano-text-2); }
.dshpano-ws-title { font-size: 13px; font-weight: 600; color: var(--pano-text); margin: 0; white-space: nowrap; max-width: 280px; overflow: hidden; text-overflow: ellipsis; }
.dshpano-ws-path { font-size: 12px; color: var(--pano-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; flex: 1 1 120px; font-family: var(--pano-mono); }
.dshpano-ws-chips { display: inline-flex; align-items: center; gap: 5px; flex: none; }
.dshpano-chip { display: inline-flex; align-items: center; gap: 4px; height: 21px; padding: 0 7px; border-radius: 6px; background: var(--pano-well); color: var(--pano-text-2); font-size: 12px; font-weight: 500; white-space: nowrap; font-variant-numeric: tabular-nums; }
.dshpano-chip-warn { background: var(--pano-warn-weak); color: var(--pano-text); }
.dshpano-chip-soft { background: var(--pano-accent-weak); color: var(--pano-text); }
.dshpano-chip-err { background: var(--pano-err-weak); color: var(--pano-text); }
.dshpano-ws-body { display: flex; flex-direction: column; gap: 12px; }

/* ── Session card ─────────────────────────────────────── */
.dshpano-session { position: relative; background: var(--pano-surface); border: 1px solid var(--pano-line); border-radius: var(--pano-radius); padding: 13px 16px 11px 19px; min-width: 0; transition: border-color .12s ease; }
.dshpano-session::before { content: ''; position: absolute; left: -1px; top: 13px; bottom: 13px; width: 3px; border-radius: 0 3px 3px 0; background: var(--pano-idle); }
.dshpano-session[data-status="running"]::before { background: var(--pano-accent); }
.dshpano-session[data-status="waiting"]::before { background: var(--pano-warn); }
.dshpano-session[data-status="background"]::before { background: var(--pano-ok); }
.dshpano-session[data-status="waiting"] { border-color: color-mix(in srgb, var(--pano-warn) 45%, var(--pano-line)); background: color-mix(in srgb, var(--pano-warn) 4%, var(--pano-surface)); }
.dshpano-session:hover { border-color: var(--pano-line-strong); }
.dshpano-session[data-status="waiting"]:hover { border-color: color-mix(in srgb, var(--pano-warn) 60%, var(--pano-line)); }
.dshpano-session[data-idle="true"] { opacity: .92; }
.dshpano-session-top { display: flex; align-items: flex-start; gap: 9px; min-width: 0; }
.dshpano-status-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; margin-top: 7px; background: var(--pano-idle); }
.dshpano-status-dot[data-status="running"] { background: var(--pano-accent); animation: dshpano-pulse 1.8s ease-in-out infinite; }
.dshpano-status-dot[data-status="waiting"] { background: var(--pano-warn); animation: dshpano-pulse 1.8s ease-in-out infinite; }
.dshpano-status-dot[data-status="background"] { background: var(--pano-ok); }
.dshpano-status-dot.is-sm { width: 6px; height: 6px; margin-top: 0; }
.dshpano-session-main { flex: 1 1 auto; min-width: 0; }
.dshpano-session-title-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; min-width: 0; }
.dshpano-title-btn { display: block; min-width: 0; flex: 1 1 auto; text-align: left; border: 0; background: transparent; padding: 0; margin: 0; color: var(--pano-text); cursor: pointer; border-radius: 5px; }
.dshpano-session-title { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 14.5px; line-height: 21px; font-weight: 600; letter-spacing: -.01em; word-break: break-word; }
.dshpano-title-btn:hover .dshpano-session-title { text-decoration: underline; text-decoration-color: var(--pano-line-strong); text-underline-offset: 3px; }
.dshpano-session-actions { display: inline-flex; align-items: center; gap: 6px; flex: none; }
.dshpano-model-chip { display: inline-flex; align-items: center; height: 21px; max-width: 190px; padding: 0 7px; border-radius: 6px; background: var(--pano-well); color: var(--pano-text-2); font-family: var(--pano-mono); font-size: 12px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dshpano-open-btn { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 7px; border: 0; background: transparent; color: var(--pano-text-2); cursor: pointer; flex: none; }
.dshpano-open-btn:hover { background: var(--pano-hover); color: var(--pano-text); }
.dshpano-session-sub { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin-top: 1px; font-size: 12px; color: var(--pano-text-2); line-height: 19px; }
.dshpano-sub-status { display: inline-flex; align-items: center; gap: 5px; color: var(--pano-text); font-weight: 500; }
.dshpano-sub-sep { color: var(--pano-text-3); }
.dshpano-stage-row { display: flex; align-items: flex-start; gap: 6px; margin-top: 6px; font-size: 13px; line-height: 19px; color: var(--pano-text); min-width: 0; }
.dshpano-stage-icon { display: inline-flex; flex: none; margin-top: 2px; color: var(--pano-text-2); }
.dshpano-stage-text { font-weight: 500; white-space: nowrap; flex: none; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.dshpano-stage-detail { color: var(--pano-text-2); font-family: var(--pano-mono); font-size: 12px; line-height: 19px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; flex: 1 1 60px; }
.dshpano-stage-timer { color: var(--pano-text-2); font-size: 12px; font-variant-numeric: tabular-nums; white-space: nowrap; flex: none; }

/* ribbon */
.dshpano-ribbon { display: flex; align-items: stretch; gap: 2px; width: 100%; height: 27px; margin: 10px 0 0; padding: 0; border: 0; border-radius: 5px; background: transparent; cursor: pointer; overflow: hidden; }
.dshpano-ribbon:hover { box-shadow: 0 0 0 1px var(--pano-line-strong); }
.dshpano-ribbon:focus-visible { outline-offset: 3px; }
.dshpano-ribbon-seg { position: relative; display: flex; align-items: center; gap: 3px; min-width: 6px; height: 27px; padding: 0 5px; border: 0; border-radius: 4px; overflow: hidden; font-size: 12px; font-weight: 600; color: var(--pano-text); white-space: nowrap; text-align: left; flex-basis: 0; flex-shrink: 1; }
.dshpano-ribbon-seg.is-model { background: color-mix(in srgb, var(--pano-model) 22%, var(--pano-surface)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pano-model) 32%, transparent); }
.dshpano-ribbon-seg.is-tool { background: color-mix(in srgb, var(--pano-tools) 24%, var(--pano-surface)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pano-tools) 34%, transparent); }
.dshpano-ribbon-seg.is-wait { background: color-mix(in srgb, var(--pano-warn) 22%, var(--pano-surface)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pano-warn) 40%, transparent); }
.dshpano-ribbon-seg.is-error { background: color-mix(in srgb, var(--pano-err) 20%, var(--pano-surface)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pano-err) 48%, transparent); }
.dshpano-ribbon-seg.is-older { background: var(--pano-well); color: var(--pano-text-2); flex: 0 0 auto; padding: 0 6px; font-weight: 500; min-width: 0; }
.dshpano-ribbon-seg.is-running { box-shadow: inset 0 0 0 1.5px var(--pano-accent); background: color-mix(in srgb, var(--pano-accent) 13%, var(--pano-surface)); font-weight: 700; }
.dshpano-ribbon-seg.is-running::after { content: ''; position: absolute; inset: 0; border-radius: 3px; background: linear-gradient(100deg, transparent 20%, color-mix(in srgb, var(--pano-accent) 22%, transparent) 50%, transparent 80%); background-size: 220% 100%; animation: dshpano-sweep 2.1s linear infinite; pointer-events: none; }
.dshpano-ribbon-glyph { display: inline-flex; flex: none; opacity: .85; }
.dshpano-ribbon-label { white-space: nowrap; flex: none; }
.dshpano-ribbon-now { display: inline-block; width: 5px; height: 5px; border-radius: 50%; background: var(--pano-accent); flex: none; animation: dshpano-pulse 1.5s ease-in-out infinite; }
@keyframes dshpano-sweep { from { background-position: 120% 0; } to { background-position: -120% 0; } }
.dshpano-ribbon-meta { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 12px; margin-top: 6px; font-size: 12px; line-height: 18px; color: var(--pano-text-2); font-variant-numeric: tabular-nums; }
.dshpano-ribbon-meta-text { min-width: 0; }
.dshpano-linkbtn { display: inline-flex; align-items: center; gap: 3px; border: 0; background: transparent; padding: 2px 4px; margin: -2px -4px; border-radius: 6px; color: var(--pano-text-2); font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap; }
.dshpano-linkbtn:hover { color: var(--pano-text); background: var(--pano-hover); }

/* meta chips */
.dshpano-meta-row { display: flex; flex-wrap: wrap; align-items: center; gap: 5px 13px; margin-top: 8px; padding-top: 8px; border-top: 1px solid color-mix(in srgb, var(--pano-line) 62%, transparent); font-size: 12px; line-height: 18px; color: var(--pano-text-2); font-variant-numeric: tabular-nums; }
.dshpano-meta-item { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.dshpano-meta-icon { display: inline-flex; opacity: .8; }
.dshpano-ctx-mini { display: inline-flex; align-items: center; gap: 5px; }
.dshpano-ctx-track { display: inline-block; width: 42px; height: 5px; border-radius: 3px; background: color-mix(in srgb, var(--pano-line) 75%, transparent); overflow: hidden; }
.dshpano-ctx-fill { display: block; height: 100%; border-radius: 3px; background: var(--pano-accent); }
.dshpano-ctx-fill.is-warn { background: var(--pano-warn); }
.dshpano-ctx-fill.is-err { background: var(--pano-err); }
.dshpano-err-dot { display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: var(--pano-err); flex: none; }

/* pending block */
.dshpano-pending { margin-top: 10px; padding: 9px 11px 8px; border-radius: 12px; background: var(--pano-warn-weak); border: 1px solid color-mix(in srgb, var(--pano-warn) 42%, var(--pano-line)); }
.dshpano-pending-head { display: flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; color: var(--pano-text); margin-bottom: 4px; }
.dshpano-pending-head .dshpano-pending-glyph { color: var(--pano-warn); display: inline-flex; }
.dshpano-pending-head-right { margin-left: auto; font-weight: 500; color: var(--pano-text-2); font-size: 12px; font-variant-numeric: tabular-nums; }
.dshpano-pending-item { display: flex; align-items: center; gap: 7px; width: 100%; min-height: 32px; padding: 5px 7px; border: 0; border-radius: 8px; background: transparent; color: var(--pano-text); font-size: 12.5px; line-height: 18px; text-align: left; cursor: pointer; }
.dshpano-pending-item:hover { background: var(--pano-hover); }
.dshpano-pending-item-glyph { display: inline-flex; flex: none; color: var(--pano-text-2); }
.dshpano-pending-item-text { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpano-pending-item-go { display: inline-flex; align-items: center; gap: 3px; flex: none; font-size: 12px; color: var(--pano-text-2); font-weight: 600; }
.dshpano-pending-sub { display: flex; align-items: center; gap: 6px; padding: 4px 7px; font-size: 12px; color: var(--pano-text-2); }

/* legacy progress */
.dshpano-progress-row { display: flex; align-items: flex-start; gap: 6px; font-size: 12.5px; line-height: 19px; color: var(--pano-text); }
.dshpano-progress-glyph { display: inline-flex; margin-top: 3px; color: var(--pano-text-2); flex: none; }
.dshpano-progress-kind { color: var(--pano-text-2); }
.dshpano-progress-block { margin-top: 9px; display: flex; flex-direction: column; gap: 4px; }
.dshpano-progress-block-label { font-size: 12px; color: var(--pano-text-2); font-weight: 600; display: inline-flex; align-items: center; gap: 5px; margin-bottom: 2px; }

/* child strip inside card */
.dshpano-kids { margin-top: 9px; display: flex; flex-direction: column; gap: 3px; }
.dshpano-kid { display: flex; align-items: center; gap: 6px; padding: 4px 8px 4px 10px; border-left: 1.5px solid var(--pano-line); margin-left: 4px; border-radius: 0 7px 7px 0; min-width: 0; background: transparent; border-top: 0; border-right: 0; border-bottom: 0; width: calc(100% - 4px); text-align: left; color: var(--pano-text); font-size: 12.5px; line-height: 18px; cursor: pointer; }
.dshpano-kid:hover { background: var(--pano-hover); }
.dshpano-kid-title { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
.dshpano-kid-tool { flex: 0 1 auto; min-width: 0; max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--pano-text-2); font-family: var(--pano-mono); font-size: 12px; }
.dshpano-kid-time { flex: none; color: var(--pano-text-2); font-size: 12px; font-variant-numeric: tabular-nums; }

/* ── Token donut / time mix ───────────────────────────── */
.dshpano-token-wrap { display: flex; align-items: center; gap: 14px; }
.dshpano-donut { position: relative; width: 112px; height: 112px; flex: none; }
.dshpano-donut svg { display: block; width: 112px; height: 112px; }
.dshpano-donut-track { stroke: var(--pano-well); }
.dshpano-donut-seg.is-input { stroke: var(--pano-model); }
.dshpano-donut-seg.is-output { stroke: var(--pano-done); }
.dshpano-donut-seg.is-cacheRead { stroke: var(--pano-ok); }
.dshpano-donut-seg.is-cacheWrite { stroke: var(--pano-warn); }
.dshpano-donut-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; pointer-events: none; }
.dshpano-donut-total { font-size: 19px; line-height: 23px; font-weight: 650; letter-spacing: -.02em; color: var(--pano-text); font-variant-numeric: tabular-nums; }
.dshpano-donut-caption { font-size: 12px; line-height: 16px; color: var(--pano-text-2); }
.dshpano-token-legend { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 5px; }
.dshpano-token-row { display: flex; align-items: center; gap: 6px; font-size: 12px; line-height: 18px; white-space: nowrap; }
.dshpano-token-name { color: var(--pano-text-2); flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.dshpano-token-val { color: var(--pano-text); font-weight: 500; font-variant-numeric: tabular-nums; }
.dshpano-token-pct { color: var(--pano-text-2); width: 38px; text-align: right; font-variant-numeric: tabular-nums; }
.dshpano-token-empty { font-size: 12px; color: var(--pano-text-2); line-height: 18px; }
.dshpano-timemix-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 6px; }
.dshpano-timemix-title { font-size: 13px; font-weight: 600; }
.dshpano-timemix-total { font-size: 12px; color: var(--pano-text-2); font-variant-numeric: tabular-nums; }
.dshpano-timemix-bar { display: flex; gap: 2px; height: 8px; border-radius: 4px; overflow: hidden; background: var(--pano-well); }
.dshpano-timemix-seg { height: 100%; min-width: 3px; border-radius: 2px; }
.dshpano-timemix-seg.is-model { background: var(--pano-model); }
.dshpano-timemix-seg.is-tools { background: var(--pano-tools); }
.dshpano-timemix-seg.is-waiting { background: var(--pano-warn); }
.dshpano-timemix-seg.is-all { background: var(--pano-other); }
.dshpano-timemix-seg.is-other { background: var(--pano-other); }
.dshpano-swatch.is-other { background: var(--pano-other); }
.dshpano-timemix-legend { display: flex; flex-wrap: wrap; gap: 3px 12px; margin-top: 7px; font-size: 12px; line-height: 18px; color: var(--pano-text-2); }
.dshpano-timemix-item { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
.dshpano-timemix-val { color: var(--pano-text); font-variant-numeric: tabular-nums; }

/* ── Fleet tree ───────────────────────────────────────── */
.dshpano-fleet { display: flex; flex-direction: column; gap: 7px; }
.dshpano-fleet-tree { border-left: 1.5px solid var(--pano-line); margin-left: 11px; padding-left: 12px; display: flex; flex-direction: column; gap: 1px; }
.dshpano-fleet-root, .dshpano-fleet-child { display: flex; align-items: center; gap: 7px; width: 100%; min-width: 0; border: 0; background: transparent; color: var(--pano-text); text-align: left; cursor: pointer; border-radius: 8px; padding: 5px 6px; }
.dshpano-fleet-root { font-size: 13px; font-weight: 600; height: 34px; }
.dshpano-fleet-child { font-size: 12.5px; height: 30px; position: relative; }
.dshpano-fleet-root:hover, .dshpano-fleet-child:hover { background: var(--pano-hover); }
.dshpano-fleet-child::before { content: ''; position: absolute; left: -12px; top: 50%; width: 9px; border-top: 1.5px solid var(--pano-line); }
.dshpano-fleet-title { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpano-fleet-meta { flex: none; color: var(--pano-text-2); font-size: 12px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.dshpano-fleet-more { font-size: 12px; color: var(--pano-text-2); padding: 2px 6px; }
.dshpano-fleet-empty { font-size: 12px; color: var(--pano-text-2); line-height: 19px; display: flex; gap: 7px; align-items: flex-start; }
.dshpano-fleet-empty-glyph { flex: none; margin-top: 3px; }

/* ── Context ──────────────────────────────────────────── */
.dshpano-ctx-list { display: flex; flex-direction: column; gap: 9px; }
.dshpano-ctx-row { min-width: 0; }
.dshpano-ctx-top { display: flex; align-items: center; gap: 6px; font-size: 12.5px; line-height: 18px; margin-bottom: 3px; }
.dshpano-ctx-name { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpano-ctx-pct { flex: none; font-weight: 600; font-variant-numeric: tabular-nums; }
.dshpano-ctx-track-lg { display: block; height: 5px; border-radius: 3px; background: color-mix(in srgb, var(--pano-line) 75%, transparent); overflow: hidden; }
.dshpano-ctx-tight { display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: var(--pano-err); flex: none; }

/* ── Jobs ─────────────────────────────────────────────── */
.dshpano-jobs { display: flex; flex-direction: column; gap: 8px; }
.dshpano-job { display: flex; flex-direction: column; gap: 2px; padding: 7px 8px; margin: 0 -4px; border-radius: 9px; border: 0; background: transparent; text-align: left; color: var(--pano-text); cursor: pointer; }
.dshpano-job:hover { background: var(--pano-hover); }
.dshpano-job-top { display: flex; align-items: center; gap: 6px; font-size: 12.5px; line-height: 18px; }
.dshpano-job-glyph { display: inline-flex; flex: none; color: var(--pano-text-2); }
.dshpano-job-label { flex: 1 1 auto; min-width: 0; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpano-job-status { display: inline-flex; align-items: center; gap: 4px; flex: none; font-size: 12px; color: var(--pano-text-2); }
.dshpano-job-status-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--pano-idle); flex: none; }
.dshpano-job-status-dot[data-status="running"] { background: var(--pano-ok); }
.dshpano-job-status-dot[data-status="stopping"] { background: var(--pano-warn); }
.dshpano-job-sub { font-size: 12px; color: var(--pano-text-2); line-height: 17px; display: flex; gap: 6px; align-items: center; min-width: 0; }
.dshpano-job-detail { font-family: var(--pano-mono); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; flex: 1 1 auto; }
.dshpano-job-time { flex: none; font-variant-numeric: tabular-nums; }

/* ── Timeline ─────────────────────────────────────────── */
.dshpano-tl-list { display: flex; flex-direction: column; gap: 1px; margin: 0 -6px; }
.dshpano-tl-item { display: flex; gap: 9px; width: 100%; padding: 7px 6px; border: 0; border-radius: 9px; background: transparent; text-align: left; color: var(--pano-text); cursor: pointer; }
.dshpano-tl-item:hover { background: var(--pano-hover); }
.dshpano-tl-icon { width: 26px; height: 26px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center; flex: none; margin-top: 1px; background: var(--pano-well); color: var(--pano-text-2); }
.dshpano-tl-icon.tone-user { background: var(--pano-accent-weak); color: var(--pano-accent); }
.dshpano-tl-icon.tone-tools { background: color-mix(in srgb, var(--pano-tools) 15%, transparent); color: var(--pano-tools); }
.dshpano-tl-icon.tone-err { background: var(--pano-err-weak); color: var(--pano-err); }
.dshpano-tl-icon.tone-warn { background: var(--pano-warn-weak); color: var(--pano-warn); }
.dshpano-tl-icon.tone-ok { background: color-mix(in srgb, var(--pano-ok) 14%, transparent); color: var(--pano-ok); }
.dshpano-tl-body { flex: 1 1 auto; min-width: 0; }
.dshpano-tl-top { display: flex; align-items: baseline; gap: 5px; font-size: 12px; line-height: 18px; }
.dshpano-tl-kind { color: var(--pano-text-2); font-weight: 600; white-space: nowrap; }
.dshpano-tl-name { color: var(--pano-text); font-family: var(--pano-mono); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.dshpano-tl-when { margin-left: auto; flex: none; color: var(--pano-text-2); font-variant-numeric: tabular-nums; white-space: nowrap; }
.dshpano-tl-text { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 12.5px; line-height: 18px; color: var(--pano-text); word-break: break-word; }
.dshpano-tl-session { font-size: 12px; color: var(--pano-text-2); line-height: 17px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpano-tl-empty { font-size: 12px; color: var(--pano-text-2); line-height: 19px; }
.dshpano-tl-more { margin-top: 8px; display: flex; justify-content: center; }

/* ── Process view ─────────────────────────────────────── */
.dshpano-process { display: grid; grid-template-columns: 244px minmax(0, 1fr) 300px; gap: 16px; align-items: start; }
.dshpano-proc-left, .dshpano-proc-right { position: sticky; top: 12px; align-self: start; max-height: calc(100vh - 28px); overflow-y: auto; display: flex; flex-direction: column; gap: 12px; scrollbar-width: thin; }
.dshpano-proc-left { padding: 10px 8px; }
.dshpano-proc-center { min-width: 0; display: flex; flex-direction: column; gap: 12px; }
.dshpano-proc-list-head { display: flex; align-items: center; justify-content: space-between; padding: 2px 8px 6px; }
.dshpano-proc-list-title { font-size: 13.5px; font-weight: 600; }
.dshpano-proc-list-count { font-size: 12px; color: var(--pano-text-2); }
.dshpano-proc-group { margin-top: 6px; }
.dshpano-proc-group-label { font-size: 12px; color: var(--pano-text-2); font-weight: 600; padding: 4px 8px; display: flex; align-items: center; gap: 5px; }
.dshpano-proc-session { display: flex; align-items: flex-start; gap: 7px; width: 100%; padding: 6px 8px; border: 0; border-radius: 8px; background: transparent; text-align: left; color: var(--pano-text); cursor: pointer; min-width: 0; }
.dshpano-proc-session:hover { background: var(--pano-hover); }
.dshpano-proc-session[aria-current="true"] { background: var(--pano-accent-weak); box-shadow: inset 3px 0 0 var(--pano-accent); }
.dshpano-proc-session .dshpano-status-dot { margin-top: 6px; }
.dshpano-proc-session.is-sub { padding-left: 20px; }
.dshpano-proc-session-body { flex: 1 1 auto; min-width: 0; }
.dshpano-proc-session-title { display: block; font-size: 12.5px; font-weight: 500; line-height: 18px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpano-proc-session[aria-current="true"] .dshpano-proc-session-title { font-weight: 600; }
.dshpano-proc-session-sub { display: block; font-size: 12px; line-height: 16px; color: var(--pano-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
.dshpano-proc-head { padding: 15px 17px; }
.dshpano-proc-head-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.dshpano-proc-title { margin: 0; font-size: 20px; line-height: 28px; font-weight: 600; letter-spacing: -.015em; word-break: break-word; }
.dshpano-proc-head-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin-top: 7px; font-size: 12.5px; color: var(--pano-text-2); line-height: 19px; font-variant-numeric: tabular-nums; }
.dshpano-proc-head-actions { display: inline-flex; align-items: center; gap: 6px; flex: none; }
.dshpano-proc-turns { display: flex; flex-direction: column; gap: 10px; }
.dshpano-turn { min-width: 0; }
.dshpano-turn-head { display: flex; align-items: flex-start; gap: 8px; width: 100%; padding: 9px 12px; border: 1px solid var(--pano-line); border-radius: 12px; background: var(--pano-well); color: var(--pano-text); text-align: left; cursor: pointer; }
.dshpano-turn-head:hover { border-color: var(--pano-line-strong); }
.dshpano-turn[data-open="true"] .dshpano-turn-head { border-bottom-left-radius: 6px; border-bottom-right-radius: 6px; }
.dshpano-turn-chev { display: inline-flex; flex: none; margin-top: 2px; color: var(--pano-text-2); transition: transform .12s ease; }
.dshpano-turn[data-open="true"] .dshpano-turn-chev { transform: rotate(90deg); }
.dshpano-turn-head-main { flex: 1 1 auto; min-width: 0; }
.dshpano-turn-head-row { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }
.dshpano-turn-title { font-size: 14px; font-weight: 600; line-height: 20px; white-space: nowrap; }
.dshpano-turn-state { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--pano-text-2); white-space: nowrap; }
.dshpano-turn-stats { margin-left: auto; display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 3px 9px; font-size: 12px; color: var(--pano-text-2); font-variant-numeric: tabular-nums; white-space: nowrap; }
.dshpano-turn-dur { font-size: 13px; font-weight: 600; color: var(--pano-text); }
.dshpano-turn-user { margin-top: 3px; font-size: 12.5px; line-height: 18px; color: var(--pano-text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; overflow-wrap: anywhere; }
.dshpano-turn[data-open="false"] .dshpano-turn-user { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.dshpano-turn-body { margin-top: 8px; padding-left: 5px; }
.dshpano-stepgroup { display: grid; grid-template-columns: 50px minmax(0, 1fr); column-gap: 8px; position: relative; padding-bottom: 8px; }
.dshpano-stepgroup::before { content: ''; position: absolute; left: 43.5px; top: 18px; bottom: -6px; width: 1.5px; background: var(--pano-line); }
.dshpano-stepgroup:last-child::before { bottom: 16px; }
.dshpano-stepgroup.is-flash .dshpano-stepcard { box-shadow: 0 0 0 2px color-mix(in srgb, var(--pano-accent) 55%, transparent); transition: box-shadow 1.4s ease; }
.dshpano-step-gutter { position: relative; display: flex; flex-direction: column; align-items: flex-end; padding-top: 10px; }
.dshpano-step-num { font-size: 12px; font-weight: 600; color: var(--pano-text-2); line-height: 18px; font-variant-numeric: tabular-nums; position: relative; z-index: 1; background: var(--pano-bg); padding: 0 12px 0 0; min-width: 24px; text-align: right; }
.dshpano-step-dot { position: absolute; left: 39px; top: 15px; width: 9px; height: 9px; border-radius: 50%; background: var(--pano-model); z-index: 2; box-shadow: 0 0 0 2px var(--pano-bg); }
.dshpano-step-dot.is-tool { background: var(--pano-tools); }
.dshpano-step-dot.is-error { background: var(--pano-err); }
.dshpano-step-dot.is-running { background: var(--pano-accent); animation: dshpano-pulse 1.4s ease-in-out infinite; }
.dshpano-step-cards { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.dshpano-stepcard { position: relative; background: var(--pano-surface); border: 1px solid var(--pano-line); border-radius: 12px; padding: 9px 12px 9px 13px; min-width: 0; }
button.dshpano-stepcard { display: block; width: 100%; text-align: left; color: var(--pano-text); cursor: pointer; font: inherit; }
button.dshpano-stepcard:hover { border-color: var(--pano-line-strong); }
.dshpano-stepcard.is-running { border-color: color-mix(in srgb, var(--pano-accent) 55%, var(--pano-line)); background: color-mix(in srgb, var(--pano-accent) 5%, var(--pano-surface)); }
.dshpano-stepcard.is-error { border-color: color-mix(in srgb, var(--pano-err) 45%, var(--pano-line)); background: color-mix(in srgb, var(--pano-err) 5%, var(--pano-surface)); }
.dshpano-stepcard-head { display: flex; align-items: center; gap: 7px; min-width: 0; }
.dshpano-stepcard-icon { width: 24px; height: 24px; border-radius: 7px; display: inline-flex; align-items: center; justify-content: center; flex: none; background: color-mix(in srgb, var(--pano-model) 14%, transparent); color: var(--pano-model); }
.dshpano-stepcard-icon.is-tool { background: color-mix(in srgb, var(--pano-tools) 15%, transparent); color: var(--pano-tools); }
.dshpano-stepcard-icon.is-error { background: var(--pano-err-weak); color: var(--pano-err); }
.dshpano-stepcard-role { font-size: 12px; font-weight: 600; color: var(--pano-text-2); white-space: nowrap; flex: none; }
.dshpano-stepcard-name { font-size: 13px; font-weight: 600; color: var(--pano-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.dshpano-stepcard-name.is-mono { font-family: var(--pano-mono); font-size: 12.5px; }
.dshpano-stepcard-state { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; color: var(--pano-text-2); white-space: nowrap; flex: none; }
.dshpano-stepcard-dur { margin-left: auto; flex: none; font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
.dshpano-stepcard-chev { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 32px; height: 32px; margin: -7px -8px -7px 0; padding: 0; border: 0; border-radius: 8px; background: transparent; color: var(--pano-text-2); cursor: pointer; }
.dshpano-stepcard-chev:hover { background: var(--pano-hover); color: var(--pano-text); }
.dshpano-stepcard.is-open .dshpano-stepcard-chev svg { transform: rotate(90deg); }
.dshpano-stepcard-chev svg { transition: transform .12s ease; }
.dshpano-stepcard-sub { margin-top: 5px; font-size: 12px; line-height: 18px; color: var(--pano-text-2); display: flex; flex-wrap: wrap; gap: 2px 10px; font-variant-numeric: tabular-nums; }
.dshpano-stepcard-summary { margin-top: 3px; font-family: var(--pano-mono); font-size: 12px; line-height: 18px; color: var(--pano-text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpano-stepcard-detail { margin-top: 8px; padding: 8px 10px; border-radius: 8px; background: var(--pano-well); font-size: 12px; line-height: 18px; color: var(--pano-text-2); }
.dshpano-detail-line { display: flex; gap: 8px; min-width: 0; }
.dshpano-toolchildren { margin-top: 2px; padding-top: 6px; border-top: 1px dashed var(--pano-line); display: flex; flex-direction: column; gap: 3px; }
.dshpano-toolchildren-head { display: flex; gap: 8px; align-items: baseline; }
.dshpano-toolchild { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 8px; padding: 2px 0; min-width: 0; }
.dshpano-toolchild.is-error .dshpano-toolchild-name { color: var(--pano-err); }
.dshpano-toolchild-name { font-size: 12px; font-weight: 600; overflow-wrap: anywhere; }
.dshpano-toolchild-sum { grid-column: 1 / 2; font-size: 12px; color: var(--pano-text-2); overflow-wrap: anywhere; }
.dshpano-toolchild-dur { grid-column: 2; grid-row: 1; font-variant-numeric: tabular-nums; color: var(--pano-text-3); font-size: 12px; }
.dshpano-toolchild-err { color: var(--pano-err); }
.dshpano-stepcard-kids { display: inline-block; margin: 4px 0 0 2px; padding: 1px 6px; border-radius: 999px; background: var(--pano-well); color: var(--pano-text-2); font-size: 12px; }
.dshpano-detail-key { flex: 0 0 74px; color: var(--pano-text-2); }
.dshpano-detail-val { flex: 1 1 auto; min-width: 0; color: var(--pano-text); overflow-wrap: anywhere; white-space: pre-wrap; word-break: break-word; font-family: var(--pano-mono); }
.dshpano-detail-val.is-plain { font-family: inherit; }
.dshpano-turn-end { display: flex; align-items: center; gap: 10px; margin: 2px 0 4px 58px; font-size: 12px; color: var(--pano-text-2); font-variant-numeric: tabular-nums; }
.dshpano-turn-end::before, .dshpano-turn-end::after { content: ''; height: 1px; background: var(--pano-line); flex: 1 1 20px; }
.dshpano-turn-more { margin: 6px 0 0; font-size: 12px; color: var(--pano-text-2); }
.dshpano-waitbar { margin: 8px 0 10px 58px; padding: 9px 11px; border-radius: 12px; border: 1px solid color-mix(in srgb, var(--pano-warn) 42%, var(--pano-line)); background: var(--pano-warn-weak); display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; font-size: 12.5px; }
.dshpano-waitbar-text { flex: 1 1 180px; min-width: 0; }
.dshpano-waitbar-sub { display: block; color: var(--pano-text-2); font-size: 12px; }
.dshpano-proc-empty { padding: 26px 18px; text-align: center; background: var(--pano-well); border: 1px dashed var(--pano-line-strong); border-radius: 14px; }
.dshpano-proc-empty-icon { display: inline-flex; align-items: center; justify-content: center; width: 42px; height: 42px; border-radius: 50%; background: var(--pano-surface); border: 1px solid var(--pano-line); color: var(--pano-text-2); margin-bottom: 8px; }
.dshpano-proc-empty-title { font-size: 14px; font-weight: 600; margin: 0 0 3px; }
.dshpano-proc-empty-body { font-size: 12.5px; color: var(--pano-text-2); margin: 0 auto; max-width: 380px; line-height: 19px; }

/* inspector */
.dshpano-statgrid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px 10px; }
.dshpano-statcell { min-width: 0; }
.dshpano-statvalue { font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: -.01em; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dshpano-statlabel { font-size: 12px; line-height: 17px; color: var(--pano-text-2); white-space: nowrap; }
.dshpano-ins-section-title { font-size: 13px; font-weight: 600; line-height: 20px; margin: 0 0 7px; display: flex; align-items: center; gap: 6px; justify-content: space-between; }
.dshpano-ins-empty { font-size: 12px; color: var(--pano-text-2); line-height: 18px; }
.dshpano-ins-model { font-family: var(--pano-mono); font-size: 12px; color: var(--pano-text); overflow-wrap: anywhere; }
.dshpano-kv { display: flex; justify-content: space-between; gap: 10px; font-size: 12px; line-height: 19px; color: var(--pano-text-2); }
.dshpano-kv b { color: var(--pano-text); font-weight: 500; font-variant-numeric: tabular-nums; }

/* skeleton, state, empty */
.dshpano-skel { background: var(--pano-well); border-radius: 8px; position: relative; overflow: hidden; }
.dshpano-skel::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--pano-surface) 70%, transparent), transparent); animation: dshpano-shimmer 1.5s linear infinite; }
@keyframes dshpano-shimmer { from { transform: translateX(-100%); } to { transform: translateX(100%); } }
.dshpano-skel-kpi { pointer-events: none; }
.dshpano-skel-line { height: 12px; border-radius: 6px; }
.dshpano-skel-block { height: 64px; border-radius: 10px; }
.dshpano-state { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 6px; min-height: 260px; padding: 28px 18px; background: var(--pano-surface); border: 1px solid var(--pano-line); border-radius: var(--pano-radius); }
.dshpano-state-icon { display: inline-flex; align-items: center; justify-content: center; width: 46px; height: 46px; border-radius: 50%; background: var(--pano-well); border: 1px solid var(--pano-line); color: var(--pano-text-2); }
.dshpano-state-title { font-size: 15px; font-weight: 600; margin: 2px 0 0; }
.dshpano-state-body { font-size: 12.5px; color: var(--pano-text-2); margin: 0; max-width: 400px; line-height: 19px; }
.dshpano-state-error .dshpano-state-icon { background: var(--pano-err-weak); color: var(--pano-err); }
.dshpano-state-action { margin-top: 6px; }
.dshpano-btn-primary { background: var(--dsw-alias-button-primary-fill, var(--pano-text)); color: var(--dsw-alias-label-primary-foreground, var(--pano-surface)); border-color: transparent; }
.dshpano-btn-primary:hover { background: var(--dsw-alias-button-primary-fill, var(--pano-text)); opacity: .9; }
.dshpano-fade-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--pano-ok); flex: none; }

/* footer */
.dshpano-footer { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin-top: 22px; padding-top: 12px; border-top: 1px solid color-mix(in srgb, var(--pano-line) 70%, transparent); color: var(--pano-text-2); font-size: 12px; line-height: 18px; }
.dshpano-footer-sep { color: var(--pano-text-3); }

@keyframes dshpano-pulse { 0%, 100% { opacity: 1; } 50% { opacity: .42; } }
@keyframes dshpano-pulse-ring { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--pano-accent) 40%, transparent); } 100% { box-shadow: 0 0 0 6px transparent; } }

/* ── Responsive ───────────────────────────────────────── */
@media (max-width: 1200px) {
  .dshpano-grid { grid-template-columns: minmax(0, 1fr); }
  .dshpano-side { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); align-items: start; }
  .dshpano-process { grid-template-columns: 224px minmax(0, 1fr); }
  .dshpano-proc-right { position: static; max-height: none; grid-column: 1 / -1; display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); align-items: start; overflow: visible; }
}
@media (max-width: 900px) {
  .dshpano-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .dshpano-process { grid-template-columns: minmax(0, 1fr); }
  /* Narrow layouts read the session content first; the session list moves
     below it instead of pushing the main column down. */
  .dshpano-proc-center { order: 1; }
  .dshpano-proc-left { order: 2; position: static; max-height: 240px; }
  .dshpano-proc-right { order: 3; grid-column: auto; }
  .dshpano-title { font-size: 23px; line-height: 30px; }
}
@media (max-width: 620px) {
  .dshpano-shell { padding: 16px 12px 30px; }
  .dshpano-footer { flex-direction: column; align-items: flex-start; }
  .dshpano-card { padding: 12px; }
  .dshpano-session { padding: 11px 11px 10px 14px; }
  .dshpano-ws-path { display: none; }
  .dshpano-session-title { font-size: 14px; }
  .dshpano-side { display: flex; flex-direction: column; }
  .dshpano-proc-right { display: flex; flex-direction: column; }
  .dshpano-pulse-card { padding: 12px; }
  .dshpano-token-wrap { flex-wrap: wrap; }
  .dshpano-stepgroup { grid-template-columns: 44px minmax(0, 1fr); column-gap: 5px; }
  .dshpano-stepgroup::before { left: 37.5px; }
  .dshpano-step-dot { left: 33px; }
  .dshpano-turn-end, .dshpano-waitbar { margin-left: 49px; }
  .dshpano-title-row-extra { display: none; }
  .dshpano-turn-user { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .dshpano-turn-head { padding: 8px 9px; gap: 6px; }
  .dshpano-turn-stats { margin-left: 0; }
  .dshpano-stepcard { padding: 8px 8px 8px 9px; }
  .dshpano-stepcard-role { display: none; }
  .dshpano-stepcard-head { gap: 5px; }
  .dshpano-proc-head { padding: 12px; }
}

/* ── v2.2 IA convergence: one-screen first fold ─────────────────────────── */
/* 1) Header: shorter masthead, controls inline */
.dshpano-shell { padding-top: 16px; padding-bottom: 28px; }
.dshpano-header { margin-bottom: 8px; gap: 8px 18px; }
.dshpano-title { font-size: 22px; line-height: 27px; margin: 0 2px 0 0; display: inline; }
.dshpano-eyebrow { margin: 0 10px 0 0; font-size: 12px; }
.dshpano-subtitle { display: inline; font-size: 12px; line-height: 18px; }
.dshpano-heading { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 2px; flex: 1 1 360px; }
.dshpano-heading .dshpano-eyebrow { flex-basis: 100%; }
.dshpano-controls { gap: 3px; }
.dshpano-toolbar { margin: 2px 0 10px; padding-bottom: 8px; }

/* 2) "Right now" strip: pending-first strip replaces 4 large KPI cards */
.dshpano-now { display: flex; align-items: stretch; gap: 0; margin-bottom: 10px; padding: 0; border: 1px solid var(--pano-line); border-radius: 12px; background: var(--pano-surface); overflow: hidden; }
.dshpano-now-cell { display: flex; flex-direction: column; justify-content: center; gap: 1px; min-width: 0; padding: 8px 14px; flex: 1 1 0; border-right: 1px solid var(--pano-line); }
.dshpano-now-cell:last-child { border-right: 0; }
.dshpano-now-cell.is-pending { flex: 0 0 auto; min-width: 132px; background: var(--pano-well); }
.dshpano-now-cell.is-pending.is-hot { background: var(--pano-warn-weak); }
.dshpano-now-cap { display: flex; align-items: center; gap: 5px; font-size: 12px; line-height: 17px; color: var(--pano-text-2); white-space: nowrap; }
.dshpano-now-val { display: flex; align-items: baseline; gap: 4px; font-size: 20px; line-height: 26px; font-weight: 650; letter-spacing: -.015em; color: var(--pano-text); font-variant-numeric: tabular-nums; white-space: nowrap; }
.dshpano-now-unit { font-size: 12px; font-weight: 500; color: var(--pano-text-2); }
.dshpano-now-hint { font-size: 12px; line-height: 17px; color: var(--pano-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dshpano-now-trend { display: inline-flex; align-items: flex-end; gap: 1px; height: 14px; margin-left: 6px; }
.dshpano-now-trend span { display: block; width: 3px; border-radius: 1px; background: var(--pano-model); opacity: .55; align-self: flex-end; }
.dshpano-now-trend span.is-last { opacity: 1; background: var(--pano-accent); }
.dshpano-now .dshpano-kpi-pulse-dot { margin-right: 2px; }

/* 3) Activity pulse: slimmer, totals de-duplicated from title */
.dshpano-pulse-card { margin-bottom: 12px; padding: 10px 16px 8px; }
.dshpano-pulse-head { margin-bottom: 2px; }
.dshpano-pulse-body { grid-template-columns: 26px minmax(0, 1fr); }
.dshpano-pulse-yaxis, .dshpano-pulse-plot { height: 76px; }
.dshpano-pulse-svg { height: 76px; }

/* 4) Cards: one compact block per session on the overview */
.dshpano-session { padding: 10px 14px 8px 17px; }
.dshpano-session::before { top: 10px; bottom: 10px; }
.dshpano-session-title { font-size: 14px; line-height: 19px; -webkit-line-clamp: 1; }
.dshpano-session-sub { margin-top: 0; }
.dshpano-stage-row { margin-top: 3px; }
.dshpano-meta-row { margin-top: 6px; padding-top: 6px; gap: 4px 12px; }
.dshpano-session .dshpano-ribbon { display: none; }
.dshpano-session .dshpano-ribbon-meta { margin-top: 4px; }
.dshpano-session .dshpano-ribbon-meta-text { display: none; }
.dshpano-session .dshpano-kids { margin-top: 5px; }
.dshpano-ws { margin-bottom: 10px; }
.dshpano-ws-head { margin-bottom: 6px; }
.dshpano-feed-head { margin-bottom: 8px; }
.dshpano-filter { height: 26px; }

/* 5) Secondary detail: collapsed disclosure below the fold */
.dshpano-details { margin-top: 8px; border: 1px solid var(--pano-line); border-radius: 12px; background: var(--pano-surface); padding: 0 14px; }
.dshpano-details > summary { display: flex; align-items: center; gap: 8px; min-height: 38px; cursor: pointer; font-size: 12.5px; font-weight: 600; color: var(--pano-text-2); list-style: none; }
.dshpano-details > summary::-webkit-details-marker { display: none; }
.dshpano-details > summary::before { content: '▸'; font-size: 12px; color: var(--pano-text-3); }
.dshpano-details[open] > summary::before { content: '▾'; }
.dshpano-details-body { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 12px; padding: 0 0 12px; }
.dshpano-details-body > * { min-width: 0; }

.dshpano-side-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; margin-top: 12px; align-items: start; }

@media (max-width: 900px) {
  .dshpano-now { flex-wrap: wrap; }
  .dshpano-now-cell { flex: 1 1 30%; border-bottom: 1px solid var(--pano-line); }
  .dshpano-now-cell.is-pending { flex: 1 1 100%; border-bottom: 1px solid var(--pano-line); }
}


/* v2.2 squeeze: merge status line into stage row on overview; sizes to meet the 1440x900 fold budget */
.dshpano-session .dshpano-session-sub { display: none; }
.dshpano-session .dshpano-stage-row { margin-top: 1px; }
.dshpano-session .dshpano-meta-row { margin-top: 5px; padding-top: 5px; }
.dshpano-session { padding-top: 8px; padding-bottom: 6px; }
.dshpano-title-btn { min-height: 24px; align-items: center; display: inline-flex; }
.dshpano-linkbtn { min-height: 24px; display: inline-flex; align-items: center; }
.dshpano-open-btn { min-width: 24px; min-height: 24px; }
.dshpano-kid { min-height: 24px; }
.dshpano-pulse-yaxis, .dshpano-pulse-plot { height: 64px; }
.dshpano-pulse-svg { height: 64px; }
.dshpano-pulse-card { padding-top: 8px; padding-bottom: 6px; }
.dshpano-header { margin-bottom: 4px; }
.dshpano-toolbar { margin-bottom: 8px; padding-bottom: 6px; }
.dshpano-model-hint { font-size: 12px; color: var(--pano-text-2); white-space: nowrap; }


/* v2.2 spacing pass: trim gaps so the fold budget holds (first card top <=400) */
.dshpano-toolbar { margin: 0 0 4px; padding-bottom: 4px; }
.dshpano-now { margin-bottom: 6px; }
.dshpano-pulse-card { margin-bottom: 8px; }
.dshpano-feed-head { margin-bottom: 4px; }
.dshpano-ws-head { margin-bottom: 4px; }
.dshpano-session .dshpano-kids { margin-top: 2px; gap: 1px; }
.dshpano-session { padding-bottom: 4px; }


/* v2.2 fold budget: last 4px to put first card top <= 400 */
.dshpano-ws-head { margin-bottom: 2px; min-height: 28px; }
.dshpano-feed-head { margin-bottom: 2px; }
.dshpano-now { margin-bottom: 5px; }


/* v2.2 now strip to <=68 and tighter top blocks */
.dshpano-now { margin-bottom: 5px; }
.dshpano-now-cell { padding: 5px 14px; gap: 0; }
.dshpano-now-val { font-size: 18px; line-height: 22px; }
.dshpano-now-cap { line-height: 16px; }
.dshpano-now-hint { line-height: 16px; }
.dshpano-eyebrow { margin-bottom: 0; font-size: 12px; line-height: 16px; }
.dshpano-title { font-size: 21px; line-height: 25px; }
.dshpano-header { margin-bottom: 2px; }
.dshpano-toolbar { margin-bottom: 3px; padding-bottom: 3px; }
.dshpano-pulse-yaxis, .dshpano-pulse-plot { height: 56px; }
.dshpano-pulse-svg { height: 56px; }
.dshpano-pulse-card { padding-top: 6px; padding-bottom: 4px; margin-bottom: 6px; }
.dshpano-kid { min-height: 22px; }
.dshpano-session .dshpano-kids { margin-top: 1px; }


/* v2.2 fold finish: 12px card gap -> 8px (5th card fully visible at 1440x900) and kid rows 22px */
.dshpano-ws-body { gap: 8px; }
.dshpano-kid { min-height: 24px; padding-top: 1px; padding-bottom: 1px; white-space: nowrap; overflow: hidden; }
.dshpano-session .dshpano-kids { gap: 0; }


/* v2.3 coverage boundary card (read-only host domains) */
.dshpano-cov-rows { display: flex; flex-direction: column; gap: 4px; }
.dshpano-cov-row { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; font-size: 12px; line-height: 18px; }
.dshpano-cov-name { color: var(--pano-text-2); white-space: nowrap; }
.dshpano-cov-val { color: var(--pano-text); font-variant-numeric: tabular-nums; text-align: right; }
.dshpano-cov-na { color: var(--pano-text-3); font-size: 12px; }
.dshpano-cov-note { margin-top: 6px; line-height: 16px; }
.dshpano-now-cell.is-clickable { cursor: pointer; font: inherit; text-align: left; color: inherit; }
.dshpano-now-cell.is-clickable:hover { background: var(--pano-warn-weak); }
.dshpano-now-cell.is-clickable:focus-visible { outline: 2px solid var(--pano-accent); outline-offset: -2px; }
.dshpano-now-cell.is-tight { flex: 0 0 auto; min-width: 150px; background: var(--pano-warn-weak); }
.dshpano-now-go { margin-left: 2px; font-size: 12px; color: var(--pano-text-2); }

@media (prefers-reduced-motion: reduce) {
  .dshpano-root *, .dshpano-root *::before, .dshpano-root *::after { animation: none !important; transition: none !important; }
}

/* ── Phase 2 · L1 首屏（六块）+ 五折叠入口 ─────────────────────────────── */
.dshpano-shell { max-width: 1440px; }
.dshpano-grid { grid-template-columns: minmax(0, 1fr) 300px; gap: 14px; }
.dshpano-main { display: flex; flex-direction: column; gap: 12px; }
.dshpano-now { margin-bottom: 12px; }
.dshpano-nowbar { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); }
.dshpano-nowbar .dshpano-now-cell { flex: 1 1 0; min-width: 0; padding: 10px 16px; }
.dshpano-nowbar .dshpano-now-cell.is-pending { flex: 1 1 0; min-width: 0; background: var(--pano-well); }
.dshpano-nowbar .dshpano-now-cell.is-pending.is-hot { background: var(--pano-warn-weak); }
.dshpano-nowbar .dshpano-now-cell.is-error { background: transparent; }
.dshpano-nowbar .dshpano-now-cell.is-error.is-clickable { background: var(--pano-warn-weak); }
.dshpano-nowbar .dshpano-now-val { font-size: 24px; line-height: 30px; }
.dshpano-nowbar .dshpano-now-cap { font-size: 12px; line-height: 18px; }
.dshpano-nowbar .dshpano-now-hint { font-size: 12px; line-height: 18px; }
.dshpano-now-dot { width: 6px; height: 6px; border-radius: 50%; flex: none; background: var(--pano-text-3); }
.dshpano-nowbar > .dshpano-now-cell:nth-child(1) .dshpano-now-dot { background: var(--pano-warn); }
.dshpano-nowbar > .dshpano-now-cell:nth-child(2) .dshpano-now-dot { background: var(--pano-accent); }
.dshpano-nowbar > .dshpano-now-cell:nth-child(3) .dshpano-now-dot { background: var(--pano-ok); }
.dshpano-nowbar > .dshpano-now-cell:nth-child(4) .dshpano-now-dot { background: var(--pano-err); }
.dshpano-nowbar .dshpano-now-go { margin-left: auto; }
.dshpano-nowbar .dshpano-kpi-icon { display: inline-flex; color: var(--pano-text-2); }

/* ② 现在需要你 */
.dshpano-needs { border: 1px solid color-mix(in srgb, var(--pano-warn) 38%, var(--pano-line)); border-radius: var(--pano-radius); background: var(--pano-surface); overflow: hidden; }
.dshpano-needs-head { display: flex; align-items: center; gap: 8px 12px; padding: 9px 16px 8px; border-bottom: 1px solid color-mix(in srgb, var(--pano-warn) 22%, var(--pano-line)); flex-wrap: wrap; }
.dshpano-needs-title { margin: 0; font-size: 13.5px; font-weight: 650; line-height: 20px; color: var(--pano-text); }
.dshpano-needs-sub { font-size: 12px; color: var(--pano-text-2); flex: 1 1 auto; }
.dshpano-needs-all { margin-left: auto; }
.dshpano-needs-list { list-style: none; margin: 0; padding: 0; }
.dshpano-needs-list > li + li { border-top: 1px solid color-mix(in srgb, var(--pano-line) 70%, transparent); }
.dshpano-needs-row { display: flex; align-items: center; gap: 8px 10px; width: 100%; min-height: 40px; padding: 8px 16px; border: 0; background: transparent; color: var(--pano-text); text-align: left; cursor: pointer; font: inherit; font-size: 12.5px; }
.dshpano-needs-row:hover { background: var(--pano-hover); }
.dshpano-needs-kind { display: inline-flex; flex: none; }
.dshpano-needs-kind.is-approval { color: var(--pano-warn); }
.dshpano-needs-kind.is-question { color: var(--pano-accent); }
.dshpano-needs-session { font-weight: 600; max-width: 30%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: none; }
.dshpano-needs-text { min-width: 0; flex: 1 1 auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--pano-text); }
.dshpano-needs-wait { flex: none; color: var(--pano-text-2); font-variant-numeric: tabular-nums; white-space: nowrap; font-size: 12px; }
.dshpano-needs-go { flex: none; color: var(--pano-text-2); }

/* ④ 脉搏（高 122 左右的证据栏卡）/ ⑤ 今天 / ⑥ 主线之外 */
.dshpano-side { gap: 12px; }
.dshpano-pulse-card { margin-bottom: 0; padding: 12px 14px 8px; }
.dshpano-pulse-title { font-size: 13.5px; }
.dshpano-pulse-yaxis, .dshpano-pulse-plot { height: 56px; }
.dshpano-pulse-svg { height: 56px; }
.dshpano-pulse-legend { gap: 4px 10px; font-size: 12px; }
.dshpano-today, .dshpano-outside { padding: 12px 14px 10px; }
.dshpano-today-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 4px; }
.dshpano-today-note { margin: 0 0 4px; font-size: 12px; color: var(--pano-text-2); }
.dshpano-today-rows { margin: 0; display: grid; gap: 0; }
.dshpano-today-row { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; padding: 4px 0; border-top: 1px solid color-mix(in srgb, var(--pano-line) 55%, transparent); font-size: 12px; line-height: 18px; }
.dshpano-today-row:first-child { border-top: 0; }
.dshpano-today-row dt { color: var(--pano-text-2); min-width: 0; }
.dshpano-today-row dd { margin: 0; color: var(--pano-text); font-weight: 600; text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.dshpano-today-row.is-warn dd { color: var(--pano-err); }

/* ⑦ 页尾五折叠入口 */
.dshpano-folds { margin-top: 14px; }
.dshpano-fold { border: 1px solid var(--pano-line); border-radius: 12px; background: var(--pano-surface); margin-bottom: 8px; }
.dshpano-fold-summary { display: flex; align-items: center; gap: 8px; min-height: 40px; padding: 0 14px; cursor: pointer; list-style: none; font-size: 12.5px; font-weight: 600; color: var(--pano-text-2); }
.dshpano-fold-summary::-webkit-details-marker { display: none; }
.dshpano-fold-summary::before { content: '▸'; font-size: 12px; color: var(--pano-text-3); }
.dshpano-fold[open] > .dshpano-fold-summary::before { content: '▾'; }
.dshpano-fold-summary:hover { color: var(--pano-text); }
.dshpano-fold-label { flex: 1 1 auto; }
.dshpano-fold-meta { font-size: 12px; font-weight: 500; color: var(--pano-text-3); }
.dshpano-fold-body { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; padding: 0 14px 12px; }
.dshpano-fold-body > * { min-width: 0; }
.dshpano-fold-body > .dshpano-card { border: 1px solid var(--pano-line); }
.dshpano-fold-list { grid-column: 1 / -1; display: flex; flex-direction: column; gap: 2px; }
.dshpano-fold-session { display: flex; align-items: center; gap: 8px; min-height: 32px; width: 100%; padding: 3px 6px; border: 0; border-radius: 8px; background: transparent; color: var(--pano-text); text-align: left; cursor: pointer; font: inherit; font-size: 12.5px; }
.dshpano-fold-session:hover { background: var(--pano-hover); }
.dshpano-fold-session-title { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpano-fold-session-meta { flex: none; color: var(--pano-text-2); font-size: 12px; white-space: nowrap; }
.dshpano-fold-schedule { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 30px; font-size: 12.5px; }
.dshpano-fold-schedule-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* 之前 chip 筛选条：用一行小字提示当前筛选 + 清除 */
.dshpano-feed-sort { color: var(--pano-text-3); }
.dshpano-filter-on { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--pano-text-2); }
.dshpano-toolbar-l1 { margin: 0 0 8px; padding: 0; border: 0; justify-content: flex-end; }
.dshpano-toolbar-l1 .dshpano-model-hint { font-size: 12px; }
.dshpano-model-hint { font-size: 12px; }

/* L2 会话工作区：去掉左侧会话列表，双栏 = 时间线 + 检查器 */
.dshpano-process { grid-template-columns: minmax(0, 1fr) 300px; }
.dshpano-l2bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 0 0 10px; }
.dshpano-l2back { height: 30px; }
.dshpano-rot180 { transform: rotate(180deg); display: inline-flex; }
.dshpano-l2now { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin-bottom: 0; }
.dshpano-l2now .dshpano-now-cell { padding: 8px 12px; }
.dshpano-l2now .dshpano-now-val { font-size: 15px; line-height: 22px; font-weight: 600; }
.dshpano-l2now .dshpano-now-val:first-letter { text-transform: none; }
.dshpano-l2now .dshpano-now-cell:first-child .dshpano-now-val { font-size: 13px; font-weight: 600; color: var(--pano-warn); }

/* 最小字号 12（a11y）：覆盖旧版压字号 */
.dshpano-eyebrow { font-size: 12px; line-height: 16px; }
.dshpano-details > summary::before { font-size: 12px; }
.dshpano-tl-kind, .dshpano-tl-when, .dshpano-tl-session, .dshpano-chip { font-size: 12px; }

@media (min-width: 1024px) and (max-width: 1279px) {
  .dshpano-grid { grid-template-columns: minmax(0, 1fr) 280px; }
  .dshpano-side { display: flex; flex-direction: column; }
}
@media (max-width: 1023px) {
  .dshpano-grid { grid-template-columns: minmax(0, 1fr); }
  .dshpano-side { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); }
}
@media (max-width: 900px) {
  .dshpano-nowbar { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .dshpano-nowbar .dshpano-now-cell { border-bottom: 1px solid var(--pano-line); }
  .dshpano-nowbar > .dshpano-now-cell:nth-child(2n) { border-right: 0; }
  .dshpano-nowbar .dshpano-now-cell.is-pending { flex: 1 1 0; border-bottom: 1px solid var(--pano-line); }
  .dshpano-needs-session { max-width: 40%; }
  .dshpano-l2now { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .dshpano-process { grid-template-columns: minmax(0, 1fr); }
  .dshpano-proc-right { grid-column: auto; }
}
@media (max-width: 620px) {
  .dshpano-needs-row { flex-wrap: wrap; row-gap: 2px; padding: 8px 12px; }
  .dshpano-needs-session { max-width: 100%; }
  .dshpano-needs-text { flex-basis: 100%; white-space: normal; }
  .dshpano-nowbar { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .dshpano-nowbar .dshpano-now-val { font-size: 20px; line-height: 26px; }
}
/* ── v3.2.0 Phase 3 · system page, L2 inspectors, session-panel slim ── */
.dshpano-sysgrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 12px; }
.dshpano-syscard { min-width: 0; }
.dshpano-syslist { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.dshpano-sysrow { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; min-width: 0; font-size: 12px; line-height: 18px; }
.dshpano-sysrow-main { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--pano-text); }
.dshpano-fold-goal { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px; padding: 7px 12px; border: 1px solid var(--pano-line); border-radius: 8px; }
.dshpano-todo-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 3px; }
.dshpano-todo-row { display: flex; align-items: baseline; gap: 6px; font-size: 12px; line-height: 18px; min-width: 0; }
.dshpano-todo-mark { flex: none; width: 14px; text-align: center; color: var(--pano-text-3); }
.dshpano-todo-row[data-status='completed'] .dshpano-todo-text { color: var(--pano-text-3); text-decoration: line-through; }
.dshpano-todo-row[data-status='in_progress'] .dshpano-todo-mark { color: var(--pano-accent); }
.dshpano-todo-text { min-width: 0; overflow-wrap: anywhere; }
.dshpano-goal-obj { font-size: 12px; line-height: 18px; color: var(--pano-text); overflow-wrap: anywhere; }
.dshpano-boundary-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.dshpano-boundary-cell { min-width: 0; }
.dshpano-boundary-v { font-size: 18px; line-height: 24px; font-weight: 600; color: var(--pano-text); }
.dshpano-boundary-k { font-size: 12px; line-height: 17px; color: var(--pano-text-2); }
.dshpano-slim { display: flex; flex-direction: column; gap: 8px; padding: 4px 0; }
.dshpano-slim-rows { display: flex; flex-direction: column; gap: 4px; }
.dshpano-slim-row { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; font-size: 12px; line-height: 18px; }
.dshpano-slim-k { color: var(--pano-text-2); }
.dshpano-slim-v { color: var(--pano-text); font-variant-numeric: tabular-nums; }
.dshpano-slim-open { align-self: flex-start; }
@media (max-width: 760px) { .dshpano-sysgrid { grid-template-columns: minmax(0, 1fr); } }
.dshpano-settings { max-width: 760px; padding: 4px 2px 24px; }
.dshpano-settings-title { font-size: 18px; font-weight: 600; margin: 0 0 4px; color: var(--pano-text); }
.dshpano-settings-label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px; color: var(--pano-text); }
.dshpano-settings .dshpano-select { border: 1px solid var(--pano-line); border-radius: 8px; height: 30px; padding: 0 8px; background: var(--pano-surface); max-width: none; }

/* ══════════════════════════════════════════════════════════════════════════
   v4 — one skeleton, four tabs. Colours are host theme tokens only; light/dark,
   system preference and user theme override layers are owned by DSH.
   ══════════════════════════════════════════════════════════════════════════ */

/* shell + masthead */
.dshpano-root .dshpano-shell { max-width: 1440px; padding: 20px clamp(16px, 2vw, 28px) 18px; }
.dshpano-v4-head { margin-bottom: 0; align-items: flex-start; }
.dshpano-v4-brand { display: flex; align-items: baseline; gap: 8px 12px; flex-wrap: wrap; flex: 1 1 360px; }
.dshpano-v4-brand .dshpano-eyebrow { margin: 0; color: var(--pano-text-3); font-weight: 650; letter-spacing: .08em; }
.dshpano-v4-brand .dshpano-title { font-size: 24px; line-height: 28px; font-weight: 700; letter-spacing: .01em; margin: 0; display: inline; }
.dshpano-v4-tagline { margin: 0; font-size: 13px; line-height: 20px; color: var(--pano-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dshpano-v4-refreshbtn { display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--pano-line); background: var(--pano-surface); border-radius: 8px; padding: 5px 12px; font-size: 12px; line-height: 18px; color: var(--pano-text-2); cursor: pointer; white-space: nowrap; }
.dshpano-v4-refreshbtn:hover { border-color: var(--pano-accent-line); color: var(--pano-text); }
.dshpano-v4-refreshbtn:disabled { opacity: .7; cursor: default; }

/* tab row */
.dshpano-v4-tabrow { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; margin-top: 10px; border-bottom: 1px solid var(--pano-line); }
.dshpano-tabs.dshpano-v4-tabs { display: flex; gap: 2px; padding: 0; border: 0; border-radius: 0; background: transparent; }
.dshpano-tab.dshpano-v4-tab { position: relative; height: auto; border: 0; border-radius: 0; background: transparent; padding: 8px 14px 10px; font-size: 14px; font-weight: 550; line-height: 20px; color: var(--pano-text-2); cursor: pointer; border-bottom: 2px solid transparent; margin-bottom: -1px; display: inline-flex; align-items: center; gap: 6px; }
.dshpano-tab.dshpano-v4-tab:hover { color: var(--pano-text); }
.dshpano-tab.dshpano-v4-tab[aria-selected="true"] { color: var(--pano-text); border-bottom-color: var(--pano-accent); }
.dshpano-tab.dshpano-v4-tab:focus-visible { outline: 2px solid var(--pano-accent); outline-offset: -2px; border-radius: 6px; }
.dshpano-v4-tabmeta { display: flex; align-items: center; gap: 10px; padding-bottom: 8px; font-size: 12px; line-height: 18px; color: var(--pano-text-3); text-align: right; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#dshpano-panel { padding-top: 16px; }
.dshpano-v4-footer { margin-top: 18px; padding-top: 10px; }

/* ── 此刻 ─────────────────────────────────────────────────────────────── */
.dshpano-v4-now .dshpano-nowbar { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin-bottom: 16px; border-radius: 12px; background: var(--pano-surface); border: 1px solid var(--pano-line); box-shadow: var(--pano-shadow); overflow: hidden; }
.dshpano-v4-now .dshpano-nowbar .dshpano-now-cell { padding: 14px 20px 13px; border-right: 1px solid var(--pano-line); border-bottom: 0; background: transparent; flex: 1 1 0; min-width: 0; gap: 0; }
.dshpano-v4-now .dshpano-nowbar .dshpano-now-cell:last-child { border-right: 0; }
.dshpano-v4-now .dshpano-nowbar .dshpano-now-cell.is-pending { background: transparent; }
.dshpano-v4-now .dshpano-nowbar .dshpano-now-cell.is-pending.is-hot { background: var(--pano-warn-weak); }
.dshpano-v4-now .dshpano-nowbar .dshpano-now-cell.is-clickable:hover { background: var(--pano-accent-weak); }
.dshpano-v4-now .dshpano-now-cap { font-size: 12px; line-height: 18px; color: var(--pano-text-2); gap: 6px; }
.dshpano-v4-now .dshpano-nowbar .dshpano-kpi-icon { display: none; }
.dshpano-v4-now .dshpano-now-val { font-size: 26px; line-height: 30px; font-weight: 650; letter-spacing: -.01em; margin-top: 3px; }
.dshpano-v4-now .dshpano-now-hint { font-size: 12px; line-height: 18px; color: var(--pano-text-3); margin-top: 1px; }
.dshpano-v4-nowgrid { display: grid; grid-template-columns: minmax(0, 1fr) 312px; gap: 18px; align-items: start; }
.dshpano-v4-nowmain { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.dshpano-v4-nowside { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.dshpano-v4-nowside .dshpano-card { padding: 12px 14px 12px; border-radius: 12px; box-shadow: var(--pano-shadow); }
.dshpano-v4-nowside .dshpano-pulse-card { margin-bottom: 0; padding: 12px 14px 10px; }
.dshpano-v4-nowside .dshpano-pulse-svg { height: 62px; }
.dshpano-v4-nowside .dshpano-pulse-plot, .dshpano-v4-nowside .dshpano-pulse-yaxis { height: 62px; }
.dshpano-v4-nowside .dshpano-pbar-steps { fill: var(--pano-accent); opacity: .5; }
.dshpano-v4-nowside .dshpano-pbar-tools { fill: var(--pano-accent); opacity: .95; }
.dshpano-v4-nowside .dshpano-swatch.is-model { background: var(--pano-accent); opacity: .5; }
.dshpano-v4-nowside .dshpano-swatch.is-tools { background: var(--pano-accent); }
.dshpano-v4-nowside .dshpano-pulse-title { font-size: 14px; }
.dshpano-v4-nowside .dshpano-card-mini-title { font-size: 14px; }
.dshpano-v4-nowside .dshpano-today, .dshpano-v4-nowside .dshpano-outside { padding: 12px 14px 10px; }
.dshpano-v4-feed .dshpano-feed-head { margin-bottom: 8px; align-items: center; }
.dshpano-v4-feed .dshpano-feed-title { font-size: 14px; font-weight: 650; }
.dshpano-v4-feed .dshpano-feed-sub { color: var(--pano-text-3); }
.dshpano-v4-pills { display: flex; gap: 4px; }
.dshpano-v4-pill { border: 1px solid transparent; background: transparent; border-radius: 999px; padding: 2px 9px; font-size: 12px; line-height: 18px; color: var(--pano-text-2); cursor: pointer; white-space: nowrap; }
.dshpano-v4-pill:hover { background: var(--pano-hover); }
.dshpano-v4-pill[aria-pressed="true"] { background: var(--pano-surface); border-color: var(--pano-line); color: var(--pano-text); font-weight: 600; box-shadow: var(--pano-shadow); }
.dshpano-v4-feed-empty { padding: 28px 12px; text-align: center; }

/* 此刻 session card — compact, one scan line per row */
.dshpano-session.dshpano-v4-sess { padding: 10px 14px 9px; border-radius: 11px; border: 1px solid var(--pano-line); background: var(--pano-surface); box-shadow: var(--pano-shadow); cursor: pointer; transition: border-color .12s ease; animation: dshpano-fade .16s ease-out; }
.dshpano-session.dshpano-v4-sess:hover { border-color: var(--pano-accent-line); }
.dshpano-v4-sess-top { display: flex; align-items: center; gap: 8px; min-width: 0; }
.dshpano-v4-sess-top .dshpano-status-dot { margin-top: 0; width: 7px; height: 7px; }
.dshpano-v4-sess-titlebtn { flex: 1 1 auto; min-width: 0; display: block; text-align: left; }
.dshpano-v4-sess .dshpano-session-title { display: block; font-size: 14px; line-height: 20px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; -webkit-line-clamp: unset; }
.dshpano-v4-sess-titlebtn:hover .dshpano-session-title { text-decoration: none; }
.dshpano-v4-sess-elapsed { margin-left: auto; font-size: 12px; line-height: 18px; color: var(--pano-text-3); flex: 0 0 auto; font-variant-numeric: tabular-nums; }
.dshpano-v4-sess-what { display: flex; align-items: baseline; gap: 6px; margin: 3px 0 5px 15px; font-size: 13px; line-height: 20px; color: var(--pano-text-2); min-width: 0; }
.dshpano-v4-sess-stage { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpano-v4-sess-detail { color: var(--pano-text-3); margin-left: 6px; font-size: 12px; }
.dshpano-v4-sess-what .dshpano-viewproc { flex: 0 0 auto; font-size: 12px; color: var(--pano-text-3); }
.dshpano-v4-sess-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 14px; margin-left: 15px; font-size: 12px; line-height: 18px; color: var(--pano-text-3); }
.dshpano-v4-sess-ctx { display: inline-flex; align-items: center; gap: 6px; }
.dshpano-v4-ctxbar { display: inline-block; width: 56px; height: 4px; border-radius: 2px; background: var(--pano-well); overflow: hidden; }
.dshpano-v4-ctxbar-fill { display: block; height: 100%; border-radius: 2px; background: var(--pano-accent); }
.dshpano-v4-ctxbar-fill.is-warn { background: var(--pano-warn); }
.dshpano-v4-ctxbar-fill.is-err { background: var(--pano-err); }
.dshpano-v4-sess-mi { white-space: nowrap; }
.dshpano-v4-sess-mi.is-err { color: var(--pano-err); }
.dshpano-v4-minibtn { border: 0; background: transparent; padding: 0; font: inherit; color: inherit; cursor: pointer; border-radius: 4px; }
.dshpano-v4-minibtn:hover { color: var(--pano-text); }
.dshpano-v4-sess-model { margin-left: auto; font-family: var(--pano-mono); font-size: 12px; color: var(--pano-text-3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 190px; }
.dshpano-v4-sess .dshpano-model-chip.dshpano-v4-sess-model { height: 20px; padding: 0 6px; }
.dshpano-v4-sess .dshpano-title-btn { border-radius: 4px; }

/* ── 会话 ─────────────────────────────────────────────────────────────── */
.dshpano-process.dshpano-v4-process { display: grid; grid-template-columns: 250px minmax(0, 1fr) 296px; gap: 16px; align-items: start; }
.dshpano-v4-rail { position: sticky; top: 12px; align-self: start; max-height: calc(100vh - 28px); overflow-y: auto; min-width: 0; padding: 0 2px 4px 0; scrollbar-width: thin; }
.dshpano-v4-search { width: 100%; box-sizing: border-box; border: 1px solid var(--pano-line); background: var(--pano-surface); border-radius: 8px; padding: 6px 10px; font: inherit; font-size: 12px; line-height: 18px; color: var(--pano-text); margin-bottom: 8px; }
.dshpano-v4-search::placeholder { color: var(--pano-text-3); }
.dshpano-v4-search:focus-visible { outline: 2px solid var(--pano-accent); outline-offset: 1px; }
.dshpano-v4-railpills { display: flex; gap: 4px; margin-bottom: 6px; }
.dshpano-v4-railbtn { display: block; width: 100%; text-align: left; border: 1px solid transparent; background: transparent; border-radius: 9px; padding: 7px 9px; cursor: pointer; font: inherit; }
.dshpano-v4-railbtn:hover { background: var(--pano-hover); }
.dshpano-v4-railbtn[aria-current="true"] { background: var(--pano-accent-weak); border-color: var(--pano-accent-line); }
.dshpano-v4-railbtn-title { display: block; font-size: 13px; line-height: 19px; font-weight: 550; color: var(--pano-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dshpano-v4-railbtn-meta { display: flex; align-items: center; gap: 5px; font-size: 12px; line-height: 18px; color: var(--pano-text-3); margin-top: 2px; }
.dshpano-v4-railbtn-meta .dshpano-status-dot { margin-top: 0; }
.dshpano-v4-rail-empty { font-size: 12px; color: var(--pano-text-3); padding: 8px 2px; margin: 0; }
.dshpano-v4-center { min-width: 0; display: flex; flex-direction: column; gap: 10px; }
.dshpano-v4-shead { padding: 0; border: 0; background: transparent; }
.dshpano-v4-shead-top { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.dshpano-v4-shead .dshpano-proc-title { font-size: 17px; line-height: 24px; font-weight: 650; letter-spacing: -.01em; }
.dshpano-v4-shead-actions { display: inline-flex; align-items: center; gap: 6px; flex: none; }
.dshpano-v4-softbtn { border: 1px dashed var(--pano-line); border-radius: 8px; background: transparent; color: var(--pano-text-2); font-size: 12px; line-height: 18px; padding: 4px 10px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; font-family: inherit; }
.dshpano-v4-softbtn:hover { border-color: var(--pano-accent-line); color: var(--pano-text); }
.dshpano-v4-smeta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; margin-top: 4px; font-size: 12px; line-height: 18px; color: var(--pano-text-3); font-variant-numeric: tabular-nums; }
.dshpano-v4-smeta .dshpano-model-chip { height: 20px; }
.dshpano-v4-earlier { display: flex; justify-content: flex-start; }
.dshpano-v4-sfoot { font-size: 12px; line-height: 18px; color: var(--pano-text-3); }
.dshpano-v4-center .dshpano-turn-head { border-radius: 10px; }
.dshpano-v4-center .dshpano-turn-title { font-size: 13px; }
.dshpano-v4-center .dshpano-proc-empty { border: 1px solid var(--pano-line); border-radius: 12px; background: var(--pano-surface); }
.dshpano-proc-right.dshpano-v4-aside { gap: 8px; }
.dshpano-v4-aside .dshpano-card { padding: 11px 13px; border-radius: 12px; box-shadow: var(--pano-shadow); }
.dshpano-v4-aside .dshpano-card-head { margin-bottom: 6px; }
.dshpano-v4-aside .dshpano-card-mini-title { font-size: 12px; font-weight: 600; color: var(--pano-text-3); letter-spacing: .04em; }
.dshpano-v4-aside .dshpano-card-glyph { display: none; }
.dshpano-v4-aside .dshpano-sysrow { font-size: 12px; line-height: 18px; }
.dshpano-v4-aside .dshpano-goal-obj { font-size: 12px; line-height: 18px; overflow-wrap: anywhere; }
.dshpano-v4-icard.is-empty p { margin: 0; }

/* ── 系统 ─────────────────────────────────────────────────────────────── */
.dshpano-v4-systemhead { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.dshpano-v4-systemtitle { margin: 0; font-size: 15px; line-height: 22px; font-weight: 650; color: var(--pano-text); }
.dshpano-v4-systemsub { font-size: 12px; line-height: 18px; color: var(--pano-text-3); }
.dshpano-v4-groups { display: flex; flex-direction: column; gap: 8px; }
.dshpano-v4-group { background: var(--pano-surface); border: 1px solid var(--pano-line); border-radius: 12px; box-shadow: var(--pano-shadow); overflow: hidden; }
.dshpano-v4-gsummary { display: flex; align-items: center; gap: 12px; width: 100%; padding: 13px 16px; cursor: pointer; list-style: none; text-align: left; }
.dshpano-v4-gsummary::-webkit-details-marker { display: none; }
.dshpano-v4-gsummary:hover .dshpano-v4-gname { color: var(--pano-accent); }
.dshpano-v4-gchev { display: inline-flex; color: var(--pano-text-3); flex: none; transform: rotate(-90deg); transition: transform .12s ease; }
.dshpano-v4-group[open] > .dshpano-v4-gsummary .dshpano-v4-gchev { transform: none; }
.dshpano-v4-gname { font-size: 14px; font-weight: 650; min-width: 64px; color: var(--pano-text); }
.dshpano-v4-gsum { flex: 1 1 auto; min-width: 0; font-size: 12px; line-height: 18px; color: var(--pano-text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpano-v4-gbody { border-top: 1px solid var(--pano-line); padding: 12px 16px 14px; display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; align-items: start; }
.dshpano-v4-gbody .dshpano-syscard { border: 0; box-shadow: none; padding: 0; background: transparent; }
.dshpano-v4-gbody .dshpano-card-head { margin-bottom: 4px; }
.dshpano-v4-gbody .dshpano-card-mini-title { font-size: 13px; }

/* ── 设置 ─────────────────────────────────────────────────────────────── */
.dshpano-v4-settings { max-width: 860px; }
.dshpano-v4-sethead { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.dshpano-v4-subtabs { display: flex; flex-wrap: wrap; gap: 4px; padding: 4px; background: var(--pano-well); border: 1px solid var(--pano-line); border-radius: 12px; margin: 2px 0 14px; }
.dshpano-v4-subtab { display: inline-flex; align-items: center; gap: 6px; border: 1px solid transparent; border-radius: 9px; background: transparent; padding: 6px 11px; font-size: 12px; line-height: 18px; font-weight: 550; color: var(--pano-text-2); cursor: pointer; white-space: nowrap; font-family: inherit; }
.dshpano-v4-subtab:hover { color: var(--pano-text); background: var(--pano-hover); }
.dshpano-v4-subtab[aria-selected="true"] { background: var(--pano-surface); border-color: var(--pano-line); color: var(--pano-text); font-weight: 650; box-shadow: var(--pano-shadow); }
.dshpano-v4-subtabcount { display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px; background: var(--pano-hover); color: var(--pano-text-3); font-size: 12px; line-height: 18px; font-weight: 500; font-variant-numeric: tabular-nums; }
.dshpano-v4-subtab[aria-selected="true"] .dshpano-v4-subtabcount { background: var(--pano-accent-weak); color: var(--pano-accent); }
.dshpano-cfg-readonly { margin-top: 12px; background: var(--pano-surface); border: 1px solid var(--pano-line); border-radius: 12px; padding: 10px 16px 12px; }
.dshpano-cfg-readonly .dshpano-cfg-count { display: block; margin: 0 0 4px; }
.dshpano-v4-setcard { padding: 0; overflow: hidden; }
.dshpano-v4-setrow { display: flex; align-items: center; gap: 24px; padding: 16px 18px; border-top: 1px solid var(--pano-line); }
.dshpano-v4-setrow:first-child { border-top: 0; }
.dshpano-v4-setdesc { flex: 1 1 auto; min-width: 0; }
.dshpano-v4-setname { font-size: 14px; line-height: 20px; font-weight: 600; color: var(--pano-text); }
.dshpano-v4-sethelp { font-size: 12px; line-height: 18px; color: var(--pano-text-3); margin-top: 2px; }
.dshpano-v4-opts { display: flex; align-items: center; gap: 6px; flex: 0 0 auto; flex-wrap: wrap; }
.dshpano-v4-opt { border: 1px solid var(--pano-line); border-radius: 8px; background: var(--pano-surface); padding: 5px 12px; font-size: 12px; line-height: 18px; color: var(--pano-text-2); cursor: pointer; white-space: nowrap; font-family: inherit; }
.dshpano-v4-opt:hover { border-color: var(--pano-accent-line); color: var(--pano-text); }
.dshpano-v4-opt[aria-pressed="true"] { border-color: var(--pano-accent); color: var(--pano-accent); background: var(--pano-accent-weak); font-weight: 600; }
.dshpano-v4-about { margin-top: 14px; display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; font-size: 12px; line-height: 18px; color: var(--pano-text-3); }

/* ── 设置 · DSH 配置 ─────────────────────────────────────────────────── */
.dshpano-cfg { margin-top: 18px; }
.dshpano-cfg-headline { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.dshpano-cfg-shell { padding: 16px 18px; }
.dshpano-cfg-topbar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 6px; }
.dshpano-cfg-count { font-size: 13px; font-weight: 600; color: var(--pano-text); }
.dshpano-cfg-profile { flex: 1 1 auto; min-width: 0; font-size: 12px; line-height: 18px; color: var(--pano-text-3); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpano-cfg-card { background: var(--pano-surface); border: 1px solid var(--pano-line); border-radius: 12px; box-shadow: var(--pano-shadow); padding: 14px 16px 12px; margin-top: 10px; }
.dshpano-cfg-head { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; margin-bottom: 8px; }
.dshpano-cfg-titlewrap { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; min-width: 0; flex: 1 1 auto; }
.dshpano-cfg-title { margin: 0; font-size: 14px; line-height: 20px; font-weight: 650; color: var(--pano-text); }
.dshpano-cfg-ns { font-size: 12px; line-height: 18px; color: var(--pano-text-3); background: var(--pano-hover); border-radius: 6px; padding: 1px 6px; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.dshpano-cfg-rev { font-size: 12px; line-height: 18px; color: var(--pano-text-3); flex: none; }
.dshpano-cfg-field { display: flex; flex-direction: column; gap: 4px; padding: 8px 0; border-top: 1px solid var(--pano-line); }
.dshpano-cfg-field:first-of-type { border-top: 0; }
.dshpano-cfg-label { font-size: 13px; line-height: 19px; font-weight: 550; color: var(--pano-text); }
.dshpano-cfg-input { width: 100%; max-width: 420px; height: 30px; padding: 0 8px; border: 1px solid var(--pano-line); border-radius: 8px; background: var(--pano-surface); color: var(--pano-text); font-size: 13px; font-family: inherit; box-sizing: border-box; }
.dshpano-cfg-input:focus { outline: 2px solid var(--pano-accent-line); outline-offset: 1px; border-color: var(--pano-accent); }
.dshpano-cfg-input:disabled { opacity: .65; cursor: default; }
.dshpano-cfg-check { width: 16px; height: 16px; accent-color: var(--pano-accent); align-self: flex-start; }
.dshpano-cfg-meta { font-size: 12px; line-height: 18px; color: var(--pano-text-3); }
.dshpano-cfg-invalid { font-size: 12px; line-height: 18px; color: var(--pano-err); }
.dshpano-cfg-note { margin: 6px 0 0; font-size: 12px; line-height: 18px; color: var(--pano-text-3); }
.dshpano-cfg-err { margin: 0 0 8px; font-size: 13px; line-height: 19px; color: var(--pano-err); }
.dshpano-cfg-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 10px; }
.dshpano-cfg-msg { margin: 8px 0 0; font-size: 12px; line-height: 18px; color: var(--pano-text-2); }
.dshpano-cfg-msg.is-error { color: var(--pano-err); }
.dshpano-cfg-secretstate { align-self: flex-start; font-size: 12px; line-height: 18px; color: var(--pano-text-2); border: 1px solid var(--pano-line); border-radius: 6px; padding: 1px 8px; }
.dshpano-cfg-json { display: block; max-height: 220px; overflow: auto; margin: 0; padding: 8px 10px; border-radius: 8px; background: var(--pano-hover); font-size: 12px; line-height: 18px; color: var(--pano-text-2); white-space: pre-wrap; word-break: break-word; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.dshpano-cfg-all { margin-top: 12px; background: var(--pano-surface); border: 1px solid var(--pano-line); border-radius: 12px; overflow: hidden; }
.dshpano-cfg-allsummary { cursor: pointer; padding: 12px 16px; font-size: 13px; line-height: 19px; font-weight: 600; color: var(--pano-text-2); list-style: none; }
.dshpano-cfg-allsummary::-webkit-details-marker { display: none; }
.dshpano-cfg-allsummary:hover { color: var(--pano-accent); }
.dshpano-cfg-allbody { border-top: 1px solid var(--pano-line); padding: 8px 16px 14px; }
.dshpano-cfg-entry { border-top: 1px solid var(--pano-line); }
.dshpano-cfg-entry:first-child { border-top: 0; }
.dshpano-cfg-summary { cursor: pointer; padding: 8px 0; display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; font-size: 12px; line-height: 18px; }
.dshpano-cfg-entryid { font-weight: 600; color: var(--pano-text); }
.dshpano-cfg-entryname { color: var(--pano-text-3); overflow-wrap: anywhere; }
.dshpano-cfg-entrytag { margin-left: auto; flex: none; font-size: 12px; color: var(--pano-text-3); border: 1px solid var(--pano-line); border-radius: 6px; padding: 0 6px; }
.dshpano-cfg-pre { margin: 0 0 8px; max-height: 200px; overflow: auto; padding: 8px 10px; border-radius: 8px; background: var(--pano-hover); font-size: 12px; line-height: 18px; color: var(--pano-text-2); white-space: pre-wrap; word-break: break-word; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
/* density: compact = more rows, less air */
.dshpano-root[data-density="compact"] .dshpano-v4-sess { padding: 6px 12px 5px; border-radius: 9px; }
.dshpano-root[data-density="compact"] .dshpano-ws-body { gap: 5px; }
.dshpano-root[data-density="compact"] .dshpano-v4-sess-what { margin: 1px 0 2px 15px; }
.dshpano-root[data-density="compact"] .dshpano-v4-railbtn { padding: 4px 8px; }
.dshpano-root[data-density="compact"] .dshpano-v4-setrow { padding: 10px 16px; }
.dshpano-root[data-density="compact"] .dshpano-v4-gsummary { padding: 9px 14px; }
.dshpano-root[data-density="compact"] .dshpano-v4-now .dshpano-nowbar .dshpano-now-cell { padding: 9px 16px 8px; }
.dshpano-root[data-density="compact"] .dshpano-v4-center { gap: 6px; }
.dshpano-root[data-density="compact"] .dshpano-v4-aside { gap: 6px; }

/* motion (only three: pulse dot, new-entry fade, hover) */
@keyframes dshpano-fade { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .dshpano-root *, .dshpano-root *::before, .dshpano-root *::after { animation: none !important; transition: none !important; }
}

/* v4 responsive */
@media (max-width: 1200px) {
  .dshpano-v4-nowgrid { grid-template-columns: minmax(0, 1fr) 280px; gap: 14px; }
  .dshpano-process.dshpano-v4-process { grid-template-columns: 220px minmax(0, 1fr); }
  .dshpano-v4-aside { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); align-items: start; position: static; max-height: none; overflow: visible; }
}
@media (max-width: 1100px) {
  .dshpano-v4-nowgrid { grid-template-columns: minmax(0, 1fr); }
  .dshpano-v4-nowside { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); align-items: start; }
}
@media (max-width: 900px) {
  .dshpano-process.dshpano-v4-process { grid-template-columns: minmax(0, 1fr); }
  .dshpano-v4-center { order: 1; }
  .dshpano-v4-rail { order: 2; position: static; max-height: 240px; }
  .dshpano-v4-aside { order: 3; }
  .dshpano-v4-tabmeta { display: none; }
  .dshpano-v4-tabrow { align-items: flex-end; }
  .dshpano-v4-now .dshpano-nowbar { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .dshpano-v4-now .dshpano-nowbar .dshpano-now-cell { border-bottom: 1px solid var(--pano-line); }
  .dshpano-v4-now .dshpano-nowbar .dshpano-now-cell:nth-child(2n) { border-right: 0; }
  .dshpano-v4-now .dshpano-nowbar .dshpano-now-cell:nth-child(n+3) { border-bottom: 0; }
  .dshpano-v4-setrow { flex-wrap: wrap; gap: 8px 16px; }
  .dshpano-v4-gsum { white-space: normal; }
}
@media (max-width: 620px) {
  .dshpano-root .dshpano-shell { padding: 14px 12px 20px; }
  .dshpano-v4-subtabs { gap: 2px; padding: 3px; }
  .dshpano-v4-subtab { padding: 5px 8px; }
  .dshpano-v4-brand .dshpano-title { font-size: 22px; line-height: 26px; }
  .dshpano-v4-controls { align-items: flex-start; }
  .dshpano-v4-tabrow { flex-wrap: wrap; }
  .dshpano-tab.dshpano-v4-tab { padding: 8px 10px 10px; }
  .dshpano-v4-gsummary { gap: 8px; padding: 11px 12px; }
  .dshpano-v4-gname { min-width: 0; }
  .dshpano-v4-gbody { padding: 10px 12px 12px; grid-template-columns: minmax(0, 1fr); }
  .dshpano-v4-setrow { padding: 12px 14px; }
  .dshpano-v4-setcard { padding: 0; }
  .dshpano-v4-now .dshpano-nowbar .dshpano-now-cell { padding: 10px 14px 9px; }
  .dshpano-v4-now .dshpano-now-val { font-size: 22px; line-height: 26px; }
  .dshpano-v4-feed .dshpano-feed-head { align-items: flex-start; }
  .dshpano-v4-sess-model { max-width: 130px; }
  .dshpano-v4-about { flex-direction: column; }
  .dshpano-cfg-card { padding: 12px 12px 10px; }
  .dshpano-cfg-input { max-width: none; }
  .dshpano-cfg-profile { white-space: normal; }
}

`

  /** Resolve a localized string, falling back safely if the namespace is missing. */
  function tr(t, key, params) {
    var s
    try {
      s = typeof t === 'function' ? t(key, params) : undefined
    } catch (err) {
      s = undefined
    }
    if (typeof s !== 'string' || s === key) s = zh[key] || en[key] || key
    if (params) {
      for (var name in params) {
        if (Object.prototype.hasOwnProperty.call(params, name)) {
          s = s.split('{' + name + '}').join(String(params[name]))
        }
      }
    }
    return s
  }
  function pad2(n) {
    return n < 10 ? '0' + n : String(n)
  }
  function num(v, d) {
    var x = typeof v === 'number' ? v : Number(v)
    return isFinite(x) ? x : d === undefined ? 0 : d
  }
  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v))
  }
  /** Safe integer percent (0..100). */
  function pctInt(part, whole) {
    if (!(whole > 0)) return 0
    return clamp(Math.round((part / whole) * 100), 0, 100)
  }
  function fmtClock(ts) {
    if (!ts) return '—'
    var d = new Date(ts)
    if (isNaN(d.getTime())) return '—'
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds())
  }
  function fmtClockShort(ts) {
    if (!ts) return '—'
    var d = new Date(ts)
    if (isNaN(d.getTime())) return '—'
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes())
  }
  function fmtDuration(ms, t) {
    var total = Math.max(0, Math.floor((ms || 0) / 1000))
    var h = Math.floor(total / 3600)
    var m = Math.floor((total % 3600) / 60)
    var s = total % 60
    if (h > 0) return m > 0 ? tr(t, 'duration.hm', { h: h, m: m }) : tr(t, 'duration.h', { h: h })
    if (m > 0) return s > 0 ? tr(t, 'duration.ms', { m: m, s: s }) : tr(t, 'duration.m', { m: m })
    return tr(t, 'duration.s', { s: s })
  }
  /** Compact ms formatting for step / tool durations: 840ms, 3.4s, 1m 12s. */
  function fmtMs(ms, t) {
    if (ms === null || ms === undefined || !isFinite(ms)) return '—'
    var v = Math.max(0, ms)
    if (v < 1000) return Math.max(1, Math.round(v)) + 'ms'
    if (v < 60000) return (v / 1000).toFixed(1) + 's'
    var total = Math.floor(v / 1000)
    var h = Math.floor(total / 3600)
    var m = Math.floor((total % 3600) / 60)
    var s = total % 60
    if (h > 0) return t ? tr(t, 'duration.hm', { h: h, m: m }) : h + 'h ' + m + 'm'
    return m + 'm ' + pad2(s) + 's'
  }
  /** Stopwatch style mm:ss for in-progress work. */
  function fmtWatch(ms) {
    var total = Math.max(0, Math.floor((ms || 0) / 1000))
    var h = Math.floor(total / 3600)
    var m = Math.floor((total % 3600) / 60)
    var s = total % 60
    if (h > 0) return h + ':' + pad2(m) + ':' + pad2(s)
    return pad2(m) + ':' + pad2(s)
  }
  function updatedText(now, updatedAt, t) {
    if (!updatedAt) return ''
    var diff = Math.max(0, now - updatedAt)
    if (diff < 5000) return tr(t, 'header.justNow')
    if (diff < 60000) return tr(t, 'header.secondsAgo', { n: Math.floor(diff / 1000) })
    if (diff < 3600000) return tr(t, 'header.minutesAgo', { n: Math.floor(diff / 60000) })
    return tr(t, 'header.updatedAt', { time: fmtClock(updatedAt) })
  }
  function compactNumber(n) {
    var value = Number(n) || 0
    var neg = value < 0
    value = Math.abs(value)
    var out
    if (value < 1000) out = String(Math.round(value))
    else if (value < 1e6) out = String(Math.round(value / 100) / 10) + 'k'
    else if (value < 1e9) out = String(Math.round(value / 1e5) / 10) + 'M'
    else out = String(Math.round(value / 1e8) / 10) + 'B'
    return (neg ? '-' : '') + out
  }
  function fullNumber(n) {
    try {
      return (Number(n) || 0).toLocaleString()
    } catch (err) {
      return String(Number(n) || 0)
    }
  }
  function errorText(error, t) {
    if (!error) return ''
    var e = error
    if (e.code === 'http') return tr(t, 'error.http', { status: e.status })
    if (e.code === 'invalid') return tr(t, 'error.invalid')
    if (e.code === 'network') return tr(t, 'error.network')
    return tr(t, 'error.unknown')
  }
  /** GET the snapshot from the Host. Errors carry a `code` for the UI. */
  async function fetchSnapshot(signal) {
    var res
    try {
      res = await fetch(SNAPSHOT_URL, {
        method: 'GET',
        headers: { accept: 'application/json' },
        cache: 'no-store',
        credentials: 'same-origin',
        signal: signal
      })
    } catch (err) {
      if (err && err.name === 'AbortError') throw err
      var networkError = new Error('network')
      networkError.code = 'network'
      throw networkError
    }
    if (!res.ok) {
      var httpError = new Error('HTTP ' + res.status)
      httpError.code = 'http'
      httpError.status = res.status
      throw httpError
    }
    var json
    try {
      json = await res.json()
    } catch (err) {
      var parseError = new Error('invalid')
      parseError.code = 'invalid'
      throw parseError
    }
    if (!json || typeof json !== 'object' || !Array.isArray(json.sessions)) {
      var invalidError = new Error('invalid')
      invalidError.code = 'invalid'
      throw invalidError
    }
    return json
  }
  var GLYPHS = {
    overview: ['M4 4h7v7H4z', 'M13 4h7v7h-7z', 'M4 13h7v7H4z', 'M13 13h7v7h-7z'],
    refresh: ['M20 11a8 8 0 0 0-14.9-3.5', 'M4 4v4h4', 'M4 13a8 8 0 0 0 14.9 3.5', 'M20 20v-4h-4'],
    chat: ['M4 5.5h16v10.5H9.5L4 20z'],
    branch: ['M6 4v11', 'M6 9c0-2.2 1.8-4 4-4h4.5a3.5 3.5 0 0 1 3.5 3.5V14', 'M6 20a2 2 0 1 0 0-4a2 2 0 0 0 0 4z', 'M18 18a2 2 0 1 0 0-4a2 2 0 0 0 0 4z'],
    job: ['M5 8h14v11H5z', 'M9 8V5h6v3', 'M9 12h6'],
    alert: ['M12 3.5l9 16H3z', 'M12 9v5', 'M12 17h.01'],
    folder: ['M3 7.5a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'],
    chevronRight: ['M9.5 6l6 6l-6 6'],
    chevronDown: ['M6 9.5l6 6l6-6'],
    arrowRight: ['M5 12h14', 'M13 6l6 6l-6 6'],
    arrowUpRight: ['M7 17L17 7', 'M9 7h8v8'],
    user: ['M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8z', 'M5 20c0-3.2 3-5.2 7-5.2s7 2 7 5.2'],
    bot: ['M7 8h10a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z', 'M12 4.5V8', 'M9 12.5h.01', 'M15 12.5h.01', 'M9 16.5h6'],
    wrench: ['M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3l5.3-5.3a4 4 0 0 0 5.4-5.4l-2.7 2.7l-2.3-.6l-.6-2.3z'],
    shield: ['M12 3l8 3v6c0 4.5-3.2 7.4-8 9c-4.8-1.6-8-4.5-8-9V6z', 'M8.5 12l2.5 2.5l4.5-4.5'],
    play: ['M8 5l11 7l-11 7z'],
    flag: ['M6 21V4', 'M6 4h11l-2 4l2 4H6'],
    clock: ['M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18z', 'M12 7v5l3 2'],
    question: ['M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18z', 'M9.3 9a2.7 2.7 0 0 1 5.4 0c0 2-2.7 2-2.7 4', 'M12 17h.01'],
    tokens: ['M12 3l8 5l-8 5l-8-5z', 'M4 12l8 5l8-5', 'M4 16l8 5l8-5'],
    layers: ['M12 3l8 5l-8 5l-8-5z', 'M4 12l8 5l8-5', 'M4 16l8 5l8-5'],
    activity: ['M3 12h4l2.5-7l5 14l2.5-7h4'],
    check: ['M5 12.5l4.5 4.5L19 7'],
    x: ['M6 6l12 12', 'M18 6L6 18'],
    search: ['M11 18a7 7 0 1 0 0-14a7 7 0 0 0 0 14z', 'M20 20l-3.8-3.8'],
    list: ['M8 6h12', 'M8 12h12', 'M8 18h12', 'M4 6h.01', 'M4 12h.01', 'M4 18h.01'],
    dot: ['M12 12h.01']
  }
  var KIND_GLYPH = {
    user: 'user',
    assistant: 'bot',
    'tool-call': 'wrench',
    'tool-error': 'alert',
    approval: 'shield',
    title: 'chat',
    turn: 'flag',
    job: 'play',
    'job-end': 'flag',
    event: 'dot'
  }
  function kindGlyph(kind) {
    return KIND_GLYPH[kind] || 'dot'
  }
  function Glyph(props) {
    var name = props.name || 'dot'
    var size = props.size || 16
    var paths = GLYPHS[name] || GLYPHS.dot
    var children = []
    for (var i = 0; i < paths.length; i++) {
      children.push(h('path', { key: i, d: paths[i] }))
    }
    return h(
      'svg',
      {
        viewBox: '0 0 24 24',
        width: size,
        height: size,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: props.strokeWidth || 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false',
        className: props.className || undefined
      },
      children
    )
  }
  function EntryIcon(props) {
    var raw = typeof props.size === 'number' ? props.size : 18
    var size = Math.max(12, Math.min(30, raw))
    // Knock the pulse out of the filled screen with a mask so the sidebar's own
    // background shows through — works on light and dark themes alike.
    var uid = String(React.useId()).replace(/[^a-zA-Z0-9_-]/g, '')
    var maskId = 'dshpano-entry-cut-' + uid
    return h(
      'svg',
      {
        viewBox: '0 0 24 24',
        width: size,
        height: size,
        fill: 'none',
        'aria-hidden': 'true',
        focusable: 'false'
      },
      h(
        'mask',
        { key: 'mask', id: maskId, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 24, height: 24 },
        h('rect', { x: 0, y: 0, width: 24, height: 24, fill: '#fff' }),
        h('path', { d: 'M5.9 12.9h2.2l1.5-3.5 3.2 6.9 1.6-3.4h2.5', stroke: '#000', strokeWidth: 1.95, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' }),
        h('circle', { cx: 18.1, cy: 7.7, r: 1.15, fill: '#000' })
      ),
      h('rect', { key: 'screen', x: 2.4, y: 4, width: 19.2, height: 16, rx: 5.5, fill: 'currentColor', mask: 'url(#' + maskId + ')' })
    )
  }

  var STATUS_RANK = { waiting: 0, running: 1, background: 2, idle: 3 }
  function isObj(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v)
  }
  function arrOf(v) {
    return Array.isArray(v) ? v : []
  }
  function recOf(v) {
    return isObj(v) ? v : null
  }
  function strOf(v) {
    return v === null || v === undefined ? '' : String(v)
  }
  /** Pending items that genuinely block on the user (continued asks do not). */
  function blockingPendingCount(session) {
    var p = recOf(session && session.pending) || {}
    var approvals = arrOf(p.approvals).length
    var questions = arrOf(p.questions)
    var blocking = 0
    for (var i = 0; i < questions.length; i++) {
      if (questions[i] && questions[i].state !== 'continued') blocking++
    }
    return approvals + blocking
  }
  function pendingInfo(session) {
    var p = recOf(session && session.pending) || {}
    var approvals = arrOf(p.approvals)
    var questions = arrOf(p.questions)
    var queued = arrOf(p.queued)
    var blockingQ = []
    var continuedQ = []
    for (var i = 0; i < questions.length; i++) {
      var q = questions[i]
      if (!q) continue
      if (q.state === 'continued') continuedQ.push(q)
      else blockingQ.push(q)
    }
    return {
      approvals: approvals,
      blockingQ: blockingQ,
      continuedQ: continuedQ,
      queued: queued,
      count: approvals.length + blockingQ.length,
      hasAny: approvals.length + blockingQ.length + continuedQ.length + queued.length > 0
    }
  }
  function shortId(id) {
    var s = String(id || '')
    var m = s.match(/^session-(.{8})/)
    if (m) return m[1]
    return s.slice(0, 8)
  }
  function sessionTitle(session, t) {
    var title = session && session.title ? String(session.title) : ''
    if (session && session.origin === 'subagent') {
      // Subagent "titles" are usually the long delegated prompt. Keep a clean,
      // short label instead of a sentence fragment.
      if (title && title.length <= 34) return title
      return tr(t, 'session.subagentShort', { id: shortId(session.id) })
    }
    return title || tr(t, 'session.noTitle')
  }
  /** Full title (long prompt for subagents), used for tooltips. */
  function modelInfoOf(session) {
    var m = session && session.model
    if (!m && session && session.process && !Array.isArray(session.process)) m = session.process.model
    if (typeof m === 'string') return { id: m, display: lastSeg(m), reasoningEffort: '' }
    if (isObj(m)) {
      var id = String(m.id || m.name || m.model || m.modelId || '')
      var disp = String(m.model || (id.indexOf('/') >= 0 ? lastSeg(id) : id) || '')
      return { id: id, display: disp, reasoningEffort: String(m.reasoningEffort || m.effort || m.reasoning || '') }
    }
    if (session && session.modelName) return { id: String(session.modelName), display: lastSeg(String(session.modelName)), reasoningEffort: '' }
    return { id: '', display: '', reasoningEffort: '' }
  }
  function lastSeg(s) {
    var parts = String(s || '').split('/')
    return parts[parts.length - 1] || String(s || '')
  }
  function tokensOf(session) {
    var tk = recOf(session && session.tokens) || {}
    var input = num(tk.input)
    var output = num(tk.output)
    var cacheRead = num(tk.cacheRead)
    var cacheWrite = num(tk.cacheWrite)
    var total = num(tk.total)
    if (!total) total = input + output + cacheRead + cacheWrite
    return { input: input, output: output, cacheRead: cacheRead, cacheWrite: cacheWrite, total: total }
  }
  function usageOf(u) {
    if (!u && u !== 0) return { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0, known: false }
    if (typeof u === 'number') return { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: num(u), known: u > 0 }
    if (!isObj(u)) return { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0, known: false }
    var input = num(u.input !== undefined ? u.input : u.inputTokens)
    var output = num(u.output !== undefined ? u.output : u.outputTokens)
    var cacheRead = num(u.cacheRead !== undefined ? u.cacheRead : u.cacheReadTokens)
    var cacheWrite = num(u.cacheWrite !== undefined ? u.cacheWrite : u.cacheWriteTokens)
    var total = num(u.total !== undefined ? u.total : u.totalTokens)
    if (!total) total = input + output + cacheRead + cacheWrite
    return { input: input, output: output, cacheRead: cacheRead, cacheWrite: cacheWrite, total: total, known: total > 0 || input + output + cacheRead + cacheWrite > 0 }
  }
  function contextOf(session) {
    var win = num(session && session.contextWindow)
    var pressure = session && session.pressureTokens
    if (!(win > 0) || pressure === null || pressure === undefined || !isFinite(Number(pressure))) return null
    pressure = num(pressure)
    return { pressure: pressure, window: win, pct: clamp(Math.round((pressure / win) * 100), 0, 100) }
  }
  function ctxTone(pct) {
    if (pct >= 85) return 'is-err'
    if (pct >= 70) return 'is-warn'
    return ''
  }
  function processOf(session) {
    var raw = session && session.process
    if (!raw) return null
    var turns = []
    if (Array.isArray(raw)) turns = raw
    else if (isObj(raw) && Array.isArray(raw.turns)) turns = raw.turns
    else return null
    return {
      turns: turns,
      stepCount: isObj(raw) ? num(raw.stepCount) : 0,
      truncated: isObj(raw) ? !!raw.truncated : false,
      windowStartSeq: isObj(raw) ? raw.windowStartSeq : undefined,
      model: isObj(raw) ? raw.model : null
    }
  }
  function stepState(step) {
    if (!step) return 'done'
    if (step.state === 'running' || step.running === true || step.isRunning === true) return 'running'
    if (step.state === 'error' || step.error) return 'error'
    if (step.state === 'done' || step.state === 'completed' || step.state === 'open') return step.state === 'open' ? 'open' : 'done'
    if (step.endedAt != null) return 'done'
    if (step.durationMs != null && step.durationMs >= 0) return 'done'
    return 'running'
  }
  function stepIsRunning(step) {
    return stepState(step) === 'running'
  }
  function toolIsRunning(tool) {
    if (!tool) return false
    if (tool.running === true || tool.isRunning === true || tool.state === 'running') return true
    if (tool.endedAt != null) return false
    if (tool.durationMs != null && tool.isError !== true) return false
    if (tool.state === 'done' || tool.state === 'error' || tool.state === 'completed') return false
    return tool.startedAt != null || tool.endedAt === null
  }
  function stepDuration(step, now) {
    if (!step) return null
    if (step.durationMs != null && isFinite(Number(step.durationMs))) return Math.max(0, num(step.durationMs))
    if (step.startedAt != null && step.endedAt != null) return Math.max(0, num(step.endedAt) - num(step.startedAt))
    if (stepIsRunning(step) && step.startedAt != null) return Math.max(0, now - num(step.startedAt))
    return null
  }
  function toolDuration(tool, now) {
    if (!tool) return null
    if (tool.durationMs != null && isFinite(Number(tool.durationMs))) return Math.max(0, num(tool.durationMs))
    if (tool.startedAt != null && tool.endedAt != null) return Math.max(0, num(tool.endedAt) - num(tool.startedAt))
    if (toolIsRunning(tool) && tool.startedAt != null) return Math.max(0, now - num(tool.startedAt))
    return null
  }
  function turnState(turn) {
    if (!turn) return 'open'
    if (turn.state === 'running' || turn.running === true) return 'running'
    if (turn.state === 'done' || turn.state === 'completed') return 'done'
    if (turn.state === 'error') return 'error'
    if (turn.endedAt != null) return 'done'
    if (turn.state === 'open') return 'open'
    return 'open'
  }
  function turnDuration(turn, now) {
    if (!turn) return null
    if (turn.durationMs != null && isFinite(Number(turn.durationMs))) return Math.max(0, num(turn.durationMs))
    if (turn.startedAt != null && turn.endedAt != null) return Math.max(0, num(turn.endedAt) - num(turn.startedAt))
    if (turnState(turn) === 'running' && turn.startedAt != null) return Math.max(0, now - num(turn.startedAt))
    return null
  }
  function turnToolCount(turn) {
    var steps = arrOf(turn && turn.steps)
    var n = 0
    for (var i = 0; i < steps.length; i++) n += arrOf(steps[i] && steps[i].tools).length
    return n
  }
  function turnUsage(turn) {
    if (!turn) return { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0, known: false }
    var u = usageOf(turn.usage)
    if (u.total > 0) return u
    var steps = arrOf(turn.steps)
    var sum = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0, known: false }
    for (var i = 0; i < steps.length; i++) {
      var su = usageOf(steps[i] && steps[i].usage)
      if (su.total > 0) sum.known = true
      sum.input += su.input
      sum.output += su.output
      sum.cacheRead += su.cacheRead
      sum.cacheWrite += su.cacheWrite
      sum.total += su.total
    }
    return sum
  }
  function turnHasError(turn) {
    if (!turn) return false
    var steps = arrOf(turn.steps)
    for (var i = 0; i < steps.length; i++) {
      var st = steps[i]
      if (stepState(st) === 'error') return true
      var tools = arrOf(st && st.tools)
      for (var j = 0; j < tools.length; j++) if (tools[j] && tools[j].isError) return true
    }
    return false
  }

  /** Normalised process summary. Falls back to computing from process steps. */
  function summaryOf(session, now) {
    var snap = session || {}
    var ps = isObj(snap.processSummary) ? snap.processSummary : null
    var p = processOf(snap)
    var out = { turns: 0, steps: 0, toolCalls: 0, toolErrors: 0, modelMs: 0, toolMs: 0, waitingMs: 0, otherMs: 0, totalMs: 0, currentTurnMs: 0, known: false, hasErrors: false }
    if (ps) {
      out.turns = num(ps.turns)
      out.steps = num(ps.steps)
      out.toolCalls = num(ps.toolCalls !== undefined ? ps.toolCalls : ps.tools)
      out.toolErrors = num(ps.toolErrors !== undefined ? ps.toolErrors : ps.errors)
      out.modelMs = num(ps.modelMs)
      out.toolMs = num(ps.toolMs)
      out.waitingMs = num(ps.waitingMs)
      out.otherMs = num(ps.otherMs)
      out.totalMs = num(ps.totalMs !== undefined ? ps.totalMs : ps.durationMs)
      out.currentTurnMs = num(ps.currentTurnMs)
      out.known = true
    }
    if (p && p.turns && p.turns.length) {
      var totalSteps = 0,
        totalTools = 0,
        totalErrors = 0,
        calcModel = 0,
        calcTool = 0,
        calcWait = 0
      for (var i = 0; i < p.turns.length; i++) {
        var turn = p.turns[i] || {}
        var st = arrOf(turn.steps)
        totalSteps += st.length
        for (var j = 0; j < st.length; j++) {
          var s = st[j] || {}
          var tl = arrOf(s.tools)
          totalTools += tl.length
          for (var k = 0; k < tl.length; k++) if (tl[k] && tl[k].isError) totalErrors++
          calcModel += num(s.modelMs)
          calcTool += num(s.toolMs)
          calcWait += num(s.waitingMs)
        }
      }
      if (!ps || (!out.steps && !out.turns && !out.toolCalls && !out.modelMs && !out.toolMs)) {
        out.turns = p.turns.length
        out.steps = totalSteps
        out.toolCalls = totalTools
        out.toolErrors = totalErrors
        out.modelMs = calcModel
        out.toolMs = calcTool
        out.waitingMs = calcWait
        out.known = true
      }
      if (!out.modelMs) out.modelMs = calcModel
      if (!out.toolMs) out.toolMs = calcTool
      if (!out.waitingMs) out.waitingMs = calcWait
      if (!out.turns) out.turns = p.turns.length
      if (!out.steps) out.steps = totalSteps
      if (!out.toolCalls) out.toolCalls = totalTools
    }
    var lastTurn = p && p.turns && p.turns.length ? p.turns[p.turns.length - 1] : null
    if (!out.currentTurnMs && lastTurn) out.currentTurnMs = num(turnDuration(lastTurn, now))
    if (!out.totalMs) out.totalMs = out.modelMs + out.toolMs + out.waitingMs
    out.hasErrors = out.toolErrors > 0
    return out
  }
  function elapsedOf(session, now, p) {
    if (session && session.activeSince) {
      var since = num(session.activeSince)
      if (since > 0) return Math.max(0, now - since)
    }
    if (p && p.turns && p.turns.length) {
      var last = p.turns[p.turns.length - 1]
      var d = turnDuration(last, now)
      if (d != null) return d
    }
    return 0
  }

  function emptyBucket(t) {
    return { t: t, steps: 0, tools: 0, errors: 0, tokens: 0, calls: [], usage: null }
  }
  /** Accumulate a bucket's usage breakdown (raw host buckets carry it; derived ones do not). */
  function addBucketUsage(slot, u) {
    var uu = recOf(u)
    if (!uu) return
    if (!slot.usage) slot.usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 }
    slot.usage.input += num(uu.input)
    slot.usage.output += num(uu.output)
    slot.usage.cacheRead += num(uu.cacheRead)
    slot.usage.cacheWrite += num(uu.cacheWrite)
    slot.usage.total += num(uu.total) || num(uu.input) + num(uu.output) + num(uu.cacheRead) + num(uu.cacheWrite)
    return
  }
  function normalizeActivity(data, sessions, generatedAt) {
    var snap = data || {}
    var stats = isObj(snap.stats) ? snap.stats : {}
    var raw = isObj(stats.activity) ? stats.activity : null
    var bucketMs = raw && num(raw.bucketMs) > 0 ? num(raw.bucketMs) : 60000
    var src = []
    var derived = false
    if (raw && Array.isArray(raw.buckets) && raw.buckets.length) src = raw.buckets
    if (!src.length) {
      var merged = {}
      for (var i = 0; i < sessions.length; i++) {
        var a = sessions[i] && sessions[i].activity
        if (!a || !Array.isArray(a.buckets)) continue
        if (num(a.bucketMs) > 0 && !raw) bucketMs = num(a.bucketMs)
        for (var j = 0; j < a.buckets.length; j++) {
          var b = a.buckets[j] || {}
          var key = Number(b.t) || 0
          if (!merged[key]) merged[key] = emptyBucket(key)
          merged[key].steps += num(b.steps)
          merged[key].tools += num(b.tools)
          merged[key].errors += num(b.errors)
          merged[key].tokens += num(b.tokens)
          addBucketUsage(merged[key], b.usage)
          if (Array.isArray(b.calls)) merged[key].calls = merged[key].calls.concat(b.calls)
        }
      }
      for (var mk in merged) if (Object.prototype.hasOwnProperty.call(merged, mk)) src.push(merged[mk])
    }
    var t0 = generatedAt || Date.now()
    if (!src.length) {
      var tl = arrOf(snap.timeline)
      if (tl.length) {
        src = tl
        derived = true
      }
    }
    if (!src.length) return { buckets: [], bucketMs: bucketMs, hasData: false, derived: false, totalSteps: 0, totalTools: 0, totalErrors: 0, totalTokens: 0 }
    var lastT = Math.floor(t0 / bucketMs) * bucketMs
    if (!derived) {
      var maxT = 0
      for (var m = 0; m < src.length; m++) {
        var bt = num(src[m] && src[m].t)
        if (bt > maxT) maxT = bt
      }
      if (maxT > 0) lastT = Math.floor(maxT / bucketMs) * bucketMs
    }
    var slots = []
    for (var s = 0; s < 30; s++) slots.push(emptyBucket(lastT - (29 - s) * bucketMs))
    if (derived) {
      for (var k = 0; k < src.length; k++) {
        var item = src[k] || {}
        var at = num(item.at)
        if (!at) continue
        var idx = 29 - Math.floor((lastT - at) / bucketMs)
        if (idx < 0 || idx > 29) continue
        var kind = item.kind || 'event'
        if (kind === 'tool-call' || kind === 'tool-error' || kind === 'tool') slots[idx].tools++
        else if (kind === 'assistant' || kind === 'turn' || kind === 'step') slots[idx].steps++
        if (kind === 'tool-error') slots[idx].errors++
        slots[idx].tokens += num(item.tokens)
        if ((kind === 'tool-call' || kind === 'tool-error') && item.title) {
          var calls = slots[idx].calls
          var found = null
          for (var c = 0; c < calls.length; c++)
            if (calls[c].name === item.title) {
              found = calls[c]
              break
            }
          if (found) found.count++
          else calls.push({ name: strOf(item.title), count: 1 })
        }
      }
    } else {
      for (var r = 0; r < src.length; r++) {
        var bb = src[r] || {}
        var t = num(bb.t)
        if (!t) continue
        var idx2 = 29 - Math.round((lastT - t) / bucketMs)
        if (idx2 < 0 || idx2 > 29) continue
        slots[idx2].steps += num(bb.steps)
        slots[idx2].tools += num(bb.tools)
        slots[idx2].errors += num(bb.errors)
        slots[idx2].tokens += num(bb.tokens)
        addBucketUsage(slots[idx2], bb.usage)
        if (Array.isArray(bb.calls)) {
          for (var cc = 0; cc < bb.calls.length; cc++) {
            var cobj = bb.calls[cc] || {}
            var cname = cobj.name || cobj.tool || cobj.label
            if (!cname) continue
            var existing = null
            for (var e = 0; e < slots[idx2].calls.length; e++)
              if (slots[idx2].calls[e].name === cname) {
                existing = slots[idx2].calls[e]
                break
              }
            if (existing) existing.count += num(cobj.count) || 1
            else slots[idx2].calls.push({ name: String(cname), count: num(cobj.count) || 1 })
          }
        }
      }
    }
    var totalSteps = 0,
      totalTools = 0,
      totalErrors = 0,
      totalTokens = 0
    for (var x = 0; x < slots.length; x++) {
      totalSteps += slots[x].steps
      totalTools += slots[x].tools
      totalErrors += slots[x].errors
      totalTokens += slots[x].tokens
    }
    return {
      buckets: slots,
      bucketMs: bucketMs,
      hasData: totalSteps + totalTools + totalTokens > 0,
      derived: derived,
      totalSteps: totalSteps,
      totalTools: totalTools,
      totalErrors: totalErrors,
      totalTokens: totalTokens
    }
  }
  function deriveView(data, now) {
    var snap = data || {}
    var sessions = arrOf(snap.sessions)
    var workspaces = arrOf(snap.workspaces)
    var jobs = arrOf(snap.jobs)
    var stats = isObj(snap.stats) ? snap.stats : {}
    var top = [],
      subs = []
    for (var i = 0; i < sessions.length; i++) {
      if (sessions[i].origin === 'subagent') subs.push(sessions[i])
      else top.push(sessions[i])
    }
    var running = 0,
      waiting = 0,
      background = 0
    for (var j = 0; j < top.length; j++) {
      if (top[j].status === 'running') running++
      else if (top[j].status === 'waiting') waiting++
      else if (top[j].status === 'background') background++
    }
    var activeSub = 0
    for (var k = 0; k < subs.length; k++) if (subs[k].status !== 'idle') activeSub++
    var activeJobs = 0,
      stoppingJobs = 0
    for (var m = 0; m < jobs.length; m++) {
      if (jobs[m].status === 'running') activeJobs++
      else if (jobs[m].status === 'stopping') stoppingJobs++
    }
    var pendingApprovals = 0,
      pendingQuestions = 0
    for (var pi = 0; pi < sessions.length; pi++) {
      var info = pendingInfo(sessions[pi])
      pendingApprovals += info.approvals.length
      pendingQuestions += info.blockingQ.length
    }
    if (stats.pendingApprovals !== undefined || stats.pendingQuestions !== undefined) {
      pendingApprovals = num(stats.pendingApprovals)
      pendingQuestions = num(stats.pendingQuestions)
    }
    var activity = normalizeActivity(snap, sessions, num(snap.generatedAt) || now)
    // KPI reads the SAME 30-minute buckets as the Activity pulse — never
    // stats.steps/toolCalls/toolErrors, which are the retained-process window
    // (up to 4 turns / 40 steps) and used to disagree with the pulse on screen.
    var kpiSteps = activity.totalSteps
    var kpiTools = activity.totalTools
    var kpiErrors = activity.totalErrors
    var hasBuckets = activity.buckets && activity.buckets.length > 0
    var kpiTokens = hasBuckets ? activity.totalTokens : isObj(stats.tokensToday) ? num(stats.tokensToday.total) : activity.totalTokens
    // Breakdown of that same 30-minute window. Older hosts only send a scalar
    // total; then the hint falls back to that total (never to the all-time
    // session sum, which is a different scope).
    var kpiUsage30 = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0, known: false }
    var u30 = null
    for (var ku = 0; ku < activity.buckets.length; ku++) {
      u30 = activity.buckets[ku] && activity.buckets[ku].usage
      if (isObj(u30)) {
        kpiUsage30.input += num(u30.input)
        kpiUsage30.output += num(u30.output)
        kpiUsage30.cacheRead += num(u30.cacheRead)
        kpiUsage30.cacheWrite += num(u30.cacheWrite)
        kpiUsage30.known = true
      }
    }
    if (kpiUsage30.known) kpiUsage30.total = kpiUsage30.input + kpiUsage30.output + kpiUsage30.cacheRead + kpiUsage30.cacheWrite
    if (!kpiUsage30.known && isObj(stats.tokens30m)) {
      kpiUsage30.input = num(stats.tokens30m.input)
      kpiUsage30.output = num(stats.tokens30m.output)
      kpiUsage30.cacheRead = num(stats.tokens30m.cacheRead)
      kpiUsage30.cacheWrite = num(stats.tokens30m.cacheWrite)
      kpiUsage30.total = num(stats.tokens30m.total) || kpiUsage30.input + kpiUsage30.output + kpiUsage30.cacheRead + kpiUsage30.cacheWrite
      kpiUsage30.known = true
    }
    if (!kpiUsage30.known) kpiUsage30.total = kpiTokens
    var todayUsage = isObj(stats.tokensToday)
      ? { input: num(stats.tokensToday.input), output: num(stats.tokensToday.output), cacheRead: num(stats.tokensToday.cacheRead), cacheWrite: num(stats.tokensToday.cacheWrite) }
      : null
    var tokenScope = 'sessions'
    var tokenRaw = null
    if (isObj(stats.tokenTotals)) {
      tokenRaw = stats.tokenTotals
      tokenScope = 'total'
    } else if (isObj(stats.tokensToday)) {
      tokenRaw = stats.tokensToday
      tokenScope = 'today'
    }
    if (!tokenRaw) {
      var agg = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 }
      for (var ti = 0; ti < sessions.length; ti++) {
        var tk = tokensOf(sessions[ti])
        agg.input += tk.input
        agg.output += tk.output
        agg.cacheRead += tk.cacheRead
        agg.cacheWrite += tk.cacheWrite
        agg.total += tk.total
      }
      tokenRaw = agg
    }
    var tokens = { input: num(tokenRaw.input), output: num(tokenRaw.output), cacheRead: num(tokenRaw.cacheRead), cacheWrite: num(tokenRaw.cacheWrite), total: num(tokenRaw.total) }
    if (!tokens.total) tokens.total = tokens.input + tokens.output + tokens.cacheRead + tokens.cacheWrite
    var summModel = 0,
      summTool = 0,
      summWait = 0,
      summOther = 0
    for (var si = 0; si < sessions.length; si++) {
      var sm = summaryOf(sessions[si], now)
      summModel += sm.modelMs
      summTool += sm.toolMs
      summWait += sm.waitingMs
      summOther += sm.otherMs
    }
    var modelMs = stats.modelMs !== undefined ? num(stats.modelMs) : summModel
    var toolMs = stats.toolMs !== undefined ? num(stats.toolMs) : summTool
    var waitingMs = stats.waitingMs !== undefined ? num(stats.waitingMs) : summWait
    var otherMs = stats.otherMs !== undefined ? num(stats.otherMs) : summOther
    var mix = { modelMs: modelMs, toolMs: toolMs, waitingMs: waitingMs, otherMs: otherMs, totalMs: stats.totalMs !== undefined ? num(stats.totalMs) : 0, sum: 0 }
    mix.sum = modelMs + toolMs + waitingMs + otherMs
    var activeSessions = stats.activeSessions !== undefined ? num(stats.activeSessions) : running + waiting + background
    // Local-day roll-up. Hosts that know the day send stats.today; older
    // snapshots only carry tokensToday, so sessions/turns/steps stay unknown
    // (null) rather than silently being reported as zero.
    var today = null
    var stToday = stats.today
    if (isObj(stToday)) {
      var tu = isObj(stToday.usage) ? stToday.usage : {}
      var todaySessions = 0
      for (var ts = 0; ts < sessions.length; ts++) {
        var td = sessions[ts].today
        if (
          sessions[ts].origin !== 'subagent' &&
          isObj(td) &&
          (num(td.turns) > 0 || num(td.steps) > 0 || num(td.toolCalls) > 0 || num(td.toolErrors) > 0 || num(recOf(td.usage)?.total) > 0)
        )
          todaySessions++
      }
      today = {
        sessions: todaySessions,
        turns: num(stToday.turns),
        steps: num(stToday.steps),
        toolCalls: num(stToday.toolCalls),
        toolErrors: num(stToday.toolErrors),
        usage: { input: num(tu.input), output: num(tu.output), cacheRead: num(tu.cacheRead), cacheWrite: num(tu.cacheWrite) }
      }
    } else if (isObj(stats.tokensToday)) {
      today = {
        sessions: null,
        turns: null,
        steps: null,
        toolCalls: null,
        toolErrors: null,
        usage: {
          input: num(stats.tokensToday.input),
          output: num(stats.tokensToday.output),
          cacheRead: num(stats.tokensToday.cacheRead),
          cacheWrite: num(stats.tokensToday.cacheWrite)
        }
      }
    }
    // v3.2.0: goal roll-up from the per-session goal projection (null when the
    // host does not send goal data at all, so the UI can hide rather than fake 0).
    var goalItems = []
    var goalSummary = { total: 0, active: 0, paused: 0, blocked: 0, complete: 0 }
    for (var gi = 0; gi < sessions.length; gi++) {
      var gs = sessions[gi]
      var gv = gs && gs.goal
      if (!isObj(gv)) continue
      var gphase = strOf(gv.phase) || 'active'
      goalSummary.total++
      if (goalSummary[gphase] !== undefined) goalSummary[gphase]++
      goalItems.push({
        sessionId: gs.id,
        title: gs.title || '',
        objective: gv.objective || '',
        phase: gphase,
        roundsStarted: num(gv.roundsStarted),
        maxGoalRounds: num(gv.maxGoalRounds),
        blockedReason: gv.blockedReason || null
      })
    }
    goalItems.sort(function (a, b) {
      return (a.phase === 'blocked' ? 0 : a.phase === 'active' ? 1 : 2) - (b.phase === 'blocked' ? 0 : b.phase === 'active' ? 1 : 2)
    })
    return {
      sessions: sessions,
      workspaces: workspaces,
      jobs: jobs,
      stats: stats,
      goals: goalItems,
      goalSummary: goalSummary,
      top: top,
      subs: subs,
      counts: {
        running: running,
        waiting: waiting,
        background: background,
        activeSessions: activeSessions,
        subagents: subs.length,
        activeSubagents: activeSub,
        activeJobs: activeJobs,
        stoppingJobs: stoppingJobs,
        pendingApprovals: pendingApprovals,
        pendingQuestions: pendingQuestions,
        pending: pendingApprovals + pendingQuestions
      },
      activity: activity,
      kpi: { steps: kpiSteps, toolCalls: kpiTools, toolErrors: kpiErrors, tokens: kpiTokens, usage30: kpiUsage30, todayUsage: todayUsage, hasBuckets: hasBuckets },
      tokens: tokens,
      tokenScope: tokenScope,
      mix: mix,
      today: today
    }
  }
  /** Children (subagents) of a session, active first then recent. */
  function sessionSort(a, b) {
    var ra = STATUS_RANK[a.status || ''] === undefined ? 9 : STATUS_RANK[a.status || '']
    var rb = STATUS_RANK[b.status || ''] === undefined ? 9 : STATUS_RANK[b.status || '']
    if (ra !== rb) return ra - rb
    return (b.lastEventAt || 0) - (a.lastEventAt || 0)
  }

  // ── Small visual primitives ──────────────────────────────────────────────
  function KpiRow(props) {
    var d = props.derived
    var t = props.t
    var onFilter = props.onFilter
    var c = d.counts
    var today = d.today
    var errorCount = d.kpi.toolErrors
    // Context pressure is a warning state, not a fifth KPI. Count tight
    // sessions so the "异常" cell can double as the tight filter entry.
    var tight = []
    for (var ci = 0; ci < d.sessions.length; ci++) {
      var csess = d.sessions[ci]
      if (!csess || csess.origin === 'subagent') continue
      var cctx = contextOf(csess)
      if (cctx && cctx.pct >= 85) tight.push({ id: csess.id, title: sessionTitle(csess, t), pct: cctx.pct })
    }
    var pending = c.pending
    var pendingHint = pending > 0 ? tr(t, 'kpi.pendingHint', { approvals: c.pendingApprovals, questions: c.pendingQuestions }) : tr(t, 'kpi.pendingNone')
    var runningHint = tr(t, 'now.runningHint', { subagents: c.activeSubagents, jobs: c.activeJobs })
    var doneValue = today && today.turns !== null && today.turns !== undefined ? fullNumber(today.turns) : '—'
    var doneHint =
      today && today.turns !== null && today.turns !== undefined
        ? tr(t, 'now.doneHint', { steps: fullNumber(today.steps), tools: fullNumber(today.toolCalls) })
        : tr(t, 'today.unavailable')
    var errHint =
      errorCount > 0 ? tr(t, 'now.errorHint', { n: errorCount }) + (tight.length > 0 ? ' · ' + tr(t, 'kpi.contextTight', { n: tight.length }) : '') : tr(t, 'now.errorNone')
    var errCell =
      tight.length > 0
        ? h(
            'button',
            {
              type: 'button',
              className: 'dshpano-now-cell is-error is-clickable',
              onClick: function () {
                if (typeof onFilter === 'function') onFilter('tight')
              },
              'aria-label':
                tr(t, 'kpi.contextTight', { n: tight.length }) +
                ': ' +
                tight
                  .map(function (x) {
                    return x.title + ' ' + x.pct + '%'
                  })
                  .join(', '),
              title: tr(t, 'kpi.contextTightHint')
            },
            nowCellBody(tr(t, 'now.error'), 'alert', String(errorCount), tr(t, 'now.errorUnit'), errHint)
          )
        : h(
            'div',
            { className: 'dshpano-now-cell' + (errorCount > 0 ? ' is-error' : '') },
            nowCellBody(tr(t, 'now.error'), 'alert', String(errorCount), tr(t, 'now.errorUnit'), errHint)
          )
    return h(
      'section',
      { className: 'dshpano-now dshpano-nowbar', 'aria-label': tr(t, 'kpi.nowAria') },
      pending > 0
        ? h(
            'button',
            {
              type: 'button',
              className: 'dshpano-now-cell is-pending is-hot is-clickable',
              onClick: function () {
                if (typeof onFilter === 'function') onFilter('waiting')
              },
              'aria-label': tr(t, 'kpi.pendingGo', { n: pending }) + ' — ' + pendingHint,
              title: tr(t, 'kpi.pendingGo', { n: pending })
            },
            nowCellBody(tr(t, 'kpi.pending'), 'alert', String(pending), tr(t, 'now.itemsUnit'), pendingHint, true)
          )
        : h('div', { className: 'dshpano-now-cell is-pending' }, nowCellBody(tr(t, 'kpi.pending'), 'shield', '0', tr(t, 'now.itemsUnit'), pendingHint)),
      h('div', { className: 'dshpano-now-cell' }, nowCellBody(tr(t, 'now.running'), 'overview', String(c.running), tr(t, 'now.sessionsUnit'), runningHint)),
      h('div', { className: 'dshpano-now-cell' }, nowCellBody(tr(t, 'now.doneToday'), 'check', doneValue, tr(t, 'now.turnsUnit'), doneHint)),
      errCell
    )
  }
  function nowCellBody(label, glyph, value, unit, hint, withArrow) {
    return [
      h(
        'div',
        { key: 'cap', className: 'dshpano-now-cap' },
        h('span', { className: 'dshpano-now-dot', 'aria-hidden': 'true' }),
        h('span', { className: 'dshpano-kpi-icon', 'aria-hidden': 'true' }, h(Glyph, { name: glyph, size: 13 })),
        h('span', null, label),
        withArrow ? h('span', { className: 'dshpano-now-go', 'aria-hidden': 'true' }, '→') : null
      ),
      h('div', { key: 'val', className: 'dshpano-now-val' }, value, unit ? h('span', { className: 'dshpano-now-unit' }, unit) : null),
      h('div', { key: 'hint', className: 'dshpano-now-hint', title: hint }, hint)
    ]
  }
  // ── Activity pulse chart ────────────────────────────────────────────────
  function ActivityPulse(props) {
    var act = props.activity
    var t = props.t
    var buckets = act.buckets || []
    var hoverState = React.useState(-1)
    var hoverIdx = hoverState[0]
    var setHoverIdx = hoverState[1]
    var n = buckets.length
    var VB_W = 600,
      VB_H = 68
    var step = n > 0 ? VB_W / n : VB_W
    var barW = Math.max(3, step - 4)
    var maxVal = 1
    for (var i = 0; i < n; i++) {
      var total = (buckets[i].steps || 0) + (buckets[i].tools || 0)
      if (total > maxVal) maxVal = total
    }
    // nice y max
    var yMax = niceCeil(maxVal)
    var plotH = 58
    var baseY = 62
    var bars = []
    for (var k = 0; k < n; k++) {
      var b = buckets[k] || emptyBucket(0)
      var x = k * step + (step - barW) / 2
      var hSteps = b.steps > 0 ? Math.max(1.5, (b.steps / yMax) * plotH) : 0
      var hTools = b.tools > 0 ? Math.max(1.5, (b.tools / yMax) * plotH) : 0
      var yTools = baseY - hSteps - hTools
      if (hSteps > 0)
        bars.push(
          h('rect', { key: 's' + k, className: 'dshpano-pbar-steps', x: x.toFixed(2), y: (baseY - hSteps).toFixed(2), width: barW.toFixed(2), height: hSteps.toFixed(2), rx: 1.2 })
        )
      if (hTools > 0)
        bars.push(h('rect', { key: 't' + k, className: 'dshpano-pbar-tools', x: x.toFixed(2), y: yTools.toFixed(2), width: barW.toFixed(2), height: hTools.toFixed(2), rx: 1.2 }))
      if (b.errors > 0) {
        bars.push(h('circle', { key: 'e' + k, className: 'dshpano-pbar-err', cx: (x + barW / 2).toFixed(2), cy: Math.max(3, yTools - 4).toFixed(2), r: 2.4 }))
      }
      if (hoverIdx === k)
        bars.push(h('rect', { key: 'h' + k, className: 'dshpano-pbar-hover', x: (k * step - 1).toFixed(2), y: 0, width: (step + 2).toFixed(2), height: VB_H, rx: 3 }))
      // Bind the bucket index per column. (A directly captured loop var used to
      // leave every handler pointing at index n, so hover state went out of
      // range and the tooltip never rendered.)
      bars.push(
        h(
          'rect',
          Object.assign(
            {
              key: 'hit' + k,
              className: 'dshpano-phit',
              x: (k * step).toFixed(2),
              y: 0,
              width: step.toFixed(2),
              height: VB_H
            },
            hoverHandlers(k)
          )
        )
      )
    }
    function hoverHandlers(idx) {
      return {
        onMouseEnter: function () {
          setHoverIdx(idx)
        },
        onMouseMove: function () {
          setHoverIdx(idx)
        },
        onMouseLeave: function () {
          setHoverIdx(function (cur) {
            return cur === idx ? -1 : cur
          })
        }
      }
    }
    function onPulseKeyDown(event) {
      if (!n) return
      var cur = hoverIdx >= 0 ? hoverIdx : n - 1
      var next = null
      if (event.key === 'ArrowLeft') next = Math.max(0, cur - 1)
      else if (event.key === 'ArrowRight') next = Math.min(n - 1, cur + 1)
      else if (event.key === 'Home') next = 0
      else if (event.key === 'End') next = n - 1
      else if (event.key === 'Escape') {
        setHoverIdx(-1)
        return
      }
      if (next === null) return
      event.preventDefault()
      setHoverIdx(next)
    }
    var yTicks = [0, Math.round(yMax / 2), yMax]
    var xTicks = []
    for (var xi = 0; xi < n; xi++) {
      var ago = n - 1 - xi
      if (ago === 0 || ago === 5 || ago === 10 || ago === 15 || ago === 20 || ago === 25 || ago === 29) {
        xTicks.push({ idx: xi, label: ago === 0 ? tr(t, 'activity.now') : String(ago) })
      }
    }
    var peakIdx = -1,
      peakVal = 0
    for (var pi = 0; pi < n; pi++) {
      var pv = (buckets[pi].steps || 0) + (buckets[pi].tools || 0)
      if (pv > peakVal) {
        peakVal = pv
        peakIdx = pi
      }
    }
    var aria =
      peakIdx >= 0 && peakVal > 0
        ? tr(t, 'activity.ariaPeak', { steps: act.totalSteps, tools: act.totalTools, errors: act.totalErrors, time: fmtClockShort(buckets[peakIdx].t) })
        : tr(t, 'activity.aria', { steps: act.totalSteps || 0, tools: act.totalTools || 0, errors: act.totalErrors || 0 })
    var hovered = hoverIdx >= 0 && hoverIdx < n ? buckets[hoverIdx] : null
    var tipLeft = hoverIdx >= 0 ? clamp(((hoverIdx + 0.5) / Math.max(1, n)) * 100, 12, 88) : 0
    return h(
      'section',
      { className: 'dshpano-card dshpano-pulse-card', 'aria-label': tr(t, 'activity.title') },
      h(
        'div',
        { className: 'dshpano-pulse-head' },
        h(
          'div',
          { className: 'dshpano-pulse-title-wrap' },
          h(
            'div',
            { className: 'dshpano-pulse-title-line' },
            h('h2', { className: 'dshpano-pulse-title' }, tr(t, 'activity.title')),
            h('span', { className: 'dshpano-pulse-sub' }, tr(t, 'activity.subtitle'))
          )
        ),
        h(
          'div',
          { className: 'dshpano-legend' },
          h('span', { className: 'dshpano-legend-item' }, h('span', { className: 'dshpano-swatch is-model', 'aria-hidden': 'true' }), tr(t, 'activity.legend.model')),
          h('span', { className: 'dshpano-legend-item' }, h('span', { className: 'dshpano-swatch is-tools', 'aria-hidden': 'true' }), tr(t, 'activity.legend.tools')),
          h('span', { className: 'dshpano-legend-item' }, h('span', { className: 'dshpano-swatch is-err', 'aria-hidden': 'true' }), tr(t, 'activity.legend.errors'))
        )
      ),
      h(
        'div',
        { className: 'dshpano-pulse-body' },
        h(
          'div',
          { className: 'dshpano-pulse-yaxis', 'aria-hidden': 'true' },
          yTicks.map(function (v, yti) {
            return h(
              'span',
              { key: yti, className: 'dshpano-pulse-ytick', style: { top: baseY - (v / yMax) * plotH + 'px', transform: 'translateY(-50%)' } },
              v > 0 ? compactNumber(v) : '0'
            )
          })
        ),
        h(
          'div',
          { className: 'dshpano-pulse-plot' },
          h(
            'svg',
            {
              className: 'dshpano-pulse-svg',
              viewBox: '0 0 ' + VB_W + ' ' + VB_H,
              preserveAspectRatio: 'none',
              role: 'img',
              'aria-label': aria + ' ' + tr(t, 'activity.kbHint'),
              tabIndex: 0,
              focusable: 'true',
              onKeyDown: onPulseKeyDown,
              onFocus: function () {
                if (hoverIdx < 0 && n > 0) setHoverIdx(n - 1)
              },
              onBlur: function () {
                setHoverIdx(-1)
              }
            },
            [4, 33, 62].map(function (y, gi) {
              return h('line', { key: 'g' + gi, className: 'dshpano-pgrid', x1: 0, y1: y, x2: VB_W, y2: y })
            }),
            bars
          ),
          !act.hasData ? h('div', { className: 'dshpano-pulse-empty' }, tr(t, 'activity.empty')) : null,
          hovered
            ? h(
                'div',
                { className: 'dshpano-pulse-tip', style: { left: tipLeft + '%' }, role: 'status', 'aria-live': 'polite' },
                h(
                  'div',
                  { className: 'dshpano-pulse-tip-title' },
                  tr(t, 'activity.tooltipTime', { from: fmtClockShort(hovered.t), to: fmtClockShort((hovered.t || 0) + (act.bucketMs || 60000)) })
                ),
                h(
                  'div',
                  { className: 'dshpano-pulse-tip-row' },
                  h('span', { className: 'dshpano-swatch is-model' }),
                  h('span', null, tr(t, 'activity.tooltipSteps', { n: hovered.steps })),
                  h('span', { className: 'dshpano-swatch is-tools' }),
                  h('span', null, tr(t, 'activity.tooltipTools', { n: hovered.tools })),
                  hovered.errors > 0 ? h('span', { className: 'dshpano-swatch is-err' }) : null,
                  hovered.errors > 0 ? h('span', null, tr(t, 'activity.tooltipErrors', { n: hovered.errors })) : null
                ),
                hovered.tokens > 0 ? h('div', { className: 'dshpano-pulse-tip-meta' }, tr(t, 'activity.tooltipTokens', { n: fullNumber(hovered.tokens) })) : null,
                hovered.calls && hovered.calls.length
                  ? h(
                      'div',
                      { className: 'dshpano-pulse-tip-meta' },
                      hovered.calls
                        .slice(0, 2)
                        .map(function (cl) {
                          return cl.name + ' ×' + cl.count
                        })
                        .join(' · ')
                    )
                  : null
              )
            : null
        ),
        h(
          'div',
          { className: 'dshpano-pulse-xaxis', 'aria-hidden': 'true' },
          xTicks.map(function (tk, xti) {
            var left = n > 1 ? (tk.idx / (n - 1)) * 100 : 0
            var tx = 'translateX(-50%)'
            if (tk.idx === 0) tx = 'translateX(0)'
            if (tk.idx === n - 1) tx = 'translateX(-100%)'
            return h('span', { key: xti, className: 'dshpano-pulse-xtick', style: { left: left + '%', transform: tx } }, tk.idx === n - 1 ? tr(t, 'activity.now') : tk.label)
          })
        )
      )
    )
  }
  function niceCeil(v) {
    if (!(v > 0)) return 1
    if (v <= 4) return 4
    if (v <= 8) return 8
    if (v <= 12) return 12
    if (v <= 20) return 20
    if (v <= 40) return 40
    if (v <= 60) return 60
    if (v <= 100) return 100
    var mag = Math.pow(10, Math.floor(Math.log10(v)))
    return Math.ceil(v / mag) * mag
  }

  // ── Stage / pending / session card ──────────────────────────────────────
  function stageView(session, t) {
    var stage = session.stage || {}
    var code = stage.code || 'idle'
    var approvals = arrOf(session.pending && session.pending.approvals)
    var questions = arrOf(session.pending && session.pending.questions)
    if (code === 'waiting') {
      if (approvals.length > 0) {
        return { glyph: 'shield', label: tr(t, 'stage.waitingApproval', { tool: approvals[0].toolName || 'tool' }), detail: approvals[0].reason || '' }
      }
      return { glyph: 'question', label: tr(t, 'stage.waitingQuestion'), detail: questions.length ? questions[0].title || '' : '' }
    }
    if (code === 'tool') return { glyph: 'wrench', label: tr(t, 'stage.tool') + (stage.tool ? ' · ' + stage.tool : ''), detail: stage.detail || '' }
    if (code === 'model' || code === 'thinking') return { glyph: 'tokens', label: tr(t, 'stage.' + code), detail: '' }
    if (code === 'background') return { glyph: 'job', label: tr(t, 'stage.background'), detail: '' }
    if (code === 'queued') return { glyph: 'clock', label: tr(t, 'stage.queued'), detail: '' }
    return { glyph: 'clock', label: tr(t, 'stage.idle'), detail: '' }
  }
  /** Find the active step/tool start time for live "已进行" hints. */
  /** v4 compact session card: one scan line, one "what is it doing" line,
   *  one meta line (context · jobs · todos · subagents · model). */
  function SessionCard(props) {
    var session = props.session
    var t = props.t
    var now = props.now
    var onOpen = props.onOpen
    var onProcess = props.onProcess
    var kids = props.kids || []
    var status = session.status || 'idle'
    var title = sessionTitle(session, t)
    var stage = status === 'idle' ? { label: tr(t, 'v4.sessions.idleLine'), detail: '' } : stageView(session, t)
    var summary = summaryOf(session, now)
    var ctx = contextOf(session)
    var model = modelInfoOf(session)
    var jobs = arrOf(session.jobs)
    var todos = arrOf(session.todos)
    var elapsed = elapsedOf(session, now, processOf(session))
    var activeKidCount = 0
    for (var ki = 0; ki < kids.length; ki++) if (kids[ki].status !== 'idle') activeKidCount++
    var modelName = model.display || model.id || ''
    var modelShort = modelName.length > 30 ? modelName.slice(0, 29) + '…' : modelName
    var isIdle = status === 'idle'
    var meta = []
    if (ctx) {
      meta.push(
        h(
          'span',
          { key: 'ctx', className: 'dshpano-v4-sess-ctx', title: tr(t, 'session.contextTitle', { pressure: fullNumber(ctx.pressure), window: fullNumber(ctx.window) }) },
          h('span', null, tr(t, 'session.context', { pct: ctx.pct })),
          h(
            'span',
            { className: 'dshpano-v4-ctxbar', 'aria-hidden': 'true' },
            h('span', { className: 'dshpano-v4-ctxbar-fill ' + ctxTone(ctx.pct), style: { width: ctx.pct + '%' } })
          )
        )
      )
    }
    if (jobs.length > 0) {
      meta.push(h('span', { key: 'job', className: 'dshpano-v4-sess-mi', title: tr(t, 'session.jobsCount', { n: jobs.length }) }, tr(t, 'session.jobsCount', { n: jobs.length })))
    }
    if (todos.length > 0) meta.push(h('span', { key: 'todo', className: 'dshpano-v4-sess-mi' }, tr(t, 'v4.sessions.todosN', { n: todos.length })))
    if (kids.length > 0)
      meta.push(
        h(
          'button',
          {
            key: 'kids',
            type: 'button',
            className: 'dshpano-v4-sess-mi dshpano-v4-minibtn',
            onClick: function (e) {
              if (e && e.stopPropagation) e.stopPropagation()
              onProcess(session.id)
            }
          },
          tr(t, 'v4.sessions.subagentsN', { n: kids.length }) + (activeKidCount ? ' · ' + activeKidCount : '')
        )
      )
    if (summary.toolErrors > 0) meta.push(h('span', { key: 'err', className: 'dshpano-v4-sess-mi is-err' }, tr(t, 'session.toolErrors', { n: summary.toolErrors })))
    return h(
      'article',
      {
        className: 'dshpano-session dshpano-v4-sess',
        'data-status': status,
        'data-idle': status === 'idle' ? 'true' : 'false',
        'aria-label': title,
        onClick: function () {
          onProcess(session.id)
        }
      },
      h(
        'div',
        { className: 'dshpano-v4-sess-top' },
        h('span', { className: 'dshpano-status-dot', 'data-status': status, 'aria-hidden': 'true' }),
        h(
          'button',
          {
            type: 'button',
            className: 'dshpano-title-btn dshpano-v4-sess-titlebtn',
            onClick: function (e) {
              if (e && e.stopPropagation) e.stopPropagation()
              onOpen(session.id)
            },
            'aria-label': tr(t, 'session.open', { title: title }),
            title: tr(t, 'session.openHint')
          },
          h('span', { className: 'dshpano-session-title' }, title)
        ),
        elapsed > 0 ? h('span', { className: 'dshpano-v4-sess-elapsed' }, fmtDuration(elapsed, t)) : null
      ),
      h(
        'div',
        { className: 'dshpano-v4-sess-what' },
        h(
          'span',
          { className: 'dshpano-v4-sess-stage' },
          isIdle ? tr(t, 'v4.sessions.idleLine') : stage.label,
          stage.detail && !isIdle ? h('span', { className: 'dshpano-v4-sess-detail', title: stage.detail }, stage.detail) : null
        ),
        h(
          'button',
          {
            type: 'button',
            className: 'dshpano-linkbtn dshpano-viewproc',
            onClick: function (e) {
              if (e && e.stopPropagation) e.stopPropagation()
              onProcess(session.id)
            }
          },
          tr(t, 'session.viewProcess'),
          h(Glyph, { name: 'chevronRight', size: 12 })
        )
      ),
      h(
        'div',
        { className: 'dshpano-v4-sess-meta' },
        meta,
        model.id
          ? (props.modelCount || 0) > 1 && model.id
            ? h('span', { key: 'model', className: 'dshpano-model-chip dshpano-v4-sess-model', title: tr(t, 'session.modelLabel', { model: model.id }) }, modelShort)
            : h('span', { key: 'model', className: 'dshpano-v4-sess-model' }, modelShort)
          : null
      )
    )
  }

  // ── Phase 2 · NeedsYou (L1 ②) ───────────────────────────────────────────
  /** Flatten blocking pending items across top-level sessions into rows. */
  function needsYouItems(derived, t, now) {
    var rows = []
    var top = derived.top || derived.sessions || []
    for (var i = 0; i < top.length; i++) {
      var s = top[i]
      if (!s || s.origin === 'subagent') continue
      var info = pendingInfo(s)
      var waited = s.activeSince ? Math.max(0, now - num(s.activeSince)) : 0
      for (var a = 0; a < info.approvals.length; a++) {
        var ap = info.approvals[a] || {}
        rows.push({
          key: 'a:' + s.id + ':' + (ap.id || a),
          sessionId: s.id,
          title: sessionTitle(s, t),
          kind: 'approval',
          text: ap.reason ? tr(t, 'needs.approvalReason', { tool: ap.toolName || 'tool', reason: ap.reason }) : tr(t, 'needs.approval', { tool: ap.toolName || 'tool' }),
          waited: waited,
          at: num(ap.at) || 0
        })
      }
      for (var q = 0; q < info.blockingQ.length; q++) {
        var qq = info.blockingQ[q] || {}
        rows.push({
          key: 'q:' + s.id + ':' + (qq.callId || q),
          sessionId: s.id,
          title: sessionTitle(s, t),
          kind: 'question',
          text: tr(t, 'needs.question', { title: qq.title || tr(t, 'pending.questionUntitled') }),
          waited: waited,
          at: 0
        })
      }
    }
    rows.sort(function (a, b) {
      // Oldest wait first: the longest-blocked item is the most urgent.
      if (b.waited !== a.waited) return b.waited - a.waited
      return a.title < b.title ? -1 : a.title > b.title ? 1 : 0
    })
    return rows
  }
  function NeedsYou(props) {
    var rows = props.rows || []
    var t = props.t
    var onOpen = props.onOpen
    var onAll = props.onAll
    if (!rows.length) return null
    var shown = rows.slice(0, 3)
    return h(
      'section',
      { className: 'dshpano-needs', 'aria-label': tr(t, 'needs.aria') },
      h(
        'div',
        { className: 'dshpano-needs-head' },
        h('h2', { className: 'dshpano-needs-title' }, tr(t, 'needs.title')),
        h('span', { className: 'dshpano-needs-sub' }, tr(t, 'needs.sub', { n: rows.length })),
        rows.length > 3 ? h('button', { type: 'button', className: 'dshpano-linkbtn dshpano-needs-all', onClick: onAll }, tr(t, 'needs.more', { n: rows.length })) : null
      ),
      h(
        'ul',
        { className: 'dshpano-needs-list' },
        shown.map(function (row) {
          return h(
            'li',
            { key: row.key },
            h(
              'button',
              {
                type: 'button',
                className: 'dshpano-needs-row',
                onClick: function () {
                  onOpen(row.sessionId)
                },
                title: tr(t, 'pending.act')
              },
              h(
                'span',
                { className: 'dshpano-needs-kind ' + (row.kind === 'approval' ? 'is-approval' : 'is-question'), 'aria-hidden': 'true' },
                h(Glyph, { name: row.kind === 'approval' ? 'shield' : 'question', size: 14 })
              ),
              h('span', { className: 'dshpano-needs-session' }, row.title),
              h('span', { className: 'dshpano-needs-text' }, row.text),
              row.waited > 0 ? h('span', { className: 'dshpano-needs-wait' }, tr(t, 'needs.waited', { time: fmtWatch(row.waited) })) : null,
              h('span', { className: 'dshpano-needs-go', 'aria-hidden': 'true' }, '→')
            )
          )
        })
      )
    )
  }
  // ── Phase 2 · Today (L1 ⑤) ──────────────────────────────────────────────
  function TodayCard(props) {
    var today = props.today
    var t = props.t
    if (!today) return null
    var hasCounts = today.turns !== null && today.turns !== undefined
    var u = today.usage || { input: 0, output: 0 }
    var rows = []
    rows.push({ key: 'sc', label: tr(t, 'today.sessions'), value: hasCounts ? fullNumber(today.sessions) + ' / ' + fullNumber(today.turns) : '—' })
    rows.push({ key: 'st', label: tr(t, 'today.steps'), value: hasCounts ? fullNumber(today.steps) + ' / ' + fullNumber(today.toolCalls) : '—' })
    rows.push({ key: 'er', label: tr(t, 'today.errors'), value: hasCounts ? fullNumber(today.toolErrors) : '—', warn: hasCounts && num(today.toolErrors) > 0 })
    rows.push({ key: 'tk', label: tr(t, 'today.tokens'), value: compactNumber(u.input) + ' / ' + compactNumber(u.output) })
    return h(
      'section',
      { className: 'dshpano-card dshpano-today', 'aria-label': tr(t, 'today.title') },
      h(
        'div',
        { className: 'dshpano-today-head' },
        h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'today.title')),
        h('span', { className: 'dshpano-card-sub' }, tr(t, 'today.sub'))
      ),
      hasCounts ? null : h('p', { className: 'dshpano-today-note' }, tr(t, 'today.unavailable')),
      h(
        'dl',
        { className: 'dshpano-today-rows' },
        rows.map(function (r) {
          return h('div', { key: r.key, className: 'dshpano-today-row' + (r.warn ? ' is-warn' : '') }, h('dt', null, r.label), h('dd', { className: 'dshpano-num' }, r.value))
        })
      )
    )
  }
  // ── Phase 2 · Beyond the main line (L1 ⑥) ──────────────────────────────
  function OutsideCard(props) {
    var d = props.derived
    var t = props.t
    var data = props.data || {}
    var auto = data.automation || {}
    var c = d.counts
    var runningJobs = c.activeJobs + c.stoppingJobs
    var totalJobs = d.jobs.length
    var autoAvail = auto && auto.available
    var autoText = autoAvail
      ? num(auto.active) > 0
        ? tr(t, 'outside.autoValue', { active: num(auto.active), time: auto.nextRunAt ? fmtClock(auto.nextRunAt) : '—' })
        : tr(t, 'outside.autoNone')
      : '—'
    var rows = [
      { key: 'jobs', label: tr(t, 'outside.jobs'), value: tr(t, 'outside.jobsValue', { running: runningJobs, total: totalJobs }) },
      { key: 'auto', label: tr(t, 'outside.auto'), value: autoText },
      { key: 'subs', label: tr(t, 'outside.subs'), value: tr(t, 'outside.subsValue', { active: c.activeSubagents, total: c.subagents }) }
    ]
    return h(
      'section',
      { className: 'dshpano-card dshpano-outside', 'aria-label': tr(t, 'outside.title') },
      h(
        'div',
        { className: 'dshpano-today-head' },
        h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'outside.title')),
        h('span', { className: 'dshpano-card-sub' }, tr(t, 'today.sub'))
      ),
      h(
        'dl',
        { className: 'dshpano-today-rows' },
        rows.map(function (r) {
          return h('div', { key: r.key, className: 'dshpano-today-row' }, h('dt', null, r.label), h('dd', null, r.value))
        })
      )
    )
  }
  // ── Overview feed ───────────────────────────────────────────────────────
  function Feed(props) {
    var d = props.derived
    var t = props.t
    var filter = props.filter
    var onFilter = props.onFilter
    var onOpen = props.onOpen
    var onProcess = props.onProcess
    var now = props.now
    var sessions = d.sessions
    var byId = props.sessionById
    var childrenByParent = {}
    for (var i = 0; i < sessions.length; i++) {
      var cs = sessions[i]
      if (cs.origin === 'subagent' && cs.parentSessionId) {
        if (!childrenByParent[cs.parentSessionId]) childrenByParent[cs.parentSessionId] = []
        childrenByParent[cs.parentSessionId].push(cs)
      }
    }
    // v4.0.0: one flat, fixed-order list (needs you → running → background → idle,
    // then newest first). No workspace grouping; the filter pills sit in the
    // section header instead of a separate toolbar.
    var top = sessions.filter(function (s) {
      return s.origin !== 'subagent'
    })
    var topIds = {}
    for (var t0 = 0; t0 < top.length; t0++) topIds[top[t0].id || ''] = true
    var extra = []
    for (var si = 0; si < sessions.length; si++) {
      var s = sessions[si]
      if (s.origin === 'subagent' && s.status !== 'idle' && !topIds[s.id || '']) {
        var pp = s.parentSessionId ? byId.get(s.parentSessionId) : null
        if (pp && pp.origin !== 'subagent' && pp.status !== 'idle') continue
        extra.push(s)
      }
    }
    var candidates = top.concat(extra)
    function isWaitingSession(x) {
      return x.status === 'waiting' || blockingPendingCount(x) > 0
    }
    function isTightSession(x) {
      var cx = contextOf(x)
      return !!(cx && cx.pct >= 85)
    }
    var filtered =
      filter === 'all'
        ? candidates
        : filter === 'waiting'
          ? candidates.filter(isWaitingSession)
          : filter === 'tight'
            ? candidates.filter(isTightSession)
            : filter === 'background'
              ? candidates.filter(function (x) {
                  return x.status === 'background'
                })
              : filter === 'running'
                ? candidates.filter(function (x) {
                    return x.status === 'running' || x.status === 'waiting'
                  })
                : filter === 'idle'
                  ? top.filter(function (x) {
                      return x.status === 'idle'
                    })
                  : candidates
    var ordered = filtered.slice().sort(sessionSort)
    var els = []
    if (!ordered.length) {
      els.push(
        h(
          'div',
          { key: 'empty', className: 'dshpano-v4-feed-empty' },
          h('span', { className: 'dshpano-state-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'overview', size: 20 })),
          h('p', { className: 'dshpano-state-title' }, filter === 'all' ? tr(t, 'feed.emptyAll') : tr(t, 'feed.emptyFilter')),
          h('p', { className: 'dshpano-state-body' }, filter === 'all' ? tr(t, 'feed.empty.body') : null)
        )
      )
    } else {
      els.push(
        h(
          'div',
          { key: 'list', className: 'dshpano-ws-body' },
          ordered.map(function (s) {
            var kids = (childrenByParent[s.id || ''] || []).filter(function (k) {
              return k.status !== 'idle'
            })
            return h(SessionCard, { key: s.id, session: s, t: t, now: now, onOpen: onOpen, onProcess: onProcess, kids: kids, modelCount: props.modelCount })
          })
        )
      )
    }
    var pills = [
      ['all', 'feed.filter.all'],
      ['running', 'feed.filter.running'],
      ['idle', 'feed.filter.idle']
    ]
    return h(
      'section',
      { className: 'dshpano-v4-feed', 'aria-label': tr(t, 'feed.titleSessions') },
      h(
        'div',
        { className: 'dshpano-feed-head' },
        h(
          'div',
          { className: 'dshpano-feed-title-line' },
          h('h2', { className: 'dshpano-feed-title' }, tr(t, 'feed.titleSessions')),
          h('span', { className: 'dshpano-feed-sub' }, tr(t, 'feed.total', { n: candidates.length })),
          h('span', { className: 'dshpano-feed-sub dshpano-feed-sort' }, tr(t, 'feed.sortHint'))
        ),
        h(
          'div',
          { className: 'dshpano-v4-pills' },
          pills.map(function (pair) {
            return h(
              'button',
              {
                key: pair[0],
                type: 'button',
                className: 'dshpano-v4-pill',
                'aria-pressed': filter === pair[0] ? 'true' : 'false',
                onClick: function () {
                  onFilter(pair[0])
                }
              },
              tr(t, pair[1])
            )
          })
        )
      ),
      els
    )
  }

  // Client fragment — 过程页的模型步 / 工具步卡片与步骤组。
  // Order and boundaries are declared in src/manifest.json.
  // ── Process view: step cards ─────────────────────────────────────────────
  function ModelStepCard(props) {
    var step = props.step
    var t = props.t
    var now = props.now
    var open = props.open
    var onToggle = props.onToggle
    var running = stepIsRunning(step)
    var u = usageOf(step.usage)
    var md = step.modelMs != null && isFinite(Number(step.modelMs)) ? Math.max(0, num(step.modelMs)) : null
    if (md == null && step.startedAt != null) {
      var sd = stepDuration(step, now)
      if (sd != null) md = Math.max(0, sd - num(step.toolMs) - num(step.waitingMs))
    }
    var cachePct = u.input + u.cacheRead > 0 ? pctInt(u.cacheRead, u.input + u.cacheRead) : 0
    var hasDetail = u.known || md != null || step.ttftMs != null || step.streamStartAt != null
    var rows = []
    if (u.known) {
      rows.push(
        h(
          'div',
          { key: 'in', className: 'dshpano-detail-line' },
          h('span', { className: 'dshpano-detail-key' }, tr(t, 'tokens.input')),
          h('span', { className: 'dshpano-detail-val' }, fullNumber(u.input))
        )
      )
      rows.push(
        h(
          'div',
          { key: 'out', className: 'dshpano-detail-line' },
          h('span', { className: 'dshpano-detail-key' }, tr(t, 'tokens.output')),
          h('span', { className: 'dshpano-detail-val' }, fullNumber(u.output))
        )
      )
      rows.push(
        h(
          'div',
          { key: 'cr', className: 'dshpano-detail-line' },
          h('span', { className: 'dshpano-detail-key' }, tr(t, 'tokens.cacheRead')),
          h('span', { className: 'dshpano-detail-val' }, fullNumber(u.cacheRead) + ' (' + cachePct + '%)')
        )
      )
      rows.push(
        h(
          'div',
          { key: 'cw', className: 'dshpano-detail-line' },
          h('span', { className: 'dshpano-detail-key' }, tr(t, 'tokens.cacheWrite')),
          h('span', { className: 'dshpano-detail-val' }, fullNumber(u.cacheWrite))
        )
      )
      rows.push(
        h(
          'div',
          { key: 'total', className: 'dshpano-detail-line' },
          h('span', { className: 'dshpano-detail-key' }, tr(t, 'tokens.totalValue')),
          h('span', { className: 'dshpano-detail-val' }, fullNumber(u.total))
        )
      )
    }
    if (step.ttftMs != null)
      rows.push(
        h(
          'div',
          { key: 'ttft', className: 'dshpano-detail-line' },
          h('span', { className: 'dshpano-detail-key' }, tr(t, 'process.ttft', { time: '' }).trim()),
          h('span', { className: 'dshpano-detail-val' }, fmtMs(step.ttftMs, t))
        )
      )
    if (step.streamStartAt != null || step.streamEndAt != null) {
      rows.push(
        h(
          'div',
          { key: 'stream', className: 'dshpano-detail-line' },
          h('span', { className: 'dshpano-detail-key' }, tr(t, 'process.streamSpan')),
          h('span', { className: 'dshpano-detail-val is-plain' }, fmtClock(num(step.streamStartAt)) + ' → ' + fmtClock(num(step.streamEndAt)))
        )
      )
    }
    if (step.startedAt != null) {
      var spanEnd = step.endedAt != null ? fmtClock(step.endedAt) : tr(t, 'process.inProgress')
      rows.push(
        h(
          'div',
          { key: 'span', className: 'dshpano-detail-line' },
          h('span', { className: 'dshpano-detail-key' }, tr(t, 'process.startEnd')),
          h('span', { className: 'dshpano-detail-val is-plain' }, fmtClock(step.startedAt) + ' → ' + spanEnd)
        )
      )
    }
    if (step.waitingMs)
      rows.push(
        h(
          'div',
          { key: 'wait', className: 'dshpano-detail-line' },
          h('span', { className: 'dshpano-detail-key' }, tr(t, 'timeMix.waiting')),
          h('span', { className: 'dshpano-detail-val' }, fmtMs(step.waitingMs, t))
        )
      )
    var subBits = []
    if (u.known) {
      subBits.push(h('span', { key: 'in' }, tr(t, 'process.tokensIn', { n: compactNumber(u.input) })))
      subBits.push(h('span', { key: 'cr' }, tr(t, 'process.cacheReadPct', { n: compactNumber(u.cacheRead), pct: cachePct })))
      subBits.push(h('span', { key: 'out' }, tr(t, 'process.out', { n: compactNumber(u.output) })))
      if (u.cacheWrite > 0) subBits.push(h('span', { key: 'cw' }, tr(t, 'process.cacheWrite', { n: compactNumber(u.cacheWrite) })))
    }
    if (step.ttftMs != null) subBits.push(h('span', { key: 'ttft' }, tr(t, 'process.ttft', { time: fmtMs(step.ttftMs, t) })))
    if (md != null) subBits.push(h('span', { key: 'mt' }, tr(t, 'process.modelTime', { time: fmtMs(md, t) })))
    return h(
      'div',
      { className: 'dshpano-stepcard' + (running ? ' is-running' : '') + (open ? ' is-open' : ''), 'data-stepcard': 'model' },
      h(
        'div',
        { className: 'dshpano-stepcard-head' },
        h('span', { className: 'dshpano-stepcard-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'tokens', size: 13 })),
        h('span', { className: 'dshpano-stepcard-role' }, tr(t, 'process.modelRole')),
        h('span', { className: 'dshpano-stepcard-name' }, running ? tr(t, 'process.modelNameRunning') : tr(t, 'process.modelName')),
        running ? h('span', { className: 'dshpano-stepcard-state' }, h('span', { className: 'dshpano-ribbon-now', 'aria-hidden': 'true' }), tr(t, 'process.inProgress')) : null,
        h('span', { className: 'dshpano-stepcard-dur' }, md != null ? fmtMs(md, t) : '—'),
        hasDetail
          ? h(
              'button',
              {
                type: 'button',
                className: 'dshpano-stepcard-chev',
                onClick: onToggle,
                'aria-expanded': open ? 'true' : 'false',
                'aria-label': tr(t, 'process.stepN', { n: step.step != null ? step.step : '' })
              },
              h(Glyph, { name: 'chevronRight', size: 13 })
            )
          : null
      ),
      subBits.length > 0 ? h('div', { className: 'dshpano-stepcard-sub' }, subBits) : h('div', { className: 'dshpano-stepcard-sub' }, tr(t, 'process.noUsage')),
      open && hasDetail ? h('div', { className: 'dshpano-stepcard-detail' }, rows) : null
    )
  }
  function ToolStepCard(props) {
    var tool = props.tool
    var t = props.t
    var now = props.now
    var open = props.open
    var onToggle = props.onToggle
    var running = toolIsRunning(tool)
    var isError = !!tool.isError
    var td = toolDuration(tool, now)
    var name = String(tool.name || 'tool')
    var summary = String(tool.summary || '')
    var children = arrOf(tool.children)
    var childErrors = 0
    for (var ci = 0; ci < children.length; ci++) if (children[ci] && children[ci].isError) childErrors++
    var detailRows = []
    if (children.length) {
      detailRows.push(
        h(
          'div',
          { key: 'kids', className: 'dshpano-toolchildren' },
          h(
            'div',
            { className: 'dshpano-toolchildren-head' },
            h('span', { className: 'dshpano-detail-key' }, tr(t, 'process.children', { n: children.length })),
            childErrors ? h('span', { className: 'dshpano-toolchild-err' }, tr(t, 'process.childrenErr', { n: childErrors })) : null
          ),
          children.map(function (c, i) {
            return h(
              'div',
              { key: 'kid' + i, className: 'dshpano-toolchild' + (c && c.isError ? ' is-error' : '') },
              h('span', { className: 'dshpano-toolchild-name is-mono' }, String((c && c.name) || 'tool')),
              h('span', { className: 'dshpano-toolchild-sum' }, String((c && c.summary) || '')),
              h(
                'span',
                { className: 'dshpano-toolchild-dur' },
                c && c.durationMs != null ? fmtMs(c.durationMs, t) : c && c.endedAt != null ? '—' : tr(t, 'process.toolRunning', { time: fmtWatch(0) })
              )
            )
          })
        )
      )
    }
    if (summary)
      detailRows.push(
        h(
          'div',
          { key: 'sum', className: 'dshpano-detail-line' },
          h('span', { className: 'dshpano-detail-key' }, tr(t, 'process.fullSummary')),
          h('span', { className: 'dshpano-detail-val' }, summary)
        )
      )
    if (tool.callId)
      detailRows.push(
        h(
          'div',
          { key: 'id', className: 'dshpano-detail-line' },
          h('span', { className: 'dshpano-detail-key' }, tr(t, 'process.callId')),
          h('span', { className: 'dshpano-detail-val' }, String(tool.callId))
        )
      )
    if (tool.startedAt != null)
      detailRows.push(
        h(
          'div',
          { key: 'span', className: 'dshpano-detail-line' },
          h('span', { className: 'dshpano-detail-key' }, tr(t, 'process.startEnd')),
          h(
            'span',
            { className: 'dshpano-detail-val is-plain' },
            fmtClock(tool.startedAt) + ' → ' + (tool.endedAt != null ? fmtClock(tool.endedAt) : running ? tr(t, 'process.inProgress') : '—')
          )
        )
      )
    if (td != null)
      detailRows.push(
        h(
          'div',
          { key: 'dur', className: 'dshpano-detail-line' },
          h('span', { className: 'dshpano-detail-key' }, tr(t, 'process.stepDuration')),
          h('span', { className: 'dshpano-detail-val' }, fmtMs(td, t))
        )
      )
    return h(
      'div',
      { className: 'dshpano-stepcard' + (isError ? ' is-error' : '') + (running ? ' is-running' : '') + (open ? ' is-open' : ''), 'data-stepcard': 'tool' },
      h(
        'div',
        { className: 'dshpano-stepcard-head' },
        h('span', { className: 'dshpano-stepcard-icon is-tool' + (isError ? ' is-error' : ''), 'aria-hidden': 'true' }, h(Glyph, { name: isError ? 'alert' : 'wrench', size: 13 })),
        h('span', { className: 'dshpano-stepcard-role' }, tr(t, 'process.toolRole')),
        h('span', { className: 'dshpano-stepcard-name is-mono' }, name),
        running
          ? h(
              'span',
              { className: 'dshpano-stepcard-state' },
              h('span', { className: 'dshpano-ribbon-now', 'aria-hidden': 'true' }),
              tr(t, 'process.toolRunning', { time: fmtWatch(td || 0) })
            )
          : isError
            ? h('span', { className: 'dshpano-stepcard-state' }, h('span', { className: 'dshpano-err-dot', 'aria-hidden': 'true' }), tr(t, 'process.toolError'))
            : h('span', { className: 'dshpano-stepcard-state' }, h(Glyph, { name: 'check', size: 12 }), tr(t, 'process.toolDone')),
        h('span', { className: 'dshpano-stepcard-dur' }, td != null ? fmtMs(td, t) : '—'),
        h(
          'button',
          {
            type: 'button',
            className: 'dshpano-stepcard-chev',
            onClick: onToggle,
            'aria-expanded': open ? 'true' : 'false',
            'aria-label': name + ' ' + (open ? '−' : '+')
          },
          h(Glyph, { name: 'chevronRight', size: 13 })
        )
      ),
      h('div', { className: 'dshpano-stepcard-summary', title: summary }, summary || tr(t, 'process.toolSummaryEmpty')),
      children.length ? h('span', { className: 'dshpano-stepcard-kids' }, tr(t, 'process.childrenShort', { n: children.length })) : null,
      open ? h('div', { className: 'dshpano-stepcard-detail' }, detailRows) : null
    )
  }
  function StepGroup(props) {
    var step = props.step
    var t = props.t
    var now = props.now
    var turn = props.turn
    var expanded = props.expanded || {}
    var onToggleStep = props.onToggleStep
    var flashKey = props.flashKey
    if (!step) return null
    var tools = arrOf(step.tools)
    var running = stepIsRunning(step)
    var anyErr = stepState(step) === 'error'
    for (var i = 0; i < tools.length; i++) if (tools[i] && tools[i].isError) anyErr = true
    var dotCls = 'dshpano-step-dot' + (running ? ' is-running' : anyErr ? ' is-error' : tools.length && !(step.modelMs || usageOf(step.usage).total) ? ' is-tool' : '')
    var kids = []
    var u = usageOf(step.usage)
    var showModel = step.modelMs != null || u.known || running || tools.length === 0 || step.endedAt == null
    if (showModel) {
      var mk = 'm'
      kids.push(
        h(ModelStepCard, {
          key: mk,
          step: step,
          t: t,
          now: now,
          open: !!expanded[mk],
          onToggle: function () {
            onToggleStep && onToggleStep(mk)
          }
        })
      )
    }
    for (var ti = 0; ti < tools.length; ti++) {
      ;(function (tool, idx) {
        var k = 't' + idx
        kids.push(
          h(ToolStepCard, {
            key: k,
            tool: tool,
            step: step,
            t: t,
            now: now,
            open: !!expanded[k],
            onToggle: function () {
              onToggleStep && onToggleStep(k)
            }
          })
        )
      })(tools[ti] || {}, ti)
    }
    var isFlash = !!flashKey && flashKey === String(turn && turn.turn) + ':' + String(step.step)
    return h(
      'div',
      {
        className: 'dshpano-stepgroup' + (isFlash ? ' is-flash' : ''),
        'data-step': step.step,
        id: 'dshpano-step-' + String(turn && turn.turn) + '-' + String(step.step)
      },
      h(
        'div',
        { className: 'dshpano-step-gutter' },
        h('span', { className: 'dshpano-step-num' }, 'S' + (step.step != null ? step.step : '?')),
        h('span', { className: dotCls, 'aria-hidden': 'true' })
      ),
      h('div', { className: 'dshpano-step-cards' }, kids)
    )
  }

  // Client fragment — 过程页的轮次块（TurnBlock）。
  // Order and boundaries are declared in src/manifest.json.
  // ── Process view: turn block ─────────────────────────────────────────────
  function TurnBlock(props) {
    var turn = props.turn
    var t = props.t
    var now = props.now
    var open = props.open
    var onToggleTurn = props.onToggleTurn
    var expandedSteps = props.expandedSteps || {}
    var onToggleStep = props.onToggleStep
    var flashKey = props.flashKey
    var state = turnState(turn)
    var isRunning = state === 'running'
    var hasErr = state === 'error' || turnHasError(turn)
    var steps = arrOf(turn.steps)
      .slice()
      .sort(function (a, b) {
        return num(a && a.step) - num(b && b.step) || num(a && a.startedAt) - num(b && b.startedAt)
      })
    var totalSteps = steps.length
    var truncatedSteps = 0
    if (steps.length > MAX_STEPS) {
      truncatedSteps = steps.length - MAX_STEPS
      steps = steps.slice(Math.max(0, steps.length - MAX_STEPS))
    }
    // Long turns (40 retained steps) used to open as a 7-screen wall. Default
    // to the latest 8 steps and let the reader grow the window backwards.
    var visibleSteps = props.visibleSteps || DEFAULT_VISIBLE_STEPS
    if (props.minVisibleSteps && props.minVisibleSteps > visibleSteps) visibleSteps = props.minVisibleSteps
    var hiddenStepCount = 0
    var firstShownNo = steps.length ? steps[0].step : null
    if (steps.length > visibleSteps) {
      hiddenStepCount = steps.length - visibleSteps
      steps = steps.slice(hiddenStepCount)
      firstShownNo = steps[0].step
    }
    var lastShownNo = steps.length ? steps[steps.length - 1].step : null
    var dur = turnDuration(turn, now)
    var usage = turnUsage(turn)
    var tools = turnToolCount(turn)
    var title = turn.turn != null ? tr(t, 'process.turnN', { n: turn.turn }) : tr(t, 'process.turnN', { n: '—' })
    var stateLabel = isRunning ? tr(t, 'process.turnRunning') : hasErr ? tr(t, 'process.turnError') : state === 'done' ? tr(t, 'process.turnDone') : tr(t, 'process.turnOpen')
    var userText = turn.userPreview || turn.userText || turn.preview || ''
    var body = null
    if (open) {
      body = h(
        'div',
        { className: 'dshpano-turn-body' },
        hiddenStepCount > 0
          ? h(
              'div',
              { className: 'dshpano-turn-more', style: { margin: '0 0 8px' } },
              h(
                'button',
                {
                  type: 'button',
                  className: 'dshpano-btn dshpano-step-earlier',
                  onClick: function () {
                    props.onShowEarlier && props.onShowEarlier(turn.turn, EARLIER_STEP_PAGE)
                  },
                  'aria-label': tr(t, 'process.showEarlierAria', { from: firstShownNo, to: lastShownNo })
                },
                tr(t, 'process.showEarlier', { n: Math.min(EARLIER_STEP_PAGE, hiddenStepCount), from: firstShownNo, to: lastShownNo })
              )
            )
          : null,
        steps.length === 0
          ? h('div', { className: 'dshpano-proc-empty', style: { padding: '16px 12px' } }, h('p', { className: 'dshpano-proc-empty-body' }, tr(t, 'process.empty.title')))
          : steps.map(function (step) {
              var key = 's' + String(step.step)
              var expKey = String(turn.turn) + ':' + String(step.step)
              return h(StepGroup, {
                key: key,
                step: step,
                turn: turn,
                t: t,
                now: now,
                expanded: expandedSteps[expKey] || {},
                onToggleStep: function (sub) {
                  if (onToggleStep) onToggleStep(turn.turn, step.step, sub)
                },
                flashKey: flashKey
              })
            }),
        visibleSteps > DEFAULT_VISIBLE_STEPS && steps.length > DEFAULT_VISIBLE_STEPS
          ? h(
              'div',
              { className: 'dshpano-turn-more', style: { marginTop: '2px' } },
              h(
                'button',
                {
                  type: 'button',
                  className: 'dshpano-linkbtn',
                  onClick: function () {
                    props.onCollapseEarlier && props.onCollapseEarlier()
                  }
                },
                tr(t, 'process.collapseEarlier', { n: Math.min(DEFAULT_VISIBLE_STEPS, steps.length) })
              )
            )
          : null,
        truncatedSteps > 0 ? h('div', { className: 'dshpano-turn-more' }, tr(t, 'process.moreSteps', { n: MAX_STEPS, total: totalSteps })) : null,
        isRunning
          ? h('div', { className: 'dshpano-turn-end' }, tr(t, 'process.ongoing'))
          : h('div', { className: 'dshpano-turn-end' }, tr(t, 'process.turnEnd', { time: fmtMs(dur, t), tokens: compactNumber(usage.total) }))
      )
    }
    return h(
      'div',
      { className: 'dshpano-turn', 'data-open': open ? 'true' : 'false', 'data-turn': turn.turn },
      h(
        'button',
        { type: 'button', className: 'dshpano-turn-head', onClick: onToggleTurn, 'aria-expanded': open ? 'true' : 'false' },
        h('span', { className: 'dshpano-turn-chev', 'aria-hidden': 'true' }, h(Glyph, { name: 'chevronRight', size: 13 })),
        h(
          'span',
          { className: 'dshpano-turn-head-main' },
          h(
            'span',
            { className: 'dshpano-turn-head-row' },
            h('span', { className: 'dshpano-turn-title' }, title),
            h(
              'span',
              { className: 'dshpano-turn-state' },
              h('span', { className: 'dshpano-status-dot is-sm', 'data-status': isRunning ? 'running' : 'idle', 'aria-hidden': 'true' }),
              stateLabel
            ),
            h(
              'span',
              { className: 'dshpano-turn-stats' },
              h('span', { className: 'dshpano-turn-dur' }, fmtMs(dur, t)),
              h('span', null, tr(t, 'process.turnMeta', { steps: totalSteps, tools: tools, tokens: compactNumber(usage.total) }))
            )
          ),
          h('span', { className: 'dshpano-turn-user' }, userText ? '“' + userText + '”' : tr(t, 'process.turnFallbackUser'))
        ),
        h('span', { className: 'dshpano-turn-chev', 'aria-hidden': 'true' })
      ),
      body
    )
  }

  // Client fragment — 会话 tab 的四张检查器卡片：todo / goal / boundaries / governance。
  // Order and boundaries are declared in src/manifest.json.
  // ── Process view inspector cards ────────────────────────────────────────
  // ── v3.2.0 Phase 3: todo / goal / boundary inspectors ────────────────────
  function InspectorTodoCard(props) {
    var todos = props.session && props.session.todos
    if (!Array.isArray(todos) || !todos.length) return null
    var t = props.t
    var done = 0
    for (var i = 0; i < todos.length; i++) if (todos[i].status === 'completed') done++
    return h(
      'section',
      { className: 'dshpano-card', 'aria-label': tr(t, 'todo.title') },
      h(
        'div',
        { className: 'dshpano-card-head', style: { marginBottom: '8px' } },
        h(
          'div',
          { className: 'dshpano-card-head-main' },
          h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'flag', size: 15 })),
          h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'todo.title'))
        ),
        h('span', { className: 'dshpano-card-sub' }, tr(t, 'todo.progress', { done: done, total: todos.length }))
      ),
      h(
        'ul',
        { className: 'dshpano-todo-list' },
        todos.slice(0, 12).map(function (it, idx) {
          var mark = it.status === 'completed' ? '✓' : it.status === 'in_progress' ? '◐' : '○'
          return h(
            'li',
            { key: 'td' + idx, className: 'dshpano-todo-row', 'data-status': it.status || 'pending' },
            h('span', { className: 'dshpano-todo-mark', 'aria-hidden': 'true' }, mark),
            h('span', { className: 'dshpano-todo-text' }, it.content || '')
          )
        })
      )
    )
  }
  function InspectorGoalCard(props) {
    var goal = props.session && props.session.goal
    if (!goal || typeof goal !== 'object') return null
    var t = props.t
    return h(
      'section',
      { className: 'dshpano-card', 'aria-label': tr(t, 'goal.title') },
      h(
        'div',
        { className: 'dshpano-card-head', style: { marginBottom: '6px' } },
        h(
          'div',
          { className: 'dshpano-card-head-main' },
          h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'flag', size: 15 })),
          h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'goal.title'))
        ),
        h('span', { className: 'dshpano-card-sub' }, tr(t, 'goal.phase.' + (goal.phase || 'active')))
      ),
      h('div', { className: 'dshpano-goal-obj' }, goal.objective || '—'),
      h('div', { className: 'dshpano-card-sub', style: { marginTop: '4px' } }, tr(t, 'goal.rounds', { n: goal.roundsStarted || 0, max: goal.maxGoalRounds || 0 })),
      goal.blockedReason
        ? h('div', { className: 'dshpano-card-sub', style: { marginTop: '4px' } }, tr(t, 'goal.blocked') + ': ' + (goal.blockedReason.message || goal.blockedReason.code || ''))
        : null
    )
  }
  function InspectorBoundariesCard(props) {
    var b = props.session && props.session.boundaries
    if (!b || typeof b !== 'object') return null
    var t = props.t
    var cut = b.truncated ? tr(t, 'boundaries.cut', { n: num(b.windowFromSeq) }) : ''
    var worktrees = arrOf(b.worktrees)
    return h(
      'section',
      { className: 'dshpano-card', 'aria-label': tr(t, 'boundaries.title') },
      h(
        'div',
        { className: 'dshpano-card-head', style: { marginBottom: '8px' } },
        h(
          'div',
          { className: 'dshpano-card-head-main' },
          h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'layers', size: 15 })),
          h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'boundaries.title'))
        )
      ),
      h(
        'div',
        { className: 'dshpano-boundary-grid' },
        h(
          'div',
          { className: 'dshpano-boundary-cell' },
          h('div', { className: 'dshpano-boundary-v' }, String(num(b.compactions))),
          h('div', { className: 'dshpano-boundary-k' }, tr(t, 'boundaries.compactions'))
        ),
        h(
          'div',
          { className: 'dshpano-boundary-cell' },
          h('div', { className: 'dshpano-boundary-v' }, String(num(b.failedSteps))),
          h('div', { className: 'dshpano-boundary-k' }, tr(t, 'boundaries.failedSteps'))
        ),
        h(
          'div',
          { className: 'dshpano-boundary-cell', style: { gridColumn: '1 / -1' } },
          h('div', { className: 'dshpano-boundary-k' }, tr(t, 'boundaries.events')),
          h('div', { className: 'dshpano-boundary-v', style: { fontSize: '15px' } }, tr(t, 'boundaries.eventsValue', { n: num(b.eventsRead), cut: cut + '' }))
        )
      ),
      h(
        'div',
        { className: 'dshpano-card-sub', style: { marginTop: '6px' } },
        tr(t, 'boundaries.worktrees') +
          ': ' +
          (worktrees.length
            ? worktrees
                .map(function (w) {
                  return w.branch || w.path
                })
                .join(', ')
            : tr(t, 'boundaries.worktreesNone'))
      )
    )
  }
  function InspectorGovernanceCard(props) {
    var g = props.session && props.session.governance
    if (!g || typeof g !== 'object') return null
    var t = props.t
    var plan = isObj(g.plan) ? g.plan : null
    var perm = isObj(g.permissions) ? g.permissions : null
    var team = isObj(g.team) ? g.team : null
    var wfs = isObj(g.workflows) ? g.workflows : null
    var atts = isObj(g.attachments) ? g.attachments : null
    var rows = []
    if (plan && plan.available) {
      rows.push(
        h(
          'div',
          { key: 'plan', className: 'dshpano-sysrow' },
          h('span', { className: 'dshpano-sysrow-main' }, tr(t, 'l2.governance.plan')),
          h('span', { className: 'dshpano-card-sub' }, tr(t, plan.active ? 'l2.governance.on' : 'l2.governance.off'))
        )
      )
    }
    if (perm && perm.available) {
      rows.push(
        h(
          'div',
          { key: 'perm', className: 'dshpano-sysrow' },
          h('span', { className: 'dshpano-sysrow-main' }, tr(t, 'l2.governance.permission')),
          h(
            'span',
            { className: 'dshpano-card-sub' },
            (perm.preset || 'custom') +
              (perm.sandbox ? ' · ' + tr(t, 'l2.governance.sandbox') + ' ' + perm.sandbox : '') +
              (perm.approval ? ' · ' + tr(t, 'l2.governance.approval') + ' ' + perm.approval : '')
          )
        )
      )
    }
    if (team && team.available) {
      var tasks = arrOf(team.tasks)
      rows.push(
        h(
          'div',
          { key: 'team', className: 'dshpano-sysrow' },
          h('span', { className: 'dshpano-sysrow-main' }, tr(t, 'l2.governance.team')),
          h('span', { className: 'dshpano-card-sub' }, tr(t, 'l2.governance.tasks', { pending: num(team.pending), prog: num(team.inProgress), done: num(team.completed) }))
        )
      )
      for (var ti = 0; ti < tasks.length && ti < 4; ti++) {
        var task = tasks[ti] || {}
        rows.push(
          h(
            'div',
            { key: 'task' + ti, className: 'dshpano-sysrow' },
            h('span', { className: 'dshpano-sysrow-main' }, task.subject || task.id || ''),
            h(
              'span',
              { className: 'dshpano-card-sub' },
              (task.status || '') + (task.owner ? ' · ' + task.owner : '') + (arrOf(task.blockedBy).length ? ' · ' + tr(t, 'l2.governance.taskBlocked') : '')
            )
          )
        )
      }
    }
    if (wfs && wfs.available && num(wfs.total) > 0) {
      rows.push(
        h(
          'div',
          { key: 'wf', className: 'dshpano-sysrow' },
          h('span', { className: 'dshpano-sysrow-main' }, tr(t, 'l2.governance.workflows')),
          h('span', { className: 'dshpano-card-sub' }, tr(t, 'system.governance.workflow', { n: num(wfs.total), active: num(wfs.active) }))
        )
      )
    }
    if (atts && atts.available && num(atts.total) > 0) {
      rows.push(
        h(
          'div',
          { key: 'att', className: 'dshpano-sysrow' },
          h('span', { className: 'dshpano-sysrow-main' }, tr(t, 'l2.governance.attachments')),
          h('span', { className: 'dshpano-card-sub' }, tr(t, 'system.governance.attach', { n: num(atts.total) }))
        )
      )
    }
    if (!rows.length) return null
    return h(
      'section',
      { className: 'dshpano-card', 'aria-label': tr(t, 'l2.governance.title') },
      h(
        'div',
        { className: 'dshpano-card-head', style: { marginBottom: '8px' } },
        h(
          'div',
          { className: 'dshpano-card-head-main' },
          h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'shield', size: 15 })),
          h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'l2.governance.title'))
        )
      ),
      h('div', { className: 'dshpano-syslist' }, rows)
    )
  }

  // Client fragment — 会话 tab 左栏：可搜索/筛选的会话轨道，以及检查器插槽占位。
  // Order and boundaries are declared in src/manifest.json.
  // ── v4 · session rail (left column of the 会话 tab) ───────────────────
  // v4.0.0: the left rail is a compact, searchable session list. Clicking a
  // row selects that session in place (no page navigation, no new view).
  function SessionRail(props) {
    var sessions = props.sessions || []
    var t = props.t
    var selectedId = props.selectedId
    var onSelect = props.onSelect
    var qState = React.useState('')
    var query = qState[0]
    var setQuery = qState[1]
    var fState = React.useState('all')
    var filter = fState[0]
    var setFilter = fState[1]
    var needle = String(query || '')
      .trim()
      .toLowerCase()
    var rows = sessions
      .filter(function (s) {
        if (needle && sessionTitle(s, t).toLowerCase().indexOf(needle) < 0) return false
        if (filter === 'running') return s.status === 'running' || s.status === 'waiting'
        if (filter === 'idle') return s.status === 'idle'
        return true
      })
      .slice()
      .sort(sessionSort)
    return h(
      'aside',
      { className: 'dshpano-v4-rail', 'aria-label': tr(t, 'v4.sessions.railAria') },
      h(
        'div',
        { className: 'dshpano-v4-rail-top' },
        h('input', {
          className: 'dshpano-v4-search',
          type: 'search',
          value: query,
          placeholder: tr(t, 'v4.sessions.search'),
          'aria-label': tr(t, 'v4.sessions.searchAria'),
          onChange: function (event) {
            setQuery(event.target.value)
          }
        }),
        h(
          'div',
          { className: 'dshpano-v4-railpills' },
          [
            ['all', 'feed.filter.all'],
            ['running', 'feed.filter.running'],
            ['idle', 'feed.filter.idle']
          ].map(function (pair) {
            return h(
              'button',
              {
                key: pair[0],
                type: 'button',
                className: 'dshpano-v4-pill',
                'aria-pressed': filter === pair[0] ? 'true' : 'false',
                onClick: function () {
                  setFilter(pair[0])
                }
              },
              tr(t, pair[1])
            )
          })
        )
      ),
      h(
        'div',
        { className: 'dshpano-v4-rail-list' },
        rows.length
          ? rows.map(function (s) {
              var ctx = contextOf(s)
              var st = s.status || 'idle'
              return h(
                'button',
                {
                  key: s.id,
                  type: 'button',
                  className: 'dshpano-v4-railbtn',
                  'aria-current': s.id === selectedId ? 'true' : 'false',
                  onClick: function () {
                    onSelect(s.id)
                  },
                  title: sessionTitle(s, t)
                },
                h('span', { className: 'dshpano-v4-railbtn-title' }, sessionTitle(s, t)),
                h(
                  'span',
                  { className: 'dshpano-v4-railbtn-meta' },
                  h('span', { className: 'dshpano-status-dot is-sm', 'data-status': st, 'aria-hidden': 'true' }),
                  h('span', null, tr(t, 'status.' + (STATUS_RANK[st] !== undefined ? st : 'idle'))),
                  ctx ? h('span', null, ' · ' + tr(t, 'session.context', { pct: ctx.pct })) : null
                )
              )
            })
          : h('p', { className: 'dshpano-v4-rail-empty' }, tr(t, 'v4.sessions.empty'))
      )
    )
  }
  // v4.0.0: every inspector card is always on screen; when the host sends no
  // data for one, it shows a one-line placeholder instead of disappearing, so
  // the right column keeps a stable shape while selecting sessions.
  function V4InspectorSlot(props) {
    if (props.card) return props.card
    var t = props.t
    return h(
      'section',
      { className: 'dshpano-card dshpano-v4-icard is-empty', 'aria-label': props.label },
      h(
        'div',
        { className: 'dshpano-card-head', style: { marginBottom: '4px' } },
        h(
          'div',
          { className: 'dshpano-card-head-main' },
          h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: props.glyph || 'layers', size: 15 })),
          h('h2', { className: 'dshpano-card-mini-title' }, props.label),
          props.tag ? h('span', { className: 'dshpano-card-sub' }, props.tag) : null
        )
      ),
      h('p', { className: 'dshpano-card-sub' }, tr(t, 'v4.sessions.emptyCard'))
    )
  }

  // Client fragment — 会话 tab 根组件 ProcessView（轨道 + 时间线 + 四张检查器）。
  // Order and boundaries are declared in src/manifest.json.
  function ProcessView(props) {
    var data = props.data
    var derived = props.derived
    var t = props.t
    var now = props.now
    var selectedId = props.selectedId
    var onSelect = props.onSelect
    var onOpen = props.onOpen
    var onBack = props.onBack
    var focus = props.focus
    var byId = props.sessionById
    var expandedState = React.useState({})
    var expanded = expandedState[0]
    var setExpanded = expandedState[1]
    var stepsState = React.useState({})
    var expandedSteps = stepsState[0]
    var setExpandedSteps = stepsState[1]
    var visibleState = React.useState({})
    var visibleCounts = visibleState[0]
    var setVisibleCounts = visibleState[1]
    var flashState = React.useState(null)
    var flashKey = flashState[0]
    var setFlashKey = flashState[1]
    var centerRef = React.useRef(null)
    var focusSeenRef = React.useRef(null)
    // v4.0.0: default turn window is 2 turns; "load earlier" grows it.
    var turnWindowState = React.useState(V4_TURN_PAGE)
    var turnWindow = turnWindowState[0]
    var setTurnWindow = turnWindowState[1]
    // Reset turn/step expansion when switching sessions.
    React.useEffect(
      function () {
        setExpanded({})
        setExpandedSteps({})
        setVisibleCounts({})
        setTurnWindow(V4_TURN_PAGE)
        focusSeenRef.current = null
      },
      [selectedId]
    )
    // Focus: scroll to the requested step, briefly flash it. The step window
    // (and turn expansion) are derived from flashKey, so the effect also
    // re-runs once flashKey is set and the target node actually exists.
    React.useEffect(
      function () {
        if (!focus || !centerRef.current) return undefined
        var token = String(focus.turn) + ':' + String(focus.step)
        if (focusSeenRef.current !== token) {
          focusSeenRef.current = token
          if (flashKey === null) {
            setFlashKey(token)
            return undefined
          }
        }
        if (flashKey === null) return undefined
        var root = centerRef.current
        var target = null
        try {
          target = root.querySelector('[data-step="' + String(focus.step) + '"]')
        } catch (err) {}
        if (target && typeof target.scrollIntoView === 'function') {
          try {
            var reduce = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
            target.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
          } catch (err) {}
        }
        var id = setTimeout(function () {
          setFlashKey(null)
        }, 1600)
        return function () {
          clearTimeout(id)
        }
      },
      [focus, selectedId, flashKey]
    )
    var session = selectedId ? byId.get(selectedId) : null
    var railSessions = arrOf(derived && derived.sessions)
    if (!session) {
      var noSessions = !arrOf(data && data.sessions).length
      return h(
        'div',
        { className: 'dshpano-process dshpano-v4-process dshpano-v4-nosel' },
        h(
          'div',
          { className: 'dshpano-state' },
          h('span', { className: 'dshpano-state-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'branch', size: 20 })),
          h('p', { className: 'dshpano-state-title' }, tr(t, noSessions ? 'process.noSessions.title' : 'process.missing.title')),
          h('p', { className: 'dshpano-state-body' }, tr(t, noSessions ? 'process.noSessions.body' : 'process.missing.body')),
          h('div', { className: 'dshpano-state-action' }, h('button', { type: 'button', className: 'dshpano-btn', onClick: onBack }, tr(t, 'process.backOverview')))
        )
      )
    }
    var sess = session
    var p = processOf(sess)
    var sm = summaryOf(sess, now)
    var title = sessionTitle(sess, t)
    var status = sess.status || 'idle'
    var model = modelInfoOf(sess)
    var ctxInfo = contextOf(sess)
    var allTurns = p ? p.turns : []
    var flashTurn = flashKey ? flashKey.split(':')[0] : null
    var flashStep = flashKey ? flashKey.split(':')[1] : null
    var shownStart = Math.max(0, allTurns.length - turnWindow)
    if (flashTurn !== null) {
      // A ribbon click can anchor a step in an older turn: never hide it.
      for (var fti = 0; fti < allTurns.length; fti++) {
        if (String(allTurns[fti] && allTurns[fti].turn) === flashTurn) {
          if (fti < shownStart) shownStart = fti
          break
        }
      }
    }
    var shownTurns = allTurns.slice(shownStart)
    var hiddenTurns = shownStart
    var pending = pendingInfo(session)
    var lastTurn = shownTurns.length ? shownTurns[shownTurns.length - 1] : null
    var lastKey = lastTurn ? String(lastTurn.turn) : ''
    var turnUsageTotal = lastTurn && lastTurn.usage ? num(lastTurn.usage.total) : 0
    function isOpen(turn) {
      var k = String(turn.turn)
      if (expanded[k] !== undefined) return !!expanded[k]
      if (flashTurn !== null && k === flashTurn) return true
      return k === lastKey
    }
    // How many trailing steps the focused turn must expose to include the
    // anchored step (0 when this turn is not the focus target).
    function focusVisibleFor(key) {
      if (flashTurn === null || String(key) !== String(flashTurn)) return 0
      for (var i = 0; i < shownTurns.length; i++) {
        if (String(shownTurns[i].turn) !== String(key)) continue
        var st = arrOf(shownTurns[i].steps)
          .slice()
          .sort(function (a, b) {
            return num(a && a.step) - num(b && b.step)
          })
        for (var j = 0; j < st.length; j++) if (String(st[j].step) === String(flashStep)) return st.length - j
      }
      return 0
    }
    var centerEls = []
    centerEls.push(
      h(
        'header',
        { key: 'head', className: 'dshpano-v4-shead' },
        h(
          'div',
          { className: 'dshpano-v4-shead-top' },
          h('div', { style: { minWidth: 0, flex: '1 1 auto' } }, h('h2', { className: 'dshpano-proc-title' }, title)),
          h(
            'div',
            { className: 'dshpano-v4-shead-actions' },
            h(
              'button',
              {
                type: 'button',
                className: 'dshpano-v4-softbtn',
                onClick: function () {
                  onOpen(sess.id)
                },
                'aria-label': tr(t, 'session.open', { title: title })
              },
              tr(t, 'process.open'),
              h(Glyph, { name: 'arrowUpRight', size: 13 })
            )
          )
        ),
        h(
          'div',
          { className: 'dshpano-v4-smeta' },
          h(
            'span',
            { className: 'dshpano-sub-status' },
            h('span', { className: 'dshpano-status-dot is-sm', 'data-status': status, 'aria-hidden': 'true' }),
            tr(t, 'status.' + (STATUS_RANK[status] !== undefined ? status : 'idle'))
          ),
          model.id
            ? h(
                'span',
                { className: 'dshpano-model-chip', title: model.id + (model.reasoningEffort ? ' · ' + model.reasoningEffort : '') },
                (model.display || model.id).length > 30 ? (model.display || model.id).slice(0, 29) + '…' : model.display || model.id
              )
            : null,
          h('span', null, tr(t, 'v4.sessions.turnsCount', { n: sm.turns || allTurns.length || 0 })),
          h('span', null, tr(t, 'v4.sessions.stepsTotal', { n: sm.steps || 0 })),
          ctxInfo ? h('span', null, tr(t, 'session.context', { pct: ctxInfo.pct })) : null,
          turnUsageTotal > 0 ? h('span', null, String(compactNumber(turnUsageTotal)) + ' tokens') : null
        ),
        sess.origin === 'subagent' && sess.parentSessionId && byId.has(sess.parentSessionId)
          ? h(
              'div',
              { className: 'dshpano-v4-smeta', style: { marginTop: '2px' } },
              h('span', { className: 'dshpano-card-sub' }, '↳ '),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dshpano-linkbtn',
                  onClick: function () {
                    onSelect(sess.parentSessionId)
                  }
                },
                sessionTitle(byId.get(sess.parentSessionId), t)
              )
            )
          : null
      )
    )
    if (!p || !allTurns.length) {
      centerEls.push(
        h(
          'div',
          { key: 'empty', className: 'dshpano-proc-empty' },
          h('span', { className: 'dshpano-proc-empty-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'activity', size: 19 })),
          h('p', { className: 'dshpano-proc-empty-title' }, tr(t, 'process.empty.title')),
          h('p', { className: 'dshpano-proc-empty-body' }, tr(t, 'process.empty.body')),
          arrOf(sess.progress).length
            ? h(
                'div',
                { style: { marginTop: '14px', textAlign: 'left', display: 'inline-block', maxWidth: '460px' } },
                h('div', { className: 'dshpano-progress-block-label' }, tr(t, 'process.empty.legacy')),
                arrOf(sess.progress)
                  .slice(-6)
                  .reverse()
                  .map(function (item, idx) {
                    var kind = strOf(item.kind) || 'event'
                    var key = 'kind.' + kind
                    var label = tr(t, key)
                    return h(
                      'div',
                      { key: idx, className: 'dshpano-progress-row' },
                      h('span', { className: 'dshpano-progress-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: kindGlyph(kind), size: 12 })),
                      h(
                        'span',
                        null,
                        h('span', { className: 'dshpano-progress-kind' }, (label === key ? tr(t, 'kind.event') : label) + ' · '),
                        kind === 'tool-call' || kind === 'tool-error' || kind === 'approval' ? h('span', { className: 'dshpano-mono' }, item.text || '') : item.text || '',
                        item.detail ? h('span', { className: 'dshpano-progress-kind' }, ' — ' + item.detail) : null
                      )
                    )
                  })
              )
            : null,
          h(
            'div',
            { className: 'dshpano-state-action' },
            h(
              'button',
              {
                type: 'button',
                className: 'dshpano-btn',
                onClick: function () {
                  onOpen(sess.id)
                }
              },
              tr(t, 'process.open'),
              h(Glyph, { name: 'arrowUpRight', size: 14 })
            )
          )
        )
      )
    } else {
      var turnEls = []
      if (hiddenTurns > 0) {
        turnEls.push(
          h(
            'div',
            { key: 'older', className: 'dshpano-v4-earlier' },
            h(
              'button',
              {
                type: 'button',
                className: 'dshpano-v4-softbtn',
                'aria-label': tr(t, 'v4.sessions.earlierAria', { n: hiddenTurns }),
                onClick: function () {
                  setTurnWindow(function (n) {
                    return n + V4_TURN_PAGE
                  })
                }
              },
              tr(t, 'v4.sessions.earlier', { n: hiddenTurns })
            )
          )
        )
      }
      for (var ti = 0; ti < shownTurns.length; ti++) {
        ;(function (turn) {
          var key = String(turn.turn)
          turnEls.push(
            h(TurnBlock, {
              key: key,
              turn: turn,
              t: t,
              now: now,
              open: isOpen(turn),
              onToggleTurn: function () {
                setExpanded(function (prev) {
                  var next = Object.assign({}, prev)
                  next[key] = !isOpen(turn)
                  return next
                })
              },
              expandedSteps: expandedSteps,
              visibleSteps: visibleCounts[key] || DEFAULT_VISIBLE_STEPS,
              minVisibleSteps: focusVisibleFor(key),
              onShowEarlier: function (turnNo, page) {
                setVisibleCounts(function (prev) {
                  var next = Object.assign({}, prev)
                  next[key] = (prev[key] || DEFAULT_VISIBLE_STEPS) + page
                  return next
                })
              },
              onCollapseEarlier: function () {
                setVisibleCounts(function (prev) {
                  var next = Object.assign({}, prev)
                  next[key] = DEFAULT_VISIBLE_STEPS
                  return next
                })
              },
              onToggleStep: function (turnNo, stepNo, subKey) {
                var full = String(turnNo) + ':' + String(stepNo)
                setExpandedSteps(function (prev) {
                  var next = Object.assign({}, prev)
                  var cur = Object.assign({}, next[full] || {})
                  cur[subKey] = !cur[subKey]
                  next[full] = cur
                  return next
                })
              },
              flashKey: flashKey
            })
          )
        })(shownTurns[ti])
      }
      centerEls.push(h('div', { key: 'turns', className: 'dshpano-proc-turns' }, turnEls))
      if (pending.hasAny) {
        centerEls.push(
          h(
            'div',
            { key: 'wait', className: 'dshpano-waitbar' },
            h('span', { className: 'dshpano-pending-glyph', 'aria-hidden': 'true', style: { color: 'var(--pano-warn)' } }, h(Glyph, { name: 'alert', size: 14 })),
            h(
              'span',
              { className: 'dshpano-waitbar-text' },
              pending.approvals.length
                ? tr(t, 'pending.approval', { tool: (pending.approvals[0] && pending.approvals[0].toolName) || 'tool' })
                : tr(t, 'pending.question', { title: (pending.blockingQ[0] && pending.blockingQ[0].title) || tr(t, 'pending.questionUntitled') }),
              (pending.blockingQ[0] && pending.blockingQ[0].reason) || (pending.approvals[0] && pending.approvals[0].reason)
                ? h('span', { className: 'dshpano-waitbar-sub' }, (pending.blockingQ[0] && pending.blockingQ[0].reason) || (pending.approvals[0] && pending.approvals[0].reason))
                : null
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'dshpano-btn',
                onClick: function () {
                  onOpen(sess.id)
                }
              },
              tr(t, 'state.goHandle'),
              h(Glyph, { name: 'chevronRight', size: 12 })
            )
          )
        )
      }
      if (p.truncated)
        centerEls.push(
          h(
            'div',
            { key: 'trunc', className: 'dshpano-v4-sfoot' },
            tr(t, 'v4.sessions.stepsTotal', { n: p.stepCount || sm.steps || 0 }) +
              ' · ' +
              tr(t, 'v4.sessions.eventsRead', { n: num(session.boundaries && session.boundaries.eventsRead) }) +
              (session.boundaries && session.boundaries.truncated ? ' · ' + tr(t, 'v4.sessions.windowFrom', { n: num(session.boundaries.windowFromSeq) }) : '')
          )
        )
    }
    var gov = sess.governance && typeof sess.governance === 'object' ? sess.governance : null
    var govCard = gov ? h(InspectorGovernanceCard, { session: sess, t: t }) : null
    var todoCard = Array.isArray(sess.todos) && sess.todos.length ? h(InspectorTodoCard, { session: sess, t: t }) : null
    var goalCard = sess.goal && typeof sess.goal === 'object' ? h(InspectorGoalCard, { session: sess, t: t }) : null
    var boundsCard = sess.boundaries && typeof sess.boundaries === 'object' ? h(InspectorBoundariesCard, { session: sess, t: t }) : null
    return h(
      'div',
      { className: 'dshpano-process dshpano-v4-process' },
      h(SessionRail, { sessions: railSessions, t: t, selectedId: sess.id, onSelect: onSelect }),
      h('main', { className: 'dshpano-proc-center dshpano-v4-center', ref: centerRef }, centerEls),
      h(
        'aside',
        { className: 'dshpano-proc-right dshpano-v4-aside' },
        h(V4InspectorSlot, { card: govCard, t: t, label: tr(t, 'l2.governance.title'), glyph: 'shield', tag: tr(t, 'v4.sessions.readonly') }),
        h(V4InspectorSlot, { card: todoCard, t: t, label: tr(t, 'todo.title'), glyph: 'flag' }),
        h(V4InspectorSlot, { card: goalCard, t: t, label: tr(t, 'goal.title'), glyph: 'flag' }),
        h(V4InspectorSlot, { card: boundsCard, t: t, label: tr(t, 'boundaries.title'), glyph: 'layers' })
      )
    )
  }

  // Client fragment — 系统 tab：十二个只读域的分组卡片（系统域 11 + slots）。
  // Order and boundaries are declared in src/manifest.json.
  // ── Phase 3 · System & extensions page (view: 'system') ──────────────────
  function SystemDomainCard(props) {
    var t = props.t
    var title = props.title
    var meta = props.meta
    var available = props.available !== false
    return h(
      'section',
      { className: 'dshpano-card dshpano-syscard', 'aria-label': title, 'data-domain': props.domain },
      h(
        'div',
        { className: 'dshpano-card-head', style: { marginBottom: '8px' } },
        h(
          'div',
          { className: 'dshpano-card-head-main' },
          h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: props.glyph || 'layers', size: 15 })),
          h('h2', { className: 'dshpano-card-mini-title' }, title)
        ),
        meta ? h('span', { className: 'dshpano-card-sub' }, meta) : null
      ),
      available ? props.children : h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.unavailable') + (props.reason ? ' · ' + props.reason : ''))
    )
  }
  function SystemPage(props) {
    var data = props.data || {}
    var t = props.t
    var derived = props.derived
    var slotsInfo = props.slotsInfo || { available: false, nodes: [], reason: null }
    var plugins = isObj(data && data.plugins) ? data.plugins : { available: false }
    var mcp = isObj(data && data.mcp) ? data.mcp : { available: false }
    var auto = isObj(data && data.automation) ? data.automation : { available: false }
    var skills = isObj(data && data.skills) ? data.skills : { available: false }
    var models = isObj(data && data.models) ? data.models : { available: false }
    var autoItems = arrOf(auto.items)
    var skillItems = arrOf(skills.items)
    var modelItems = arrOf(models.items)
    var pluginDiag = arrOf(plugins.diagnostics)
    var mcpItems = arrOf(mcp.items)
    var slotNodes = arrOf(slotsInfo.nodes)
    var permDomain = isObj(data && data.permissions) ? data.permissions : { available: false }
    var teamDomain = isObj(data && data.team) ? data.team : { available: false }
    var wfDomain = isObj(data && data.workflows) ? data.workflows : { available: false }
    var termDomain = isObj(data && data.terminals) ? data.terminals : { available: false }
    var teleDomain = isObj(data && data.telemetry) ? data.telemetry : { available: false }
    var credDomain = isObj(data && data.credentials) ? data.credentials : { available: false }
    function sysRows(items, render) {
      return h('ul', { className: 'dshpano-syslist' }, items.map(render))
    }
    var pluginChildren = pluginDiag.length
      ? h(
          'div',
          null,
          h('div', { className: 'dshpano-ins-section-title' }, tr(t, 'system.plugins.failed')),
          sysRows(pluginDiag, function (d, i) {
            return h(
              'li',
              { key: 'pd' + i, className: 'dshpano-sysrow' },
              h('span', { className: 'dshpano-sysrow-main' }, d.moduleName || d.entryId || ''),
              d.diagnostic ? h('span', { className: 'dshpano-card-sub' }, d.diagnostic) : null
            )
          })
        )
      : h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.empty'))
    var mcpChildren = mcpItems.length
      ? sysRows(mcpItems.slice(0, 8), function (it, i) {
          return h(
            'li',
            { key: 'mi' + i, className: 'dshpano-sysrow' },
            h('span', { className: 'dshpano-sysrow-main' }, it.name || ''),
            h('span', { className: 'dshpano-card-sub' }, (it.state || '') + (it.toolCount != null ? ' · ' + it.toolCount : ''))
          )
        })
      : h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.empty'))
    var autoChildren = h(
      React.Fragment,
      null,
      autoItems.length
        ? sysRows(autoItems.slice(0, 6), function (it, i) {
            return h(
              'li',
              { key: 'ai' + i, className: 'dshpano-sysrow' },
              h('span', { className: 'dshpano-sysrow-main' }, it.title || it.id || ''),
              h('span', { className: 'dshpano-card-sub' }, (it.status || '') + (it.scheduledAt ? ' · ' + fmtClock(num(it.scheduledAt)) : ''))
            )
          })
        : auto.available !== false
          ? h('p', { className: 'dshpano-card-sub' }, tr(t, 'fold.auto.empty'))
          : null
    )
    var skillsChildren = skillItems.length
      ? sysRows(skillItems.slice(0, 12), function (it, i) {
          return h(
            'li',
            { key: 'si' + i, className: 'dshpano-sysrow' },
            h('span', { className: 'dshpano-sysrow-main' }, it.name || ''),
            h('span', { className: 'dshpano-card-sub' }, it.provider || '')
          )
        })
      : h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.empty'))
    var modelsChildren = modelItems.length
      ? sysRows(modelItems.slice(0, 12), function (it, i) {
          return h(
            'li',
            { key: 'moi' + i, className: 'dshpano-sysrow' },
            h('span', { className: 'dshpano-sysrow-main' }, it.name || it.id || ''),
            h('span', { className: 'dshpano-card-sub' }, it.provider || '')
          )
        })
      : h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.empty'))
    var slotsChildren = h(
      'div',
      null,
      h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.slots.note')),
      slotNodes.length
        ? sysRows(slotNodes.slice(0, 30), function (n, i) {
            return h(
              'li',
              { key: 'sl' + i, className: 'dshpano-sysrow' },
              h('span', { className: 'dshpano-sysrow-main dshpano-mono' }, n.name || ''),
              h('span', { className: 'dshpano-card-sub' }, (n.kind || '') + ' / ' + (n.scope || '') + ' · ' + arrOf(n.occupants).length)
            )
          })
        : h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.slots.empty'))
    )
    var permOptions = arrOf(permDomain.presets)
    var teamItems = arrOf(teamDomain.items)
    var wfItems = arrOf(wfDomain.items)
    var termItems = arrOf(termDomain.items)
    var credItems = arrOf(credDomain.items)
    var permChildren = permOptions.length
      ? h(
          'div',
          null,
          h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.permissions.note')),
          sysRows(permOptions.slice(0, 8), function (o, i) {
            return h(
              'li',
              { key: 'po' + i, className: 'dshpano-sysrow' },
              h('span', { className: 'dshpano-sysrow-main' }, o.name || o.value || ''),
              h('span', { className: 'dshpano-card-sub' }, o.description || '')
            )
          })
        )
      : h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.empty'))
    var teamChildren = teamItems.length
      ? sysRows(teamItems.slice(0, 8), function (it, i) {
          return h(
            'li',
            { key: 'ti' + i, className: 'dshpano-sysrow' },
            h('span', { className: 'dshpano-sysrow-main' }, it.subject || ''),
            h('span', { className: 'dshpano-card-sub' }, (it.status || '') + (it.owner ? ' · ' + it.owner : '') + (arrOf(it.blockedBy).length ? ' · blocked' : ''))
          )
        })
      : h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.empty'))
    var wfChildren = wfItems.length
      ? sysRows(wfItems.slice(0, 6), function (it, i) {
          return h(
            'li',
            { key: 'wi' + i, className: 'dshpano-sysrow' },
            h('span', { className: 'dshpano-sysrow-main' }, it.name || it.id || ''),
            h('span', { className: 'dshpano-card-sub' }, (it.status || '') + ' · ' + num(it.members) + ' members')
          )
        })
      : h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.empty'))
    var termChildren = termItems.length
      ? sysRows(termItems.slice(0, 8), function (it, i) {
          return h(
            'li',
            { key: 'te' + i, className: 'dshpano-sysrow' },
            h('span', { className: 'dshpano-sysrow-main' }, it.name || it.sessionId || ''),
            h('span', { className: 'dshpano-card-sub' }, (it.type || '') + ' · ' + (it.status || '') + (it.pid != null ? ' · pid ' + it.pid : ''))
          )
        })
      : h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.empty'))
    var teleChildren = h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.telemetry.note'))
    var credChildren = credItems.length
      ? h(
          'div',
          null,
          h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.credentials.note')),
          sysRows(credItems.slice(0, 12), function (it, i) {
            return h(
              'li',
              { key: 'ci' + i, className: 'dshpano-sysrow' },
              h('span', { className: 'dshpano-sysrow-main dshpano-mono' }, it.key || ''),
              h(
                'span',
                { className: 'dshpano-card-sub' },
                it.configured === true
                  ? tr(t, 'system.credentials.configured')
                  : it.configured === false
                    ? tr(t, 'system.credentials.unconfigured')
                    : tr(t, 'system.credentials.unknown')
              )
            )
          })
        )
      : h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.credentials.note'))
    // v4.0.0: four collapsible groups over the same 12 read-only domains.
    var planOn = 0
    var planSessions = arrOf(derived && derived.sessions)
    for (var psi = 0; psi < planSessions.length; psi++) {
      var pg = recOf(planSessions[psi] && planSessions[psi].governance)
      var pgPlan = recOf(pg && pg.plan)
      if (pgPlan && pgPlan.available && pgPlan.active) planOn++
    }
    var extSum = [
      plugins.available !== false
        ? tr(t, 'v4.system.ext.plugins', { total: num(plugins.total), on: num(plugins.enabled), bad: num(plugins.failed) })
        : tr(t, 'v4.system.unavailable'),
      mcp.available !== false ? tr(t, 'v4.system.ext.mcp', { on: num(mcp.connected), total: num(mcp.total) }) : tr(t, 'v4.system.unavailable'),
      skills.available !== false ? tr(t, 'v4.system.ext.skills', { n: num(skills.total) }) : tr(t, 'v4.system.unavailable'),
      models.available !== false ? tr(t, 'v4.system.ext.models', { n: num(models.total) }) : tr(t, 'v4.system.unavailable')
    ].join(' · ')
    var autoSum = [
      auto.available !== false ? tr(t, 'v4.system.auto.schedule', { total: num(auto.total), active: num(auto.active), paused: num(auto.paused) }) : tr(t, 'v4.system.unavailable'),
      wfDomain.available !== false ? tr(t, 'v4.system.auto.workflows', { total: num(wfDomain.total), active: num(wfDomain.active) }) : tr(t, 'v4.system.unavailable')
    ].join(' · ')
    var govSum = [
      permDomain.available !== false ? tr(t, 'v4.system.gov.permissions', { preset: permDomain.defaultPreset || '—' }) : tr(t, 'v4.system.unavailable'),
      tr(t, 'v4.system.gov.plan', { n: planOn }),
      teamDomain.available !== false ? tr(t, 'v4.system.gov.team', { n: num(teamDomain.total) }) : tr(t, 'v4.system.unavailable'),
      credDomain.available !== false ? tr(t, 'v4.system.gov.cred', { n: num(credDomain.total) }) : tr(t, 'v4.system.unavailable')
    ].join(' · ')
    var runtimeSum = [
      termDomain.available !== false ? tr(t, 'v4.system.runtime.terminals', { live: num(termDomain.live) }) : tr(t, 'v4.system.unavailable'),
      teleDomain.available !== false
        ? tr(t, 'v4.system.runtime.telemetry', { mode: tr(t, 'system.telemetry.mode.' + (teleDomain.sharing || 'disabled')) })
        : tr(t, 'v4.system.unavailable'),
      slotsInfo.available ? tr(t, 'v4.system.runtime.slots', { n: slotNodes.length }) : tr(t, 'v4.system.unavailable')
    ].join(' · ')
    function group(key, name, sum, cards, open) {
      return h(
        'details',
        { className: 'dshpano-v4-group', key: key, 'data-group': key, open: open ? true : undefined },
        h(
          'summary',
          { className: 'dshpano-v4-gsummary' },
          h('span', { className: 'dshpano-v4-gchev', 'aria-hidden': 'true' }, h(Glyph, { name: 'chevronDown', size: 13 })),
          h('span', { className: 'dshpano-v4-gname' }, name),
          h('span', { className: 'dshpano-v4-gsum' }, sum)
        ),
        h('div', { className: 'dshpano-v4-gbody' }, cards)
      )
    }
    var pluginCard = h(
      SystemDomainCard,
      {
        key: 'domain-plugins',
        t: t,
        domain: 'plugins',
        title: tr(t, 'system.plugins.title'),
        glyph: 'layers',
        available: plugins.available,
        reason: plugins.reason,
        meta: plugins.available ? tr(t, 'system.plugins.meta', { n: num(plugins.total), on: num(plugins.enabled), bad: num(plugins.failed) }) : null
      },
      pluginChildren
    )
    var mcpCard = h(
      SystemDomainCard,
      {
        key: 'domain-mcp',
        t: t,
        domain: 'mcp',
        title: tr(t, 'system.mcp.title'),
        glyph: 'wrench',
        available: mcp.available,
        reason: mcp.reason,
        meta: mcp.available ? tr(t, 'system.mcp.meta', { n: num(mcp.total), on: num(mcp.connected), tools: num(mcp.tools) }) : null
      },
      mcpChildren
    )
    var autoCard = h(
      SystemDomainCard,
      {
        key: 'domain-automation',
        t: t,
        domain: 'automation',
        title: tr(t, 'system.automation.title'),
        glyph: 'clock',
        available: auto.available !== false,
        reason: auto.reason,
        meta: tr(t, 'system.automation.meta', { n: num(auto.total), on: num(auto.active), goals: num(derived && derived.goalSummary ? derived.goalSummary.total : 0) })
      },
      autoChildren
    )
    var skillsCard = h(
      SystemDomainCard,
      {
        key: 'domain-skills',
        t: t,
        domain: 'skills',
        title: tr(t, 'system.skills.title'),
        glyph: 'flag',
        available: skills.available,
        reason: skills.reason,
        meta: skills.available ? tr(t, 'system.skills.meta', { n: num(skills.total), providers: arrOf(skills.byProvider).length }) : null
      },
      skillsChildren
    )
    var modelsCard = h(
      SystemDomainCard,
      {
        key: 'domain-models',
        t: t,
        domain: 'models',
        title: tr(t, 'system.models.title'),
        glyph: 'bot',
        available: models.available,
        reason: models.reason,
        meta: models.available ? tr(t, 'system.models.meta', { providers: arrOf(models.providers).length, n: num(models.total) }) : null
      },
      modelsChildren
    )
    var slotsCard = h(
      SystemDomainCard,
      {
        key: 'domain-slots',
        t: t,
        domain: 'slots',
        title: tr(t, 'system.slots.title'),
        glyph: 'branch',
        available: slotsInfo.available,
        reason: slotsInfo.reason,
        meta: slotsInfo.available ? tr(t, 'system.slots.meta', { n: slotNodes.length }) : null
      },
      slotsChildren
    )
    var permCard = h(
      SystemDomainCard,
      {
        key: 'domain-permissions',
        t: t,
        domain: 'permissions',
        title: tr(t, 'system.permissions.title'),
        glyph: 'shield',
        available: permDomain.available,
        reason: permDomain.reason,
        meta: permDomain.available ? tr(t, 'system.permissions.meta', { n: permOptions.length, def: permDomain.defaultPreset || '—' }) : null
      },
      permChildren
    )
    var teamCard = h(
      SystemDomainCard,
      {
        key: 'domain-team',
        t: t,
        domain: 'team',
        title: tr(t, 'system.team.title'),
        glyph: 'user',
        available: teamDomain.available,
        reason: teamDomain.reason,
        meta: teamDomain.available
          ? tr(t, 'system.team.meta', {
              sessions: num(teamDomain.enabledSessions),
              n: num(teamDomain.total),
              pending: num(teamDomain.pending),
              prog: num(teamDomain.inProgress),
              done: num(teamDomain.completed)
            })
          : null
      },
      teamChildren
    )
    var wfCard = h(
      SystemDomainCard,
      {
        key: 'domain-workflows',
        t: t,
        domain: 'workflows',
        title: tr(t, 'system.workflows.title'),
        glyph: 'branch',
        available: wfDomain.available,
        reason: wfDomain.reason,
        meta: wfDomain.available ? tr(t, 'system.workflows.meta', { n: num(wfDomain.total), active: num(wfDomain.active) }) : null
      },
      wfChildren
    )
    var termCard = h(
      SystemDomainCard,
      {
        key: 'domain-terminals',
        t: t,
        domain: 'terminals',
        title: tr(t, 'system.terminals.title'),
        glyph: 'play',
        available: termDomain.available,
        reason: termDomain.reason,
        meta: termDomain.available ? tr(t, 'system.terminals.meta', { backends: arrOf(termDomain.backends).length, n: num(termDomain.total), live: num(termDomain.live) }) : null
      },
      termChildren
    )
    var teleCard = h(
      SystemDomainCard,
      {
        key: 'domain-telemetry',
        t: t,
        domain: 'telemetry',
        title: tr(t, 'system.telemetry.title'),
        glyph: 'activity',
        available: teleDomain.available,
        reason: teleDomain.reason,
        meta: teleDomain.available ? tr(t, 'system.telemetry.meta', { mode: tr(t, 'system.telemetry.mode.' + (teleDomain.sharing || 'disabled')) }) : null
      },
      teleChildren
    )
    var credCard = h(
      SystemDomainCard,
      {
        key: 'domain-credentials',
        t: t,
        domain: 'credentials',
        title: tr(t, 'system.credentials.title'),
        glyph: 'shield',
        available: credDomain.available,
        reason: credDomain.reason,
        meta: credDomain.available ? tr(t, 'system.credentials.meta', { n: num(credDomain.total), scopes: arrOf(credDomain.byScope).length }) : null
      },
      credChildren
    )
    return h(
      'div',
      { className: 'dshpano-system dshpano-v4-system' },
      h(
        'div',
        { className: 'dshpano-v4-systemhead' },
        h('h2', { className: 'dshpano-v4-systemtitle' }, tr(t, 'system.title')),
        h('span', { className: 'dshpano-v4-systemsub' }, tr(t, 'v4.system.head'))
      ),
      h(
        'div',
        { className: 'dshpano-v4-groups' },
        group('ext', tr(t, 'v4.system.group.ext'), extSum, [pluginCard, mcpCard, skillsCard, modelsCard], true),
        group('automation', tr(t, 'v4.system.group.automation'), autoSum, [autoCard, wfCard], false),
        group('governance', tr(t, 'v4.system.group.governance'), govSum, [permCard, teamCard, credCard], false),
        group('runtime', tr(t, 'v4.system.group.runtime'), runtimeSum, [termCard, teleCard, slotsCard], false)
      )
    )
  }

  // Client fragment — conversation.session.panel.section 的只读窄条摘要 SessionSlimPanel。
  // Order and boundaries are declared in src/manifest.json.
  // ── Phase 3 · conversation.session.panel.section slim summary ───────────
  function SessionSlimPanel(props) {
    var t = props.t
    var sessionId = props.sessionId
    var stateTuple = React.useState(function () {
      return { loading: true, data: null, error: null }
    })
    var st = stateTuple[0]
    var setSt = stateTuple[1]
    var mountedRef = React.useRef(true)
    React.useEffect(
      function () {
        mountedRef.current = true
        var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null
        fetchSnapshot(ctrl ? ctrl.signal : undefined)
          .then(function (json) {
            if (!mountedRef.current) return
            setSt({ loading: false, data: json, error: null })
          })
          .catch(function (err) {
            if (!mountedRef.current) return
            setSt({ loading: false, data: null, error: err })
          })
        return function () {
          mountedRef.current = false
          try {
            if (ctrl) ctrl.abort()
          } catch (err) {}
        }
      },
      [sessionId]
    )
    var s = null
    if (st.data) {
      var list = arrOf(st.data.sessions)
      for (var i = 0; i < list.length; i++)
        if (list[i].id === sessionId) {
          s = list[i]
          break
        }
    }
    if (st.loading) return h('p', { className: 'dshpano-card-sub dshpano-slim' }, tr(t, 'slim.loading'))
    if (st.error) return h('p', { className: 'dshpano-card-sub dshpano-slim' }, tr(t, 'slim.error'))
    if (!s) return h('p', { className: 'dshpano-card-sub dshpano-slim' }, tr(t, 'slim.missing'))
    var ctxInfo = contextOf(s)
    var todos = Array.isArray(s.todos) ? s.todos : []
    var done = 0
    for (var ti = 0; ti < todos.length; ti++) if (todos[ti].status === 'completed') done++
    var subs = s.subagents && typeof s.subagents === 'object' ? s.subagents : null
    var goal = s.goal && typeof s.goal === 'object' ? s.goal : null
    var rows = []
    rows.push(
      h(
        'div',
        { key: 'ctx', className: 'dshpano-slim-row' },
        h('span', { className: 'dshpano-slim-k' }, tr(t, 'slim.context')),
        h('span', { className: 'dshpano-slim-v' }, ctxInfo ? ctxInfo.pct + '%' : tr(t, 'slim.none'))
      )
    )
    if (todos.length)
      rows.push(
        h(
          'div',
          { key: 'todo', className: 'dshpano-slim-row' },
          h('span', { className: 'dshpano-slim-k' }, tr(t, 'slim.todos')),
          h('span', { className: 'dshpano-slim-v' }, tr(t, 'slim.todoCount', { done: done, total: todos.length }))
        )
      )
    if (subs && num(subs.total) > 0)
      rows.push(
        h(
          'div',
          { key: 'subs', className: 'dshpano-slim-row' },
          h('span', { className: 'dshpano-slim-k' }, tr(t, 'slim.subagents')),
          h('span', { className: 'dshpano-slim-v' }, tr(t, 'subagents.active', { active: num(subs.active), n: num(subs.total) }))
        )
      )
    if (goal)
      rows.push(
        h(
          'div',
          { key: 'goal', className: 'dshpano-slim-row' },
          h('span', { className: 'dshpano-slim-k' }, tr(t, 'slim.goal')),
          h('span', { className: 'dshpano-slim-v', title: goal.objective || '' }, tr(t, 'goal.phase.' + (goal.phase || 'active')))
        )
      )
    return h(
      'div',
      { className: 'dshpano-slim' },
      h('div', { className: 'dshpano-slim-rows' }, rows),
      h(
        'button',
        {
          type: 'button',
          className: 'dshpano-btn dshpano-slim-open',
          onClick: function () {
            if (runtimeRef && typeof runtimeRef.openPanoramaSession === 'function') runtimeRef.openPanoramaSession(sessionId || '')
            else if (props.onOpenPanorama) props.onOpenPanorama(sessionId)
            if (props.dismissOverlay) props.dismissOverlay()
          }
        },
        tr(t, 'slim.open')
      ),
      h('p', { className: 'dshpano-card-sub' }, tr(t, 'slim.note'))
    )
  }

  // Client fragment — settings.section 的只读设置区 PanoramaSettingsSection。
  // Order and boundaries are declared in src/manifest.json.
  // ── Phase 3.5 · Settings section (settings.section) ──────────────────────
  // Read/write only the same browser-local display preferences the header
  // already uses (localStorage dsh-panorama.refreshMs); read-only definitions
  // below; no session, plugin, or profile writes.
  function PanoramaSettingsSection(props) {
    var t =
      props.t ||
      function (key) {
        return key
      }
    var stateTuple = React.useState(function () {
      return readSavedRefresh()
    })
    var refreshMs = stateTuple[0]
    var setRefreshMs = stateTuple[1]
    var onChange = function (event) {
      var value = Number(event.target.value) || 0
      saveRefresh(value)
      setRefreshMs(value)
    }
    var labelOf = function (ms) {
      return ms === 0 ? tr(t, 'settings.off') : tr(t, 'settings.sec', { n: Math.round(ms / 1000) })
    }
    return h(
      'section',
      { className: 'dshpano-settings', 'aria-label': tr(t, 'settings.title') },
      h('h1', { className: 'dshpano-settings-title' }, tr(t, 'settings.title')),
      h('p', { className: 'dshpano-card-sub' }, tr(t, 'settings.sub')),
      h(
        'div',
        { className: 'dshpano-card', style: { marginTop: '12px' } },
        h('label', { className: 'dshpano-settings-label', htmlFor: 'dshpano-settings-refresh' }, tr(t, 'settings.refresh')),
        h(
          'select',
          { id: 'dshpano-settings-refresh', className: 'dshpano-select', value: String(refreshMs), onChange: onChange },
          REFRESH_OPTIONS.map(function (ms) {
            return h('option', { key: ms, value: String(ms) }, labelOf(ms))
          })
        ),
        h('p', { className: 'dshpano-card-sub' }, tr(t, 'settings.refreshHint')),
        h('p', { className: 'dshpano-card-sub', role: 'status' }, tr(t, 'settings.refreshSaved', { label: labelOf(refreshMs) }))
      ),
      h(
        'div',
        { className: 'dshpano-card', style: { marginTop: '12px' } },
        h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'settings.metricsTitle')),
        h('p', { className: 'dshpano-card-sub' }, tr(t, 'settings.metricsBody')),
        h('h2', { className: 'dshpano-card-mini-title', style: { marginTop: '10px' } }, tr(t, 'settings.scopeTitle')),
        h('p', { className: 'dshpano-card-sub' }, tr(t, 'settings.scopeBody'))
      ),
      h('p', { className: 'dshpano-card-sub', style: { marginTop: '10px' } }, tr(t, 'settings.readonlyNote'))
    )
  }

  // Client fragment — 此刻 tab 的正文（LoadingSkeleton / ErrorState / OverviewBody）。
  // Order and boundaries are declared in src/manifest.json.
  // ── Loading / error / empty ─────────────────────────────────────────────
  function LoadingSkeleton(props) {
    var t = props.t
    return h(
      'div',
      { 'aria-busy': 'true', 'aria-label': tr(t, 'loading') },
      h(
        'div',
        { className: 'dshpano-kpis' },
        [0, 1, 2, 3].map(function (i) {
          return h(
            'div',
            { key: i, className: 'dshpano-now dshpano-skel-now' },
            h('div', { className: 'dshpano-skel dshpano-skel-line', style: { width: '42%', height: '12px' } }),
            h('div', { className: 'dshpano-skel', style: { width: '34%', height: '24px', marginTop: '7px' } }),
            h('div', { className: 'dshpano-skel dshpano-skel-line', style: { width: '72%', marginTop: '6px' } })
          )
        })
      ),
      h(
        'div',
        { className: 'dshpano-grid' },
        h(
          'div',
          { className: 'dshpano-main', style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
          [0, 1, 2].map(function (i) {
            return h(
              'div',
              { key: i, className: 'dshpano-card' },
              h('div', { className: 'dshpano-skel', style: { width: '52%', height: '18px' } }),
              h('div', { className: 'dshpano-skel dshpano-skel-line', style: { width: '32%', marginTop: '9px' } }),
              h('div', { className: 'dshpano-skel', style: { width: '100%', height: '27px', marginTop: '11px' } })
            )
          })
        ),
        h(
          'div',
          { className: 'dshpano-side' },
          h('div', { className: 'dshpano-card' }, h('div', { className: 'dshpano-skel dshpano-skel-block', style: { height: '122px' } })),
          h('div', { className: 'dshpano-card' }, h('div', { className: 'dshpano-skel dshpano-skel-block', style: { height: '96px' } })),
          h('div', { className: 'dshpano-card' }, h('div', { className: 'dshpano-skel dshpano-skel-block', style: { height: '72px' } }))
        )
      )
    )
  }
  function ErrorState(props) {
    var t = props.t
    return h(
      'div',
      { className: 'dshpano-state dshpano-state-error', role: 'alert' },
      h('span', { className: 'dshpano-state-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'alert', size: 20 })),
      h('p', { className: 'dshpano-state-title' }, tr(t, 'error.title')),
      h('p', { className: 'dshpano-state-body' }, errorText(props.error, t)),
      h('div', { className: 'dshpano-state-action' }, h('button', { type: 'button', className: 'dshpano-btn dshpano-btn-primary', onClick: props.onRetry }, tr(t, 'error.retry')))
    )
  }
  // ── v4 · Overview (此刻) body ───────────────────────────────────────────
  function OverviewBody(props) {
    var d = props.derived
    var t = props.t
    var now = props.now
    var data = props.data
    var byId = props.sessionById
    var filter = props.filter
    var setFilter = props.setFilter
    var needs = needsYouItems(d, t, now)
    return h(
      'div',
      { className: 'dshpano-l1 dshpano-v4-now' },
      h(KpiRow, { derived: d, t: t, onFilter: setFilter }),
      h(
        'div',
        { className: 'dshpano-v4-nowgrid' },
        h(
          'div',
          { className: 'dshpano-main dshpano-v4-nowmain' },
          h(NeedsYou, {
            rows: needs,
            t: t,
            onOpen: props.onOpen,
            onAll: function () {
              setFilter('waiting')
            }
          }),
          h(Feed, {
            derived: d,
            t: t,
            now: now,
            sessionById: byId,
            onOpen: props.onOpen,
            onProcess: props.onProcess,
            filter: filter,
            onFilter: setFilter,
            modelCount: props.modelCount
          })
        ),
        h(
          'div',
          { className: 'dshpano-side dshpano-v4-nowside' },
          h(ActivityPulse, { activity: d.activity, t: t }),
          h(TodayCard, { today: d.today, derived: d, t: t }),
          h(OutsideCard, { derived: d, t: t, now: now, data: data })
        )
      )
    )
  }

  // Client fragment — 浏览器本地视图状态（localStorage 偏好 / 会话选择 / hash / 内存深链）。
  // Order and boundaries are declared in src/manifest.json.
  // ── v4 · storage helpers for view state ─────────────────────────────────
  var STORAGE_KEY = 'dsh-panorama.refreshMs'
  var SEL_KEY = 'dsh-panorama.session'
  // One-time fallback for the 2.x key prefix (users keep their saved view state).
  var LEGACY_PREFIX = 'dsh.view-overview.'
  function readStored(key, suffix) {
    if (!window.localStorage) return null
    var value = window.localStorage.getItem(key)
    if (value === null || value === undefined) value = window.localStorage.getItem(LEGACY_PREFIX + suffix)
    return value === undefined ? null : value
  }
  function readSavedRefresh() {
    try {
      var raw = readStored(STORAGE_KEY, 'refreshMs')
      if (raw === null || raw === '') return DEFAULT_REFRESH_MS
      var value = Number(raw)
      if (REFRESH_OPTIONS.indexOf(value) >= 0) return value
    } catch (err) {}
    return DEFAULT_REFRESH_MS
  }
  function saveRefresh(value) {
    try {
      if (window.localStorage) window.localStorage.setItem(STORAGE_KEY, String(value))
    } catch (err) {}
  }
  // v4.0.0 preferences: all browser-local, all optional (read failures fall
  // back to the documented default), all written inside try/catch because the
  // desktop shell may refuse localStorage writes.
  function readPref(key, allowed, fallback) {
    try {
      if (!window.localStorage) return fallback
      var value = window.localStorage.getItem(key)
      if (value !== null && allowed.indexOf(value) >= 0) return value
    } catch (err) {}
    return fallback
  }
  function writePref(key, value) {
    try {
      if (window.localStorage) window.localStorage.setItem(key, String(value))
    } catch (err) {}
  }
  function readSavedDensity() {
    return readPref(V4_DENSITY_KEY, ['comfortable', 'compact'], 'comfortable') || 'comfortable'
  }
  function saveDensity(value) {
    writePref(V4_DENSITY_KEY, value)
  }
  function readSavedSettingsSub() {
    return readPref(V4_SETTINGS_SUB_KEY, SETTINGS_SUBTABS, 'prefs') || 'prefs'
  }
  function saveSettingsSub(value) {
    writePref(V4_SETTINGS_SUB_KEY, value)
  }
  function readSavedDefaultTab() {
    return readPref(V4_DEFAULT_TAB_KEY, ['now', 'sessions', 'system'], 'now') || 'now'
  }
  function saveDefaultTab(value) {
    writePref(V4_DEFAULT_TAB_KEY, value)
  }
  function readSavedTab() {
    return readPref(V4_TAB_KEY, V4_TABS, null)
  }
  function saveTab(value) {
    writePref(V4_TAB_KEY, value)
  }
  var PENDING_VIEW_KEY = 'dsh-panorama.pendingView'
  // In-memory deep-link request shared by the slim section and the page in the
  // same browser realm. localStorage in the desktop shell is read-only from
  // plugin JS (setItem is silently refused), so the view request cannot ride on
  // it; a module variable + window event works in every host with a shared realm.
  var viewRequest = null
  function requestPanoramaSession(sessionId) {
    viewRequest = { view: 'process', sessionId: sessionId }
    try {
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') window.dispatchEvent(new Event('dsh-panorama:view-request'))
    } catch (err) {}
  }
  function takeViewRequest() {
    var r = viewRequest
    viewRequest = null
    return r
  }
  function readSavedView() {
    // v4.0.0: a session's workspace is the 会话 tab; the slim panel's pending
    // request opens the 会话 tab with that session selected.
    try {
      if (window.localStorage && window.localStorage.getItem(PENDING_VIEW_KEY) === 'process') {
        window.localStorage.removeItem(PENDING_VIEW_KEY)
        return 'process'
      }
    } catch (err) {}
    if (viewRequest && viewRequest.view === 'process') return 'process'
    return 'overview'
  }
  function readSavedSession() {
    if (viewRequest && viewRequest.sessionId) return viewRequest.sessionId
    try {
      if (window.localStorage) return readStored(SEL_KEY, 'session') || null
    } catch (err) {}
    return null
  }
  function saveSession(id) {
    try {
      if (window.localStorage) {
        if (id) window.localStorage.setItem(SEL_KEY, id)
        else window.localStorage.removeItem(SEL_KEY)
      }
    } catch (err) {}
  }
  /** Pick a default session to inspect: waiting → running → background → idle. */
  function pickDefaultSession(data) {
    var sessions = arrOf(data && data.sessions)
    if (!sessions.length) return null
    var ordered = sessions.slice().sort(sessionSort)
    for (var i = 0; i < ordered.length; i++) if (ordered[i].origin !== 'subagent') return ordered[i].id
    return ordered[0].id
  }
  /** URL hash: #now | #sessions | #system | #settings, and #sessions/<id>. */
  function parseHash() {
    var raw = ''
    try {
      raw = String(window.location.hash || '').replace(/^#/, '')
    } catch (err) {}
    if (!raw) return null
    var parts = raw.split('/')
    var tab = parts[0]
    if (V4_TABS.indexOf(tab) < 0) return null
    return { tab: tab, sessionId: parts.length > 1 ? decodeURIComponent(parts.slice(1).join('/')) : '' }
  }
  function hashFor(tab, sessionId) {
    if (tab === 'sessions' && sessionId) return '#sessions/' + encodeURIComponent(sessionId)
    return '#' + tab
  }
  function writeHash(tab, sessionId) {
    var next = hashFor(tab, sessionId)
    try {
      if (window.history && typeof window.history.replaceState === 'function') window.history.replaceState(null, '', next)
      else if (window.location) window.location.hash = next
    } catch (err) {}
  }

  // Client fragment — 设置 tab：子 tab 导航（本机偏好 / DSH 配置分类 / 只读摘要）+ DshConfigCard。
  // Order and boundaries are declared in src/manifest.json.
  // Settings sub-tabs: four DSH config categories plus the read-only digest.
  // The explicit namespace map covers the stock DSH plugins and the live
  // third-party plugins on this machine; unknown names fall through to a
  // conservative keyword heuristic and finally to «扩展与其它», so an
  // unknown automation never loses its editable form.
  var DSH_CFG_CATEGORY = {
    'agent-default-model': 'models',
    'llm-pi-ai': 'models',
    'agent-preset-registry': 'models',
    subagent: 'models',
    'system-prompt': 'models',
    'agent-loop': 'models',
    'llm-deepseek': 'models',
    'llm-deepseek-account': 'models',
    'subagent-model-selection-settings': 'models',
    'pwsh-sandbox': 'tools',
    permission: 'tools',
    web: 'tools',
    'web-search-deepseek': 'tools',
    'web-deepseek-api': 'tools',
    'mcp-manager': 'tools',
    'ui-cua': 'tools',
    'speech-to-text': 'tools',
    'app-cast': 'tools',
    'openviking-enhance': 'tools',
    'ui-context-menu': 'ui',
    'ui-settings-account': 'ui',
    'ui-account-notifications': 'ui',
    'ui-theme': 'ui',
    locale: 'ui',
    shortcuts: 'ui',
    'ui-sidebar-documentpreview': 'ui',
    'ui-settings': 'ui',
    'ui-settings-general': 'ui',
    'ui-settings-models': 'ui',
    'ui-conversation': 'ui',
    'ui-chat': 'ui',
    'action-cards': 'ui',
    'ui-workspace': 'ui',
    'dsh-context': 'ui',
    'better-sidebar': 'ui',
    'session-manager': 'ui',
    'dsh-session-grove': 'ui',
    'session-log-deepseek': 'ext',
    'product-analytics': 'ext',
    connection: 'ext',
    'plugin-upgrader': 'ext',
    'plugin-market': 'ext',
    'dsh-agent-plugins-market': 'ext',
    'agent-plugins-market': 'ext'
  }
  function dshConfigCategory(form) {
    var ns = String(form.ns || '').toLowerCase()
    if (Object.prototype.hasOwnProperty.call(DSH_CFG_CATEGORY, ns)) return DSH_CFG_CATEGORY[ns]
    var short =
      String(form.name || '')
        .toLowerCase()
        .split('/')
        .pop() || ''
    if (Object.prototype.hasOwnProperty.call(DSH_CFG_CATEGORY, short)) return DSH_CFG_CATEGORY[short]
    if (/(llm|model|prompt|subagent|preset|agent)/.test(short)) return 'models'
    if (/(sandbox|permission|mcp|web|search|cua|speech|cast|openviking|tool)/.test(short)) return 'tools'
    if (/(ui-|theme|locale|shortcut|chat|conversation|workspace|sidebar|session|grove|action-card|notification|account|context)/.test(short)) return 'ui'
    return 'ext'
  }
  function dshConfigCounts(forms, entries) {
    var counts = { models: 0, tools: 0, ui: 0, ext: 0, readonly: entries.length }
    forms.forEach(function (form) {
      var key = dshConfigCategory(form)
      counts[key] = (counts[key] || 0) + 1
    })
    return counts
  }
  function DshConfigReadonlyEntry(props) {
    var entry = props.entry
    var t = props.t
    var configText = ''
    try {
      configText = JSON.stringify(entry.config == null ? null : entry.config, null, 2)
    } catch (err) {
      configText = ''
    }
    var configurable = entry.configurable === true
    return h(
      'details',
      { className: 'dshpano-cfg-entry' },
      h(
        'summary',
        { className: 'dshpano-cfg-summary' },
        h('span', { className: 'dshpano-cfg-entryid' }, entry.id),
        h('span', { className: 'dshpano-cfg-entryname' }, entry.name),
        h('span', { className: 'dshpano-cfg-entrytag' }, configurable ? tr(t, 'dshcfg.live') : tr(t, 'dshcfg.readonlyTag'))
      ),
      configurable ? h('p', { className: 'dshpano-cfg-note' }, tr(t, 'dshcfg.liveHint')) : h('pre', { className: 'dshpano-cfg-pre' }, configText || '{}')
    )
  }
  function SettingsTab(props) {
    var t = props.t
    var subTuple = React.useState(function () {
      return readSavedSettingsSub()
    })
    var sub = subTuple[0]
    var setSub = subTuple[1]
    var countsTuple = React.useState(null)
    var counts = countsTuple[0]
    var setCounts = countsTuple[1]
    var onCounts = React.useCallback(function (next) {
      setCounts(next)
    }, [])
    function applySub(id) {
      if (SETTINGS_SUBTABS.indexOf(id) < 0) return
      setSub(id)
      saveSettingsSub(id)
    }
    function onSubKeyDown(event) {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight' && event.key !== 'Home' && event.key !== 'End') return
      var target = event.target
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return
      if (event.preventDefault) event.preventDefault()
      var cur = SETTINGS_SUBTABS.indexOf(sub)
      var next =
        event.key === 'ArrowLeft'
          ? (cur + SETTINGS_SUBTABS.length - 1) % SETTINGS_SUBTABS.length
          : event.key === 'ArrowRight'
            ? (cur + 1) % SETTINGS_SUBTABS.length
            : event.key === 'Home'
              ? 0
              : SETTINGS_SUBTABS.length - 1
      applySub(SETTINGS_SUBTABS[next])
      try {
        var btn = document.getElementById('dshpano-settab-' + SETTINGS_SUBTABS[next])
        if (btn && typeof btn.focus === 'function') btn.focus()
      } catch (err) {}
    }
    function row(titleKey, descKey, options, current, onPick) {
      return h(
        'div',
        { className: 'dshpano-v4-setrow' },
        h(
          'div',
          { className: 'dshpano-v4-setdesc' },
          h('div', { className: 'dshpano-v4-setname' }, tr(t, titleKey)),
          h('div', { className: 'dshpano-v4-sethelp' }, tr(t, descKey))
        ),
        h(
          'div',
          { className: 'dshpano-v4-opts', role: 'group', 'aria-label': tr(t, titleKey) },
          options.map(function (o) {
            return h(
              'button',
              {
                key: o[0],
                type: 'button',
                className: 'dshpano-v4-opt',
                'aria-pressed': current === o[0] ? 'true' : 'false',
                onClick: function () {
                  onPick(o[0])
                }
              },
              tr(t, o[1])
            )
          })
        )
      )
    }
    return h(
      'div',
      { className: 'dshpano-v4-settings' },
      h(
        'div',
        { className: 'dshpano-v4-sethead' },
        h('h2', { className: 'dshpano-v4-systemtitle' }, tr(t, 'v4.settings.title')),
        h('span', { className: 'dshpano-v4-systemsub' }, tr(t, 'v4.settings.sub'))
      ),
      h(
        'div',
        { className: 'dshpano-v4-subtabs', role: 'tablist', 'aria-label': tr(t, 'v4.settings.subnav'), onKeyDown: onSubKeyDown },
        SETTINGS_SUBTABS.map(function (id) {
          return h(
            'button',
            {
              key: id,
              type: 'button',
              role: 'tab',
              id: 'dshpano-settab-' + id,
              className: 'dshpano-v4-subtab' + (sub === id ? ' is-active' : ''),
              'aria-selected': sub === id ? 'true' : 'false',
              'aria-controls': 'dshpano-setpanel',
              tabIndex: sub === id ? 0 : -1,
              onClick: function () {
                applySub(id)
              }
            },
            tr(t, 'v4.settings.subtab.' + id),
            counts && typeof counts[id] === 'number' ? h('span', { className: 'dshpano-v4-subtabcount' }, String(counts[id])) : null
          )
        })
      ),
      h(
        'div',
        { id: 'dshpano-setpanel', role: 'tabpanel', 'aria-labelledby': 'dshpano-settab-' + sub, tabIndex: -1 },
        sub === 'prefs'
          ? h(
              'div',
              { className: 'dshpano-card dshpano-v4-setcard' },
              row(
                'v4.settings.refresh',
                'v4.settings.refreshDesc',
                [
                  [10000, 'v4.settings.sec10'],
                  [30000, 'v4.settings.sec30'],
                  [60000, 'v4.settings.sec60']
                ],
                props.refreshMs,
                props.onRefreshPick
              ),
              row(
                'v4.settings.defaultTab',
                'v4.settings.defaultTabDesc',
                [
                  ['now', 'v4.tab.now'],
                  ['sessions', 'v4.tab.sessions'],
                  ['system', 'v4.tab.system']
                ],
                props.defaultTab,
                props.onDefaultTab
              ),
              row(
                'v4.settings.density',
                'v4.settings.densityDesc',
                [
                  ['comfortable', 'v4.settings.densityComfortable'],
                  ['compact', 'v4.settings.densityCompact']
                ],
                props.density,
                props.onDensity
              )
            )
          : null,
        h(DshConfigCard, { t: t, sub: sub, onCounts: onCounts })
      ),
      h('div', { className: 'dshpano-v4-about' }, h('span', null, PACKAGE + ' ' + PANO_VERSION + ' · ' + tr(t, 'v4.settings.foot')), h('span', null, tr(t, 'v4.foot.shortcut')))
    )
  }

  // Client fragment — 页面运行时桥：makeRuntime / fallbackRuntime / runtimeRef / OverviewEntry。
  // Order and boundaries are declared in src/manifest.json.
  /** Runtime bridge handed to the page: timers/navigation/interval preference. */
  function makeRuntime(ctx) {
    var runtime = {
      ctx: ctx || null,
      defaultRefreshMs: readSavedRefresh(),
      saveRefreshMs: function (value) {
        saveRefresh(value)
      },
      openPanoramaSession: function (sessionId) {
        requestPanoramaSession(sessionId)
        try {
          if (ctx.layout && ctx.layout.selectPanel) ctx.layout.selectPanel(PANEL_ID)
        } catch (err) {}
      },
      openSession: function (sessionId) {
        try {
          var uiWorkspace = recOf(ctx.get('uiWorkspace'))
          if (uiWorkspace && typeof uiWorkspace.openSession === 'function') {
            uiWorkspace.openSession(sessionId)
            return
          }
        } catch (err) {}
        try {
          var sessions = recOf(ctx.get('sessions'))
          if (sessions && typeof sessions.select === 'function') {
            sessions.select(sessionId)
            ctx.layout.selectPanel(null)
            return
          }
        } catch (err) {}
        try {
          ctx.layout.selectPanel(null)
        } catch (err) {}
      }
    }
    return runtime
  }
  function OverviewEntry(props) {
    return h(OverviewPage, Object.assign({}, props, { runtime: runtimeRef || fallbackRuntime }))
  }
  // Defensive stand-in used only if a stale render outlives teardown.
  var fallbackRuntime = {
    defaultRefreshMs: DEFAULT_REFRESH_MS,
    saveRefreshMs: function () {},
    openSession: function () {},
    openPanoramaSession: function () {}
  }
  // The runtime object is created inside apply(); the page reads it from here.
  // It lives only as long as the plugin's effect scope.
  var runtimeRef = null

  // Client fragment — 页面 hooks：快照轮询、slots 清点、导航（tab / 会话 / hash）、外观偏好。
  // Order and boundaries are declared in src/manifest.json.
  // ── v4 · snapshot polling hook (state / now ticker / auto-refresh timer) ──
  function useSnapshot(runtime) {
    var stateTuple = React.useState(function () {
      return { data: null, error: null, loading: true, refreshing: false, updatedAt: 0 }
    })
    var state = stateTuple[0]
    var setState = stateTuple[1]
    var nowTuple = React.useState(function () {
      return Date.now()
    })
    var now = nowTuple[0]
    var setNow = nowTuple[1]
    var refreshTuple = React.useState(function () {
      return runtime.defaultRefreshMs
    })
    var refreshMs = refreshTuple[0]
    var setRefreshMs = refreshTuple[1]
    var abortRef = React.useRef(null)
    var mountedRef = React.useRef(true)
    var load = React.useCallback(function () {
      if (abortRef.current) {
        try {
          abortRef.current.abort()
        } catch (err) {}
      }
      var controller = typeof AbortController !== 'undefined' ? new AbortController() : null
      abortRef.current = controller
      setState(function (prev) {
        return { data: prev.data, error: null, loading: prev.data === null, refreshing: true, updatedAt: prev.updatedAt }
      })
      fetchSnapshot(controller ? controller.signal : undefined)
        .then(function (json) {
          if (!mountedRef.current || abortRef.current !== controller) return
          abortRef.current = null
          setState({ data: json, error: null, loading: false, refreshing: false, updatedAt: Date.now() })
        })
        .catch(function (err) {
          if (err && err.name === 'AbortError') return
          if (!mountedRef.current || abortRef.current !== controller) return
          abortRef.current = null
          setState(function (prev) {
            return { data: prev.data, error: err, loading: false, refreshing: false, updatedAt: prev.updatedAt }
          })
        })
    }, [])
    React.useEffect(
      function () {
        mountedRef.current = true
        load()
        return function () {
          mountedRef.current = false
          if (abortRef.current) {
            try {
              abortRef.current.abort()
            } catch (err) {}
            abortRef.current = null
          }
        }
      },
      [load]
    )
    React.useEffect(function () {
      var id = setInterval(function () {
        setNow(Date.now())
      }, 1000)
      return function () {
        clearInterval(id)
      }
    }, [])
    React.useEffect(
      function () {
        var ms = refreshMs
        if (!ms || ms <= 0) return undefined
        function tick() {
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
          load()
        }
        var id = setInterval(tick, ms)
        return function () {
          clearInterval(id)
        }
      },
      [refreshMs, load]
    )
    var onRefresh = React.useCallback(
      function () {
        load()
      },
      [load]
    )
    var onRefreshPick = React.useCallback(
      function (value) {
        var ms = Number(value) || 0
        if (REFRESH_OPTIONS.indexOf(ms) < 0) return
        setRefreshMs(ms)
        runtime.saveRefreshMs(ms)
      },
      [runtime]
    )
    var onRetry = React.useCallback(
      function () {
        load()
      },
      [load]
    )
    return { state: state, now: now, refreshMs: refreshMs, load: load, onRefresh: onRefresh, onRefreshPick: onRefreshPick, onRetry: onRetry }
  }
  // ── v4 · slot inventory hook (client-read ctx.slots.snapshot, not in the snapshot) ──
  function useSlotsInfo(runtime) {
    var ctxRef = runtime.ctx || null
    var slotsTuple = React.useState(function () {
      return { available: false, nodes: [], reason: 'not-read' }
    })
    var slotsInfo = slotsTuple[0]
    var setSlotsInfo = slotsTuple[1]
    var readSlotsInfo = React.useCallback(function () {
      try {
        var slotsSvc = ctxRef && ctxRef.slots
        if (!slotsSvc || typeof slotsSvc.snapshot !== 'function') {
          setSlotsInfo({ available: false, nodes: [], reason: 'service-unavailable' })
          return
        }
        var out = []
        function walk(list, depth) {
          var xs = arrOf(list)
          for (var wi = 0; wi < xs.length && out.length < 160; wi++) {
            var n = recOf(xs[wi])
            if (!n || n.type !== 'slot') {
              if (n && arrOf(n.children).length && depth < 6) walk(n.children, depth + 1)
              continue
            }
            out.push({ name: strOf(n.name), kind: strOf(n.kind), scope: strOf(n.scope), occupants: arrOf(n.occupants) })
            if (arrOf(n.children).length && depth < 6) walk(n.children, depth + 1)
          }
        }
        walk(slotsSvc.snapshot(), 0)
        setSlotsInfo({ available: true, nodes: out, reason: null })
      } catch (err) {
        setSlotsInfo({ available: false, nodes: [], reason: 'error' })
      }
    }, [])
    React.useEffect(
      function () {
        readSlotsInfo()
      },
      [readSlotsInfo]
    )
    return slotsInfo
  }
  // ── v4 · navigation hook (tab / selected session / focus / hash) ─────────
  function usePageNav() {
    var viewTuple = React.useState(function () {
      return readSavedView()
    })
    var view = viewTuple[0]
    var setView = viewTuple[1]
    var selTuple = React.useState(function () {
      var h0 = parseHash()
      return (h0 && h0.sessionId) || readSavedSession()
    })
    var selectedId = selTuple[0]
    var setSelectedId = selTuple[1]
    var focusTuple = React.useState(null)
    var focus = focusTuple[0]
    var setFocus = focusTuple[1]
    var tabTuple = React.useState(function () {
      var h0 = parseHash()
      var saved = readSavedTab()
      var initial = h0 ? h0.tab : view === 'process' ? 'sessions' : saved || readSavedDefaultTab()
      return initial
    })
    var tab = tabTuple[0]
    var setTabState = tabTuple[1]
    React.useEffect(function () {
      function onViewRequest() {
        var req = takeViewRequest()
        if (!req) return
        if (req.sessionId) {
          setSelectedId(req.sessionId)
          saveSession(req.sessionId)
        }
        setView(req.view || 'process')
        setTabState('sessions')
        setFocus(null)
      }
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('dsh-panorama:view-request', onViewRequest)
      onViewRequest()
      return function () {
        try {
          if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') window.removeEventListener('dsh-panorama:view-request', onViewRequest)
        } catch (err) {}
      }
    }, [])
    // Keep the URL hash in sync with the active tab / selected session.
    React.useEffect(
      function () {
        writeHash(tab, tab === 'sessions' ? selectedId || '' : '')
      },
      [tab, selectedId]
    )
    // Back/forward or a hand-edited hash moves between tabs.
    React.useEffect(function () {
      function onHashChange() {
        var h1 = parseHash()
        if (!h1) return
        setTabState(h1.tab)
        if (h1.tab === 'sessions' && h1.sessionId) setSelectedId(h1.sessionId)
        setFocus(null)
      }
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('hashchange', onHashChange)
      return function () {
        try {
          if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') window.removeEventListener('hashchange', onHashChange)
        } catch (err) {}
      }
    }, [])
    var applyTab = React.useCallback(function (next) {
      if (V4_TABS.indexOf(next) < 0) return
      setTabState(next)
      saveTab(next)
      setFocus(null)
    }, [])
    var onTabKeyDown = React.useCallback(
      function (event) {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
        var target = event.target
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return
        if (event.preventDefault) event.preventDefault()
        var cur = V4_TABS.indexOf(tab)
        var next = event.key === 'ArrowRight' ? (cur + 1) % V4_TABS.length : (cur + V4_TABS.length - 1) % V4_TABS.length
        applyTab(V4_TABS[next])
        try {
          var btn = document.getElementById('dshpano-tab-' + V4_TABS[next])
          if (btn && typeof btn.focus === 'function') btn.focus()
        } catch (err) {}
      },
      [tab, applyTab]
    )
    return {
      view: view,
      setView: setView,
      selectedId: selectedId,
      setSelectedId: setSelectedId,
      focus: focus,
      setFocus: setFocus,
      tab: tab,
      setTabState: setTabState,
      applyTab: applyTab,
      onTabKeyDown: onTabKeyDown
    }
  }
  // ── v4 · appearance / preference hook (density, default tab) ────────────
  // Theme (light/dark/system, user override layers) is owned by DSH; this
  // plugin reads --dsw-alias-* tokens only and keeps no theme state.
  function useAppearance() {
    var densityTuple = React.useState(function () {
      return readSavedDensity()
    })
    var density = densityTuple[0]
    var setDensityState = densityTuple[1]
    var defaultTabTuple = React.useState(function () {
      return readSavedDefaultTab()
    })
    var defaultTab = defaultTabTuple[0]
    var setDefaultTabState = defaultTabTuple[1]
    var onDensity = React.useCallback(function (value) {
      if (value !== 'comfortable' && value !== 'compact') return
      setDensityState(value)
      saveDensity(value)
    }, [])
    var onDefaultTab = React.useCallback(function (value) {
      if (['now', 'sessions', 'system'].indexOf(value) < 0) return
      setDefaultTabState(value)
      saveDefaultTab(value)
    }, [])
    return { density: density, onDensity: onDensity, defaultTab: defaultTab, onDefaultTab: onDefaultTab }
  }

  // Client fragment — 页面根组件 OverviewPage，以及 factory / slot 注册 / ModuleLoader 入口。
  // Order and boundaries are declared in src/manifest.json.
  // ── v4 · the page ───────────────────────────────────────────────────────
  function OverviewPage(props) {
    var t = props.t
    var runtime = props.runtime
    var snap = useSnapshot(runtime)
    var state = snap.state
    var now = snap.now
    var refreshMs = snap.refreshMs
    var onRefresh = snap.onRefresh
    var onRefreshPick = snap.onRefreshPick
    var onRetry = snap.onRetry
    var slotsInfo = useSlotsInfo(runtime)
    var nav = usePageNav()
    var setView = nav.setView
    var selectedId = nav.selectedId
    var setSelectedId = nav.setSelectedId
    var focus = nav.focus
    var setFocus = nav.setFocus
    var tab = nav.tab
    var setTabState = nav.setTabState
    var applyTab = nav.applyTab
    var onTabKeyDown = nav.onTabKeyDown
    var look = useAppearance()
    var density = look.density
    var onDensity = look.onDensity
    var defaultTab = look.defaultTab
    var onDefaultTab = look.onDefaultTab
    var filterTuple = React.useState('all')
    var filter = filterTuple[0]
    var setFilter = filterTuple[1]
    var rootRef = React.useRef(null)
    var onOpen = React.useCallback(function (sessionId) {
      runtime.openSession(sessionId)
    }, [])
    var data = state.data
    var derived = data ? deriveView(data, now) : null
    var sessionById = React.useMemo(
      function () {
        var map = new Map()
        for (var i = 0; i < arrOf(data && data.sessions).length; i++) {
          var sess = recOf(arrOf(data && data.sessions)[i])
          var sid = strOf(sess && sess.id)
          if (sid) map.set(sid, sess)
        }
        return map
      },
      [data]
    )
    // v2.3: one model in use -> one hint; several -> count + per-card chips.
    // (v4.0.0 fixes a hoisting bug: this used to be computed after bodyEl.)
    var modelHint = null
    var modelCount = 0
    if (derived && derived.sessions && derived.sessions.length) {
      var modelIds = {}
      var modelLabel = ''
      for (var mi = 0; mi < derived.sessions.length; mi++) {
        var mm = derived.sessions[mi].model
        if (!mm) continue
        var mInfo = typeof mm === 'string' ? { id: mm, display: mm, model: mm } : recOf(mm) || {}
        var mid = strOf(mInfo.id || mInfo.model)
        if (!mid) continue
        if (!modelIds[mid]) {
          modelIds[mid] = true
          if (!modelLabel) modelLabel = strOf(mInfo.display || mInfo.id || mInfo.model)
        }
      }
      modelCount = Object.keys(modelIds).length
      if (modelCount === 1 && modelLabel) modelHint = { text: tr(t, 'toolbar.model', { model: modelLabel }), title: tr(t, 'toolbar.modelTitle', { model: modelLabel }) }
      else if (modelCount > 1) modelHint = { text: tr(t, 'toolbar.models', { n: modelCount }), title: tr(t, 'toolbar.modelsTitle', { n: modelCount }) }
    }
    var onProcess = React.useCallback(function (sessionId, turnNo, stepNo) {
      setView('process')
      setTabState('sessions')
      if (sessionId) {
        setSelectedId(sessionId)
        saveSession(sessionId)
      }
      setFocus(turnNo != null ? { turn: turnNo, step: stepNo != null ? stepNo : null } : null)
    }, [])
    // Clicking a session in «此刻» opens it in the 会话 tab (it must not jump
    // away to the native chat). Clicking the open-in-chat button still does.
    var onOverviewOpen = React.useCallback(
      function (sessionId) {
        onProcess(sessionId, null, null)
      },
      [onProcess]
    )
    var onSelectProcess = React.useCallback(function (sessionId) {
      setSelectedId(sessionId)
      saveSession(sessionId)
      setFocus(null)
    }, [])
    var resolvedSelectedId = selectedId && sessionById.has(selectedId) ? selectedId : data ? pickDefaultSession(data) : selectedId
    var stale = state.error && data
    var updatedLabel = ''
    if (data) {
      updatedLabel = state.error ? tr(t, 'header.stale', { time: fmtClock(state.updatedAt) }) : updatedText(now, state.updatedAt, t)
    }
    var intervalLabel = refreshMs > 0 ? tr(t, 'header.seconds', { n: Math.round(refreshMs / 1000) }) : tr(t, 'header.off')
    var liveText = ''
    if (data) {
      liveText = state.error ? tr(t, 'header.stale', { time: fmtClock(state.updatedAt) }) : tr(t, 'state.refreshed', { time: fmtClock(state.updatedAt) })
    }
    var bodyEl = null
    if (data === null) {
      bodyEl = state.loading ? h(LoadingSkeleton, { t: t }) : state.error ? h(ErrorState, { error: state.error, t: t, onRetry: onRetry }) : null
    } else if (tab === 'system') {
      bodyEl = h(SystemPage, {
        data: data,
        derived: derived,
        t: t,
        now: now,
        slotsInfo: slotsInfo
      })
    } else if (tab === 'sessions') {
      bodyEl = h(ProcessView, {
        data: data,
        derived: derived,
        t: t,
        now: now,
        selectedId: resolvedSelectedId,
        onSelect: onSelectProcess,
        onOpen: onOpen,
        onBack: function () {
          applyTab('now')
        },
        focus: focus,
        sessionById: sessionById
      })
    } else if (tab === 'settings') {
      bodyEl = h(SettingsTab, {
        t: t,
        refreshMs: refreshMs,
        onRefreshPick: onRefreshPick,
        defaultTab: defaultTab,
        onDefaultTab: onDefaultTab,
        density: density,
        onDensity: onDensity
      })
    } else {
      bodyEl = h(OverviewBody, {
        derived: derived,
        t: t,
        now: now,
        data: data,
        sessionById: sessionById,
        onOpen: onOverviewOpen,
        onProcess: onProcess,
        filter: filter,
        setFilter: setFilter,
        modelCount: modelCount
      })
    }
    var tabMeta =
      tab === 'now'
        ? (refreshMs > 0 ? tr(t, 'v4.meta.now', { seconds: Math.round(refreshMs / 1000) }) : tr(t, 'v4.meta.manual')) + (modelHint ? ' · ' + modelHint.text : '')
        : tr(t, 'v4.meta.' + tab)
    var panelLabel = tab === 'sessions' ? tr(t, 'l2.aria') : tab === 'system' ? tr(t, 'system.aria') : tab === 'settings' ? tr(t, 'v4.settings.title') : tr(t, 'page.title')
    return h(
      React.Fragment,
      null,
      h('style', null, CSS_TEXT),
      h(
        'div',
        {
          className: 'dshpano-root',
          ref: rootRef,
          'data-density': density,
          'data-tab': tab
        },
        h(
          'div',
          { className: 'dshpano-shell' },
          h(
            'header',
            { className: 'dshpano-header dshpano-v4-head' },
            h(
              'div',
              { className: 'dshpano-heading dshpano-v4-brand' },
              h('p', { className: 'dshpano-eyebrow' }, h('span', { className: 'dshpano-live-dot', 'aria-hidden': 'true' }), tr(t, 'page.eyebrow')),
              h('h1', { className: 'dshpano-title' }, tr(t, 'page.title')),
              h('p', { className: 'dshpano-v4-tagline' }, tr(t, 'v4.tagline'))
            ),
            h(
              'div',
              { className: 'dshpano-controls' },
              h(
                'div',
                { className: 'dshpano-controls-row' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dshpano-v4-refreshbtn',
                    onClick: onRefresh,
                    disabled: !!state.refreshing,
                    'aria-busy': state.refreshing ? 'true' : undefined
                  },
                  h(
                    'span',
                    { className: state.refreshing ? 'dshpano-spin' : undefined, style: { display: 'inline-flex' }, 'aria-hidden': 'true' },
                    h(Glyph, { name: 'refresh', size: 13 })
                  ),
                  h('span', null, state.refreshing ? tr(t, 'header.refreshing') : tr(t, 'header.refreshNow'))
                )
              ),
              h('div', { className: 'dshpano-updated' }, updatedLabel)
            )
          ),
          h('div', { className: 'dshpano-sr', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' }, liveText),
          h(
            'div',
            { className: 'dshpano-v4-tabrow' },
            h(
              'div',
              { className: 'dshpano-tabs dshpano-v4-tabs', role: 'tablist', 'aria-label': tr(t, 'view.tablist'), onKeyDown: onTabKeyDown },
              V4_TABS.map(function (id) {
                return h(
                  'button',
                  {
                    key: id,
                    type: 'button',
                    role: 'tab',
                    id: 'dshpano-tab-' + id,
                    className: 'dshpano-tab dshpano-v4-tab' + (tab === id ? ' is-active' : ''),
                    'aria-selected': tab === id ? 'true' : 'false',
                    'aria-controls': 'dshpano-panel',
                    tabIndex: tab === id ? 0 : -1,
                    onClick: function () {
                      applyTab(id)
                    }
                  },
                  tr(t, 'v4.tab.' + id)
                )
              })
            ),
            h('div', { className: 'dshpano-v4-tabmeta' }, tabMeta)
          ),
          stale
            ? h(
                'div',
                { className: 'dshpano-stale', role: 'status' },
                h('span', { className: 'dshpano-stale-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'alert', size: 15 })),
                h(
                  'span',
                  { className: 'dshpano-stale-text' },
                  tr(t, 'header.stale', { time: fmtClock(state.updatedAt) }) + ' — ' + errorText(state.error, t),
                  h('small', null, tr(t, 'footer.staleHint'))
                ),
                h('button', { type: 'button', className: 'dshpano-btn', onClick: onRefresh }, tr(t, 'state.retry'))
              )
            : null,
          h(
            'div',
            {
              id: 'dshpano-panel',
              role: 'tabpanel',
              'aria-labelledby': 'dshpano-tab-' + tab,
              'aria-label': panelLabel,
              tabIndex: -1
            },
            bodyEl
          ),
          h(
            'footer',
            { className: 'dshpano-footer dshpano-v4-footer' },
            h('span', null, tr(t, 'v4.foot.readonly')),
            h('span', { 'aria-hidden': 'true', className: 'dshpano-footer-sep' }, String.fromCharCode(183)),
            h('span', null, tr(t, 'footer.interval', { label: intervalLabel }))
          )
        )
      )
    )
  }
  function factory(require) {
    React = require('react')
    h = React.createElement
    return {
      name: 'dsh-panorama-client',
      inject: ['slots', 'layout', 'locale'],
      apply: function (ctx) {
        var runtime = makeRuntime(ctx)
        runtimeRef = runtime
        ctx.effect(function () {
          return ctx.locale.register(NS, { zh: zh, en: en })
        }, 'dsh-panorama: dictionaries')
        var t = ctx.locale.bind(NS)
        var disposers = []
        disposers.push(
          ctx.slots.inject('sidebar.panellist', function () {
            return ctx.slots.register(
              {
                name: 'sidebar.panellist',
                id: PANEL_ID,
                order: 40,
                label: function () {
                  return tr(t, 'entry.label')
                },
                locale: NS
              },
              EntryIcon
            )
          })
        )
        disposers.push(
          ctx.slots.inject('main', function () {
            return ctx.slots.register(
              {
                name: 'main',
                key: PANEL_ID,
                locale: NS
              },
              OverviewEntry
            )
          })
        )
        // Phase 3: one read-only "Panorama" section in DSH's native session
        // panel (dsh-client-ui-session-panel, order 30 after Environment 0 and
        // Change requests 100 → before Subagents 200). The section only renders
        // while the official panel is open for a Chat session.
        disposers.push(
          ctx.slots.inject('conversation.session.panel.section', function () {
            return ctx.slots.register(
              {
                name: 'conversation.session.panel.section',
                id: PANEL_ID,
                order: 30,
                label: function () {
                  return tr(t, 'slim.title')
                },
                locale: NS
              },
              SessionSlimPanel
            )
          })
        )
        // Phase 3.5: a read-only settings page in DSH's official Settings shell
        // (settings.section + settings.section.icon). It only edits the same
        // localStorage display preference the header already owns.
        disposers.push(
          ctx.slots.inject('settings.section', function () {
            return ctx.slots.register(
              {
                name: 'settings.section',
                id: PANEL_ID,
                order: 60,
                label: function () {
                  return tr(t, 'settings.nav')
                },
                locale: NS
              },
              PanoramaSettingsSection
            )
          })
        )
        disposers.push(
          ctx.slots.inject('settings.section.icon', function () {
            return ctx.slots.register(
              {
                name: 'settings.section.icon',
                id: PANEL_ID,
                order: 60,
                label: function () {
                  return tr(t, 'settings.nav')
                },
                locale: NS
              },
              EntryIcon
            )
          })
        )
        ctx.effect(function () {
          return function () {
            for (var i = 0; i < disposers.length; i++) {
              try {
                disposers[i]()
              } catch (err) {}
            }
            if (runtimeRef === runtime) runtimeRef = null
          }
        }, 'dsh-panorama: slots')
      }
    }
  }
  window.__ModuleLoader__.load({
    id: PACKAGE,
    factory: factory
  })

  // ── v4 · DSH live config card (settings tab) ─────────────────────────────
  // The Host exposes only schema-declared volatile fields via DSH's own
  // settings service. Each namespace is a small staged form: edits stay local
  // until Save, and a stale revision surfaces as a conflict the user can
  // reload. Secrets are never sent to the browser (only a configured flag).
  function dshConfigGet() {
    return fetch(CONFIG_URL, {
      method: 'GET',
      headers: { accept: 'application/json' },
      cache: 'no-store',
      credentials: 'same-origin'
    }).then(function (res) {
      return res
        .json()
        .catch(function () {
          return null
        })
        .then(function (body) {
          var b = recOf(body)
          var berr = recOf(b && b.error)
          if (!res.ok) {
            var error = new Error(strOf(berr && berr.message) || 'HTTP ' + res.status)
            error.code = strOf(berr && berr.code)
            error.status = res.status
            throw error
          }
          return body
        })
    })
  }
  function dshConfigPost(payload) {
    return fetch(CONFIG_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      cache: 'no-store',
      credentials: 'same-origin',
      body: JSON.stringify(payload)
    }).then(function (res) {
      return res
        .json()
        .catch(function () {
          return null
        })
        .then(function (body) {
          var b = recOf(body)
          var berr = recOf(b && b.error)
          if (!res.ok || !b || b.ok !== true) {
            var error = new Error(strOf(berr && berr.message) || 'HTTP ' + res.status)
            error.code = strOf(berr && berr.code)
            error.status = res.status
            error.expected = berr && berr.expected
            error.actual = berr && berr.actual
            throw error
          }
          return body
        })
    })
  }
  /** Draft text for one field, bounded for the DOM. */
  function dshFieldDraft(field) {
    if (field.type === 'select') return field.value === undefined ? '' : String(field.value)
    if (field.type === 'boolean') return field.value === true ? 'true' : 'false'
    if (field.value === undefined || field.value === null) return ''
    if (typeof field.value === 'object') {
      try {
        return JSON.stringify(field.value, null, 2)
      } catch (err) {
        return ''
      }
    }
    return String(field.value)
  }
  /** Parse a text draft into a JSON value, or return undefined when invalid. */
  function dshParseText(field, text) {
    var raw = String(text == null ? '' : text)
    if (field.type === 'number') {
      if (raw.trim() === '') return undefined
      var n = Number(raw)
      if (!isFinite(n)) return undefined
      if (typeof field.min === 'number' && n < field.min) return undefined
      if (typeof field.max === 'number' && n > field.max) return undefined
      return n
    }
    if (field.type === 'boolean') return raw === 'true'
    if (field.type === 'string') {
      if (field.required && raw === '') return undefined
      return raw
    }
    if (field.type === 'select') {
      var options = arrOf(field.options)
      for (var i = 0; i < options.length; i++) {
        if (String(options[i] && options[i].value) === raw) return options[i].value
      }
      return undefined
    }
    if (field.type === 'complex') {
      try {
        return JSON.parse(raw)
      } catch (err) {
        return undefined
      }
    }
    return undefined
  }
  function dshFieldKey(field) {
    return arrOf(field.path).join('.') || String(field.key || '')
  }
  function dshFieldLabel(field) {
    var key = dshFieldKey(field)
    return field.title || field.description || field.label || key
  }
  function DshConfigField(props) {
    var field = props.field
    var t = props.t
    var id = 'dshpano-cfg-' + props.ns.replace(/[^a-zA-Z0-9_-]/g, '_') + '-' + dshFieldKey(field).replace(/[^a-zA-Z0-9_-]/g, '_')
    var value = props.draft
    var onChange = props.onChange
    var control
    if (field.type === 'select') {
      control = h(
        'select',
        {
          id: id,
          className: 'dshpano-cfg-input',
          value: value,
          disabled: props.disabled,
          onChange: function (event) {
            onChange(event.target.value)
          }
        },
        arrOf(field.options).map(function (option) {
          return h('option', { key: String(option.value), value: String(option.value) }, String(option.value))
        })
      )
    } else if (field.type === 'boolean') {
      control = h('input', {
        id: id,
        type: 'checkbox',
        className: 'dshpano-cfg-check',
        checked: value === 'true',
        disabled: props.disabled,
        onChange: function (event) {
          onChange(event.target.checked ? 'true' : 'false')
        }
      })
    } else {
      control = h('input', {
        id: id,
        type: field.type === 'number' ? 'number' : 'text',
        className: 'dshpano-cfg-input',
        value: value,
        disabled: props.disabled,
        min: field.type === 'number' ? field.min : undefined,
        max: field.type === 'number' ? field.max : undefined,
        step: field.type === 'number' ? field.step : undefined,
        inputMode: field.type === 'number' ? 'decimal' : undefined,
        spellCheck: false,
        autoComplete: 'off',
        placeholder: field.type === 'string' && field.required ? tr(t, 'dshcfg.required') : '',
        onChange: function (event) {
          onChange(event.target.value)
        }
      })
    }
    var meta = []
    if (field.overridden) meta.push(tr(t, 'dshcfg.overridden'))
    if (field.type === 'string' && field.default !== undefined) meta.push(tr(t, 'dshcfg.default') + ' ' + (field.default === '' ? '∅' : String(field.default)))
    return h(
      'div',
      { className: 'dshpano-cfg-field' + (props.invalid ? ' is-invalid' : '') },
      h('label', { className: 'dshpano-cfg-label', htmlFor: id }, dshFieldLabel(field)),
      control,
      meta.length ? h('span', { className: 'dshpano-cfg-meta' }, meta.join(' · ')) : null,
      props.invalid ? h('span', { className: 'dshpano-cfg-invalid', role: 'alert' }, tr(t, 'dshcfg.invalid')) : null
    )
  }
  function DshConfigForm(props) {
    var t = props.t
    var form = props.form
    var state = props.state
    var writable = props.writable === true
    var allFields = arrOf(form.fields)
    var fields = allFields.filter(function (field) {
      return field.type !== 'secret'
    })
    var secretFields = allFields.filter(function (field) {
      return field.type === 'secret'
    })
    var dirty = state.dirty === true
    var saving = state.saving === true
    var message = state.message || ''
    var status = state.status || ''
    var editableFields = fields.filter(function (field) {
      return field.type !== 'complex'
    })
    var hasInvalid = false
    editableFields.forEach(function (field) {
      var k = dshFieldKey(field)
      if (!state.drafts || !Object.prototype.hasOwnProperty.call(state.drafts, k)) return
      if (dshParseText(field, state.drafts[k]) === undefined) hasInvalid = true
    })
    var blockReason = ''
    if (!writable) blockReason = tr(t, 'dshcfg.readonly')
    else if (editableFields.length === 0) blockReason = tr(t, 'dshcfg.noEditable')
    var canSave = writable && editableFields.length > 0 && dirty && !saving && !hasInvalid
    return h(
      'section',
      { className: 'dshpano-cfg-card', 'aria-label': form.name || form.ns },
      h(
        'div',
        { className: 'dshpano-cfg-head' },
        h('div', { className: 'dshpano-cfg-titlewrap' }, h('h3', { className: 'dshpano-cfg-title' }, form.name || form.ns), h('code', { className: 'dshpano-cfg-ns' }, form.ns)),
        h('span', { className: 'dshpano-cfg-rev' }, tr(t, 'dshcfg.revision', { n: form.revision }))
      ),
      fields.length === 0 && secretFields.length === 0 ? h('p', { className: 'dshpano-cfg-note' }, tr(t, 'dshcfg.noFields')) : null,
      secretFields.map(function (field) {
        return h(
          'div',
          { className: 'dshpano-cfg-field dshpano-cfg-secret', key: dshFieldKey(field) },
          h('span', { className: 'dshpano-cfg-label' }, dshFieldLabel(field)),
          h('span', { className: 'dshpano-cfg-secretstate' }, field.secretSet ? tr(t, 'dshcfg.secretSet') : tr(t, 'dshcfg.secretUnset')),
          h('span', { className: 'dshpano-cfg-meta' }, tr(t, 'dshcfg.secretNote'))
        )
      }),
      fields.map(function (field) {
        if (field.type === 'complex') {
          return h(
            'div',
            { className: 'dshpano-cfg-field dshpano-cfg-complex', key: dshFieldKey(field) },
            h('span', { className: 'dshpano-cfg-label' }, dshFieldLabel(field)),
            h(
              'code',
              { className: 'dshpano-cfg-json' },
              (function () {
                try {
                  return JSON.stringify(field.value, null, 2)
                } catch (err) {
                  return ''
                }
              })()
            ),
            h('span', { className: 'dshpano-cfg-meta' }, tr(t, 'dshcfg.complex'))
          )
        }
        var key = dshFieldKey(field)
        var draft = state.drafts && Object.prototype.hasOwnProperty.call(state.drafts, key) ? state.drafts[key] : dshFieldDraft(field)
        var parsed = dshParseText(field, draft)
        return h(DshConfigField, {
          key: key,
          field: field,
          ns: form.ns,
          t: t,
          draft: draft,
          disabled: !writable || saving,
          invalid: draft !== dshFieldDraft(field) && parsed === undefined,
          onChange: function (next) {
            props.onDraft(form.ns, key, next)
          }
        })
      }),
      hasInvalid ? h('p', { className: 'dshpano-cfg-invalid', role: 'alert' }, tr(t, 'dshcfg.invalid')) : null,
      blockReason ? h('p', { className: 'dshpano-cfg-note' }, blockReason) : null,
      h(
        'div',
        { className: 'dshpano-cfg-actions' },
        h(
          'button',
          {
            type: 'button',
            className: 'dshpano-btn dshpano-btn-primary',
            disabled: !canSave,
            onClick: function () {
              props.onSave(form)
            }
          },
          saving ? tr(t, 'dshcfg.saving') : tr(t, 'dshcfg.save')
        ),
        h(
          'button',
          {
            type: 'button',
            className: 'dshpano-btn dshpano-btn-ghost',
            disabled: !dirty || saving,
            onClick: function () {
              props.onDiscard(form.ns)
            }
          },
          tr(t, 'dshcfg.discard')
        )
      ),
      message ? h('p', { className: 'dshpano-cfg-msg' + (status === 'error' || status === 'conflict' ? ' is-error' : ''), role: 'status' }, message) : null
    )
  }
  function DshConfigCard(props) {
    var t = props.t
    var sub = props.sub
    var tuple = React.useState(function () {
      return { loading: true, data: null, error: '', drafts: {}, messages: {}, saving: {}, dirty: {} }
    })
    var state = tuple[0]
    var setState = tuple[1]
    var aliveRef = React.useRef(true)
    var load = React.useCallback(function () {
      setState(function (prev) {
        return Object.assign({}, prev, { loading: true, error: '' })
      })
      dshConfigGet().then(
        function (data) {
          if (!aliveRef.current) return
          setState(function (prev) {
            return Object.assign({}, prev, { loading: false, data: data, error: '', drafts: {}, dirty: {} })
          })
        },
        function (err) {
          if (!aliveRef.current) return
          setState(function (prev) {
            return Object.assign({}, prev, { loading: false, error: err && err.message ? err.message : 'network' })
          })
        }
      )
    }, [])
    React.useEffect(
      function () {
        aliveRef.current = true
        load()
        return function () {
          aliveRef.current = false
        }
      },
      [load]
    )
    var data = state.data
    var forms = data ? arrOf(data.forms) : []
    var entries = data ? arrOf(data.entries) : []
    React.useEffect(
      function () {
        if (!data || !data.available || typeof props.onCounts !== 'function') return
        props.onCounts(dshConfigCounts(forms, entries))
      },
      [data]
    )
    var onDraft = React.useCallback(function (ns, key, value) {
      setState(function (prev) {
        var drafts = Object.assign({}, prev.drafts)
        var own = Object.assign({}, drafts[ns] || {})
        own[key] = value
        drafts[ns] = own
        var dirty = Object.assign({}, prev.dirty)
        dirty[ns] = true
        var messages = Object.assign({}, prev.messages)
        delete messages[ns]
        return Object.assign({}, prev, { drafts: drafts, dirty: dirty, messages: messages })
      })
    }, [])
    var onDiscard = React.useCallback(function (ns) {
      setState(function (prev) {
        var drafts = Object.assign({}, prev.drafts)
        delete drafts[ns]
        var dirty = Object.assign({}, prev.dirty)
        delete dirty[ns]
        var messages = Object.assign({}, prev.messages)
        delete messages[ns]
        return Object.assign({}, prev, { drafts: drafts, dirty: dirty, messages: messages })
      })
    }, [])
    var onSave = React.useCallback(
      function (form) {
        var snapshot = state
        var ownDrafts = (snapshot.drafts && snapshot.drafts[form.ns]) || {}
        var byPath = {}
        var formFields = arrOf(form.fields)
        for (var i = 0; i < formFields.length; i++) {
          var field = formFields[i]
          if (field.type === 'secret' || field.type === 'complex') continue
          byPath[dshFieldKey(field)] = field
        }
        var ops = []
        var bad = false
        Object.keys(ownDrafts).forEach(function (key) {
          var field = byPath[key]
          if (!field) return
          var parsed = dshParseText(field, ownDrafts[key])
          if (parsed === undefined) {
            bad = true
            return
          }
          ops.push({ op: 'set', path: [key], value: parsed })
        })
        if (bad || ops.length === 0) {
          var messages = Object.assign({}, snapshot.messages)
          messages[form.ns] = { status: 'error', text: tr(t, 'dshcfg.invalid') }
          setState(function (prev) {
            return Object.assign({}, prev, { messages: messages })
          })
          return
        }
        setState(function (prev) {
          var saving = Object.assign({}, prev.saving)
          saving[form.ns] = true
          var messages = Object.assign({}, prev.messages)
          messages[form.ns] = { status: 'saving', text: tr(t, 'dshcfg.saving') }
          return Object.assign({}, prev, { saving: saving, messages: messages })
        })
        dshConfigPost({ ns: form.ns, expectedRevision: form.revision, ops: ops }).then(
          function () {
            if (!aliveRef.current) return
            setState(function (prev) {
              var saving = Object.assign({}, prev.saving)
              delete saving[form.ns]
              var dirty = Object.assign({}, prev.dirty)
              delete dirty[form.ns]
              var drafts = Object.assign({}, prev.drafts)
              delete drafts[form.ns]
              var messages = Object.assign({}, prev.messages)
              messages[form.ns] = { status: 'ok', text: tr(t, 'dshcfg.saved') }
              return Object.assign({}, prev, { saving: saving, dirty: dirty, drafts: drafts, messages: messages })
            })
            dshConfigGet().then(
              function (fresh) {
                if (!aliveRef.current) return
                setState(function (prev) {
                  var messages = Object.assign({}, prev.messages)
                  messages[form.ns] = { status: 'ok', text: tr(t, 'dshcfg.saved') }
                  return Object.assign({}, prev, { loading: false, data: fresh, error: '', messages: messages })
                })
              },
              function () {}
            )
          },
          function (rawErr) {
            if (!aliveRef.current) return
            var err = rawErr
            var status = err && err.code === 'conflict' ? 'conflict' : 'error'
            var text = status === 'conflict' ? tr(t, 'dshcfg.conflict', { expected: err.expected, actual: err.actual }) : (err && err.message) || tr(t, 'dshcfg.saveFailed')
            setState(function (prev) {
              var saving = Object.assign({}, prev.saving)
              delete saving[form.ns]
              var messages = Object.assign({}, prev.messages)
              messages[form.ns] = { status: status, text: text }
              return Object.assign({}, prev, { saving: saving, messages: messages })
            })
          }
        )
      },
      [state, t]
    )
    var onRefresh = React.useCallback(
      function () {
        load()
      },
      [load]
    )
    if (sub === 'prefs') return null
    if (state.loading && !data)
      return h('div', { className: 'dshpano-card dshpano-cfg-shell', 'aria-busy': 'true' }, h('p', { className: 'dshpano-cfg-note' }, tr(t, 'dshcfg.loading')))
    if (state.error && !data) {
      return h(
        'div',
        { className: 'dshpano-card dshpano-cfg-shell' },
        h('p', { className: 'dshpano-cfg-err', role: 'alert' }, tr(t, 'dshcfg.loadFailed', { message: state.error })),
        h('button', { type: 'button', className: 'dshpano-btn', onClick: onRefresh }, tr(t, 'dshcfg.reload'))
      )
    }
    if (!data) return null
    var writableNow = data.writable === true
    var profileLine = (data.profile ? tr(t, 'dshcfg.profile', { name: data.profile }) : '') + (data.documentPath ? ' · ' + data.documentPath : '')
    var headline = h(
      'div',
      { className: 'dshpano-cfg-headline' },
      h('h2', { className: 'dshpano-v4-systemtitle' }, tr(t, 'dshcfg.title')),
      h('span', { className: 'dshpano-v4-systemsub' }, tr(t, 'dshcfg.sub'))
    )
    if (!data.available) {
      return h(
        'div',
        { className: 'dshpano-cfg' },
        headline,
        h(
          'div',
          { className: 'dshpano-card dshpano-cfg-shell' },
          h('p', { className: 'dshpano-cfg-err' }, tr(t, 'dshcfg.unavailable', { reason: data.reason || 'service-unavailable' })),
          h('button', { type: 'button', className: 'dshpano-btn', onClick: onRefresh }, tr(t, 'dshcfg.reload'))
        )
      )
    }
    if (sub === 'readonly') {
      return h(
        'div',
        { className: 'dshpano-cfg' },
        headline,
        h(
          'div',
          { className: 'dshpano-cfg-topbar' },
          h('span', { className: 'dshpano-cfg-count' }, tr(t, 'dshcfg.count', { n: data.editableCount || 0, total: data.total || 0 })),
          h('span', { className: 'dshpano-cfg-profile' }, profileLine),
          h('button', { type: 'button', className: 'dshpano-btn dshpano-btn-ghost', onClick: onRefresh }, tr(t, 'dshcfg.reload'))
        ),
        entries.length
          ? h(
              'div',
              { className: 'dshpano-cfg-readonly' },
              h('p', { className: 'dshpano-cfg-count' }, tr(t, 'dshcfg.readonlyTitle', { n: entries.length })),
              entries.map(function (entry) {
                return h(DshConfigReadonlyEntry, { key: entry.id, entry: entry, t: t })
              }),
              h('p', { className: 'dshpano-cfg-note' }, tr(t, 'dshcfg.readonlyHint'))
            )
          : h('p', { className: 'dshpano-cfg-note' }, tr(t, 'dshcfg.noEntries'))
      )
    }
    var categoryForms = forms.filter(function (form) {
      return dshConfigCategory(form) === sub
    })
    var list =
      forms.length === 0
        ? h('p', { className: 'dshpano-cfg-note' }, tr(t, 'dshcfg.noEditable'))
        : categoryForms.length === 0
          ? h('p', { className: 'dshpano-cfg-note' }, tr(t, 'dshcfg.emptyCategory'))
          : categoryForms.map(function (form) {
              var message = state.messages && state.messages[form.ns]
              var formState = {
                drafts: (state.drafts && state.drafts[form.ns]) || {},
                dirty: Boolean(state.dirty && state.dirty[form.ns]),
                saving: Boolean(state.saving && state.saving[form.ns]),
                message: message ? message.text : '',
                status: message ? message.status : ''
              }
              return h(DshConfigForm, {
                key: form.ns,
                t: t,
                form: form,
                state: formState,
                writable: writableNow,
                onDraft: onDraft,
                onDiscard: onDiscard,
                onSave: onSave
              })
            })
    return h(
      'div',
      { className: 'dshpano-cfg' },
      headline,
      h(
        'div',
        null,
        h(
          'div',
          { className: 'dshpano-cfg-topbar' },
          h('span', { className: 'dshpano-cfg-count' }, tr(t, 'dshcfg.catCount', { n: categoryForms.length, total: data.total || 0 })),
          h('span', { className: 'dshpano-cfg-profile' }, profileLine),
          h('button', { type: 'button', className: 'dshpano-btn dshpano-btn-ghost', onClick: onRefresh }, tr(t, 'dshcfg.reload'))
        ),
        data.writable === false ? h('p', { className: 'dshpano-cfg-note' }, tr(t, 'dshcfg.readonly')) : null,
        h('p', { className: 'dshpano-cfg-note' }, tr(t, 'dshcfg.intro')),
        list
      )
    )
  }
})()
