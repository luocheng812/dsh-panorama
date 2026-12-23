import { ACTIVITY_BUCKETS, ACTIVITY_BUCKET_MS, ACTIVITY_WINDOW_MS, PREVIEW_MAX, PROCESS_MAX_STEPS, PROCESS_MAX_TURNS, STEP_MAX_TOOLS, TOOL_MAX_CHILDREN } from './constants.js'
import {
  addUsage,
  arr,
  clipIntervals,
  copyUsage,
  isReplacementEvent,
  mergeIntervals,
  normalizeReason,
  num,
  numOrNull,
  rec,
  shortArgsAny,
  str,
  streamTiming,
  subtractIntervals,
  sumIntervals,
  usageFromAssistant,
  userPreviewFromEvent,
  zeroUsage
} from './util.js'

export function emptyActivity(now: any): any {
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
export function modelFromValues(values: any) {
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

export function emptyToday() {
  return { turns: 0, steps: 0, toolCalls: 0, toolErrors: 0, usage: zeroUsage() }
}

export function addTodayCounts(target: any, src: any) {
  if (!target || !src) return target
  target.turns += num(src.turns)
  target.steps += num(src.steps)
  target.toolCalls += num(src.toolCalls)
  target.toolErrors += num(src.toolErrors)
  addUsage(target.usage, rec(src.usage))
  return target
}

export function emptyProcessData(now: any) {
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
export function collectProcessData(events: any, options: any) {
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

export function activityTotals(buckets: any) {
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
