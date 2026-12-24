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

/** Model name from projection values, as a best-effort fallback. */
export function modelFromValues(values: unknown) {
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

/**
 * Fold the committed event tail into a per-session process view.
 * Everything here is a pure derivation: no session or registry mutation.
 * Any missing/partial data degrades to null/[]/0; the caller protects the
 * whole call with try/catch and falls back to emptyProcessData(now).
 */
export function collectProcessData(events: unknown, options: ProcessOptions = {}): ProcessData {
  const opts = rec(options) || {}
  const limits = rec(opts.limits) || {}
  const maxTurns = numOrNull(limits.maxTurns) ?? PROCESS_MAX_TURNS
  const maxSteps = numOrNull(limits.maxSteps) ?? PROCESS_MAX_STEPS
  const maxToolsPerStep = numOrNull(limits.maxToolsPerStep) ?? STEP_MAX_TOOLS
  const maxToolChildren = numOrNull(limits.maxToolChildren) ?? TOOL_MAX_CHILDREN
  const previewMax = numOrNull(limits.previewMax) ?? PREVIEW_MAX
  const now = num(opts.now) || Date.now()
  const boundary = rec(opts.boundary)
  const values = rec(opts.values) || {}
  const turns: ProcessTurnBuilder[] = []
  const turnByNo = new Map<number, ProcessTurnBuilder>()
  const callById = new Map<string, ProcessToolBuilder>()
  const subCallById = new Map<string, ProcessToolChildBuilder>()
  const approvalWaits: ProcessApprovalWait[] = []
  const approvalById = new Map<string, ProcessApprovalWait>()
  let currentTurn: ProcessTurnBuilder | null = null
  let pendingUser: { text: string; at: number } | null = null
  let model: SnapshotSessionModel | null = null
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

  function updateModel(provider: unknown, name: unknown, extras?: { reasoningEffort?: unknown; contextWindow?: unknown }) {
    if (typeof name !== 'string' || !name.trim()) return
    const prov = typeof provider === 'string' && provider.trim() ? provider.trim() : null
    const nm = name.trim()
    const prev = model
    const changed = !prev || prev.model !== nm || prev.provider !== prov
    const ex = rec(extras) || {}
    model = {
      provider: prov,
      model: nm,
      id: (prov ? prov + '/' : '') + nm,
      reasoningEffort: typeof ex.reasoningEffort === 'string' && ex.reasoningEffort ? ex.reasoningEffort : changed || !prev ? null : prev.reasoningEffort,
      contextWindow: typeof ex.contextWindow === 'number' && Number.isFinite(ex.contextWindow) ? ex.contextWindow : changed || !prev ? null : prev.contextWindow
    }
  }

  function turnOf(data: Record<string, unknown>, at: number): ProcessTurnBuilder {
    const hasNo = typeof data?.turn === 'number' && Number.isFinite(data.turn)
    let t: ProcessTurnBuilder | undefined | null = hasNo ? turnByNo.get(data.turn as number) : currentTurn
    if (!t) {
      const no = hasNo ? (data.turn as number) : turns.length ? num(turns[turns.length - 1].turn) + 1 : 1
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

  function stepOf(t: ProcessTurnBuilder, stepNo: unknown, at: number): ProcessStepBuilder {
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

  for (const raw of arr(events)) {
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
          const cid = str(rec(msg.source)?.callId || msg.toolCallId || data.callId, 120)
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
          if (text && !s._assistantPreview) s._assistantPreview = str(text, previewMax)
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
          const cid = str(rec(msg.source)?.callId || msg.toolCallId || data.callId, 120)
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
          let t: ProcessTurnBuilder | null | undefined = hasNo ? turnByNo.get(data.turn as number) : currentTurn
          if (hasNo && !t) {
            let maxNo = -Infinity
            let maxTurn = null
            for (const x of turns) {
              if (typeof x.turn === 'number' && x.turn > maxNo) {
                maxNo = x.turn
                maxTurn = x
              }
            }
            if (maxTurn && typeof data.turn === 'number' && data.turn < maxNo) break
            if (maxTurn && maxTurn._ended && maxTurn !== currentTurn) break
          }
          if (!t && turns.length > 0) {
            const last = turns[turns.length - 1]
            if (last && last._ended && last !== currentTurn && !hasNo) break
          }
          if (t && t !== currentTurn && t._ended) break
          const tt = t || turnOf(data, at)
          const ss = stepOf(tt, data.step, at)
          if (ss.tools.length < maxToolsPerStep) {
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
          const w: ProcessApprovalWait = { id, start: at, end: null }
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
          if (parent._children.length < maxToolChildren) parent._children.push(sub)
          subCallById.set(subId, sub)
          break
        }
        case 'tool/ptc-dispatch': {
          const subId = str(data.subCallId || data.callId, 120)
          let sub = subId ? subCallById.get(subId) : null
          if (!sub && subId) {
            const parent = callById.get(str(data.rootCallId, 120))
            if (parent && parent._children.length < maxToolChildren) {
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
          const pv = userPreviewFromEvent(e, previewMax)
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
          } else if (cw !== null) {
            // TS narrows `model` to null here because updateModel() assigns it
            // through a closure; the cast restores the real runtime shape.
            const currentModel = model as SnapshotSessionModel | null
            if (currentModel) currentModel.contextWindow = cw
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
    const lastStepBoundary = rec(boundary.lastStepBoundary)
    if (t && lastStepBoundary && lastStepBoundary.kind === 'start' && !t._currentStep) {
      const s = stepOf(t, -1, t._lastAt || now)
      s._synthetic = true
      t._currentStep = s
    }
  }

  return finalizeProcess({
    turns,
    approvalWaits,
    now,
    firstSeq,
    lastSeq,
    maxTurns,
    maxSteps,
    maxToolChildren,
    model,
    values,
    events,
    tokensToday,
    today,
    windowStartSeq: opts.windowStartSeq,
    windowEndSeq: opts.windowEndSeq
  })
}
