import { PREVIEW_MAX, PROCESS_MAX_STEPS, PROCESS_MAX_TURNS, STEP_MAX_TOOLS, TOOL_MAX_CHILDREN } from './constants.js'
import { emptyActivity } from './activity.js'
import { finalizeProcess } from './process-finalize.js'
import {
  type Usage,
  addUsage,
  arr,
  isReplacementEvent,
  normalizeReason,
  num,
  numOrNull,
  rec,
  shortArgsAny,
  str,
  streamTiming,
  usageFromAssistant,
  userPreviewFromEvent,
  zeroUsage
} from './util.js'
import type { SnapshotActivity, SnapshotBoundaries, SnapshotGoal, SnapshotProcessSummary, SnapshotSessionModel, SnapshotToday, SnapshotTodo, SnapshotTurn } from './types.js'

/** A tool call while the event tail is being folded (internal, before serialization). */
export interface ProcessToolBuilder {
  callId: string
  name: string
  summary: string
  startedAt: number | null
  endedAt: number | null
  _isError: boolean
  _children: ProcessToolChildBuilder[]
  _partial: boolean
}

export interface ProcessToolChildBuilder {
  callId: string
  name: string
  summary: string
  startedAt: number | null
  endedAt: number | null
  _isError: boolean
}

export interface ProcessStepBuilder {
  step: number
  startedAt: number | null
  endedAt: number | null
  tools: ProcessToolBuilder[]
  usage: Usage
  _startObserved: boolean
  _firstAt: number
  _lastAt: number
  _assistantAt: number | null
  _assistantPreview: string
  _finishReason: string | null
  _ttftMs: number | null
  _streamStartAt: number | null
  _streamEndAt: number | null
  _hasAssistant: boolean
  _synthetic: boolean
}

export interface ProcessTurnBuilder {
  turn: number
  startedAt: number | null
  endedAt: number | null
  reason: ReturnType<typeof normalizeReason>
  userPreview: string
  userAt: number | null
  steps: ProcessStepBuilder[]
  _startObserved: boolean
  _firstAt: number
  _lastAt: number
  _ended: boolean
  _currentStep: ProcessStepBuilder | null
  _implicitEnd: boolean
  _synthetic?: boolean
  state?: 'done' | 'running' | 'open'
}

export interface ProcessApprovalWait {
  id: string
  start: number
  end: number | null
}

/** Options accepted by collectProcessData (callers may pass a partial bag). */
export interface ProcessOptions {
  now?: number
  boundary?: unknown
  values?: unknown
  windowStartSeq?: unknown
  windowEndSeq?: unknown
  usageBeforeWindow?: unknown
  todayBeforeWindow?: unknown
  limits?: {
    maxTurns?: unknown
    maxSteps?: unknown
    maxToolsPerStep?: unknown
    maxToolChildren?: unknown
    previewMax?: unknown
  }
}

export interface ProcessData {
  process: {
    turns: SnapshotTurn[]
    stepCount: number
    truncated: boolean
    windowStartSeq: number
    windowEndSeq: number
    maxTurns: number
    maxSteps: number
  }
  processSummary: SnapshotProcessSummary
  activity: SnapshotActivity
  activitySpans?: { model: number[][]; tool: number[][]; wait: number[][] }
  model: SnapshotSessionModel | null
  tokensToday: Usage
  today: SnapshotToday
}

export type { SnapshotActivity, SnapshotBoundaries, SnapshotGoal, SnapshotTodo }

// modelFromValues lives in the pure util module now; re-exported so existing
// importers of process.ts keep the same public surface.
export { modelFromValues } from './util.js'

export function emptyToday(): SnapshotToday {
  return { turns: 0, steps: 0, toolCalls: 0, toolErrors: 0, usage: zeroUsage() }
}

export function addTodayCounts(target: SnapshotToday, src: unknown): SnapshotToday {
  if (!target || !src) return target
  const s = rec(src)
  if (!s) return target
  target.turns += num(s.turns)
  target.steps += num(s.steps)
  target.toolCalls += num(s.toolCalls)
  target.toolErrors += num(s.toolErrors)
  addUsage(target.usage, rec(s.usage))
  return target
}

export function emptyProcessData(now: number): ProcessData {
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

/** Mutable fold accumulator for one session's event tail. */
interface ProcessFold {
  turns: ProcessTurnBuilder[]
  turnByNo: Map<number, ProcessTurnBuilder>
  callById: Map<string, ProcessToolBuilder>
  subCallById: Map<string, ProcessToolChildBuilder>
  approvalWaits: ProcessApprovalWait[]
  approvalById: Map<string, ProcessApprovalWait>
  currentTurn: ProcessTurnBuilder | null
  pendingUser: { text: string; at: number } | null
  model: SnapshotSessionModel | null
  tokensToday: Usage
  today: SnapshotToday
  todayStart: number
  firstSeq: number | null
  lastSeq: number | null
  maxToolsPerStep: number
  maxToolChildren: number
  previewMax: number
}

/** Resolved limits and starting counters for collectProcessData. */
interface ProcessLimits {
  maxTurns: number
  maxSteps: number
  maxToolsPerStep: number
  maxToolChildren: number
  previewMax: number
  now: number
}

function resolveProcessLimits(opts: Record<string, unknown>): ProcessLimits {
  const limits = rec(opts.limits) || {}
  return {
    maxTurns: numOrNull(limits.maxTurns) ?? PROCESS_MAX_TURNS,
    maxSteps: numOrNull(limits.maxSteps) ?? PROCESS_MAX_STEPS,
    maxToolsPerStep: numOrNull(limits.maxToolsPerStep) ?? STEP_MAX_TOOLS,
    maxToolChildren: numOrNull(limits.maxToolChildren) ?? TOOL_MAX_CHILDREN,
    previewMax: numOrNull(limits.previewMax) ?? PREVIEW_MAX,
    now: num(opts.now) || Date.now()
  }
}

function localDayStartOf(now: number): number {
  try {
    const d = new Date(now)
    d.setHours(0, 0, 0, 0)
    return d.getTime()
  } catch {
    return 0
  }
}

function createFold(opts: Record<string, unknown>, limits: ProcessLimits): ProcessFold {
  const tokensToday = zeroUsage()
  addUsage(tokensToday, rec(opts.usageBeforeWindow))
  const today = emptyToday()
  addTodayCounts(today, rec(opts.todayBeforeWindow))
  return {
    turns: [],
    turnByNo: new Map<number, ProcessTurnBuilder>(),
    callById: new Map<string, ProcessToolBuilder>(),
    subCallById: new Map<string, ProcessToolChildBuilder>(),
    approvalWaits: [],
    approvalById: new Map<string, ProcessApprovalWait>(),
    currentTurn: null,
    pendingUser: null,
    model: null,
    tokensToday,
    today,
    todayStart: localDayStartOf(limits.now),
    firstSeq: null,
    lastSeq: null,
    maxToolsPerStep: limits.maxToolsPerStep,
    maxToolChildren: limits.maxToolChildren,
    previewMax: limits.previewMax
  }
}

function updateModel(fold: ProcessFold, provider: unknown, name: unknown, extras?: { reasoningEffort?: unknown; contextWindow?: unknown }) {
  if (typeof name !== 'string' || !name.trim()) return
  const prov = typeof provider === 'string' && provider.trim() ? provider.trim() : null
  const nm = name.trim()
  const prev = fold.model
  const changed = !prev || prev.model !== nm || prev.provider !== prov
  const ex = rec(extras) || {}
  fold.model = {
    provider: prov,
    model: nm,
    id: (prov ? prov + '/' : '') + nm,
    reasoningEffort: typeof ex.reasoningEffort === 'string' && ex.reasoningEffort ? ex.reasoningEffort : changed || !prev ? null : prev.reasoningEffort,
    contextWindow: typeof ex.contextWindow === 'number' && Number.isFinite(ex.contextWindow) ? ex.contextWindow : changed || !prev ? null : prev.contextWindow
  }
}

function turnOf(fold: ProcessFold, data: Record<string, unknown>, at: number): ProcessTurnBuilder {
  const hasNo = typeof data?.turn === 'number' && Number.isFinite(data.turn)
  let t: ProcessTurnBuilder | undefined | null = hasNo ? fold.turnByNo.get(data.turn as number) : fold.currentTurn
  if (!t) {
    const no = hasNo ? (data.turn as number) : fold.turns.length ? num(fold.turns[fold.turns.length - 1].turn) + 1 : 1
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
    fold.turns.push(t)
    fold.turnByNo.set(no, t)
    if (fold.pendingUser) {
      t.userPreview = fold.pendingUser.text
      t.userAt = fold.pendingUser.at
      fold.pendingUser = null
    }
    if (!fold.currentTurn || fold.currentTurn._ended) fold.currentTurn = t
  }
  if (at > t._lastAt) t._lastAt = at
  return t
}

function stepOf(fold: ProcessFold, t: ProcessTurnBuilder, stepNo: unknown, at: number): ProcessStepBuilder {
  const hasNo = typeof stepNo === 'number' && Number.isFinite(stepNo)
  let s: ProcessStepBuilder | null = null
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

function foldReplacement(fold: ProcessFold, e: Record<string, unknown>, data: Record<string, unknown>, at: number) {
  // A replace row is a compaction rewrite of an old message, not a new
  // timeline event. Its seq/time are the rewrite time, so folding it into
  // turn/step/tool state fabricates turns that never ran then. Only an
  // already-observed tool call may be annotated; its append-origin result
  // remains the timing source. Never create a turn, step or tool here.
  if (e.type === 'tool/result') {
    const msg = rec(data.message) || {}
    const cid = str(rec(msg.source)?.callId || msg.toolCallId || data.callId, 120)
    const tool = cid ? fold.callById.get(cid) : null
    if (tool) {
      if (tool.endedAt === null) tool.endedAt = at
      if (msg.isError === true) tool._isError = true
    }
  }
}

function foldTurnStart(fold: ProcessFold, data: Record<string, unknown>, at: number) {
  if (at >= fold.todayStart) fold.today.turns += 1
  const tn = typeof data.turn === 'number' && Number.isFinite(data.turn) ? data.turn : fold.turns.length ? num(fold.turns[fold.turns.length - 1].turn) + 1 : 1
  let t = fold.turnByNo.get(tn)
  if (!t) t = turnOf(fold, { turn: tn }, at)
  if (fold.currentTurn && fold.currentTurn !== t && !fold.currentTurn._ended) {
    fold.currentTurn.endedAt = at
    fold.currentTurn._ended = true
    fold.currentTurn._implicitEnd = true
  }
  t.startedAt = at
  t._startObserved = true
  t._ended = false
  t.endedAt = null
  fold.currentTurn = t
}

function foldTurnEnd(fold: ProcessFold, data: Record<string, unknown>, at: number) {
  const t = turnOf(fold, data, at)
  t.endedAt = at
  t._ended = true
  t.reason = normalizeReason(data.reason)
  if (fold.currentTurn === t) fold.currentTurn = null
}

function foldStepStart(fold: ProcessFold, data: Record<string, unknown>, at: number) {
  if (at >= fold.todayStart) fold.today.steps += 1
  const t = turnOf(fold, data, at)
  const s = stepOf(fold, t, data.step, at)
  if (!s._startObserved) {
    s.startedAt = at
    s._startObserved = true
  }
  t._currentStep = s
}

function foldStepEnd(fold: ProcessFold, data: Record<string, unknown>, at: number) {
  const t = turnOf(fold, data, at)
  const s = stepOf(fold, t, data.step, at)
  s.endedAt = at
  if (t._currentStep === s) t._currentStep = null
}

function foldAssistantMessage(fold: ProcessFold, data: Record<string, unknown>, at: number) {
  const t = turnOf(fold, data, at)
  const s = stepOf(fold, t, data.step, at)
  const u = usageFromAssistant(data)
  addUsage(s.usage, u)
  if (at >= fold.todayStart) addUsage(fold.tokensToday, u)
  if (at >= fold.todayStart) addUsage(fold.today.usage, u)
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
  if (text && !s._assistantPreview) s._assistantPreview = str(text, fold.previewMax)
  const stream = arr(data.stream)
  for (let i = stream.length - 1; i >= 0; i--) {
    const ch = rec(rec(stream[i])?.chunk)
    if (ch && ch.type === 'finish') {
      s._finishReason = str(rec(ch.reason)?.kind, 40) || null
      break
    }
  }
  const src = rec(msg?.source)
  if (src && typeof src.model === 'string') updateModel(fold, src.provider, src.model)
}

function foldToolCall(fold: ProcessFold, e: Record<string, unknown>, data: Record<string, unknown>, at: number) {
  let callId = str(data.callId, 120)
  if (!callId) callId = 'evt-' + num(e.seq)
  // A replayed call with the same id is the same call, not a new tool.
  if (fold.callById.has(callId)) return
  if (at >= fold.todayStart) fold.today.toolCalls += 1
  const t = turnOf(fold, data, at)
  const s = stepOf(fold, t, data.step, at)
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
  fold.callById.set(callId, tool)
}

function foldToolResult(fold: ProcessFold, data: Record<string, unknown>, at: number) {
  const msg = rec(data.message) || {}
  if (at >= fold.todayStart && msg.isError === true) fold.today.toolErrors += 1
  const cid = str(rec(msg.source)?.callId || msg.toolCallId || data.callId, 120)
  const tool = cid ? fold.callById.get(cid) : null
  if (tool) {
    // First result wins for timing: a later duplicate/rewrite result
    // must not stretch a tool past the step that already finished.
    if (tool.endedAt === null) tool.endedAt = at
    if (msg.isError === true) tool._isError = true
    return
  }
  // No matching tool/call in the read window. A result may only become
  // a partial tool inside the CURRENT (newest) turn; one that names an
  // already-seen older turn is a stale/compaction flush and must never
  // create a ghost turn/step or reopen a finished turn.
  const hasNo = typeof data.turn === 'number' && Number.isFinite(data.turn)
  let t: ProcessTurnBuilder | null | undefined = hasNo ? fold.turnByNo.get(data.turn as number) : fold.currentTurn
  if (hasNo && !t) {
    let maxNo = -Infinity
    let maxTurn = null
    for (const x of fold.turns) {
      if (typeof x.turn === 'number' && x.turn > maxNo) {
        maxNo = x.turn
        maxTurn = x
      }
    }
    if (maxTurn && typeof data.turn === 'number' && data.turn < maxNo) return
    if (maxTurn && maxTurn._ended && maxTurn !== fold.currentTurn) return
  }
  if (!t && fold.turns.length > 0) {
    const last = fold.turns[fold.turns.length - 1]
    if (last && last._ended && last !== fold.currentTurn && !hasNo) return
  }
  if (t && t !== fold.currentTurn && t._ended) return
  const tt = t || turnOf(fold, data, at)
  const ss = stepOf(fold, tt, data.step, at)
  if (ss.tools.length < fold.maxToolsPerStep) {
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
    if (cid) fold.callById.set(cid, late)
  }
}

function foldApprovalAsked(fold: ProcessFold, e: Record<string, unknown>, data: Record<string, unknown>, at: number) {
  const id = String(data.id ?? data.approvalId ?? data.requestId ?? 'evt-' + num(e.seq))
  const w: ProcessApprovalWait = { id, start: at, end: null }
  fold.approvalWaits.push(w)
  fold.approvalById.set(id, w)
}

function foldApprovalDecided(fold: ProcessFold, data: Record<string, unknown>, at: number) {
  const id = String(data.id ?? data.approvalId ?? data.requestId ?? '')
  const w = fold.approvalById.get(id)
  if (w) {
    w.end = at
    fold.approvalById.delete(id)
  }
}

function foldPtcDispatchStart(fold: ProcessFold, data: Record<string, unknown>, at: number) {
  const root = str(data.rootCallId, 120)
  const subId = str(data.subCallId || data.callId, 120)
  if (!root || !subId) return
  const parent = fold.callById.get(root)
  if (!parent) return
  const sub = {
    callId: subId,
    name: str(data.name, 80),
    summary: shortArgsAny(data.arguments),
    startedAt: at,
    endedAt: null,
    _isError: false
  }
  if (parent._children.length < fold.maxToolChildren) parent._children.push(sub)
  fold.subCallById.set(subId, sub)
}

function foldPtcDispatch(fold: ProcessFold, data: Record<string, unknown>, at: number) {
  const subId = str(data.subCallId || data.callId, 120)
  let sub = subId ? fold.subCallById.get(subId) : null
  if (!sub && subId) {
    const parent = fold.callById.get(str(data.rootCallId, 120))
    if (parent && parent._children.length < fold.maxToolChildren) {
      sub = {
        callId: subId,
        name: str(data.name, 80),
        summary: shortArgsAny(data.arguments),
        startedAt: null,
        endedAt: at,
        _isError: false
      }
      parent._children.push(sub)
      fold.subCallById.set(subId, sub)
    }
  }
  if (sub) {
    sub.endedAt = at
    sub._isError = data.isError === true
  }
}

function foldUserMessage(fold: ProcessFold, e: Record<string, unknown>, at: number) {
  const pv = userPreviewFromEvent(e, fold.previewMax)
  if (pv) {
    if (fold.currentTurn && !fold.currentTurn._ended) {
      if (!fold.currentTurn.userPreview) {
        fold.currentTurn.userPreview = pv
        fold.currentTurn.userAt = at
      }
    } else {
      fold.pendingUser = { text: pv, at }
    }
  }
}

function foldRequestHeader(fold: ProcessFold, data: Record<string, unknown>) {
  const cfg = rec(rec(data.header)?.config) || rec(data.config)
  if (cfg) {
    updateModel(fold, cfg.provider, cfg.model, {
      reasoningEffort: typeof cfg.reasoningEffort === 'string' ? cfg.reasoningEffort : null
    })
  }
}

function foldModelSelection(fold: ProcessFold, data: Record<string, unknown>) {
  updateModel(fold, data.provider, data.model, {
    reasoningEffort: typeof data.reasoningEffort === 'string' ? data.reasoningEffort : null
  })
}

function foldRequestContext(fold: ProcessFold, data: Record<string, unknown>) {
  const cw = numOrNull(data.contextWindow)
  if (typeof data.model === 'string' && data.model) {
    updateModel(fold, data.provider, data.model, { contextWindow: cw })
  } else if (cw !== null) {
    // updateModel() writes through the accumulator; read the live model here.
    const currentModel = fold.model
    if (currentModel) currentModel.contextWindow = cw
  }
}

/** Fold one event into the accumulator; unparseable events are skipped by the caller. */
function foldEvent(fold: ProcessFold, e: Record<string, unknown>) {
  const at = num(e.time)
  const data = rec(e.data) || {}
  // Every timed event in the DSH log carries a positive epoch-ms time.
  // Untimed/malformed entries cannot be placed on the timeline; skip them
  // rather than measuring from epoch 0.
  if (!(at > 0)) return
  if (typeof e.seq === 'number' && Number.isFinite(e.seq)) {
    if (fold.firstSeq === null || e.seq < fold.firstSeq) fold.firstSeq = e.seq
    if (fold.lastSeq === null || e.seq > fold.lastSeq) fold.lastSeq = e.seq
  }
  if (isReplacementEvent(e)) {
    foldReplacement(fold, e, data, at)
    return
  }
  switch (e.type) {
    case 'turn/start':
      foldTurnStart(fold, data, at)
      break
    case 'turn/end':
      foldTurnEnd(fold, data, at)
      break
    case 'step/start':
      foldStepStart(fold, data, at)
      break
    case 'step/end':
      foldStepEnd(fold, data, at)
      break
    case 'assistant/message':
      foldAssistantMessage(fold, data, at)
      break
    case 'tool/call':
      foldToolCall(fold, e, data, at)
      break
    case 'tool/result':
      foldToolResult(fold, data, at)
      break
    case 'approval/asked':
      foldApprovalAsked(fold, e, data, at)
      break
    case 'approval/decided':
      foldApprovalDecided(fold, data, at)
      break
    case 'tool/ptc-dispatch-start':
      foldPtcDispatchStart(fold, data, at)
      break
    case 'tool/ptc-dispatch':
      foldPtcDispatch(fold, data, at)
      break
    case 'user/message':
      foldUserMessage(fold, e, at)
      break
    case 'request/header':
      foldRequestHeader(fold, data)
      break
    case 'model/selection':
      foldModelSelection(fold, data)
      break
    case 'request/context':
      foldRequestContext(fold, data)
      break
    default:
      break
  }
}

/**
 * An open turn can exist in the turn-boundary projection while its opening
 * events fall before the bounded read window. Represent it as a partial turn.
 */
function applyOpenTurnBoundary(fold: ProcessFold, boundary: Record<string, unknown> | null, now: number) {
  if (!boundary || boundary.openTurnStartSeq === null || boundary.openTurnStartSeq === undefined) return
  let t = fold.currentTurn
  const last = fold.turns[fold.turns.length - 1]
  if ((!t || t._ended) && (!last || last._ended)) {
    t = turnOf(fold, { turn: -1 }, last ? last._lastAt : now)
    t._synthetic = true
  }
  const lastStepBoundary = rec(boundary.lastStepBoundary)
  if (t && lastStepBoundary && lastStepBoundary.kind === 'start' && !t._currentStep) {
    const s = stepOf(fold, t, -1, t._lastAt || now)
    s._synthetic = true
    t._currentStep = s
  }
}

/**
 * Fold the committed event tail into a per-session process view.
 * Everything here is a pure derivation: no session or registry mutation.
 * Missing/partial data degrades to null/[]/0; the caller protects the
 * whole call with try/catch and falls back to emptyProcessData(now).
 */
export function collectProcessData(events: unknown, options: ProcessOptions = {}): ProcessData {
  const opts = rec(options) || {}
  const limits = resolveProcessLimits(opts)
  const boundary = rec(opts.boundary)
  const values = rec(opts.values) || {}
  const fold = createFold(opts, limits)

  for (const raw of arr(events)) {
    const e = rec(raw)
    if (!e) continue
    try {
      foldEvent(fold, e)
    } catch {
      // One malformed event must not lose the rest of the process view.
    }
  }
  applyOpenTurnBoundary(fold, boundary, limits.now)

  return finalizeProcess({
    turns: fold.turns,
    approvalWaits: fold.approvalWaits,
    now: limits.now,
    firstSeq: fold.firstSeq,
    lastSeq: fold.lastSeq,
    maxTurns: limits.maxTurns,
    maxSteps: limits.maxSteps,
    maxToolChildren: limits.maxToolChildren,
    model: fold.model,
    values,
    events,
    tokensToday: fold.tokensToday,
    today: fold.today,
    windowStartSeq: opts.windowStartSeq,
    windowEndSeq: opts.windowEndSeq
  })
}
