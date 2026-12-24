// Process-view finalization: serialize turns/steps/tools, trim to the configured
// window, roll up the summary, and build the 30-minute activity buckets.
import { addUsage, arr, clipIntervals, copyUsage, mergeIntervals, modelFromValues, numOrNull, rec, str, subtractIntervals, sumIntervals, zeroUsage, type Usage } from './util.js'
import { buildActivity } from './activity.js'
import type { ProcessApprovalWait, ProcessStepBuilder, ProcessToolBuilder, ProcessTurnBuilder } from './process.js'
import type { SnapshotActivity, SnapshotProcessSummary, SnapshotSessionModel, SnapshotStep, SnapshotToday, SnapshotTool, SnapshotTurn } from './types.js'

/** A serialized turn plus the interval bands used for fleet unioning. */
type FinalizedTurn = SnapshotTurn & { _intervals: { model: [number, number][]; tool: [number, number][]; wait: [number, number][] } }

type Intervals = [number, number][]

/** The builder state collectProcessData hands to finalizeProcess. */
export interface FinalizeState {
  turns: ProcessTurnBuilder[]
  approvalWaits: ProcessApprovalWait[]
  now: number
  firstSeq: number | null
  lastSeq: number | null
  maxTurns: number
  maxSteps: number
  maxToolChildren: number
  values: unknown
  events: unknown
  tokensToday: Usage
  today: SnapshotToday
  model: SnapshotSessionModel | null
  windowStartSeq?: unknown
  windowEndSeq?: unknown
}

export interface FinalizeResult {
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
  activitySpans: { model: number[][]; tool: number[][]; wait: number[][] }
  model: SnapshotSessionModel | null
  tokensToday: Usage
  today: SnapshotToday
}

/** Serialize one tool call (and its nested PTC children) into the wire shape. */
function serializeTool(tool: ProcessToolBuilder, t: ProcessTurnBuilder, step: ProcessStepBuilder, maxToolChildren: number): SnapshotTool {
  const startedAt = numOrNull(tool.startedAt)
  const rawEndedAt = numOrNull(tool.endedAt)
  const stepEndedAt = numOrNull(step?.endedAt)
  // A tool belongs to its step: a late duplicate/rewrite result must never
  // report a duration longer than the step that contains it.
  const endedAt = rawEndedAt !== null && stepEndedAt !== null && rawEndedAt > stepEndedAt ? stepEndedAt : rawEndedAt
  const isError = tool._isError === true
  const children = []
  for (const raw of arr(tool._children).slice(0, maxToolChildren)) {
    const ch = rec(raw)
    if (!ch) continue
    const cs = numOrNull(ch.startedAt)
    const ce = numOrNull(ch.endedAt)
    children.push({
      callId: str(ch.callId, 120) || null,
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

function canMeasureTurn(start: unknown, end: unknown): boolean {
  return typeof start === 'number' && typeof end === 'number' && Number.isFinite(start) && Number.isFinite(end)
}

/** Merge raw [start, end] bands, dropping degenerate or non-numeric pairs. */
function rawToolIntervals(tools: ProcessToolBuilder[], stepStart: number, effEnd: number): Intervals {
  const out: Intervals = []
  for (const tool of tools) {
    if (tool.startedAt === null || tool.startedAt === undefined) continue
    const te = tool.endedAt !== null && tool.endedAt !== undefined ? tool.endedAt : effEnd
    if (te !== null) out.push([Math.max(tool.startedAt, stepStart), Math.min(te, effEnd)])
  }
  return out
}

/** Serialize one step: its model/tool/wait bands and mutual-exclusion timings. */
function serializeStep(
  s: ProcessStepBuilder,
  t: ProcessTurnBuilder,
  turnEffEnd: number,
  turnEnded: boolean,
  now: number,
  approvalIntervals: Intervals,
  maxToolChildren: number
): { step: SnapshotStep; intervals: { model: Intervals; tool: Intervals; wait: Intervals } } {
  let startedAt = numOrNull(s.startedAt)
  const partial = s._startObserved !== true
  if (startedAt === null && !s._synthetic && numOrNull(s._firstAt) !== null) startedAt = s._firstAt
  const endedAt = numOrNull(s.endedAt)
  const effEnd = endedAt !== null ? endedAt : turnEffEnd
  const canMeasure = startedAt !== null && effEnd !== null
  const stepStart = startedAt !== null ? startedAt : effEnd !== null ? effEnd : now
  const span = canMeasure ? Math.max(0, effEnd - stepStart) : 0
  const tools = s.tools.map((tool) => serializeTool(tool, t, s, maxToolChildren))
  let firstToolAt: number | null = null
  for (const tool of s.tools) {
    if (tool.startedAt === null || tool.startedAt === undefined) continue
    if (firstToolAt === null || tool.startedAt < firstToolAt) firstToolAt = tool.startedAt
  }
  const rawTool = rawToolIntervals(s.tools, stepStart, effEnd)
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
  const step: SnapshotStep = {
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
  }
  return { step, intervals: { model: modelIv, tool: toolFinal, wait: waitFinal } }
}

/** Serialize one turn: steps, mutually-exclusive time sums, counts and bands. */
function serializeTurn(t: ProcessTurnBuilder, ti: number, turns: ProcessTurnBuilder[], now: number, approvalIntervals: Intervals, maxToolChildren: number): FinalizedTurn {
  if (t.startedAt === null || t.startedAt === undefined) t.startedAt = t._firstAt ?? null
  const isLast = ti === turns.length - 1
  t.state = t.endedAt !== null ? 'done' : isLast ? 'running' : 'open'
  const turnEnded = t.state === 'done'
  const nextStart = !isLast && turns[ti + 1] ? numOrNull(turns[ti + 1].startedAt) : null
  const turnEffEnd = t.endedAt !== null ? t.endedAt : isLast ? now : nextStart !== null ? nextStart : t._lastAt
  const turnStart = t.startedAt
  const serializedSteps: SnapshotStep[] = []
  const turnIntervals: { model: Intervals; tool: Intervals; wait: Intervals } = { model: [], tool: [], wait: [] }
  let allModel = 0
  let allTool = 0
  let allWait = 0
  for (const s of t.steps) {
    const out = serializeStep(s, t, turnEffEnd, turnEnded, now, approvalIntervals, maxToolChildren)
    for (const iv of out.intervals.model) turnIntervals.model.push([iv[0], iv[1]])
    for (const iv of out.intervals.tool) turnIntervals.tool.push([iv[0], iv[1]])
    for (const iv of out.intervals.wait) turnIntervals.wait.push([iv[0], iv[1]])
    allModel += out.step.modelMs
    allTool += out.step.toolMs
    allWait += out.step.waitingMs
    serializedSteps.push(out.step)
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
  return {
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
  }
}

/**
 * Retain only the most recent maxTurns turns and maxSteps steps. Recompute
 * every per-turn roll-up from the steps actually kept, so turn totals, step
 * totals and processSummary always agree after trimming.
 */
function trimTurns(allTurns: FinalizedTurn[], maxTurns: number, maxSteps: number, now: number): { keptTurns: FinalizedTurn[]; keptSteps: number } {
  const keptReversed: FinalizedTurn[] = []
  let budget = maxSteps
  let keptSteps = 0
  for (let i = allTurns.length - 1; i >= 0 && keptReversed.length < maxTurns; i--) {
    if (budget <= 0) break
    const tr = allTurns[i]
    let steps = tr.steps
    let cut = false
    if (steps.length > budget) {
      steps = steps.slice(steps.length - budget)
      cut = true
    }
    let mMs = 0,
      tMs = 0,
      wMs = 0,
      usage = zeroUsage()
    let toolCalls = 0,
      toolErrors = 0,
      nestedToolCalls = 0,
      nestedToolErrors = 0
    let firstAt: number | null = null,
      lastAt: number | null = null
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
    const keptTurn: FinalizedTurn = {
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
  return { keptTurns: keptReversed.reverse(), keptSteps }
}

/** Build the wire process block from the retained turns. */
function buildProcess(
  allTurns: FinalizedTurn[],
  keptTurns: FinalizedTurn[],
  keptSteps: number,
  maxTurns: number,
  maxSteps: number,
  firstSeq: number | null,
  lastSeq: number | null,
  windowStartSeqOpt: unknown,
  windowEndSeqOpt: unknown
): FinalizeResult['process'] {
  const totalSteps = allTurns.reduce((acc, t) => acc + t.steps.length, 0)
  const seqFrom = numOrNull(windowStartSeqOpt)
  const windowStartSeq = seqFrom !== null ? seqFrom : firstSeq !== null ? firstSeq : 0
  const windowEndSeq = lastSeq !== null ? lastSeq : (numOrNull(windowEndSeqOpt) ?? 0)
  return {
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
    maxTurns,
    maxSteps
  }
}

/** Roll up the retained turns into SnapshotProcessSummary. */
function summarizeKeptTurns(keptTurns: FinalizedTurn[], now: number): SnapshotProcessSummary {
  const processSummary: SnapshotProcessSummary = {
    turns: keptTurns.length,
    steps: keptTurns.reduce((n, t) => n + t.steps.length, 0),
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
  return processSummary
}

/** Fill in the model from projection values and the context-window fallback. */
function resolveModel(model: SnapshotSessionModel | null, values: unknown): SnapshotSessionModel | null {
  if (!model) model = modelFromValues(values)
  if (model && model.contextWindow === null) {
    const v = rec(values)
    const cw = numOrNull(v?.contextWindow) ?? numOrNull(rec(v?.contextPressure)?.contextWindow)
    if (cw !== null) model.contextWindow = cw
  }
  return model
}

/** Builder state -> serialized process view. Pure: never mutates registries. */
export function finalizeProcess(state: FinalizeState): FinalizeResult {
  const { turns, approvalWaits, now, firstSeq, lastSeq, maxTurns, maxSteps, maxToolChildren, values, events, tokensToday, today } = state
  const approvalIntervals: Intervals = []
  for (const w of approvalWaits) {
    const a = numOrNull(w.start)
    if (a === null) continue
    const b = w.end === null ? now : w.end
    if (typeof b === 'number' && b > a) approvalIntervals.push([a, b])
  }

  const allTurns = turns.map((t, ti) => serializeTurn(t, ti, turns, now, approvalIntervals, maxToolChildren))
  const { keptTurns, keptSteps } = trimTurns(allTurns, maxTurns, maxSteps, now)
  const process = buildProcess(allTurns, keptTurns, keptSteps, maxTurns, maxSteps, firstSeq, lastSeq, state.windowStartSeq, state.windowEndSeq)
  const processSummary = summarizeKeptTurns(keptTurns, now)

  // 30-minute, 1-minute-bucketed activity (newest bucket last).
  const { activity, activitySpans } = buildActivity(now, events, keptTurns)
  const model = resolveModel(state.model, values)

  return { process, processSummary, activity, activitySpans, model, tokensToday, today }
}
