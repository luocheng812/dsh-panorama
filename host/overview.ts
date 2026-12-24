import { ACTIVITY_BUCKET_MS, SNAPSHOT_SCHEMA_VERSION } from './constants.js'
import { type ProcessData, addTodayCounts, collectProcessData, emptyProcessData, emptyToday } from './process.js'
import { type Activity, activityTotals, emptyActivity } from './activity.js'
import { addUsage, arr, isReplacementEvent, mergeIntervals, num, rec, str, subtractIntervals, zeroUsage, type Usage } from './util.js'
import {
  type BoundaryLike,
  type SessionAnalysis,
  type SessionEvent,
  type SessionLike,
  analyzeSession,
  collectTimeline,
  localDayStart,
  readSessionEvents,
  readTodayBeforeWindow,
  stageFor,
  summarizeProgress
} from './session.js'
import { deliverablesView, goalView, governanceFor, todoList, worktreeList } from './views.js'
import { resolveConfig, type PanoramaConfig } from './config.js'
import { collectDomains } from './domains.js'
import type {
  Snapshot,
  SnapshotActivity,
  SnapshotJob,
  SnapshotProcessSummary,
  SnapshotSession,
  SnapshotStats,
  SnapshotTimelineItem,
  SnapshotToday,
  SnapshotWorkspace
} from './types.js'

/** The ctx surface collectOverview reads: ctx.get(name) for optional services. */
interface OverviewContext {
  get?: (name: string) => unknown
}

interface AgentsService {
  list?: () => unknown
  turnBoundaryOf?: (session: unknown) => unknown
}
interface SessionsService {
  get?: (id: string) => unknown
  list?: () => unknown
}
interface SessionQueryService {
  listSessions?: () => unknown
}
interface ProjectionsService {
  getProjections?: (session: unknown) => unknown
}
interface JobsRegistryService {
  list?: (owner?: string) => unknown
}
interface WorkspaceRegistryService {
  list?: () => unknown
  archivedSessionIds?: unknown
}

/** Core services injected by apply() so one snapshot reads them once. */
export interface OverviewServices {
  agents?: AgentsService
  sessions?: SessionsService
  sessionQuery?: SessionQueryService
  sessionProjections?: ProjectionsService
  jobs?: JobsRegistryService
  workspaceRegistry?: WorkspaceRegistryService
}

/** Accumulator for fleet-wide stats before SnapshotStats is assembled. */
interface StatsAcc {
  tokenTotals: Usage
  tokensToday: Usage
  today: SnapshotToday
  modelMs: number
  toolMs: number
  waitingMs: number
  otherMs: number
  totalMs: number
  turns: number
  steps: number
  toolCalls: number
  toolErrors: number
  nestedToolCalls: number
  nestedToolErrors: number
  eventCount: number
  activeElapsedMs: number
  oldestActiveSince: number | null
}

/** Per-session activity calls, aggregated across the fleet by bucket index. */
type ActivityCallAcc = Map<string, { name: string; count: number; ms: number }>[]
type ActivitySpans = { model: number[][]; tool: number[][]; wait: number[][] }

/** Everything one snapshot read needs, resolved once from ctx/injected services. */
interface OverviewRun {
  ctx: OverviewContext
  now: number
  cfg: PanoramaConfig
  todayStart: number
  getService: (name: string) => unknown
  agents: AgentsService | null | undefined
  sessions: SessionsService | null | undefined
  projections: ProjectionsService | null | undefined
  agentsBoundary: boolean
  liveAgents: unknown[]
  liveById: Map<string, unknown>
  headerById: Map<string, Record<string, unknown>>
  liveSessions: unknown[]
  jobViews: Record<string, unknown>[]
  workspaceById: Map<string, Record<string, unknown>>
  archivedSet: Set<string>
  pathToWorkspace: Map<string, string>
}

/** One session's contribution to the snapshot, timeline and fleet accumulators. */
interface SessionCollected {
  session: SnapshotSession
  timeline: SnapshotTimelineItem[]
  status: string
  activeSince: number | null
  tokens: Usage
  tokensToday: Usage
  today: SnapshotToday
  processSummary: SnapshotProcessSummary
  activity: SnapshotActivity
  activitySpans?: ActivitySpans
  eventCount: number
}

function readLiveAgents(agents: AgentsService | null | undefined): { liveAgents: unknown[]; liveById: Map<string, unknown> } {
  const liveAgents = typeof agents?.list === 'function' ? arr(agents.list()) : []
  const liveById = new Map<string, unknown>()
  for (const agent of liveAgents) {
    const a = rec(agent)
    const sid = str(a?.id || rec(a?.session)?.id, 160)
    if (sid) liveById.set(sid, agent)
  }
  return { liveAgents, liveById }
}

/** Read session headers from the query record list and the live Session list. */
async function readSessionHeaders(
  sessionQuery: SessionQueryService | null | undefined,
  sessions: SessionsService | null | undefined,
  liveById: Map<string, unknown>
): Promise<{ headerById: Map<string, Record<string, unknown>>; liveSessions: unknown[] }> {
  let records: unknown[] = []
  if (typeof sessionQuery?.listSessions === 'function') {
    try {
      records = arr(await sessionQuery.listSessions())
    } catch {
      records = []
    }
  }
  const headerById = new Map<string, Record<string, unknown>>()
  for (const record of records) {
    const r = rec(record)
    const header = rec(r?.header)
    if (header && typeof header.id === 'string' && r) headerById.set(header.id, { ...header, live: r.live === true })
  }
  // Live sessions whose record was not listed are still part of the overview.
  const liveSessions = typeof sessions?.list === 'function' ? arr(sessions.list()) : []
  for (const rawSession of liveSessions) {
    const s = rec(rawSession)
    const sid = str(s?.id, 160)
    if (!sid || headerById.has(sid)) continue
    const header = rec(s?.header) || {}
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
    const header = rec(rec(liveById.get(sid))?.session ? rec(rec(rec(liveById.get(sid))?.session)?.header) : null) || {}
    headerById.set(sid, {
      id: sid,
      cwd: typeof header.cwd === 'string' ? header.cwd : undefined,
      createdAt: num(header.createdAt),
      origin: header.origin,
      parentSession: header.parentSession,
      live: true
    })
  }
  return { headerById, liveSessions }
}

/** Workspace rows plus the archived-session set exposed by the registry. */
function readWorkspaces(workspaces: WorkspaceRegistryService | null | undefined): {
  workspaceById: Map<string, Record<string, unknown>>
  archivedSet: Set<string>
} {
  let workspaceViews: unknown[] = []
  if (typeof workspaces?.list === 'function') {
    try {
      workspaceViews = arr(workspaces.list())
    } catch {
      workspaceViews = []
    }
  }
  const workspaceById = new Map<string, Record<string, unknown>>()
  for (const w of workspaceViews) {
    const raw = rec(w)
    if (!raw) continue
    const id = str(raw.id ?? raw.workspaceId, 160)
    if (id) workspaceById.set(id, raw)
  }
  let archivedSet = new Set<string>()
  try {
    // The registry exposes the archive set as a getter (not a method).
    const archived = workspaces?.archivedSessionIds
    if (typeof rec(archived)?.filter === 'function') archivedSet = new Set(arr(archived).map(String))
    else if (typeof archived === 'function') archivedSet = new Set(arr((archived as () => unknown)()).map(String))
  } catch {
    archivedSet = new Set()
  }
  return { workspaceById, archivedSet }
}

/** Normalized cwd -> workspace id lookup (lower-cased, trailing slashes removed). */
function buildPathIndex(workspaceById: Map<string, Record<string, unknown>>): Map<string, string> {
  const pathToWorkspace = new Map<string, string>()
  for (const [wid, w] of workspaceById) {
    const path = String(w.path ?? '')
      .replace(/[\\/]+$/, '')
      .toLowerCase()
    if (path) pathToWorkspace.set(path, wid)
  }
  return pathToWorkspace
}

/** Jobs union: the unowned list plus every live Session's owned job views. */
function readJobs(jobsRegistry: JobsRegistryService | null | undefined, liveById: Map<string, unknown>): Record<string, unknown>[] {
  let jobViews: Record<string, unknown>[] = []
  if (typeof jobsRegistry?.list === 'function') {
    try {
      jobViews = arr(jobsRegistry.list())
        .map(rec)
        .filter((j): j is Record<string, unknown> => j !== null)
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
  return jobViews
}

/** The six core services plus ctx.get, resolved once per snapshot. */
interface CoreServices {
  getService: (name: string) => unknown
  agents: AgentsService | null | undefined
  sessions: SessionsService | null | undefined
  sessionQuery: SessionQueryService | null | undefined
  projections: ProjectionsService | null | undefined
  jobsRegistry: JobsRegistryService | null | undefined
  workspaces: WorkspaceRegistryService | null | undefined
  agentsBoundary: boolean
}

/** Resolve the six core services (injected wins over ctx.get) exactly once. */
function resolveCoreServices(ctx: OverviewContext, injected: OverviewServices | undefined): CoreServices {
  // Core services are read once per apply() and handed in (a small cache the
  // route refreshes on demand). Optional domains (schedule, pluginInventory,
  // mcpManager, llm, skills) stay try/catch ctx.get calls: they may be absent.
  const services = injected || {}
  const getService = (name: string): unknown => (typeof ctx.get === 'function' ? ctx.get(name) : undefined)
  const agents = (services.agents || getService('agents')) as AgentsService | null | undefined
  const sessions = (services.sessions || getService('sessions')) as SessionsService | null | undefined
  const sessionQuery = (services.sessionQuery || getService('sessionQuery')) as SessionQueryService | null | undefined
  const projections = (services.sessionProjections || getService('sessionProjections')) as ProjectionsService | null | undefined
  const jobsRegistry = (services.jobs || getService('jobs')) as JobsRegistryService | null | undefined
  const workspaces = (services.workspaceRegistry || getService('workspaceRegistry')) as WorkspaceRegistryService | null | undefined
  return {
    getService,
    agents,
    sessions,
    sessionQuery,
    projections,
    jobsRegistry,
    workspaces,
    agentsBoundary: typeof agents?.turnBoundaryOf === 'function'
  }
}

/** Assemble the read-only inputs for one snapshot: services, sessions, workspaces, jobs. */
async function createOverviewRun(ctx: OverviewContext, now: number, injected: OverviewServices | undefined, config: Partial<PanoramaConfig> | undefined): Promise<OverviewRun> {
  const cfg = resolveConfig(config)
  const core = resolveCoreServices(ctx, injected)
  const { liveAgents, liveById } = readLiveAgents(core.agents)
  const { headerById, liveSessions } = await readSessionHeaders(core.sessionQuery, core.sessions, liveById)
  const { workspaceById, archivedSet } = readWorkspaces(core.workspaces)
  const jobViews = readJobs(core.jobsRegistry, liveById)
  const pathToWorkspace = buildPathIndex(workspaceById)
  return {
    ctx,
    now,
    cfg,
    todayStart: localDayStart(now),
    getService: core.getService,
    agents: core.agents,
    sessions: core.sessions,
    projections: core.projections,
    agentsBoundary: core.agentsBoundary,
    liveAgents,
    liveById,
    headerById,
    liveSessions,
    jobViews,
    workspaceById,
    archivedSet,
    pathToWorkspace
  }
}

/** Read the optional session projections for one live Session. */
function readProjectionDocs(projections: ProjectionsService | null | undefined, liveSession: SessionLike | null | undefined): { values?: Record<string, unknown> } | null {
  let docs: { values?: Record<string, unknown> } | null = null
  if (liveSession && typeof projections?.getProjections === 'function') {
    try {
      const rawDocs = projections.getProjections(liveSession)
      const d = rec(rawDocs)
      docs = d ? { values: rec(d.values) ?? undefined } : null
    } catch {
      docs = null
    }
  }
  return docs
}

/** Count distinct compaction starts in the bounded event window. */
function countCompactions(events: SessionEvent[]): number {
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
  return compactions
}

/** Read-only deliverables from the same event window (presented files + change summaries). */
function collectDeliverables(events: SessionEvent[], sid: string, getService: (name: string) => unknown): SnapshotSession['deliverables'] {
  try {
    const presented: unknown[] = []
    const changeEvents: SessionEvent[] = []
    for (const ev of events) {
      if (!ev || isReplacementEvent(ev)) continue
      if (ev.type === 'deliverables/presented') {
        const d = rec(ev.data)
        for (const f of arr(d?.files)) presented.push(f)
      } else if (ev.type === 'workspace/changes') {
        changeEvents.push(ev)
      }
    }
    const wc = rec(getService('workspaceChanges'))
    const changes: { seq: number; turn: number; total: number; added: number; deleted: number; files: unknown[] }[] = []
    for (const ev of changeEvents.slice(-8)) {
      const seq = num(ev.seq)
      let summary: unknown = null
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
    return deliverablesView({ files: presented, changes })
  } catch {
    return { available: false, files: [], changes: [], totalFiles: 0, totalAdded: 0, totalDeleted: 0 }
  }
}

/** Fold per-session governance projections and events; never fail the snapshot. */
function collectSessionGovernance(
  docs: { values?: Record<string, unknown> } | null,
  events: SessionEvent[],
  projections: ProjectionsService | null | undefined,
  liveSession: SessionLike | null | undefined
): SnapshotSession['governance'] {
  try {
    return governanceFor(docs?.values, events, !!(liveSession && projections && typeof projections.getProjections === 'function'))
  } catch {
    return governanceFor(null, [], false)
  }
}

/** Start of the current activity for one session (see the inline rules below). */
function computeActiveSince(
  status: string,
  agentRunning: boolean,
  pendingTotal: number,
  analysis: SessionAnalysis,
  createdAt: number,
  ownedJobs: Record<string, unknown>[]
): number | null {
  const jobStarts = ownedJobs.map((j) => num(j.startedAt)).filter((v) => v > 0)
  const approvalTimes = analysis.pendingApprovals.map((a) => a.at).filter((v) => v > 0)
  // Start of the current activity: the open turn while the agent runs, the
  // oldest pending approval, the oldest running job, or the latest event.
  return status === 'idle'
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
}

/** Map one live/dormant session header into a SnapshotSession plus its timeline rows. */
async function collectSession(run: OverviewRun, sid: string, header: Record<string, unknown>): Promise<SessionCollected | null> {
  const { cfg, now, todayStart, getService } = run
  const agent = rec(run.liveById.get(sid))
  const liveSession = (rec(agent)?.session || (typeof run.sessions?.get === 'function' ? run.sessions.get(sid) : undefined) || run.liveSessions.find((s) => rec(s)?.id === sid)) as
    SessionLike | null | undefined
  // Persisted, non-live sessions are history: they carry no current work.
  if (!agent && !liveSession && header.live !== true) return null
  const docs = readProjectionDocs(run.projections, liveSession)
  const events = await readSessionEvents(liveSession, cfg.readWindow)
  const windowFromSeq = liveSession && typeof liveSession.seq === 'number' ? Math.max(0, liveSession.seq - cfg.readWindow) : 0
  let todayBeforeWindow = emptyToday()
  if (liveSession && windowFromSeq > 0) {
    try {
      todayBeforeWindow = await readTodayBeforeWindow(liveSession, windowFromSeq, todayStart)
    } catch {
      todayBeforeWindow = emptyToday()
    }
  }
  let boundary: BoundaryLike | null = null
  if (run.agentsBoundary && run.agents && typeof run.agents.turnBoundaryOf === 'function' && liveSession) {
    try {
      boundary = rec(run.agents.turnBoundaryOf(liveSession)) as BoundaryLike | null
    } catch {
      boundary = null
    }
  }
  let analysis: SessionAnalysis
  try {
    analysis = analyzeSession(liveSession, docs?.values, events, boundary, agent)
  } catch {
    // A malformed projection must not fail the whole fleet snapshot.
    analysis = analyzeSession(null, null, [], null, null)
    analysis.tokens = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 }
    analysis.queued = []
  }
  const ownedJobs = run.jobViews.filter((j) => str(j.owner, 160) === sid && (j.status === 'running' || j.status === 'stopping'))
  const agentRunning = agent?.status === 'running'
  const pendingTotal = analysis.pendingApprovals.length + analysis.pendingQuestions.filter((q) => q.blocking !== false).length
  // "waiting" is about the user's attention, so it wins over the agent's
  // own running flag (an agent blocked on approval is still running).
  const status = pendingTotal > 0 ? 'waiting' : agentRunning || analysis.queued.length > 0 ? 'running' : ownedJobs.length > 0 ? 'background' : 'idle'
  const progress = summarizeProgress(events)
  let processData: ProcessData = emptyProcessData(now)
  try {
    processData = collectProcessData(events, {
      now,
      boundary,
      values: docs?.values,
      windowStartSeq: windowFromSeq,
      usageBeforeWindow: todayBeforeWindow.usage,
      todayBeforeWindow,
      limits: {
        maxTurns: cfg.maxTurns,
        maxSteps: cfg.maxSteps,
        maxToolsPerStep: cfg.maxToolsPerStep,
        maxToolChildren: cfg.maxToolChildren,
        previewMax: cfg.previewMax
      }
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
  const activeSince = computeActiveSince(status, agentRunning, pendingTotal, analysis, createdAt, ownedJobs)
  const isSubagent = header.origin === 'subagent'
  // v2 additions: projection-backed todo/goal/worktree + window-scoped boundary
  // facts. Null means "the projection says there is none"; arrays are empty only
  // when the projection is present but empty.
  const todos = todoList(docs?.values?.todos)
  const goal = goalView(docs?.values?.goal)
  const worktrees = worktreeList(docs?.values?.worktree)
  const compactions = countCompactions(events)
  // v3.3: read-only deliverables from the same event window.
  const deliverables = collectDeliverables(events, sid, getService)
  const governance = collectSessionGovernance(docs, events, run.projections, liveSession)
  const boundaries = {
    compactions,
    failedSteps: num(processData.processSummary.toolErrors),
    eventsRead: events.length,
    windowFromSeq: windowFromSeq,
    truncated: windowFromSeq > 0,
    worktrees
  }
  const session: SnapshotSession = {
    id: sid,
    title: title || (isSubagent ? '' : str(cwd.split(/[\\/]/).filter(Boolean).pop(), 80) || sid.slice(0, 8)),
    workspaceId: norm && run.pathToWorkspace.has(norm) ? (run.pathToWorkspace.get(norm) as string) : '',
    cwd,
    origin: isSubagent ? 'subagent' : 'session',
    parentSessionId: str(header.parentSession, 160) || null,
    createdAt,
    live: !!agent || !!liveSession || header.live === true,
    archived: run.archivedSet.has(sid),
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
    subagents: { total: 0, active: 0, children: [] },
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
  }
  const timeline: SnapshotTimelineItem[] = []
  if (events.length > 0 && liveSession) {
    try {
      timeline.push(...collectTimeline({ id: sid }, events, title, processData.process))
    } catch {
      timeline.push(...collectTimeline({ id: sid }, events, title))
    }
  }
  return {
    session,
    timeline,
    status,
    activeSince,
    tokens: analysis.tokens,
    tokensToday: processData.tokensToday,
    today: processData.today,
    processSummary: processData.processSummary,
    activity: processData.activity,
    activitySpans: processData.activitySpans,
    eventCount: events.length
  }
}

function createStatsAcc(): StatsAcc {
  return {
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
}

/** Add one session's usage/process totals to the fleet accumulator. */
function addSessionStats(acc: StatsAcc, collected: SessionCollected, now: number): void {
  addUsage(acc.tokenTotals, collected.tokens)
  addUsage(acc.tokensToday, collected.tokensToday)
  addTodayCounts(acc.today, collected.today)
  const ps = collected.processSummary
  acc.modelMs += ps.modelMs
  acc.toolMs += ps.toolMs
  acc.waitingMs += ps.waitingMs
  acc.totalMs += ps.totalMs
  acc.turns += ps.turns
  acc.steps += ps.steps
  acc.toolCalls += ps.toolCalls
  acc.toolErrors += ps.toolErrors
  acc.nestedToolCalls += ps.nestedToolCalls
  acc.nestedToolErrors += ps.nestedToolErrors
  acc.eventCount += collected.eventCount
  if (collected.status !== 'idle' && typeof collected.activeSince === 'number' && Number.isFinite(collected.activeSince)) {
    acc.activeElapsedMs += Math.max(0, now - collected.activeSince)
    if (acc.oldestActiveSince === null || collected.activeSince < acc.oldestActiveSince) acc.oldestActiveSince = collected.activeSince
  }
}

/** Merge one session's activity buckets (and call names) into the fleet view. */
function mergeSessionActivity(activityAgg: Activity, activityAggCalls: ActivityCallAcc, src: SnapshotActivity): void {
  // Merge per-session activity buckets by index (same now => same grid).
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
      for (const rawCall of arr(a.calls)) {
        const c = rec(rawCall)
        if (!c || !c.name) continue
        const cname = str(c.name, 80)
        const m = activityAggCalls[bi]
        const cur = m.get(cname) || { name: cname, count: 0, ms: 0 }
        cur.count += num(c.count)
        cur.ms += num(c.ms)
        m.set(cname, cur)
      }
    }
  }
}

/** v2: attach a compact direct-children list to every session (depth 1). */
function attachSubagentSummaries(sessionsOut: SnapshotSession[], cfg: PanoramaConfig): void {
  for (const s of sessionsOut) {
    const kids = sessionsOut.filter((k) => k.origin === 'subagent' && k.parentSessionId === s.id)
    s.subagents = {
      total: kids.length,
      active: kids.filter((k) => k.status !== 'idle').length,
      children: kids.slice(0, cfg.subagentTreeMax).map((k) => ({
        id: k.id,
        title: k.title,
        status: k.status,
        stage: k.stage || null,
        steps: num(k.processSummary && k.processSummary.steps),
        lastEventAt: num(k.lastEventAt)
      }))
    }
  }
}

/**
 * Cross-session union: wall-clock minutes are counted once per layer even
 * when several sessions ran in parallel. Union ALL sessions' intervals and
 * distribute the merged spans over the 30 buckets, so every bucket keeps
 * modelMs + toolMs + waitingMs <= bucketMs (60 s).
 */
function applyFleetActivitySpans(activityAgg: Activity, activitySpanAcc: ActivitySpans): void {
  const aggStartAt = activityAgg.startAt
  const addUnionSpan = (field: 'modelMs' | 'toolMs' | 'waitingMs', s: number, e: number) => {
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

/** Finalize fleet activity buckets: derived fields, top calls and totals. */
function finalizeFleetActivity(activityAgg: Activity, activityAggCalls: ActivityCallAcc): void {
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
}

/** Assemble the fleet-level SnapshotStats from the accumulators and sessions. */
function buildStats(now: number, statsAcc: StatsAcc, sessionsOut: SnapshotSession[], jobViews: Record<string, unknown>[], activityAgg: Activity): SnapshotStats {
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
  return {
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
}

/** Project workspace registry rows onto the wire shape. */
function assembleWorkspaces(workspaceById: Map<string, Record<string, unknown>>): SnapshotWorkspace[] {
  return [...workspaceById.values()].map((w) => ({
    id: str(w.id ?? w.workspaceId, 160),
    title: str(w.title, 120),
    path: str(w.path, 320)
  }))
}

/** Project job registry rows onto the wire shape. */
function assembleJobs(jobViews: Record<string, unknown>[]): SnapshotJob[] {
  return jobViews.map((j) => ({
    id: str(j.id, 120),
    kind: str(j.kind, 40),
    label: str(j.label, 160),
    status: str(j.status, 20),
    progress: str(j.progress, 160),
    detail: str(j.detail, 160),
    owner: str(j.owner, 160) || null,
    startedAt: num(j.startedAt),
    finishedAt: num(j.finishedAt) || null
  }))
}

export async function collectOverview(ctx: OverviewContext, now = Date.now(), injected?: OverviewServices, config?: Partial<PanoramaConfig>): Promise<Snapshot> {
  const run = await createOverviewRun(ctx, now, injected, config)
  const { cfg, headerById } = run
  const sessionsOut: SnapshotSession[] = []
  const timeline: SnapshotTimelineItem[] = []
  const statsAcc = createStatsAcc()
  const activityAgg = emptyActivity(now)
  const activityAggCalls: ActivityCallAcc = activityAgg.buckets.map(() => new Map<string, { name: string; count: number; ms: number }>())
  const activitySpanAcc: ActivitySpans = { model: [], tool: [], wait: [] }
  for (const [sid, header] of headerById) {
    const collected = await collectSession(run, sid, header)
    if (!collected) continue
    sessionsOut.push(collected.session)
    timeline.push(...collected.timeline)
    try {
      addSessionStats(statsAcc, collected, now)
      const spans = collected.activitySpans
      if (spans) {
        for (const span of spans.model) activitySpanAcc.model.push(span)
        for (const span of spans.tool) activitySpanAcc.tool.push(span)
        for (const span of spans.wait) activitySpanAcc.wait.push(span)
      }
      mergeSessionActivity(activityAgg, activityAggCalls, collected.activity)
    } catch {}
  }
  attachSubagentSummaries(sessionsOut, cfg)
  timeline.sort((a, b) => (b.at || 0) - (a.at || 0))
  applyFleetActivitySpans(activityAgg, activitySpanAcc)
  finalizeFleetActivity(activityAgg, activityAggCalls)
  const stats = buildStats(now, statsAcc, sessionsOut, run.jobViews, activityAgg)
  // ── v2.2 append-only coverage domains: automation / plugins / mcp ────────
  // Each domain is read-only and isolated in host/domains.ts: a missing service
  // or a throwing call yields available:false (which is NOT the same as an empty list).
  const domains = await collectDomains(ctx, sessionsOut, run.liveAgents, cfg)

  return {
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    generatedAt: now,
    sessions: sessionsOut,
    workspaces: assembleWorkspaces(run.workspaceById),
    jobs: assembleJobs(run.jobViews),
    timeline: timeline.slice(0, 80),
    stats,
    activity: activityAgg,
    ...domains
  }
}
