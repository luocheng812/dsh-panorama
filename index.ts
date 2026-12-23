/**
 * 全景 (Panorama) — Host half.
 *
 * Read-only cross-session overview. This module registers one authenticated,
 * exact Fetch route on the DSH Connection service. It reads live DSH state on
 * demand; it never appends to a session, mutates a job, or changes profile or
 * plugin configuration. All effect-scoped registrations unwind on unload.
 */

export const name = 'dsh-panorama'
export const inject = ['connection']

const ROUTE = '/api/dsh-panorama/snapshot'
const MAX_TEXT = 220
const READ_WINDOW = 1600
const PROCESS_MAX_TURNS = 4
const PROCESS_MAX_STEPS = 40
const STEP_MAX_TOOLS = 24
const TOOL_MAX_CHILDREN = 16
const PREVIEW_MAX = 160
const ACTIVITY_WINDOW_MS = 30 * 60 * 1000
const ACTIVITY_BUCKET_MS = 60 * 1000
const ACTIVITY_BUCKETS = Math.round(ACTIVITY_WINDOW_MS / ACTIVITY_BUCKET_MS)

/** Snapshot schema. v2 (3.2.0) adds per-session todos/goal/subagents/boundaries
 * and the top-level skills/models/slots domains. v3 (3.4.0) adds per-session
 * governance (plan, permission, team, workflow, attachments) and the top-level
 * permissions/team/workflows/terminals/telemetry/credentials domains.
 * Additive: older readers keep working. */
const SNAPSHOT_SCHEMA_VERSION = 3
const TODO_MAX = 40
const GOAL_TEXT_MAX = 240
const SUBAGENT_TREE_MAX = 20
const SKILLS_MAX = 60
const MODELS_MAX = 60
const GOVERNANCE_TASK_MAX = 6
const WORKFLOW_MAX = 4
const ATTACHMENTS_MAX = 8

function todoList(value: any) {
  if (value === null || value === undefined) return null
  if (!Array.isArray(value)) return null
  return value
    .map(rec)
    .filter(Boolean)
    .slice(0, TODO_MAX)
    .map((it) => ({
      content: str(it.content, 200),
      status: it.status === 'completed' ? 'completed' : it.status === 'in_progress' ? 'in_progress' : 'pending'
    }))
    .filter((it) => it.content)
}

/** Sanitize the client-visible `goal` projection (GoalProjection | null). */
function goalView(value: any) {
  const g = rec(value)
  if (!g) return null
  const goal = rec(g.goal)
  if (!goal) return null
  const reason = rec(goal.blockedReason)
  return {
    id: str(goal.id, 120),
    revision: num(goal.revision),
    objective: str(goal.objective, GOAL_TEXT_MAX),
    phase: goal.phase === 'active' || goal.phase === 'paused' || goal.phase === 'blocked' || goal.phase === 'complete' ? goal.phase : 'active',
    blockedReason: reason ? { code: str(reason.code, 60), message: str(reason.message, 200) } : null,
    maxGoalRounds: num(goal.maxGoalRounds),
    roundsStarted: num(g.roundsStarted),
    createdAt: num(g.createdAt),
    updatedAt: num(g.updatedAt)
  }
}

/** Sanitize the client-visible `worktree` projection (WorktreeCreation[]). */
function worktreeList(value: any) {
  if (!Array.isArray(value)) return []
  const out = []
  for (const item of value.slice(0, 8)) {
    const it = rec(item)
    const w = rec(it?.worktree)
    if (!w) continue
    out.push({ path: str(w.path, 300), branch: str(w.branch, 120), owned: it.owned !== false })
  }
  return out
}

/**
 * Sanitize the read-only "deliverables" facts collected from the last READ_WINDOW
 * events: files announced by `deliverables/presented` and per-turn workspace
 * changes (`workspace/changes` events plus the host's workspaceChanges.summary()).
 */
function deliverablesView(raw: any) {
  const out: any = { available: true, files: [], changes: [], totalFiles: 0, totalAdded: 0, totalDeleted: 0 }
  if (!raw || typeof raw !== 'object') return out
  const files = []
  const seen = new Set()
  for (const item of arr(raw.files)) {
    const r = rec(item)
    const p = str(r?.path, 320)
    if (!p) continue
    const key = p.replace(/\\/g, '/').toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    files.push({ path: p, description: str(r?.description, 160) })
  }
  out.files = files.slice(0, 20)
  out.totalFiles = files.length
  const changes = []
  for (const item of arr(raw.changes)) {
    const r = rec(item)
    if (!r) continue
    changes.push({
      seq: num(r.seq),
      turn: num(r.turn),
      total: num(r.total),
      added: num(r.added),
      deleted: num(r.deleted),
      files: arr(r.files)
        .slice(0, 20)
        .map(function (f) {
          const x = rec(f)
          return x ? { path: str(x.path, 320), added: num(x.added), deleted: num(x.deleted) } : null
        })
        .filter(Boolean)
    })
  }
  out.changes = changes.slice(-8).reverse()
  out.totalAdded = changes.reduce(function (n, c) {
    return n + c.added
  }, 0)
  out.totalDeleted = changes.reduce(function (n, c) {
    return n + c.deleted
  }, 0)
  return out
}

/** Per-session governance facts from the projection snapshot (wire views) + the event window. */
function governanceFor(values: any, events: any, hasProjections: any) {
  const v = rec(values) || {}
  const missing = { available: false, reason: hasProjections ? 'projection-missing' : 'service-unavailable' }
  const planView = rec(v.plan)
  const plan = planView ? { available: true, active: planView.active === true, entered: planView.entered === true } : { ...missing }
  const perm = rec(v.permissions)
  const sandbox = typeof v.sandboxMode === 'string' ? v.sandboxMode : null
  const ap = rec(v.approvalState)
  const approval = ap && typeof ap.policy === 'string' ? ap.policy : null
  const permissions =
    perm && typeof perm.currentValue === 'string'
      ? { available: true, preset: str(perm.currentValue, 60), sandbox, approval }
      : sandbox || approval
        ? { available: true, preset: 'custom', sandbox, approval }
        : { ...missing }
  const teamView = rec(v.agentTeam)
  const tasks = arr(teamView?.tasks).filter((t) => rec(t))
  const team = teamView
    ? {
        available: true,
        enabled: teamView.enabled === true,
        total: tasks.length,
        pending: tasks.filter((t) => t.status === 'pending').length,
        inProgress: tasks.filter((t) => t.status === 'in_progress').length,
        completed: tasks.filter((t) => t.status === 'completed').length,
        tasks: tasks.slice(0, GOVERNANCE_TASK_MAX).map((t) => ({
          id: str(t.id, 80),
          subject: str(t.subject, 140),
          status: str(t.status, 20),
          owner: str(t.ownerName || t.ownerId, 60),
          blockedBy: arr(t.blockedBy)
            .map((b) => str(b, 60))
            .filter(Boolean)
            .slice(0, 6),
          writeScopes: arr(t.writeScopes)
            .map((b) => str(b, 120))
            .filter(Boolean)
            .slice(0, 4)
        }))
      }
    : { ...missing, enabled: false, total: 0, pending: 0, inProgress: 0, completed: 0, tasks: [] }
  // Workflow and attachment facts have no projection: read the same bounded event window.
  const runs = new Map()
  const attachments = []
  for (const raw of events) {
    const e = rec(raw)
    if (!e || isReplacementEvent(e)) continue
    const d = rec(e.data) || {}
    if (e.type === 'tool-workflow/run-start') {
      const id = str(d.runId, 80)
      if (id) runs.set(id, { id, name: str(d.name, 120), status: 'running', members: 0, phase: '' })
    } else if (e.type === 'tool-workflow/agent-start') {
      const run = runs.get(str(d.runId, 80))
      if (run) run.members += 1
    } else if (e.type === 'tool-workflow/agent-end') {
      const run = runs.get(str(d.runId, 80))
      if (run && d.phase) run.phase = str(d.phase, 80)
    } else if (e.type === 'tool-workflow/run-end') {
      const run = runs.get(str(d.runId, 80))
      if (run) run.status = d.stopReason === 'completed' ? 'completed' : d.stopReason === 'cancelled' ? 'cancelled' : 'error'
    } else if (e.type === 'user/message' || e.type === 'tool/result' || e.type === 'assistant/message') {
      const msg = e.type === 'tool/result' ? rec(d.message) : rec(d)
      for (const part of arr(msg?.content)) {
        const att = rec(part?.attachment)
        if (!att) continue
        attachments.push({ name: str(att.name, 120), mediaType: str(att.mediaType, 60), bytes: Math.max(0, num(att.bytes)) })
      }
    }
  }
  const wfItems = [...runs.values()].slice(-WORKFLOW_MAX).reverse()
  const workflows = { available: true, total: runs.size, active: wfItems.filter((w) => w.status === 'running').length, items: wfItems }
  const attItems = attachments.slice(-ATTACHMENTS_MAX).reverse()
  const att = { available: true, total: attachments.length, items: attItems }
  return { plan, permissions, team, workflows, attachments: att }
}

function str(value: unknown, max = MAX_TEXT): string {
  if (typeof value !== 'string') return ''
  const trimmed = value.replace(/\s+/g, ' ').trim()
  return trimmed.length > max ? trimmed.slice(0, max - 1) + '…' : trimmed
}

function rec(value: unknown): any {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value : null
}

/**
 * True for a compaction/surface rewrite copy: `surfaceOp.op === 'replace'`,
 * or any event that references earlier source events (sourceEventSeqs).
 */
function isReplacementEvent(event: any) {
  const surface = rec(event?.surfaceOp)
  if (surface && surface.op === 'replace') return true
  const src = arr(event?.sourceEventSeqs)
  return src.length > 0
}

function arr(value: unknown): any[] {
  return Array.isArray(value) ? value : []
}

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function textOfContent(content: any) {
  if (typeof content === 'string') return str(content)
  if (!Array.isArray(content)) return ''
  const parts = []
  for (const block of content) {
    const b = rec(block)
    if (b && b.type === 'text' && typeof b.text === 'string') parts.push(b.text)
  }
  return str(parts.join(' '))
}

function shortArgs(raw: any) {
  if (typeof raw !== 'string') return ''
  const s = raw.trim()
  if (!s) return ''
  try {
    const parsed = JSON.parse(s)
    const r = rec(parsed)
    if (r) {
      for (const key of ['description', 'path', 'file_path', 'command', 'query', 'url', 'name']) {
        if (typeof r[key] === 'string' && r[key].trim()) return str(r[key], 140)
      }
      const keys = Object.keys(r)
      if (keys.length > 0) return str(keys.slice(0, 5).join(', '), 140)
    }
  } catch {}
  return str(s, 140)
}

function numOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** Same argument summariser, but for events whose arguments are already objects. */
function shortArgsAny(raw: any) {
  if (raw === null || raw === undefined) return ''
  if (typeof raw === 'string') return shortArgs(raw)
  try {
    return shortArgs(JSON.stringify(raw))
  } catch {
    return ''
  }
}

interface Usage {
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  total: number
}

function zeroUsage(): Usage {
  return { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 }
}

function copyUsage(u: unknown): Usage {
  const r = rec(u) || {}
  return {
    input: num(r.input),
    output: num(r.output),
    cacheRead: num(r.cacheRead),
    cacheWrite: num(r.cacheWrite),
    total: num(r.total)
  }
}

function addUsage(target: Usage | null | undefined, usage: any): Usage | null | undefined {
  if (!target || !usage) return target
  target.input += num(usage.input)
  target.output += num(usage.output)
  target.cacheRead += num(usage.cacheRead)
  target.cacheWrite += num(usage.cacheWrite)
  target.total += num(usage.total)
  return target
}

/** Token usage carried by one `assistant/message` event. */
function usageFromAssistant(data: any): Usage {
  const u = rec(data?.usage) || {}
  const out: Usage = {
    input: num(u.inputTokens),
    output: num(u.outputTokens),
    cacheRead: num(u.cacheReadTokens),
    cacheWrite: num(u.cacheWriteTokens),
    total: 0
  }
  out.total = out.input + out.output + out.cacheRead + out.cacheWrite
  if (out.total === 0) out.total = num(u.totalTokens)
  return out
}

function rawTextOfContent(content: any) {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  const parts = []
  for (const block of content) {
    const b = rec(block)
    if (b && b.type === 'text' && typeof b.text === 'string') parts.push(b.text)
  }
  return parts.join('\n')
}

/**
 * A user-facing prompt preview for a turn. Only actual user / agent messages
 * count; runtime context, skill catalogs, time reminders and other injected
 * snapshots are skipped.
 */
function userPreviewFromEvent(event: any) {
  const data = rec(event?.data)
  if (!data) return ''
  const kind = rec(data.source)?.kind
  const text = rawTextOfContent(data.content)
  if (!text) return ''
  if (kind === 'user' || kind === 'agent-message') return str(text, PREVIEW_MAX)
  if (typeof kind === 'string' && kind) return ''
  const cleaned = text.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/gi, ' ').trim()
  return cleaned ? str(cleaned, PREVIEW_MAX) : ''
}

function normalizeReason(raw: any) {
  const r = rec(raw)
  if (!r) return null
  const out: { kind: string; detail?: string; message?: string } = { kind: str(r.kind, 40) || 'unknown' }
  const nested = rec(r.reason)
  if (nested && typeof nested.kind === 'string') out.detail = str(nested.kind, 80)
  else if (typeof r.reason === 'string') out.detail = str(r.reason, 80)
  if (typeof r.message === 'string') out.message = str(r.message, 160)
  return out
}

/**
 * Derive TTFT / stream bounds from `assistant/message.data.stream`.
 * `reasoning-chunks` etc. carry `time0` plus per-token `dt`; plain
 * `chunk` entries carry an absolute `time`. Missing data yields nulls.
 */
function streamTiming(data: any, startedAt: any) {
  const stream = arr(data?.stream)
  let firstAt = 0
  let lastAt = 0
  for (const raw of stream) {
    const s = rec(raw)
    if (!s) continue
    let at = num(s.time) || num(s.time0)
    if (!at) continue
    if (!firstAt || at < firstAt) firstAt = at
    let endAt = at
    if (Array.isArray(s.dt)) {
      let sum = 0
      for (const v of s.dt) sum += num(v)
      endAt = at + sum
    }
    if (s.type === 'chunk') endAt = num(s.time) || at
    if (endAt > lastAt) lastAt = endAt
  }
  if (!firstAt) return { ttftMs: null, streamStartAt: null, streamEndAt: null }
  const ttftMs = startedAt !== null && startedAt !== undefined ? Math.max(0, firstAt - startedAt) : null
  return { ttftMs, streamStartAt: firstAt, streamEndAt: lastAt || null }
}

/* ------------------------------------------------------------------ *
 * Process / activity analytics (derived read-only from the event tail)
 * ------------------------------------------------------------------ */

function mergeIntervals(list: any) {
  const xs = []
  for (const raw of arr(list)) {
    if (!Array.isArray(raw)) continue
    const a = numOrNull(raw[0])
    const b = numOrNull(raw[1])
    if (a === null || b === null || b <= a) continue
    xs.push([a, b])
  }
  xs.sort((x, y) => x[0] - y[0] || x[1] - y[1])
  const out = []
  for (const iv of xs) {
    const last = out[out.length - 1]
    if (last && iv[0] <= last[1]) {
      if (iv[1] > last[1]) last[1] = iv[1]
    } else {
      out.push([iv[0], iv[1]])
    }
  }
  return out
}

function clipIntervals(list: any, from: any, to: any) {
  if (typeof from !== 'number' || typeof to !== 'number' || to <= from) return []
  const out = []
  for (const iv of list) {
    const a = Math.max(iv[0], from)
    const b = Math.min(iv[1], to)
    if (b > a) out.push([a, b])
  }
  return out
}

function subtractIntervals(base: any, cuts: any) {
  let cur = mergeIntervals(base)
  for (const cut of mergeIntervals(cuts)) {
    const next = []
    for (const iv of cur) {
      if (cut[1] <= iv[0] || cut[0] >= iv[1]) {
        next.push(iv)
        continue
      }
      if (iv[0] < cut[0]) next.push([iv[0], cut[0]])
      if (cut[1] < iv[1]) next.push([cut[1], iv[1]])
    }
    cur = next
  }
  return cur
}

function sumIntervals(list: any) {
  let out = 0
  for (const iv of list) out += Math.max(0, iv[1] - iv[0])
  return out
}

function emptyActivity(now: any): any {
  const bucketEnd = Math.ceil(now / ACTIVITY_BUCKET_MS) * ACTIVITY_BUCKET_MS
  const startAt = bucketEnd - ACTIVITY_WINDOW_MS
  const buckets = []
  for (let i = 0; i < ACTIVITY_BUCKETS; i++) {
    buckets.push({
      t: startAt + i * ACTIVITY_BUCKET_MS,
      tools: 0,
      toolErrors: 0,
      errors: 0,
      steps: 0,
      tokens: 0,
      usage: zeroUsage(),
      modelMs: 0,
      toolMs: 0,
      waitingMs: 0,
      model: 0,
      tool: 0,
      calls: [] as any[]
    })
  }
  return { windowMs: ACTIVITY_WINDOW_MS, bucketMs: ACTIVITY_BUCKET_MS, startAt, endAt: bucketEnd, buckets }
}

/** Model name from projection values, as a best-effort fallback. */
function modelFromValues(values: any) {
  const v = rec(values)
  if (!v) return null
  const candidates = ['model', 'modelSelection', 'activeModel', 'llm', 'requestContext']
  for (const key of candidates) {
    const m = rec(v[key])
    if (!m) continue
    const name = typeof m.model === 'string' ? m.model : typeof m.name === 'string' ? m.name : ''
    if (!name) continue
    const provider = typeof m.provider === 'string' && m.provider ? m.provider : null
    return {
      provider,
      model: name,
      id: (provider ? provider + '/' : '') + name,
      reasoningEffort: typeof m.reasoningEffort === 'string' ? m.reasoningEffort : null,
      contextWindow: typeof m.contextWindow === 'number' && Number.isFinite(m.contextWindow) ? m.contextWindow : null
    }
  }
  if (typeof v.modelName === 'string' && v.modelName) {
    return { provider: null, model: v.modelName, id: v.modelName, reasoningEffort: null, contextWindow: null }
  }
  return null
}

function emptyToday() {
  return { turns: 0, steps: 0, toolCalls: 0, toolErrors: 0, usage: zeroUsage() }
}

function addTodayCounts(target: any, src: any) {
  if (!target || !src) return target
  target.turns += num(src.turns)
  target.steps += num(src.steps)
  target.toolCalls += num(src.toolCalls)
  target.toolErrors += num(src.toolErrors)
  addUsage(target.usage, rec(src.usage))
  return target
}

function emptyProcessData(now: any) {
  return {
    process: {
      turns: [],
      stepCount: 0,
      truncated: false,
      windowStartSeq: 0,
      windowEndSeq: 0,
      maxTurns: PROCESS_MAX_TURNS,
      maxSteps: PROCESS_MAX_STEPS
    },
    processSummary: {
      turns: 0,
      steps: 0,
      toolCalls: 0,
      toolErrors: 0,
      nestedToolCalls: 0,
      nestedToolErrors: 0,
      modelMs: 0,
      toolMs: 0,
      waitingMs: 0,
      otherMs: 0,
      totalMs: 0,
      currentTurnMs: null
    },
    activity: emptyActivity(now),
    model: null,
    tokensToday: zeroUsage(),
    today: emptyToday()
  }
}

/**
 * Fold the committed event tail into a per-session process view.
 * Everything here is a pure derivation: no session or registry mutation.
 * Any missing/partial data degrades to null/[]/0; the caller protects the
 * whole call with try/catch and falls back to emptyProcessData(now).
 */
function collectProcessData(events: any, options: any) {
  const opts = rec(options) || {}
  const now = num(opts.now) || Date.now()
  const boundary = rec(opts.boundary)
  const values = rec(opts.values) || {}
  const turns: any[] = []
  const turnByNo = new Map<any, any>()
  const callById = new Map()
  const subCallById = new Map()
  const approvalWaits = []
  const approvalById = new Map()
  let currentTurn: any = null
  let pendingUser: any = null
  let model: any = null
  let tokensToday = zeroUsage()
  addUsage(tokensToday, rec(opts.usageBeforeWindow))
  let today = emptyToday()
  addTodayCounts(today, rec(opts.todayBeforeWindow))
  let todayStart = 0
  try {
    const d = new Date(now)
    d.setHours(0, 0, 0, 0)
    todayStart = d.getTime()
  } catch {
    todayStart = 0
  }
  let firstSeq = null
  let lastSeq = null

  function updateModel(provider: any, name: any, extras?: any) {
    if (typeof name !== 'string' || !name.trim()) return
    const prov = typeof provider === 'string' && provider.trim() ? provider.trim() : null
    const nm = name.trim()
    const changed = !model || model.model !== nm || model.provider !== prov
    const ex = rec(extras) || {}
    model = {
      provider: prov,
      model: nm,
      id: (prov ? prov + '/' : '') + nm,
      reasoningEffort: typeof ex.reasoningEffort === 'string' && ex.reasoningEffort ? ex.reasoningEffort : changed ? null : model.reasoningEffort,
      contextWindow: typeof ex.contextWindow === 'number' && Number.isFinite(ex.contextWindow) ? ex.contextWindow : changed ? null : model.contextWindow
    }
  }

  function turnOf(data: any, at: any): any {
    const hasNo = typeof data?.turn === 'number' && Number.isFinite(data.turn)
    let t: any = hasNo ? turnByNo.get(data.turn) : currentTurn
    if (!t) {
      const no = hasNo ? data.turn : turns.length ? num(turns[turns.length - 1].turn) + 1 : 1
      t = {
        turn: no,
        startedAt: null,
        _startObserved: false,
        endedAt: null,
        reason: null,
        userPreview: '',
        userAt: null,
        steps: [],
        _firstAt: at,
        _lastAt: at,
        _ended: false,
        _currentStep: null,
        _implicitEnd: false
      }
      turns.push(t)
      turnByNo.set(no, t)
      if (pendingUser) {
        t.userPreview = pendingUser.text
        t.userAt = pendingUser.at
        pendingUser = null
      }
      if (!currentTurn || currentTurn._ended) currentTurn = t
    }
    if (at > t._lastAt) t._lastAt = at
    return t
  }

  function stepOf(t: any, stepNo: any, at: any) {
    const hasNo = typeof stepNo === 'number' && Number.isFinite(stepNo)
    let s = null
    if (hasNo) {
      for (const x of t.steps) {
        if (x.step === stepNo) {
          s = x
          break
        }
      }
    }
    if (!s && t._currentStep && (!hasNo || t._currentStep.step === stepNo)) s = t._currentStep
    if (!s) {
      const no = hasNo ? stepNo : t.steps.length ? num(t.steps[t.steps.length - 1].step) + 1 : 1
      s = {
        step: no,
        startedAt: null,
        _startObserved: false,
        endedAt: null,
        tools: [],
        usage: zeroUsage(),
        _firstAt: at,
        _lastAt: at,
        _assistantAt: null,
        _assistantPreview: '',
        _finishReason: null,
        _ttftMs: null,
        _streamStartAt: null,
        _streamEndAt: null,
        _hasAssistant: false,
        _synthetic: false
      }
      t.steps.push(s)
      t._currentStep = s
    }
    if (at > s._lastAt) s._lastAt = at
    return s
  }

  for (const raw of events) {
    const e = rec(raw)
    if (!e) continue
    try {
      const at = num(e.time)
      const data = rec(e.data) || {}
      // Every timed event in the DSH log carries a positive epoch-ms time.
      // Untimed/malformed entries cannot be placed on the timeline; skip them
      // rather than measuring from epoch 0.
      if (!(at > 0)) continue
      if (typeof e.seq === 'number' && Number.isFinite(e.seq)) {
        if (firstSeq === null || e.seq < firstSeq) firstSeq = e.seq
        if (lastSeq === null || e.seq > lastSeq) lastSeq = e.seq
      }
      // A replace row is a compaction rewrite of an old message, not a new
      // timeline event. Its seq/time are the rewrite time, so folding it into
      // turn/step/tool state fabricates turns that never ran then. Only an
      // already-observed tool call may be annotated; its append-origin result
      // remains the timing source. Never create a turn, step or tool here.
      if (isReplacementEvent(e)) {
        if (e.type === 'tool/result') {
          const msg = rec(data.message) || {}
          const cid = str(msg.source?.callId || msg.toolCallId || data.callId, 120)
          const tool = cid ? callById.get(cid) : null
          if (tool) {
            if (tool.endedAt === null) tool.endedAt = at
            if (msg.isError === true) tool._isError = true
          }
        }
        continue
      }
      switch (e.type) {
        case 'turn/start': {
          if (at >= todayStart) today.turns += 1
          const tn = typeof data.turn === 'number' && Number.isFinite(data.turn) ? data.turn : turns.length ? num(turns[turns.length - 1].turn) + 1 : 1
          let t = turnByNo.get(tn)
          if (!t) t = turnOf({ turn: tn }, at)
          if (currentTurn && currentTurn !== t && !currentTurn._ended) {
            currentTurn.endedAt = at
            currentTurn._ended = true
            currentTurn._implicitEnd = true
          }
          t.startedAt = at
          t._startObserved = true
          t._ended = false
          t.endedAt = null
          currentTurn = t
          break
        }
        case 'turn/end': {
          const t = turnOf(data, at)
          t.endedAt = at
          t._ended = true
          t.reason = normalizeReason(data.reason)
          if (currentTurn === t) currentTurn = null
          break
        }
        case 'step/start': {
          if (at >= todayStart) today.steps += 1
          const t = turnOf(data, at)
          const s = stepOf(t, data.step, at)
          if (!s._startObserved) {
            s.startedAt = at
            s._startObserved = true
          }
          t._currentStep = s
          break
        }
        case 'step/end': {
          const t = turnOf(data, at)
          const s = stepOf(t, data.step, at)
          s.endedAt = at
          if (t._currentStep === s) t._currentStep = null
          break
        }
        case 'assistant/message': {
          const t = turnOf(data, at)
          const s = stepOf(t, data.step, at)
          const u = usageFromAssistant(data)
          addUsage(s.usage, u)
          if (at >= todayStart) addUsage(tokensToday, u)
          if (at >= todayStart) addUsage(today.usage, u)
          s._hasAssistant = true
          if (s._assistantAt === null) s._assistantAt = at
          const timing = streamTiming(data, s.startedAt)
          if (s._ttftMs === null) s._ttftMs = timing.ttftMs
          if (s._streamStartAt === null) s._streamStartAt = timing.streamStartAt
          if (timing.streamEndAt !== null) s._streamEndAt = Math.max(num(s._streamEndAt), timing.streamEndAt)
          const msg = rec(data.message)
          const blocks = arr(msg?.content)
          let text = ''
          for (const block of blocks) {
            const b = rec(block)
            if (b && b.type === 'text' && typeof b.text === 'string') text += (text ? ' ' : '') + b.text
          }
          if (text && !s._assistantPreview) s._assistantPreview = str(text, PREVIEW_MAX)
          const stream = arr(data.stream)
          for (let i = stream.length - 1; i >= 0; i--) {
            const ch = rec(rec(stream[i])?.chunk)
            if (ch && ch.type === 'finish') {
              s._finishReason = str(rec(ch.reason)?.kind, 40) || null
              break
            }
          }
          const src = rec(msg?.source)
          if (src && typeof src.model === 'string') updateModel(src.provider, src.model)
          break
        }
        case 'tool/call': {
          let callId = str(data.callId, 120)
          if (!callId) callId = 'evt-' + num(e.seq)
          // A replayed call with the same id is the same call, not a new tool.
          if (callById.has(callId)) break
          if (at >= todayStart) today.toolCalls += 1
          const t = turnOf(data, at)
          const s = stepOf(t, data.step, at)
          const tool = {
            callId,
            name: str(data.name, 80),
            summary: shortArgsAny(data.arguments),
            startedAt: at,
            endedAt: null,
            _isError: false,
            _children: [],
            _partial: false
          }
          s.tools.push(tool)
          callById.set(callId, tool)
          break
        }
        case 'tool/result': {
          const msg = rec(data.message) || {}
          if (at >= todayStart && msg.isError === true) today.toolErrors += 1
          const cid = str(msg.source?.callId || msg.toolCallId || data.callId, 120)
          const tool = cid ? callById.get(cid) : null
          if (tool) {
            // First result wins for timing: a later duplicate/rewrite result
            // must not stretch a tool past the step that already finished.
            if (tool.endedAt === null) tool.endedAt = at
            if (msg.isError === true) tool._isError = true
            break
          }
          // No matching tool/call in the read window. A result may only become
          // a partial tool inside the CURRENT (newest) turn; one that names an
          // already-seen older turn is a stale/compaction flush and must never
          // create a ghost turn/step or reopen a finished turn.
          const hasNo = typeof data.turn === 'number' && Number.isFinite(data.turn)
          let t: any = hasNo ? turnByNo.get(data.turn) : currentTurn
          if (hasNo && !t) {
            let maxNo = -Infinity
            let maxTurn = null
            for (const x of turns) {
              if (typeof x.turn === 'number' && x.turn > maxNo) {
                maxNo = x.turn
                maxTurn = x
              }
            }
            if (maxTurn && data.turn < maxNo) break
            if (maxTurn && maxTurn._ended && maxTurn !== currentTurn) break
          }
          if (!t && turns.length > 0) {
            const last = turns[turns.length - 1]
            if (last && last._ended && last !== currentTurn && !hasNo) break
          }
          if (t && t !== currentTurn && t._ended) break
          const tt = t || turnOf(data, at)
          const ss = stepOf(tt, data.step, at)
          if (ss.tools.length < STEP_MAX_TOOLS) {
            const late = {
              callId: cid,
              name: '',
              summary: '',
              startedAt: null,
              endedAt: at,
              _isError: msg.isError === true,
              _children: [],
              _partial: true
            }
            ss.tools.push(late)
            if (cid) callById.set(cid, late)
          }
          break
        }
        case 'approval/asked': {
          const id = String(data.id ?? data.approvalId ?? data.requestId ?? 'evt-' + num(e.seq))
          const w = { id, start: at, end: null }
          approvalWaits.push(w)
          approvalById.set(id, w)
          break
        }
        case 'approval/decided': {
          const id = String(data.id ?? data.approvalId ?? data.requestId ?? '')
          const w = approvalById.get(id)
          if (w) {
            w.end = at
            approvalById.delete(id)
          }
          break
        }
        case 'tool/ptc-dispatch-start': {
          const root = str(data.rootCallId, 120)
          const subId = str(data.subCallId || data.callId, 120)
          if (!root || !subId) break
          const parent = callById.get(root)
          if (!parent) break
          const sub = {
            callId: subId,
            name: str(data.name, 80),
            summary: shortArgsAny(data.arguments),
            startedAt: at,
            endedAt: null,
            _isError: false
          }
          if (parent._children.length < TOOL_MAX_CHILDREN) parent._children.push(sub)
          subCallById.set(subId, sub)
          break
        }
        case 'tool/ptc-dispatch': {
          const subId = str(data.subCallId || data.callId, 120)
          let sub = subId ? subCallById.get(subId) : null
          if (!sub && subId) {
            const parent = callById.get(str(data.rootCallId, 120))
            if (parent && parent._children.length < TOOL_MAX_CHILDREN) {
              sub = {
                callId: subId,
                name: str(data.name, 80),
                summary: shortArgsAny(data.arguments),
                startedAt: null,
                endedAt: at,
                _isError: false
              }
              parent._children.push(sub)
              subCallById.set(subId, sub)
            }
          }
          if (sub) {
            sub.endedAt = at
            sub._isError = data.isError === true
          }
          break
        }
        case 'user/message': {
          const pv = userPreviewFromEvent(e)
          if (pv) {
            if (currentTurn && !currentTurn._ended) {
              if (!currentTurn.userPreview) {
                currentTurn.userPreview = pv
                currentTurn.userAt = at
              }
            } else {
              pendingUser = { text: pv, at }
            }
          }
          break
        }
        case 'request/header': {
          const cfg = rec(rec(data.header)?.config) || rec(data.config)
          if (cfg) {
            updateModel(cfg.provider, cfg.model, {
              reasoningEffort: typeof cfg.reasoningEffort === 'string' ? cfg.reasoningEffort : null
            })
          }
          break
        }
        case 'model/selection': {
          updateModel(data.provider, data.model, {
            reasoningEffort: typeof data.reasoningEffort === 'string' ? data.reasoningEffort : null
          })
          break
        }
        case 'request/context': {
          const cw = numOrNull(data.contextWindow)
          if (typeof data.model === 'string' && data.model) {
            updateModel(data.provider, data.model, { contextWindow: cw })
          } else if (model && cw !== null) {
            model.contextWindow = cw
          }
          break
        }
        default:
          break
      }
    } catch {
      // One malformed event must not lose the rest of the process view.
    }
  }

  // An open turn can exist in the turn-boundary projection while its opening
  // events fall before the bounded read window. Represent it as a partial turn.
  if (boundary && boundary.openTurnStartSeq !== null && boundary.openTurnStartSeq !== undefined) {
    let t = currentTurn
    const last = turns[turns.length - 1]
    if ((!t || t._ended) && (!last || last._ended)) {
      t = turnOf({ turn: -1 }, last ? last._lastAt : now)
      t._synthetic = true
    }
    if (t && boundary.lastStepBoundary && boundary.lastStepBoundary.kind === 'start' && !t._currentStep) {
      const s = stepOf(t, -1, t._lastAt || now)
      s._synthetic = true
      t._currentStep = s
    }
  }

  const approvalIntervals = []
  for (const w of approvalWaits) {
    const a = numOrNull(w.start)
    if (a === null) continue
    const b = w.end === null ? now : w.end
    if (typeof b === 'number' && b > a) approvalIntervals.push([a, b])
  }

  function serializeTool(tool: any, t: any, step: any) {
    const startedAt = numOrNull(tool.startedAt)
    const rawEndedAt = numOrNull(tool.endedAt)
    const stepEndedAt = numOrNull(step?.endedAt)
    // A tool belongs to its step: a late duplicate/rewrite result must never
    // report a duration longer than the step that contains it.
    const endedAt = rawEndedAt !== null && stepEndedAt !== null && rawEndedAt > stepEndedAt ? stepEndedAt : rawEndedAt
    const isError = tool._isError === true
    const children = []
    for (const raw of arr(tool._children).slice(0, TOOL_MAX_CHILDREN)) {
      const ch = rec(raw)
      if (!ch) continue
      const cs = numOrNull(ch.startedAt)
      const ce = numOrNull(ch.endedAt)
      children.push({
        callId: ch.callId || null,
        name: str(ch.name, 80),
        summary: str(ch.summary, 140),
        startedAt: cs,
        endedAt: ce,
        durationMs: cs !== null && ce !== null ? Math.max(0, ce - cs) : null,
        isError: ch._isError === true
      })
    }
    return {
      callId: tool.callId || null,
      name: str(tool.name, 80),
      summary: str(tool.summary, 140),
      startedAt,
      endedAt,
      durationMs: startedAt !== null && endedAt !== null ? Math.max(0, endedAt - startedAt) : null,
      isError,
      state: isError ? 'error' : endedAt !== null ? 'done' : t.state === 'running' ? 'running' : 'open',
      children,
      partial: tool._partial === true
    }
  }

  const serializedTurns = []
  for (let ti = 0; ti < turns.length; ti++) {
    const t = turns[ti]
    if (t.startedAt === null || t.startedAt === undefined) t.startedAt = t._firstAt ?? null
    const isLast = ti === turns.length - 1
    t.state = t.endedAt !== null ? 'done' : isLast ? 'running' : 'open'
    const turnEnded = t.state === 'done'
    const nextStart = !isLast && turns[ti + 1] ? numOrNull(turns[ti + 1].startedAt) : null
    const turnEffEnd = t.endedAt !== null ? t.endedAt : isLast ? now : nextStart !== null ? nextStart : t._lastAt
    const turnStart = t.startedAt
    const serializedSteps = []
    const turnIntervals: { model: any[]; tool: any[]; wait: any[] } = { model: [], tool: [], wait: [] }
    let allModel = 0
    let allTool = 0
    let allWait = 0
    for (const s of t.steps) {
      let startedAt = numOrNull(s.startedAt)
      const partial = s._startObserved !== true
      if (startedAt === null && !s._synthetic && numOrNull(s._firstAt) !== null) startedAt = s._firstAt
      const endedAt = numOrNull(s.endedAt)
      const effEnd = endedAt !== null ? endedAt : turnEffEnd
      const canMeasure = startedAt !== null && effEnd !== null
      const stepStart = startedAt !== null ? startedAt : effEnd !== null ? effEnd : now
      const span = canMeasure ? Math.max(0, effEnd - stepStart) : 0
      const tools = s.tools.map((tool: any) => serializeTool(tool, t, s))
      const rawTool = []
      let firstToolAt = null
      for (const tool of s.tools) {
        if (tool.startedAt === null || tool.startedAt === undefined) continue
        if (firstToolAt === null || tool.startedAt < firstToolAt) firstToolAt = tool.startedAt
        const te = tool.endedAt !== null && tool.endedAt !== undefined ? tool.endedAt : effEnd
        if (te !== null) rawTool.push([Math.max(tool.startedAt, stepStart), Math.min(te, effEnd)])
      }
      let modelEnd
      if (s.tools.length > 0) {
        modelEnd = firstToolAt !== null ? Math.min(firstToolAt, effEnd) : effEnd
      } else {
        modelEnd = s._streamEndAt !== null ? s._streamEndAt : s._assistantAt !== null ? s._assistantAt : effEnd
        if (modelEnd !== null && modelEnd > effEnd) modelEnd = effEnd
      }
      if (modelEnd === null || modelEnd < stepStart) modelEnd = stepStart
      const waitRaw = canMeasure ? clipIntervals(mergeIntervals(approvalIntervals), stepStart, effEnd) : []
      const toolRaw = canMeasure ? clipIntervals(mergeIntervals(rawTool), stepStart, effEnd) : []
      // Approvals can in principle be requested before the model stream ends
      // (e.g. a tool-call step waiting on policy). Never let the broad
      // step-start → first-tool model band swallow a waiting interval.
      const modelBase = canMeasure && modelEnd > stepStart ? [[stepStart, modelEnd]] : []
      const waitFinal = waitRaw
      const modelIv = subtractIntervals(modelBase, waitFinal)
      const toolFinal = subtractIntervals(subtractIntervals(toolRaw, modelIv), waitFinal)
      const modelMs = sumIntervals(modelIv)
      const waitingMs = sumIntervals(waitFinal)
      const toolMs = sumIntervals(toolFinal)
      const otherMs = Math.max(0, span - modelMs - waitingMs - toolMs)
      for (const iv of modelIv) turnIntervals.model.push([iv[0], iv[1]])
      for (const iv of toolFinal) turnIntervals.tool.push([iv[0], iv[1]])
      for (const iv of waitFinal) turnIntervals.wait.push([iv[0], iv[1]])
      allModel += modelMs
      allTool += toolMs
      allWait += waitingMs
      serializedSteps.push({
        step: s.step,
        startedAt,
        endedAt,
        durationMs: endedAt !== null && startedAt !== null ? Math.max(0, endedAt - startedAt) : null,
        state: endedAt !== null ? 'done' : turnEnded ? 'open' : 'running',
        usage: copyUsage(s.usage),
        tools,
        modelMs,
        toolMs,
        waitingMs,
        otherMs,
        ttftMs: s._ttftMs ?? null,
        streamStartAt: s._streamStartAt ?? null,
        streamEndAt: s._streamEndAt ?? null,
        assistantPreview: s._assistantPreview || '',
        finishReason: s._finishReason ?? null,
        partial
      })
    }
    const totalMs = canMeasureTurn(turnStart, turnEffEnd) ? Math.max(0, turnEffEnd - turnStart) : 0
    const otherMs = Math.max(0, totalMs - allModel - allTool - allWait)
    let toolCalls = 0
    let toolErrors = 0
    let nestedToolCalls = 0
    let nestedToolErrors = 0
    const usage = zeroUsage()
    for (const st of serializedSteps) {
      addUsage(usage, st.usage)
      toolCalls += st.tools.length
      for (const tool of st.tools) {
        if (tool.isError) toolErrors += 1
        nestedToolCalls += tool.children.length
        for (const ch of tool.children) if (ch.isError) nestedToolErrors += 1
      }
    }
    serializedTurns.push({
      turn: t.turn,
      startedAt: turnStart,
      endedAt: t.endedAt,
      durationMs: t.endedAt !== null && turnStart !== null ? Math.max(0, t.endedAt - turnStart) : null,
      state: t.state,
      reason: t.reason,
      userPreview: t.userPreview || '',
      userAt: t.userAt ?? null,
      usage,
      modelMs: allModel,
      toolMs: allTool,
      waitingMs: allWait,
      otherMs,
      totalMs,
      stepsCount: serializedSteps.length,
      toolCalls,
      toolErrors,
      nestedToolCalls,
      nestedToolErrors,
      partial: t._startObserved !== true,
      steps: serializedSteps,
      _intervals: {
        model: clipIntervals(mergeIntervals(turnIntervals.model), turnStart ?? 0, turnEffEnd ?? 0),
        tool: clipIntervals(mergeIntervals(turnIntervals.tool), turnStart ?? 0, turnEffEnd ?? 0),
        wait: clipIntervals(mergeIntervals(turnIntervals.wait), turnStart ?? 0, turnEffEnd ?? 0)
      }
    })
  }

  function canMeasureTurn(start: any, end: any) {
    return typeof start === 'number' && typeof end === 'number' && Number.isFinite(start) && Number.isFinite(end)
  }

  let allTurns = serializedTurns
  // Retain only the most recent PROCESS_MAX_TURNS turns and PROCESS_MAX_STEPS steps.
  const keptReversed = []
  let budget = PROCESS_MAX_STEPS
  let keptSteps = 0
  for (let i = allTurns.length - 1; i >= 0 && keptReversed.length < PROCESS_MAX_TURNS; i--) {
    if (budget <= 0) break
    const tr = allTurns[i]
    let steps = tr.steps
    let cut = false
    if (steps.length > budget) {
      steps = steps.slice(steps.length - budget)
      cut = true
    }
    // Recompute every per-turn roll-up from the steps actually kept, so that
    // turn totals, step totals and processSummary always agree after trimming.
    let mMs = 0,
      tMs = 0,
      wMs = 0,
      usage = zeroUsage()
    let toolCalls = 0,
      toolErrors = 0,
      nestedToolCalls = 0,
      nestedToolErrors = 0
    let firstAt = null,
      lastAt = null
    for (const st of steps) {
      mMs += st.modelMs
      tMs += st.toolMs
      wMs += st.waitingMs
      addUsage(usage, st.usage)
      toolCalls += st.tools.length
      for (const tool of st.tools) {
        if (tool.isError) toolErrors += 1
        nestedToolCalls += tool.children.length
        for (const ch of tool.children) if (ch.isError) nestedToolErrors += 1
      }
      if (st.startedAt !== null && (firstAt === null || st.startedAt < firstAt)) firstAt = st.startedAt
      const stEnd = st.endedAt !== null ? st.endedAt : st.startedAt !== null ? now : null
      if (stEnd !== null && (lastAt === null || stEnd > lastAt)) lastAt = stEnd
    }
    // When the oldest retained turn is cut mid-way, re-anchor its wall-clock
    // span to the first kept step so durationMs / totalMs / part sums agree.
    let startedAt = tr.startedAt
    let endedAt = tr.endedAt
    let totalMs = tr.totalMs
    if (cut && firstAt !== null && lastAt !== null) {
      startedAt = firstAt
      const lastKeptStep = steps[steps.length - 1]
      endedAt = lastKeptStep && lastKeptStep.endedAt !== null ? lastKeptStep.endedAt : null
      totalMs = Math.max(0, lastAt - firstAt)
    }
    const keptTurn = {
      ...tr,
      steps,
      startedAt,
      endedAt,
      durationMs: endedAt !== null && startedAt !== null ? Math.max(0, endedAt - startedAt) : null,
      partial: tr.partial === true || cut === true,
      usage,
      modelMs: mMs,
      toolMs: tMs,
      waitingMs: wMs,
      otherMs: Math.max(0, totalMs - mMs - tMs - wMs),
      stepsCount: steps.length,
      toolCalls,
      toolErrors,
      nestedToolCalls,
      nestedToolErrors,
      totalMs
    }
    keptTurn._intervals = {
      model: firstAt !== null && lastAt !== null ? clipIntervals(tr._intervals.model, firstAt, lastAt) : [],
      tool: firstAt !== null && lastAt !== null ? clipIntervals(tr._intervals.tool, firstAt, lastAt) : [],
      wait: firstAt !== null && lastAt !== null ? clipIntervals(tr._intervals.wait, firstAt, lastAt) : []
    }
    budget -= steps.length
    keptSteps += steps.length
    keptReversed.push(keptTurn)
    if (cut) break
  }
  const keptTurns = keptReversed.reverse()
  const totalSteps = allTurns.reduce((acc, t) => acc + t.steps.length, 0)
  const seqFrom = numOrNull(opts.windowStartSeq)
  const windowStartSeq = seqFrom !== null ? seqFrom : firstSeq !== null ? firstSeq : 0
  const windowEndSeq = lastSeq !== null ? lastSeq : (numOrNull(opts.windowEndSeq) ?? 0)
  const process = {
    turns: keptTurns.map((t) => ({
      turn: t.turn,
      startedAt: t.startedAt,
      endedAt: t.endedAt,
      durationMs: t.durationMs,
      state: t.state,
      reason: t.reason,
      userPreview: t.userPreview,
      userAt: t.userAt,
      usage: t.usage,
      modelMs: t.modelMs,
      toolMs: t.toolMs,
      waitingMs: t.waitingMs,
      otherMs: t.otherMs,
      totalMs: t.totalMs,
      stepsCount: t.steps.length,
      toolCalls: t.toolCalls,
      toolErrors: t.toolErrors,
      nestedToolCalls: t.nestedToolCalls,
      nestedToolErrors: t.nestedToolErrors,
      partial: t.partial,
      steps: t.steps
    })),
    stepCount: keptSteps,
    truncated: allTurns.length !== keptTurns.length || totalSteps !== keptSteps || windowStartSeq > 0,
    windowStartSeq,
    windowEndSeq,
    maxTurns: PROCESS_MAX_TURNS,
    maxSteps: PROCESS_MAX_STEPS
  }

  const processSummary: {
    turns: number
    steps: number
    toolCalls: number
    toolErrors: number
    nestedToolCalls: number
    nestedToolErrors: number
    modelMs: number
    toolMs: number
    waitingMs: number
    otherMs: number
    totalMs: number
    currentTurnMs: number | null
  } = {
    turns: keptTurns.length,
    steps: keptSteps,
    toolCalls: 0,
    toolErrors: 0,
    nestedToolCalls: 0,
    nestedToolErrors: 0,
    modelMs: 0,
    toolMs: 0,
    waitingMs: 0,
    otherMs: 0,
    totalMs: 0,
    currentTurnMs: null
  }
  for (const t of keptTurns) {
    processSummary.toolCalls += t.toolCalls
    processSummary.toolErrors += t.toolErrors
    processSummary.nestedToolCalls += t.nestedToolCalls
    processSummary.nestedToolErrors += t.nestedToolErrors
    processSummary.modelMs += t.modelMs
    processSummary.toolMs += t.toolMs
    processSummary.waitingMs += t.waitingMs
  }
  for (const t of keptTurns) processSummary.totalMs += t.totalMs
  processSummary.otherMs = keptTurns.reduce((n, t) => n + t.otherMs, 0)
  if (processSummary.otherMs <= 0 && processSummary.totalMs > 0) {
    processSummary.otherMs = Math.max(0, processSummary.totalMs - processSummary.modelMs - processSummary.toolMs - processSummary.waitingMs)
  }
  const lastKept = keptTurns[keptTurns.length - 1]
  if (lastKept && lastKept.state === 'running' && lastKept.startedAt !== null) {
    processSummary.currentTurnMs = Math.max(0, now - lastKept.startedAt)
  }

  // 30-minute, 1-minute-bucketed activity (newest bucket last).
  const activity = emptyActivity(now)
  const buckets = activity.buckets
  const startAt = activity.startAt
  const bucketIndex = (at: any) => {
    if (typeof at !== 'number' || !Number.isFinite(at)) return -1
    const idx = Math.floor((at - startAt) / ACTIVITY_BUCKET_MS)
    return idx >= 0 && idx < buckets.length ? idx : -1
  }
  const callAgg = buckets.map(() => new Map())
  const activitySpans: { model: number[][]; tool: number[][]; wait: number[][] } = { model: [], tool: [], wait: [] }
  try {
    for (const raw of events) {
      const e = rec(raw)
      if (!e) continue
      const at = num(e.time)
      const bi = bucketIndex(at)
      if (bi < 0) continue
      const data = rec(e.data) || {}
      if (isReplacementEvent(e)) continue
      if (e.type === 'step/start') buckets[bi].steps += 1
      else if (e.type === 'tool/call') buckets[bi].tools += 1
      else if (e.type === 'tool/result') {
        const msg = rec(data.message)
        if (msg && msg.isError === true) buckets[bi].toolErrors += 1
      } else if (e.type === 'assistant/message') {
        const u = usageFromAssistant(data)
        addUsage(buckets[bi].usage, u)
        buckets[bi].tokens += u.total
      }
    }
    for (const tr of allTurns) {
      for (const st of tr.steps) {
        for (const tool of st.tools) {
          if (tool.startedAt === null) continue
          const bi = bucketIndex(tool.startedAt)
          if (bi < 0) continue
          const m = callAgg[bi]
          const name = tool.name || 'tool'
          const cur = m.get(name) || { name, count: 0, ms: 0 }
          cur.count += 1
          cur.ms += num(tool.durationMs)
          m.set(name, cur)
        }
      }
    }
    const addSpan = (field: 'modelMs' | 'toolMs' | 'waitingMs', s: any, e: any) => {
      if (typeof s !== 'number' || typeof e !== 'number' || e <= s) return
      let i = Math.max(0, Math.floor((s - startAt) / ACTIVITY_BUCKET_MS))
      const lastIdx = Math.min(buckets.length - 1, Math.floor((e - 1 - startAt) / ACTIVITY_BUCKET_MS))
      for (; i <= lastIdx; i++) {
        const bs = startAt + i * ACTIVITY_BUCKET_MS
        const be = bs + ACTIVITY_BUCKET_MS
        const a = Math.max(s, bs)
        const b = Math.min(e, be)
        if (b > a) buckets[i][field] += b - a
      }
    }
    // Union the intervals across turns before bucketing: only the retained
    // (trimmed) turns contribute, and overlapping turns cannot double-count
    // a wall-clock minute.
    const modelSpans = []
    const toolSpans = []
    const waitSpans = []
    for (const tr of keptTurns) {
      const iv = tr._intervals || {}
      for (const span of arr(iv.model)) modelSpans.push(span)
      for (const span of arr(iv.tool)) toolSpans.push(span)
      for (const span of arr(iv.wait)) waitSpans.push(span)
    }
    activitySpans.model = mergeIntervals(modelSpans)
    activitySpans.tool = mergeIntervals(toolSpans)
    activitySpans.wait = mergeIntervals(waitSpans)
    for (const span of activitySpans.model) addSpan('modelMs', span[0], span[1])
    for (const span of activitySpans.tool) addSpan('toolMs', span[0], span[1])
    for (const span of activitySpans.wait) addSpan('waitingMs', span[0], span[1])
  } catch {
    // Activity is best-effort; keep the (possibly partial) bucket array.
  }
  for (let i = 0; i < buckets.length; i++) {
    const b = buckets[i]
    b.errors = b.toolErrors
    b.model = b.modelMs
    b.tool = b.toolMs
    const calls = [...callAgg[i].values()].sort((x, y) => y.count - x.count || y.ms - x.ms)
    b.calls = calls.slice(0, 6).map((c) => ({ name: c.name, count: c.count, ms: Math.round(c.ms) }))
  }
  Object.assign(activity, activityTotals(buckets))

  if (!model) model = modelFromValues(values)
  if (model && model.contextWindow === null) {
    const cw = numOrNull(values.contextWindow) ?? numOrNull(rec(values.contextPressure)?.contextWindow)
    if (cw !== null) model.contextWindow = cw
  }

  return {
    process,
    processSummary,
    activity,
    activitySpans,
    model,
    tokensToday,
    today
  }
}

/** One message preview from a `user/message` or `assistant/message` payload. */
function previewFromEvent(event: any) {
  const data = rec(event?.data)
  if (!data) return ''
  if (event.type === 'user/message') return textOfContent(data.content)
  if (event.type === 'assistant/message') return textOfContent(rec(data.message)?.content)
  return ''
}

/** Specific title for a pending user question. */
function questionTitle(questions: any) {
  const first = rec(questions[0]) || {}
  return str(first.header || first.question, 180)
}

/**
 * Read a bounded tail of a live Session's committed log. `readEvents` is the
 * current asynchronous API; the synchronous snapshot is kept as a fallback
 * for older 0.3.0 builds only.
 */
function sessionSeqInRange(event: any, from: any, to: any) {
  const seq = rec(event)?.seq
  if (typeof seq !== 'number' || !Number.isFinite(seq)) return true
  return seq >= from && seq < to
}

/** Read a half-open [from, to) seq range; older mocks that ignore `to` are filtered. */
async function readSessionRange(session: any, from: any, to: any) {
  if (!session || !(to > from)) return []
  try {
    if (typeof session.readEvents === 'function') {
      return arr(await session.readEvents(from, to)).filter((e) => sessionSeqInRange(e, from, to))
    }
    if (typeof session.snapshotEvents === 'function') {
      return arr(session.snapshotEvents(from, to)).filter((e) => sessionSeqInRange(e, from, to))
    }
  } catch {}
  return []
}

async function readSessionEvents(session: any) {
  if (!session) return []
  const total = typeof session.seq === 'number' ? session.seq : 0
  if (!(total > 0)) return []
  const from = Math.max(0, total - READ_WINDOW)
  // Half-open [from, total): exactly READ_WINDOW events, not READ_WINDOW + 1.
  return readSessionRange(session, from, total)
}

function localDayStart(now: any) {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

function todayFromEvents(events: any, todayStart: any) {
  const out = emptyToday()
  for (const raw of arr(events)) {
    const e = rec(raw)
    if (!e || isReplacementEvent(e)) continue
    if (!(num(e.time) >= todayStart)) continue
    if (e.type === 'assistant/message') addUsage(out.usage, usageFromAssistant(rec(e.data) || {}))
    else if (e.type === 'turn/start') out.turns += 1
    else if (e.type === 'step/start') out.steps += 1
    else if (e.type === 'tool/call') out.toolCalls += 1
    else if (e.type === 'tool/result' && rec(rec(e.data)?.message)?.isError === true) out.toolErrors += 1
  }
  return out
}

/** Read one event by seq (used to locate the local-day boundary). */
async function readEventAtSeq(session: any, seq: any) {
  try {
    let chunk = []
    if (typeof session.readEvents === 'function') chunk = arr(await session.readEvents(seq, seq + 1))
    else if (typeof session.snapshotEvents === 'function') chunk = arr(session.snapshotEvents(seq, seq + 1))
    for (const raw of chunk) {
      const e = rec(raw)
      if (e && e.seq === seq) return e
    }
    const first = rec(chunk[0])
    return first && first.seq === seq ? first : null
  } catch {
    return null
  }
}

/**
 * Token usage from today's events that fall before the bounded read window.
 * The read window is for process detail only; "today" is a day-scoped total
 * and must not silently truncate at READ_WINDOW. A binary search over the
 * (near-monotonic) event timestamps finds the day boundary, then only the
 * missing prefix is read.
 */
async function readTodayBeforeWindow(session: any, windowFromSeq: any, todayStart: any) {
  if (!session || !(windowFromSeq > 0)) return emptyToday()
  let lo = 0
  let hi = windowFromSeq
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    const e = await readEventAtSeq(session, mid)
    if (!e) {
      lo = mid + 1
      continue
    }
    if (num(e.time) >= todayStart) hi = mid
    else lo = mid + 1
  }
  if (lo >= windowFromSeq) return emptyToday()
  // Step back over any small timestamp regressions: real logs can contain a few
  // ms of out-of-order times, so keep walking while events are still "today".
  let from = lo
  for (let back = 0; back < 64 && from > 0; back++) {
    const prev = await readEventAtSeq(session, from - 1)
    if (!prev || !(num(prev.time) >= todayStart)) break
    from -= 1
  }
  return todayFromEvents(await readSessionRange(session, from, windowFromSeq), todayStart)
}

/**
 * Collect the notable recent events for the activity timeline.
 * `process` is optional; when present, timeline rows are enriched with
 * durationMs / step / turn / usage without changing the old row shape.
 */
function collectTimeline(session: any, events: any, title: any, process?: any) {
  const out = []
  const stepInfo = new Map()
  const toolInfo = new Map()
  const turnOfSeq = []
  let curTurn = null
  const jobTimes = new Map()
  for (let i = 0; i < events.length; i++) {
    const e = rec(events[i])
    if (!e) {
      turnOfSeq.push(curTurn)
      continue
    }
    if (e.type === 'turn/start') curTurn = num(e.data?.turn) || curTurn
    else if (e.type === 'turn/end') curTurn = null
    turnOfSeq.push(curTurn)
    if (isReplacementEvent(e)) continue
    if (e.type === 'job/registered' && e.data?.jobId) jobTimes.set(String(e.data.jobId), num(e.time))
  }
  for (const tr of arr(process?.turns)) {
    for (const st of arr(tr?.steps)) {
      const key = String(tr.turn) + ':' + String(st.step)
      stepInfo.set(key, st)
      for (const tool of arr(st.tools)) {
        if (tool.callId) toolInfo.set(String(tool.callId), { tool, turn: tr.turn, step: st.step })
      }
    }
  }
  for (let i = events.length - 1; i >= 0 && out.length < 10; i--) {
    const e = rec(events[i])
    if (!e) continue
    if (isReplacementEvent(e)) continue
    const data = rec(e.data) || {}
    const at = num(e.time)
    const turnNo = turnOfSeq[i]
    const base = { sessionId: session.id, at, seq: num(e.seq), turn: turnNo ?? null }
    const stepKey = turnNo !== null && data.step !== undefined ? String(turnNo) + ':' + String(data.step) : null
    const st = stepKey ? stepInfo.get(stepKey) : null
    const stepNo = data.step !== undefined ? num(data.step) : st ? st.step : null
    switch (e.type) {
      case 'user/message': {
        const text = previewFromEvent(e)
        if (text) out.push({ ...base, kind: 'user', title: title || str(text, 80), text })
        break
      }
      case 'assistant/message': {
        const text = previewFromEvent(e)
        const extra = st ? { durationMs: st.modelMs, step: stepNo, ttftMs: st.ttftMs ?? null, usage: st.usage } : { step: stepNo }
        if (text) out.push({ ...base, ...extra, kind: 'assistant', title, text })
        break
      }
      case 'tool/call': {
        const cid = str(data.callId, 120)
        const found = cid ? toolInfo.get(cid) : null
        const extra = found ? { step: found.step, durationMs: found.tool.durationMs, isError: found.tool.isError === true, state: found.tool.state } : { step: stepNo }
        out.push({ ...base, ...extra, kind: 'tool-call', title: str(data.name, 80), text: shortArgs(data.arguments) })
        break
      }
      case 'tool/result': {
        const msg = rec(data.message)
        if (msg?.isError) {
          const cid = str(msg.source?.callId || msg.toolCallId, 120)
          const found = cid ? toolInfo.get(cid) : null
          const extra = found ? { step: found.step, durationMs: found.tool.durationMs, isError: true, state: 'error' } : { step: stepNo, isError: true, state: 'error' }
          out.push({ ...base, ...extra, kind: 'tool-error', title, text: textOfContent(msg.content) })
        }
        break
      }
      case 'approval/asked':
        out.push({ ...base, kind: 'approval', title: str(data.toolName, 80), text: str(data.reason, 160) })
        break
      case 'job/registered': {
        const label = str(data.label, 140)
        if (label) out.push({ ...base, kind: 'job', title: label, text: str(data.kind, 40) || 'job' })
        break
      }
      case 'job/settled': {
        const label = str(data.label, 140)
        if (label) {
          const started = data.jobId ? jobTimes.get(String(data.jobId)) : undefined
          const durationMs =
            typeof started === 'number' && data.finishedAt ? Math.max(0, num(data.finishedAt) - started) : typeof started === 'number' ? Math.max(0, at - started) : null
          out.push({ ...base, kind: 'job-end', title: label, text: str(data.status || data.cause || '', 40), durationMs })
        }
        break
      }
      default:
        break
    }
  }
  return out
}

/** Fold current-turn facts for stages and pending interactions from committed events. */
function analyzeSession(session: any, docs: any, events: any, boundary: any, agent: any) {
  const values = rec(docs) || {}
  // Inbox lives on the live Agent, not on the Session.
  const inbox = rec(agent?.inbox) || rec(session?.inbox)
  const nextTurn = arr(inbox?.nextTurn)
  const nextStep = arr(inbox?.nextStep)
  const queued = [...nextStep, ...nextTurn].map((m) => str(textOfContent(rec(m)?.content), 160)).filter(Boolean)
  const pendingApprovals = []
  const pendingQuestions: any[] = []
  let openTurn = null
  let openTurnSince = null
  let openStep = null
  let openStepSince = null
  let lastToolCall = null
  let lastUser = null
  let lastAssistant = null
  let lastEventAt = 0
  let lastToolResult = null
  const asked = new Map()
  const openCalls = new Map()
  for (const raw of events) {
    const e = rec(raw)
    if (!e) continue
    const data = rec(e.data) || {}
    const at = num(e.time)
    if (at > lastEventAt) lastEventAt = at
    // Compaction rewrite rows carry old turn/step numbers and rewrite-time
    // timestamps: they are not current activity (and their checkpoint text is
    // not a user prompt). Only append-origin events describe the live state.
    if (isReplacementEvent(e)) continue
    switch (e.type) {
      case 'turn/start':
        openTurn = num(data.turn)
        openTurnSince = at || null
        openStep = null
        openStepSince = null
        lastToolCall = null
        lastToolResult = null
        break
      case 'turn/end':
        openTurn = null
        openTurnSince = null
        openStep = null
        openStepSince = null
        lastToolCall = null
        break
      case 'step/start':
        openStep = num(data.step)
        openStepSince = at || null
        lastToolCall = null
        lastToolResult = null
        break
      case 'step/end':
        openStep = null
        openStepSince = null
        lastToolCall = null
        break
      case 'user/message': {
        const text = previewFromEvent(e)
        if (text) lastUser = { text, at }
        break
      }
      case 'assistant/message': {
        const text = previewFromEvent(e)
        if (text) lastAssistant = { text, at }
        break
      }
      case 'tool/call':
        lastToolCall = { callId: str(data.callId, 120), name: str(data.name, 80), detail: shortArgs(data.arguments), at }
        lastToolResult = null
        openCalls.set(str(data.callId, 120), { name: str(data.name, 80), arguments: data.arguments, at })
        break
      case 'tool/result': {
        const msg = rec(data.message)
        lastToolResult = {
          callId: str(msg?.source?.callId, 120),
          isError: msg?.isError === true,
          text: textOfContent(msg?.content),
          at
        }
        if (lastToolResult.callId) openCalls.delete(lastToolResult.callId)
        break
      }
      case 'approval/asked':
        asked.set(String(data.id ?? ''), {
          id: String(data.id ?? ''),
          toolName: str(data.toolName, 80),
          reason: str(data.reason, 160),
          at
        })
        break
      case 'approval/decided':
        asked.delete(String(data.id ?? ''))
        break
      default:
        break
    }
  }
  // A blocking legacy `ask_user_question` call has no projection row: it is
  // pending while its tool call has no result yet.
  for (const [callId, call] of openCalls) {
    if (!/ask[_-]?user[_-]?question|user[_-]?question/i.test(call.name)) continue
    if (pendingQuestions.some((q) => q.callId && q.callId === callId)) continue
    let parsed = null
    try {
      parsed = JSON.parse(call.arguments)
    } catch {}
    const list = arr(parsed?.questions).map((q) => {
      const qq = rec(q) || {}
      return {
        question: str(qq.question, 180),
        header: str(qq.header, 80),
        options: arr(qq.options)
          .map((o) => str(typeof o === 'string' ? o : rec(o)?.label, 80))
          .filter(Boolean)
          .slice(0, 6)
      }
    })
    pendingQuestions.push({
      callId,
      state: 'open',
      blocking: true,
      questions: list,
      title: questionTitle(list) || call.name
    })
  }
  if (boundary && boundary.openTurnStartSeq !== null && boundary.openTurnStartSeq !== undefined) {
    // The turn boundary projection sees the whole log, unlike the bounded
    // event window: the opening events may lie before the slice we read.
    if (openTurn === null) {
      openTurn = -1
      openTurnSince = null
    }
    if (boundary.lastStepBoundary && boundary.lastStepBoundary.kind === 'start' && openStep === null) {
      openStep = -1
      openStepSince = null
    }
  }
  // An approval request without a paired decision is still unanswered. A
  // decided request is always removed above, so stale entries here are live.
  for (const approval of asked.values()) pendingApprovals.push(approval)
  // Projection-derived timed questions can remain answerable after a turn ends.
  const userQuestions = rec(values.userQuestions)
  if (userQuestions) {
    for (const q of arr(userQuestions.active)) {
      const item = rec(q)
      if (!item) continue
      const questions = arr(item.questions).map((question) => {
        const qq = rec(question) || {}
        return {
          question: str(qq.question, 180),
          header: str(qq.header, 80),
          options: arr(qq.options)
            .map((o) => str(rec(o)?.label, 80))
            .filter(Boolean)
            .slice(0, 6)
        }
      })
      pendingQuestions.push({
        callId: str(item.callId, 120),
        state: item.state === 'continued' ? 'continued' : 'open',
        blocking: item.state !== 'continued',
        questions,
        title: questionTitle(questions)
      })
    }
  }
  const pressure = rec(values.contextPressure) || {}
  const usage = rec(values.tokenUsage) || {}
  const tokens: Usage = {
    input: num(usage.uncachedInputTokens),
    output: num(usage.outputTokens),
    cacheRead: num(usage.cacheReadTokens),
    cacheWrite: num(usage.cacheWriteTokens),
    total: 0
  }
  tokens.total = tokens.input + tokens.output + tokens.cacheRead + tokens.cacheWrite
  return {
    eventsCount: events.length,
    openTurn,
    openTurnSince,
    openStep,
    openStepSince,
    lastToolCall,
    lastToolResult,
    lastUser,
    lastAssistant,
    pendingApprovals,
    pendingQuestions,
    pressureTokens: typeof pressure.pressureTokens === 'number' ? pressure.pressureTokens : null,
    contextWindow: typeof pressure.contextWindow === 'number' ? pressure.contextWindow : null,
    tokens,
    queued,
    lastEventAt: lastEventAt || null
  }
}

function stageFor(agent: any, analysis: any, liveJobs: any) {
  const pendingTotal = analysis.pendingApprovals.length + analysis.pendingQuestions.filter((q: any) => q.blocking !== false).length
  if (pendingTotal > 0) {
    return {
      code: 'waiting',
      waiting: analysis.pendingApprovals[0]?.toolName || analysis.pendingQuestions[0]?.title || '',
      detail: analysis.pendingApprovals[0]?.reason || ''
    }
  }
  if (agent && agent.status === 'running') {
    if (analysis.lastToolCall && !analysis.lastToolResult) {
      return { code: 'tool', tool: analysis.lastToolCall.name, detail: analysis.lastToolCall.detail }
    }
    if (analysis.openStep !== null) return { code: 'model' }
    return { code: 'thinking' }
  }
  if (liveJobs.length > 0) return { code: 'background' }
  if (analysis.queued.length > 0) return { code: 'queued' }
  return { code: 'idle' }
}

/** Sum the 30-minute buckets into the totals the KPI cards read. */
function activityTotals(buckets: any) {
  let totalSteps = 0
  let totalTools = 0
  let totalErrors = 0
  let totalTokens = 0
  for (const b of arr(buckets)) {
    totalSteps += num(b.steps)
    totalTools += num(b.tools)
    totalErrors += num(b.toolErrors !== undefined ? b.toolErrors : b.errors)
    totalTokens += num(b.tokens)
  }
  return { totalSteps, totalTools, totalErrors, totalTokens }
}

/** Build one serializable snapshot from DSH's own live registries. */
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

function summarizeProgress(events: any) {
  const out = []
  for (let i = events.length - 1; i >= 0 && out.length < 6; i--) {
    const e = rec(events[i])
    if (!e) continue
    if (isReplacementEvent(e)) continue
    const data = rec(e.data) || {}
    const at = num(e.time)
    if (e.type === 'user/message') {
      const text = previewFromEvent(e)
      if (text) out.push({ kind: 'user', text, at })
    } else if (e.type === 'assistant/message') {
      const text = previewFromEvent(e)
      if (text) out.push({ kind: 'assistant', text, at })
    } else if (e.type === 'tool/call') {
      out.push({ kind: 'tool-call', text: str(data.name, 80), detail: shortArgs(data.arguments), at })
    } else if (e.type === 'tool/result') {
      const msg = rec(data.message)
      const text = textOfContent(msg?.content)
      if (msg?.isError) out.push({ kind: 'tool-error', text, at })
    } else if (e.type === 'approval/asked') {
      out.push({ kind: 'approval', text: str(data.toolName, 80), detail: str(data.reason, 160), at })
    } else if (e.type === 'session/title') {
      out.push({ kind: 'title', text: str(data.title, 120), at })
    } else if (e.type === 'job/registered') {
      out.push({ kind: 'job', text: str(data.label, 120) || str(data.jobId, 60), detail: str(data.kind, 40), at })
    } else if (e.type === 'job/settled') {
      out.push({ kind: 'job-end', text: str(data.label, 120) || str(data.jobId, 60), detail: str(data.status, 40), at })
    }
  }
  return out.reverse()
}

/** Install the read-only route as an effect of the calling plugin. */
export function apply(ctx: any) {
  const connection = ctx.get('connection')
  if (!connection || typeof connection.fetch?.register !== 'function') return
  // Resolve the six core services once per snapshot (cheap get, no caching
  // across reads: a reloaded service is picked up next poll). Optional domains
  // (schedule, pluginInventory, mcpManager, skills, llm) stay ctx.get inside
  // collectOverview because a deployment may not mount them at all.
  const coreServices = () => ({
    agents: ctx.get('agents'),
    sessions: ctx.get('sessions'),
    sessionQuery: ctx.get('sessionQuery'),
    sessionProjections: ctx.get('sessionProjections'),
    jobs: ctx.get('jobs'),
    workspaceRegistry: ctx.get('workspaceRegistry')
  })
  ctx.effect(
    () =>
      connection.fetch.register({
        path: ROUTE,
        methods: ['GET'],
        requestBody: 'buffered',
        fetch: async () => {
          try {
            const snapshot = await collectOverview(ctx, Date.now(), coreServices())
            return Response.json(snapshot, { headers: { 'cache-control': 'no-store' } })
          } catch (error) {
            return Response.json({ ok: false, error: error instanceof Error ? error.message : String(error) }, { status: 500, headers: { 'cache-control': 'no-store' } })
          }
        }
      }),
    'dsh-panorama: read-only snapshot route'
  )
}

export default { name, inject, apply, collectOverview }
