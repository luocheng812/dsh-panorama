import { ACTIVITY_BUCKET_MS, MODELS_MAX, READ_WINDOW, SKILLS_MAX, SNAPSHOT_SCHEMA_VERSION, SUBAGENT_TREE_MAX } from './constants.js'
import { activityTotals, addTodayCounts, collectProcessData, emptyActivity, emptyProcessData, emptyToday } from './process.js'
import { addUsage, arr, isReplacementEvent, mergeIntervals, num, rec, str, subtractIntervals, zeroUsage } from './util.js'
import { analyzeSession, collectTimeline, localDayStart, readSessionEvents, readTodayBeforeWindow, stageFor, summarizeProgress } from './session.js'
import { deliverablesView, goalView, governanceFor, todoList, worktreeList } from './views.js'

export async function collectOverview(ctx: any, now = Date.now(), injected?: any) {
  // Core services are read once per apply() and handed in (a small cache the
  // route refreshes on demand). Optional domains (schedule, pluginInventory,
  // mcpManager, llm, skills) stay try/catch ctx.get calls: they may be absent.
  const services = injected || {}
  const agents = services.agents || ctx.get('agents')
  const sessions = services.sessions || ctx.get('sessions')
  const sessionQuery = services.sessionQuery || ctx.get('sessionQuery')
  const projections = services.sessionProjections || ctx.get('sessionProjections')
  const jobsRegistry = services.jobs || ctx.get('jobs')
  const workspaces = services.workspaceRegistry || ctx.get('workspaceRegistry')
  const agentsBoundary = typeof agents?.turnBoundaryOf === 'function'

  const liveAgents = typeof agents?.list === 'function' ? arr(agents.list()) : []
  const liveById = new Map()
  for (const agent of liveAgents) {
    const sid = str(agent?.id || agent?.session?.id, 160)
    if (sid) liveById.set(sid, agent)
  }

  let records = []
  if (typeof sessionQuery?.listSessions === 'function') {
    try {
      records = arr(await sessionQuery.listSessions())
    } catch {
      records = []
    }
  }
  const headerById = new Map()
  for (const record of records) {
    const r = rec(record)
    const header = rec(r?.header)
    if (header && typeof header.id === 'string') headerById.set(header.id, { ...header, live: r.live === true })
  }

  // Live sessions whose record was not listed are still part of the overview.
  const liveSessions = typeof sessions?.list === 'function' ? arr(sessions.list()) : []
  for (const s of liveSessions) {
    const sid = str(s?.id, 160)
    if (!sid || headerById.has(sid)) continue
    const header = rec(s.header) || {}
    headerById.set(sid, {
      id: sid,
      cwd: typeof header.cwd === 'string' ? header.cwd : undefined,
      createdAt: num(header.createdAt),
      origin: header.origin,
      parentSession: header.parentSession,
      live: true
    })
  }
  for (const sid of liveById.keys()) {
    if (headerById.has(sid)) continue
    const header = rec(liveById.get(sid)?.session?.header) || {}
    headerById.set(sid, {
      id: sid,
      cwd: typeof header.cwd === 'string' ? header.cwd : undefined,
      createdAt: num(header.createdAt),
      origin: header.origin,
      parentSession: header.parentSession,
      live: true
    })
  }

  let workspaceViews = []
  if (typeof workspaces?.list === 'function') {
    try {
      workspaceViews = arr(workspaces.list())
    } catch {
      workspaceViews = []
    }
  }
  const workspaceById = new Map()
  for (const w of workspaceViews) {
    const raw = rec(w)
    if (!raw) continue
    const id = str(raw.id ?? raw.workspaceId, 160)
    if (id) workspaceById.set(id, raw)
  }

  let archivedSet = new Set()
  try {
    // The registry exposes the archive set as a getter (not a method).
    const archived = workspaces?.archivedSessionIds
    if (typeof archived?.filter === 'function') archivedSet = new Set(arr(archived).map(String))
    else if (typeof archived === 'function') archivedSet = new Set(arr(workspaces.archivedSessionIds()).map(String))
  } catch {
    archivedSet = new Set()
  }

  let jobViews = []
  if (typeof jobsRegistry?.list === 'function') {
    try {
      jobViews = arr(jobsRegistry.list()).map(rec).filter(Boolean)
    } catch {
      jobViews = []
    }
    // Registry list() without a caller only returns unowned jobs; owned jobs
    // are fenced by their owner Session id. Union every live Session's view.
    const byJobId = new Map(jobViews.map((j) => [str(j.id, 120), j]))
    for (const sid of liveById.keys()) {
      try {
        for (const rawJob of arr(jobsRegistry.list(sid))) {
          const job = rec(rawJob)
          if (job && job.id) byJobId.set(str(job.id, 120), job)
        }
      } catch {}
    }
    jobViews = [...byJobId.values()]
  }

  const pathToWorkspace = new Map()
  for (const [wid, w] of workspaceById) {
    const path = String(w.path ?? '')
      .replace(/[\\/]+$/, '')
      .toLowerCase()
    if (path) pathToWorkspace.set(path, wid)
  }

  const sessionsOut: any[] = []
  const timeline: any[] = []
  const statsAcc: any = {
    tokenTotals: zeroUsage(),
    tokensToday: zeroUsage(),
    today: emptyToday(),
    modelMs: 0,
    toolMs: 0,
    waitingMs: 0,
    otherMs: 0,
    totalMs: 0,
    turns: 0,
    steps: 0,
    toolCalls: 0,
    toolErrors: 0,
    nestedToolCalls: 0,
    nestedToolErrors: 0,
    eventCount: 0,
    activeElapsedMs: 0,
    oldestActiveSince: null
  }
  const activityAgg = emptyActivity(now)
  const activityAggCalls = activityAgg.buckets.map(() => new Map())
  const activitySpanAcc: { model: any[]; tool: any[]; wait: any[] } = { model: [], tool: [], wait: [] }
  const todayStart = localDayStart(now)
  for (const [sid, header] of headerById) {
    const agent = liveById.get(sid)
    const liveSession = agent?.session || (typeof sessions?.get === 'function' ? sessions.get(sid) : undefined) || liveSessions.find((s) => s?.id === sid)
    // Persisted, non-live sessions are history: they carry no current work.
    if (!agent && !liveSession && header.live !== true) continue
    let docs = null
    if (liveSession && typeof projections?.getProjections === 'function') {
      try {
        docs = projections.getProjections(liveSession)
      } catch {
        docs = null
      }
    }
    const events = await readSessionEvents(liveSession)
    const windowFromSeq = liveSession && typeof liveSession.seq === 'number' ? Math.max(0, liveSession.seq - READ_WINDOW) : 0
    let todayBeforeWindow = emptyToday()
    if (liveSession && windowFromSeq > 0) {
      try {
        todayBeforeWindow = await readTodayBeforeWindow(liveSession, windowFromSeq, todayStart)
      } catch {
        todayBeforeWindow = emptyToday()
      }
    }
    let boundary = null
    if (agentsBoundary && liveSession) {
      try {
        boundary = agents.turnBoundaryOf(liveSession)
      } catch {
        boundary = null
      }
    }
    let analysis: any
    try {
      analysis = analyzeSession(liveSession, docs?.values, events, boundary, agent)
    } catch {
      // A malformed projection must not fail the whole fleet snapshot.
      analysis = analyzeSession(null, null, [], null, null)
      analysis.tokens = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 }
      analysis.queued = []
    }
    const ownedJobs = jobViews.filter((j) => str(j.owner, 160) === sid && (j.status === 'running' || j.status === 'stopping'))
    const agentRunning = agent?.status === 'running'
    const pendingTotal = analysis.pendingApprovals.length + analysis.pendingQuestions.filter((q: any) => q.blocking !== false).length
    // "waiting" is about the user's attention, so it wins over the agent's
    // own running flag (an agent blocked on approval is still running).
    const status = pendingTotal > 0 ? 'waiting' : agentRunning || analysis.queued.length > 0 ? 'running' : ownedJobs.length > 0 ? 'background' : 'idle'
    const progress = summarizeProgress(events)
    let processData: any = emptyProcessData(now)
    try {
      processData = collectProcessData(events, {
        now,
        boundary,
        values: docs?.values,
        windowStartSeq: windowFromSeq,
        usageBeforeWindow: todayBeforeWindow.usage,
        todayBeforeWindow
      })
    } catch {
      processData = emptyProcessData(now)
    }
    if (processData.model && processData.model.contextWindow === null && typeof analysis.contextWindow === 'number' && analysis.contextWindow > 0) {
      processData.model.contextWindow = analysis.contextWindow
    }
    const title = str(docs?.values?.title, 120) || str(header.title, 120)
    const cwd = str(header.cwd, 320)
    const norm = cwd.replace(/[\\/]+$/, '').toLowerCase()
    const createdAt = num(header.createdAt)
    const lastEventAt = analysis.lastEventAt || (events.length ? num(events[events.length - 1]?.time) : createdAt)
    const jobStarts = ownedJobs.map((j) => num(j.startedAt)).filter((v) => v > 0)
    const approvalTimes = analysis.pendingApprovals.map((a: any) => a.at).filter((v: any) => v > 0)
    // Start of the current activity: the open turn while the agent runs, the
    // oldest pending approval, the oldest running job, or the latest event.
    const activeSince =
      status === 'idle'
        ? null
        : status === 'running' && agentRunning
          ? analysis.openTurnSince || analysis.lastUser?.at || createdAt
          : pendingTotal > 0
            ? approvalTimes.length
              ? Math.min(...approvalTimes)
              : analysis.lastEventAt || createdAt
            : ownedJobs.length > 0
              ? Math.min(...jobStarts)
              : analysis.lastEventAt || createdAt
    const isSubagent = header.origin === 'subagent'
    // v2 additions: projection-backed todo/goal/worktree + window-scoped boundary
    // facts. Null means "the projection says there is none"; arrays are empty only
    // when the projection is present but empty.
    const todos = todoList(docs?.values?.todos)
    const goal = goalView(docs?.values?.goal)
    const worktrees = worktreeList(docs?.values?.worktree)
    let compactions = 0
    try {
      const seenCompaction = new Set()
      for (const ev of events) {
        if (ev && ev.type === 'compaction/start') {
          const cid = str(rec(ev.data)?.compactionId, 80) || 'event-' + num(ev.seq)
          if (!seenCompaction.has(cid)) {
            seenCompaction.add(cid)
            compactions++
          }
        }
      }
    } catch {}
    // v3.3: read-only deliverables from the same event window.
    let deliverables = { available: false, files: [], changes: [], totalFiles: 0, totalAdded: 0, totalDeleted: 0 }
    try {
      const presented = []
      const changeEvents = []
      for (const ev of events) {
        if (!ev || isReplacementEvent(ev)) continue
        if (ev.type === 'deliverables/presented') {
          const d = rec(ev.data)
          for (const f of arr(d?.files)) presented.push(f)
        } else if (ev.type === 'workspace/changes') {
          changeEvents.push(ev)
        }
      }
      const wc = ctx.get('workspaceChanges')
      const changes = []
      for (const ev of changeEvents.slice(-8)) {
        const seq = num(ev.seq)
        let summary = null
        try {
          summary = wc && typeof wc.summary === 'function' ? wc.summary(sid, seq) : null
        } catch {
          summary = null
        }
        const sm = rec(summary)
        changes.push({
          seq,
          turn: num(rec(ev.data)?.turn),
          total: num(sm?.total),
          added: num(sm?.added),
          deleted: num(sm?.deleted),
          files: arr(sm?.files)
            .map(function (f) {
              const x = rec(f)
              if (!x) return null
              return { path: str(x.path || x.display || x.file, 320), added: num(x.added), deleted: num(x.deleted) }
            })
            .filter(Boolean)
        })
      }
      deliverables = deliverablesView({ files: presented, changes })
    } catch {
      deliverables = { available: false, files: [], changes: [], totalFiles: 0, totalAdded: 0, totalDeleted: 0 }
    }
    let governance = null
    try {
      governance = governanceFor(docs?.values, events, !!(liveSession && projections && typeof projections.getProjections === 'function'))
    } catch {
      governance = governanceFor(null, [], false)
    }
    const boundaries = {
      compactions,
      failedSteps: num(processData.processSummary.toolErrors),
      eventsRead: events.length,
      windowFromSeq: windowFromSeq,
      truncated: windowFromSeq > 0,
      worktrees
    }
    sessionsOut.push({
      id: sid,
      title: title || (isSubagent ? '' : str(cwd.split(/[\\/]/).filter(Boolean).pop(), 80) || sid.slice(0, 8)),
      workspaceId: norm && pathToWorkspace.has(norm) ? pathToWorkspace.get(norm) : '',
      cwd,
      origin: isSubagent ? 'subagent' : 'session',
      parentSessionId: str(header.parentSession, 160) || null,
      createdAt,
      live: !!agent || !!liveSession || header.live === true,
      archived: archivedSet.has(sid),
      status,
      stage: stageFor(agent, analysis, ownedJobs),
      openTurn: analysis.openTurn,
      openStep: analysis.openStep,
      progress,
      pending: {
        approvals: analysis.pendingApprovals,
        questions: analysis.pendingQuestions,
        queued: analysis.queued
      },
      lastUser: analysis.lastUser,
      lastAssistant: analysis.lastAssistant,
      tokens: analysis.tokens,
      pressureTokens: analysis.pressureTokens,
      contextWindow: analysis.contextWindow,
      activeSince,
      lastEventAt,
      elapsedTotal: Math.max(0, lastEventAt - createdAt),
      process: processData.process,
      processSummary: processData.processSummary,
      activity: processData.activity,
      model: processData.model,
      tokensToday: processData.tokensToday,
      today: processData.today,
      todos: todos,
      goal: goal,
      boundaries: boundaries,
      deliverables: deliverables,
      governance: governance,
      jobs: ownedJobs.map((j) => ({
        id: str(j.id, 120),
        kind: str(j.kind, 40),
        label: str(j.label, 160),
        status: str(j.status, 20),
        progress: str(j.progress, 160),
        detail: str(j.detail, 160),
        startedAt: num(j.startedAt),
        finishedAt: num(j.finishedAt) || null,
        owner: sid
      }))
    })
    if (events.length > 0 && liveSession) {
      try {
        timeline.push(...collectTimeline({ id: sid }, events, title, processData.process))
      } catch {
        timeline.push(...collectTimeline({ id: sid }, events, title))
      }
    }
    try {
      addUsage(statsAcc.tokenTotals, analysis.tokens)
      addUsage(statsAcc.tokensToday, processData.tokensToday)
      addTodayCounts(statsAcc.today, processData.today)
      const ps = processData.processSummary
      statsAcc.modelMs += ps.modelMs
      statsAcc.toolMs += ps.toolMs
      statsAcc.waitingMs += ps.waitingMs
      statsAcc.totalMs += ps.totalMs
      statsAcc.turns += ps.turns
      statsAcc.steps += ps.steps
      statsAcc.toolCalls += ps.toolCalls
      statsAcc.toolErrors += ps.toolErrors
      statsAcc.nestedToolCalls += ps.nestedToolCalls
      statsAcc.nestedToolErrors += ps.nestedToolErrors
      statsAcc.eventCount += events.length
      if (status !== 'idle' && typeof activeSince === 'number' && Number.isFinite(activeSince)) {
        statsAcc.activeElapsedMs += Math.max(0, now - activeSince)
        if (statsAcc.oldestActiveSince === null || activeSince < statsAcc.oldestActiveSince) statsAcc.oldestActiveSince = activeSince
      }
      // Merge per-session activity buckets by index (same now => same grid).
      const src = processData.activity
      const spans = processData.activitySpans
      if (spans) {
        for (const span of arr(spans.model)) activitySpanAcc.model.push(span)
        for (const span of arr(spans.tool)) activitySpanAcc.tool.push(span)
        for (const span of arr(spans.wait)) activitySpanAcc.wait.push(span)
      }
      if (src && src.buckets && src.buckets.length === activityAgg.buckets.length && src.startAt === activityAgg.startAt) {
        for (let bi = 0; bi < src.buckets.length; bi++) {
          const a = src.buckets[bi]
          const b = activityAgg.buckets[bi]
          b.tools += a.tools
          b.toolErrors += a.toolErrors
          b.errors += a.errors
          b.steps += a.steps
          b.tokens += a.tokens
          addUsage(b.usage, a.usage)
          for (const c of arr(a.calls)) {
            if (!c || !c.name) continue
            const m = activityAggCalls[bi]
            const cur = m.get(c.name) || { name: c.name, count: 0, ms: 0 }
            cur.count += num(c.count)
            cur.ms += num(c.ms)
            m.set(c.name, cur)
          }
        }
      }
    } catch {}
  }
  // v2: attach a compact direct-children list to every session (depth 1).
  for (const s of sessionsOut) {
    const kids = sessionsOut.filter((k) => k.origin === 'subagent' && k.parentSessionId === s.id)
    s.subagents = {
      total: kids.length,
      active: kids.filter((k) => k.status !== 'idle').length,
      children: kids.slice(0, SUBAGENT_TREE_MAX).map((k) => ({
        id: k.id,
        title: k.title,
        status: k.status,
        stage: k.stage || null,
        steps: num(k.processSummary && k.processSummary.steps),
        lastEventAt: num(k.lastEventAt)
      }))
    }
  }
  timeline.sort((a, b) => (b.at || 0) - (a.at || 0))
  // Cross-session union: wall-clock minutes are counted once per layer even
  // when several sessions ran in parallel. Union ALL sessions' intervals and
  // distribute the merged spans over the 30 buckets, so every bucket keeps
  // modelMs + toolMs + waitingMs <= bucketMs (60 s).
  {
    const aggStartAt = activityAgg.startAt
    const addUnionSpan = (field: 'modelMs' | 'toolMs' | 'waitingMs', s: any, e: any) => {
      if (typeof s !== 'number' || typeof e !== 'number' || e <= s) return
      let i = Math.max(0, Math.floor((s - aggStartAt) / ACTIVITY_BUCKET_MS))
      const lastIdx = Math.min(activityAgg.buckets.length - 1, Math.floor((e - 1 - aggStartAt) / ACTIVITY_BUCKET_MS))
      for (; i <= lastIdx; i++) {
        const bs = aggStartAt + i * ACTIVITY_BUCKET_MS
        const be = bs + ACTIVITY_BUCKET_MS
        const a = Math.max(s, bs)
        const b = Math.min(e, be)
        if (b > a) activityAgg.buckets[i][field] += b - a
      }
    }
    // Layers stay disjoint, so a bucket never sums above its 60 s. Wall-clock
    // priority matches the per-step attribution: waiting (user-blocked) first,
    // then model, then tool. An overlap between sessions' model and tool time
    // is attributed once, not twice.
    const waitUnion = mergeIntervals(activitySpanAcc.wait)
    const modelUnion = subtractIntervals(mergeIntervals(activitySpanAcc.model), waitUnion)
    const toolUnion = subtractIntervals(subtractIntervals(mergeIntervals(activitySpanAcc.tool), waitUnion), modelUnion)
    for (const span of modelUnion) addUnionSpan('modelMs', span[0], span[1])
    for (const span of toolUnion) addUnionSpan('toolMs', span[0], span[1])
    for (const span of waitUnion) addUnionSpan('waitingMs', span[0], span[1])
  }
  for (let i = 0; i < activityAgg.buckets.length; i++) {
    const b = activityAgg.buckets[i]
    b.errors = b.toolErrors
    b.model = b.modelMs
    b.tool = b.toolMs
    b.calls = [...activityAggCalls[i].values()]
      .sort((x, y) => y.count - x.count || y.ms - x.ms)
      .slice(0, 8)
      .map((c) => ({ name: c.name, count: c.count, ms: Math.round(c.ms) }))
  }
  Object.assign(activityAgg, activityTotals(activityAgg.buckets))
  statsAcc.otherMs = Math.max(0, statsAcc.totalMs - statsAcc.modelMs - statsAcc.toolMs - statsAcc.waitingMs)
  const topJobs = jobViews.filter((j) => j.status === 'running' || j.status === 'stopping')
  let pendingApprovalsTotal = 0
  let pendingQuestionsTotal = 0
  let runningSessions = 0
  let waitingSessions = 0
  let backgroundSessions = 0
  let idleSessions = 0
  let activeSubagents = 0
  for (const s of sessionsOut) {
    if (s.origin === 'subagent') {
      if (s.status !== 'idle') activeSubagents += 1
    } else if (s.status === 'running') runningSessions += 1
    else if (s.status === 'waiting') waitingSessions += 1
    else if (s.status === 'background') backgroundSessions += 1
    else idleSessions += 1
    pendingApprovalsTotal += s.pending.approvals.length
    for (const q of s.pending.questions) {
      if (!q || q.state === 'continued') continue
      pendingQuestionsTotal += 1
    }
  }
  const buckets30 = activityAgg.buckets
  let steps30m = 0
  let tools30m = 0
  let errors30m = 0
  let tokens30mTotal = 0
  const tokens30m = zeroUsage()
  for (const b of buckets30) {
    steps30m += b.steps
    tools30m += b.tools
    errors30m += b.toolErrors
    tokens30mTotal += b.tokens
    addUsage(tokens30m, b.usage)
  }
  const stats = {
    generatedAt: now,
    tokenTotals: statsAcc.tokenTotals,
    tokensToday: statsAcc.tokensToday,
    today: statsAcc.today,
    // 30-minute totals: same buckets as the Activity pulse (NOT the retained
    // 4-turn / 40-step process window). Client KPI cards should read these.
    steps30m,
    toolCalls30m: tools30m,
    toolErrors30m: errors30m,
    tokens30: tokens30mTotal,
    tokens30m,
    activity: activityAgg,
    // Retained-process roll-ups (up to 4 turns / 40 steps); kept for
    // compatibility. Do not label these "last 30 minutes".
    turns: statsAcc.turns,
    steps: statsAcc.steps,
    toolCalls: statsAcc.toolCalls,
    toolErrors: statsAcc.toolErrors,
    nestedToolCalls: statsAcc.nestedToolCalls,
    nestedToolErrors: statsAcc.nestedToolErrors,
    modelMs: statsAcc.modelMs,
    toolMs: statsAcc.toolMs,
    waitingMs: statsAcc.waitingMs,
    otherMs: statsAcc.otherMs,
    totalMs: statsAcc.totalMs,
    eventCount: statsAcc.eventCount,
    activeElapsedMs: statsAcc.activeElapsedMs,
    oldestActiveSince: statsAcc.oldestActiveSince,
    sessions: sessionsOut.length,
    liveSessions: sessionsOut.filter((s) => s.live).length,
    activeSessions: runningSessions + waitingSessions + backgroundSessions,
    runningSessions,
    waitingSessions,
    backgroundSessions,
    idleSessions,
    subagents: sessionsOut.filter((s) => s.origin === 'subagent').length,
    activeSubagents,
    runningJobs: topJobs.length,
    pendingApprovals: pendingApprovalsTotal,
    pendingQuestions: pendingQuestionsTotal,
    pendingTotal: pendingApprovalsTotal + pendingQuestionsTotal,
    activityStartAt: activityAgg.startAt,
    activityEndAt: activityAgg.endAt
  }
  // ── v2.2 append-only coverage domains: automation / plugins / mcp ────────
  // Each domain is read-only and isolated: a missing service or a throwing
  // call yields available:false (which is NOT the same as an empty list).
  let automation: any = {
    available: false,
    reason: 'service-unavailable',
    total: 0,
    active: 0,
    paused: 0,
    ended: 0,
    nextRunAt: null,
    nextRunTitle: null,
    executionActive: 0,
    items: []
  }
  try {
    const schedule = ctx.get('schedule')
    if (schedule && typeof schedule.catalog === 'function') {
      const all = arr(await schedule.catalog())
        .map(rec)
        .filter(Boolean)
      const byStatus: { active: any[]; paused: any[]; ended: any[] } = { active: [], paused: [], ended: [] }
      for (const e of all) byStatus[e.status === 'active' ? 'active' : e.status === 'paused' ? 'paused' : 'ended'].push(e)
      const when = (e: any) => {
        const t = Date.parse(String(e.scheduledAt || ''))
        return Number.isFinite(t) ? t : null
      }
      const timed = byStatus.active
        .map((e) => ({ e, at: when(e) }))
        .filter((x) => x.at !== null)
        .sort((a, b) => (a.at as number) - (b.at as number))
      automation = {
        available: true,
        reason: null,
        total: all.length,
        active: byStatus.active.length,
        paused: byStatus.paused.length,
        ended: byStatus.ended.length,
        nextRunAt: timed.length ? timed[0].at : null,
        nextRunTitle: timed.length ? str(timed[0].e.title, 80) : null,
        executionActive: all.filter((e) => e.executionActive === true).length,
        items: [...byStatus.active, ...byStatus.paused].slice(0, 12).map((e) => ({
          id: str(e.id, 120),
          title: str(e.title, 80),
          status: str(e.status, 20),
          kind: str(e.kind, 20),
          scheduledAt: when(e),
          lastDeliveredAt: (() => {
            const t = Date.parse(String(e.lastDelivery?.deliveredAt || ''))
            return Number.isFinite(t) ? t : null
          })()
        }))
      }
    }
  } catch (error) {
    automation = { ...automation, reason: 'error' }
  }

  // v3.4: governance domains (P2), read-only. Missing service => available:false.
  let permissions: any = { available: false, reason: 'service-unavailable', defaultPreset: '', presets: [], defaultOptions: [] }
  try {
    const pp = ctx.get('permissionPresets')
    if (pp && typeof pp.catalog === 'function') {
      const cat = rec(pp.catalog()) || {}
      permissions = {
        available: true,
        reason: null,
        defaultPreset: str(cat.defaultPreset, 60),
        presets: arr(cat.options)
          .map(rec)
          .filter(Boolean)
          .map((o) => ({ value: str(o.value, 60), name: str(o.name, 80), description: str(o.description, 160) })),
        defaultOptions: arr(cat.defaultOptions)
          .map((o) => str(rec(o)?.value, 60))
          .filter(Boolean)
      }
    }
  } catch {
    permissions = { ...permissions, reason: 'error' }
  }

  // Aggregate per-session projections for the system page. A session without the
  // projection is skipped; zero across all sessions means "no facts", not zero work.
  let team: any = { available: false, reason: 'projection-missing', enabledSessions: 0, total: 0, pending: 0, inProgress: 0, completed: 0, items: [] }
  try {
    const have = []
    for (const g of sessionsOut) {
      const t = rec(g.governance && g.governance.team)
      if (t && t.available === true) have.push({ s: g, t })
    }
    if (have.length) {
      const items = []
      const acc: any = { available: true, reason: null, enabledSessions: 0, total: 0, pending: 0, inProgress: 0, completed: 0, items: [] }
      for (const { s, t } of have) {
        acc.enabledSessions += t.enabled === true ? 1 : 0
        acc.total += num(t.total)
        acc.pending += num(t.pending)
        acc.inProgress += num(t.inProgress)
        acc.completed += num(t.completed)
        for (const task of arr(t.tasks)) items.push({ ...task, sessionId: str(s.id, 160) })
      }
      acc.items = items.slice(0, 12)
      team = acc
    }
  } catch {
    team = { ...team, reason: 'error' }
  }

  // Workflows have no list service: aggregate the `tool-workflow/*` event chain
  // already folded into each session's bounded window.
  let workflows: any = { available: true, total: 0, active: 0, items: [] }
  try {
    const items = []
    for (const g of sessionsOut) {
      const w = rec(g.governance && g.governance.workflows)
      if (!w || w.available !== true) continue
      for (const run of arr(w.items)) items.push({ ...rec(run), sessionId: str(g.id, 160) })
    }
    workflows = { available: true, total: items.length, active: items.filter((r) => r.status === 'running').length, items: items.slice(0, 8) }
  } catch {
    workflows = { available: false, total: 0, active: 0, items: [] }
  }

  // Terminals: the live PTY registry (service name `terminals`). The terminal
  // bundle is optional; absent => available:false. list(owner) is per-agent.
  let terminals: any = { available: false, reason: 'service-unavailable', backends: [], total: 0, live: 0, items: [] }
  try {
    const tm = ctx.get('terminals')
    if (tm && typeof tm.list === 'function') {
      const backends =
        typeof tm.listBackends === 'function'
          ? arr(tm.listBackends())
              .map((b) => str(typeof b === 'string' ? b : b?.type, 40))
              .filter(Boolean)
          : []
      const all = []
      for (const agent of liveAgents) {
        try {
          for (const view of arr(tm.list(agent))) {
            const v = rec(view)
            if (v) all.push({ ...v, ownerSessionId: str(agent?.id || agent?.session?.id, 160) })
          }
        } catch {}
      }
      terminals = {
        available: true,
        reason: null,
        backends,
        total: all.length,
        live: all.filter((v) => v.status !== 'exited' && v.status !== 'closed').length,
        items: all.slice(0, 10).map((v) => ({
          sessionId: str(v.sessionId, 80),
          name: str(v.name, 80),
          type: str(v.type, 30),
          status: str(v.status, 20),
          pid: v.pid != null ? num(v.pid) : null,
          ownerSessionId: str(v.ownerSessionId, 160)
        }))
      }
    }
  } catch {
    terminals = { ...terminals, reason: 'error' }
  }

  // Telemetry: expose only the sharing mode, never endpoints or records.
  let telemetry: any = { available: false, reason: 'service-unavailable', sharing: null }
  try {
    const st = ctx.get('sessionTelemetry')
    if (st && typeof st === 'object' && typeof st.sharing === 'string') {
      telemetry = { available: true, reason: null, sharing: str(st.sharing, 30) }
    } else if (st && typeof st === 'object') {
      telemetry = { available: false, reason: 'mode-unknown', sharing: null }
    }
  } catch {
    telemetry = { ...telemetry, reason: 'error' }
  }

  // Credentials: key names + configured status only. Values are never read.
  let credentials: any = { available: false, reason: 'service-unavailable', total: 0, byScope: [], items: [] }
  try {
    const cr = ctx.get('credentials')
    if (cr && typeof cr.listRecords === 'function') {
      const rows = arr(await cr.listRecords())
        .map(rec)
        .filter(Boolean)
      const scopeCount = new Map()
      const items = []
      for (const row of rows.slice(0, 40)) {
        const key = str(row.key, 120)
        if (!key) continue
        const scope = key.includes('/') ? key.slice(0, key.indexOf('/')) : key
        scopeCount.set(scope, (scopeCount.get(scope) || 0) + 1)
        let configured = null
        try {
          if (typeof cr.describeRecord === 'function') {
            const d = rec(await cr.describeRecord(key))
            configured = d ? d.configured === true : null
          }
        } catch {}
        items.push({ key, kind: str(row.kind, 30), configured })
      }
      credentials = {
        available: true,
        reason: null,
        total: rows.length,
        byScope: [...scopeCount.entries()]
          .map(([scope, count]) => ({ scope, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 12),
        items: items.slice(0, 12)
      }
    }
  } catch {
    credentials = { ...credentials, reason: 'error' }
  }

  // v2: skills and models are optional read-only domains. Missing service or a
  // failing call is reported as available:false — never as an empty list.
  let skills: any = { available: false, reason: 'service-unavailable', total: 0, byProvider: [], items: [] }
  try {
    const sk = ctx.get('skills')
    if (sk && typeof sk.list === 'function') {
      const list = arr(await sk.list())
        .map(rec)
        .filter(Boolean)
      const byProvider = new Map()
      for (const s of list) {
        const p1 = str(s.provider, 60) || 'unknown'
        byProvider.set(p1, (byProvider.get(p1) || 0) + 1)
      }
      skills = {
        available: true,
        reason: null,
        total: list.length,
        byProvider: [...byProvider.entries()].map(([provider, count]) => ({ provider, count })).sort((a, b) => b.count - a.count),
        items: list.slice(0, SKILLS_MAX).map((s) => ({
          name: str(s.name, 80),
          description: str(s.description, 160),
          provider: str(s.provider, 60),
          source: str(s.source && typeof s.source === 'object' ? s.source.kind || s.source.type : s.source, 60)
        }))
      }
    }
  } catch (error) {
    skills = { ...skills, reason: 'error' }
  }

  let models: any = { available: false, reason: 'service-unavailable', total: 0, providers: [], items: [] }
  try {
    const llm = ctx.get('llm')
    if (llm && typeof llm.listProviders === 'function') {
      const providers = arr(llm.listProviders()).map(rec).filter(Boolean)
      const items = []
      let listed = 0
      if (typeof llm.listModels === 'function') {
        for (const p2 of providers.slice(0, 12)) {
          try {
            const ms = arr(await llm.listModels(str(p2.id, 80)))
              .map(rec)
              .filter(Boolean)
            listed += ms.length
            for (const m of ms.slice(0, 12)) items.push({ provider: str(m.provider || p2.id, 60), id: str(m.id, 120), name: str(m.name || m.id, 120) })
          } catch {}
        }
      }
      models = {
        available: true,
        reason: llm && typeof llm.listModels === 'function' ? null : 'catalog-unavailable',
        total: listed,
        providers: providers.map((p2) => ({ id: str(p2.id, 60), name: str(p2.name || p2.id, 80) })),
        items: items.slice(0, MODELS_MAX)
      }
    }
  } catch (error) {
    models = { ...models, reason: 'error' }
  }

  let plugins: any = { available: false, reason: 'service-unavailable', total: 0, enabled: 0, disabled: 0, failed: 0, diagnostics: [] }
  try {
    const inv = ctx.get('pluginInventory')
    if (inv && typeof inv.list === 'function') {
      const snap = rec(await inv.list()) || {}
      const entries = arr(snap.entries).map(rec).filter(Boolean)
      const failed = entries.filter((e) => e.fiberPhase === 'failed')
      plugins = {
        available: true,
        reason: null,
        total: entries.length,
        enabled: entries.filter((e) => e.enabled === true).length,
        disabled: entries.filter((e) => e.enabled === false).length,
        failed: failed.length,
        diagnostics: failed.slice(0, 10).map((e) => ({ entryId: str(e.entryId, 80), moduleName: str(e.moduleName, 120), diagnostic: str(e.diagnostic, 200) }))
      }
    }
  } catch (error) {
    plugins = { ...plugins, reason: 'error' }
  }

  let mcp: any = {
    available: false,
    reason: 'service-unavailable',
    total: 0,
    connected: 0,
    connecting: 0,
    reconnecting: 0,
    waitingCredentials: 0,
    waitingAuthorization: 0,
    failed: 0,
    disabled: 0,
    closed: 0,
    tools: 0,
    items: []
  }
  try {
    const mm = ctx.get('mcpManager')
    if (mm && typeof mm.list === 'function') {
      const views = arr(mm.list()).map(rec).filter(Boolean)
      const stateOf = (v: any) => (rec(v.status) && typeof v.status.state === 'string' ? v.status.state : '')
      const count = (state: any) => views.filter((v) => stateOf(v) === state).length
      mcp = {
        available: true,
        reason: null,
        total: views.length,
        connected: count('connected'),
        connecting: count('connecting'),
        reconnecting: count('reconnecting'),
        waitingCredentials: count('waiting-credentials'),
        waitingAuthorization: count('waiting-authorization'),
        failed: count('failed'),
        disabled: count('disabled'),
        closed: count('closed'),
        tools: views.reduce((n, v) => n + (stateOf(v) === 'connected' ? num(rec(v.status)?.toolCount) : 0), 0),
        items: views.slice(0, 10).map((v) => ({ name: str(v.name, 80), state: str(stateOf(v), 24), toolCount: stateOf(v) === 'connected' ? num(rec(v.status)?.toolCount) : null }))
      }
    }
  } catch (error) {
    mcp = { ...mcp, reason: 'error' }
  }

  return {
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    generatedAt: now,
    sessions: sessionsOut,
    workspaces: [...workspaceById.values()].map((w) => ({
      id: str(w.id ?? w.workspaceId, 160),
      title: str(w.title, 120),
      path: str(w.path, 320)
    })),
    jobs: jobViews.map((j) => ({
      id: str(j.id, 120),
      kind: str(j.kind, 40),
      label: str(j.label, 160),
      status: str(j.status, 20),
      progress: str(j.progress, 160),
      detail: str(j.detail, 160),
      owner: str(j.owner, 160) || null,
      startedAt: num(j.startedAt),
      finishedAt: num(j.finishedAt) || null
    })),
    timeline: timeline.slice(0, 80),
    stats,
    activity: activityAgg,
    automation,
    plugins,
    mcp,
    skills,
    models,
    permissions,
    team,
    workflows,
    terminals,
    telemetry,
    credentials
  }
}
