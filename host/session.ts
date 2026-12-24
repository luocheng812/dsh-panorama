import { READ_WINDOW } from './constants.js'
import { type Usage, addUsage, arr, isReplacementEvent, num, rec, shortArgs, str, textOfContent, usageFromAssistant } from './util.js'
import { emptyToday } from './process.js'
import type {
  SnapshotPendingApproval,
  SnapshotPendingQuestion,
  SnapshotProgressItem,
  SnapshotStage,
  SnapshotStep,
  SnapshotTimelineItem,
  SnapshotToday,
  SnapshotTool
} from './types.js'

/** Minimal live-session surface these readers touch (DSH Session or a test double). */
export interface SessionLike {
  id?: unknown
  seq?: number
  readEvents?: (from: number, to: number) => unknown
  snapshotEvents?: (from: number, to: number) => unknown
  inbox?: unknown
  [key: string]: unknown
}

/** One committed DSH log row, read defensively (all fields optional). */
export interface SessionEvent {
  type?: string
  time?: number
  seq?: number
  data?: unknown
  sourceEventSeqs?: unknown
  surfaceOp?: unknown
  [key: string]: unknown
}

/** Turn-boundary projection shape, read defensively. */
export interface BoundaryLike {
  openTurnStartSeq?: unknown
  lastStepBoundary?: { kind?: unknown } | null
}

/** Current-turn facts folded from the bounded event window. */
export interface SessionAnalysis {
  eventsCount: number
  openTurn: number | null
  openTurnSince: number | null
  openStep: number | null
  openStepSince: number | null
  lastToolCall: { callId: string; name: string; detail: string; at: number } | null
  lastToolResult: { callId: string; isError: boolean; text: string; at: number } | null
  lastUser: { text: string; at: number } | null
  lastAssistant: { text: string; at: number } | null
  pendingApprovals: SnapshotPendingApproval[]
  pendingQuestions: SnapshotPendingQuestion[]
  pressureTokens: number | null
  contextWindow: number | null
  tokens: Usage
  queued: string[]
  lastEventAt: number | null
}

export function previewFromEvent(event: unknown) {
  const e = rec(event)
  const data = rec(e?.data)
  if (!e || !data) return ''
  if (e.type === 'user/message') return textOfContent(data.content)
  if (e.type === 'assistant/message') return textOfContent(rec(data.message)?.content)
  return ''
}

/** Specific title for a pending user question. */
export function questionTitle(questions: unknown) {
  const first = rec(arr(questions)[0]) || {}
  return str(first.header || first.question, 180)
}

/**
 * Read a bounded tail of a live Session's committed log. `readEvents` is the
 * current asynchronous API; the synchronous snapshot is kept as a fallback
 * for older 0.3.0 builds only.
 */
export function sessionSeqInRange(event: unknown, from: number, to: number) {
  const seq = rec(event)?.seq
  if (typeof seq !== 'number' || !Number.isFinite(seq)) return true
  return seq >= from && seq < to
}

/** Read a half-open [from, to) seq range; older mocks that ignore `to` are filtered. */
export async function readSessionRange(session: SessionLike | null | undefined, from: number, to: number): Promise<SessionEvent[]> {
  if (!session || !(to > from)) return []
  try {
    if (typeof session.readEvents === 'function') {
      return arr(await session.readEvents(from, to)).filter((e) => sessionSeqInRange(e, from, to)) as SessionEvent[]
    }
    if (typeof session.snapshotEvents === 'function') {
      return arr(session.snapshotEvents(from, to)).filter((e) => sessionSeqInRange(e, from, to)) as SessionEvent[]
    }
  } catch {}
  return []
}

export async function readSessionEvents(session: SessionLike | null | undefined, window: number = READ_WINDOW): Promise<SessionEvent[]> {
  if (!session) return []
  const total = typeof session.seq === 'number' ? session.seq : 0
  if (!(total > 0)) return []
  const from = Math.max(0, total - window)
  // Half-open [from, total): exactly `window` events, not `window` + 1.
  return readSessionRange(session, from, total)
}

export function localDayStart(now: number) {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export function todayFromEvents(events: unknown, todayStart: number): SnapshotToday {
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
export async function readEventAtSeq(session: SessionLike | null | undefined, seq: number): Promise<SessionEvent | null> {
  try {
    if (!session) return null
    let chunk: unknown[] = []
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
export async function readTodayBeforeWindow(session: SessionLike | null | undefined, windowFromSeq: number, todayStart: number): Promise<SnapshotToday> {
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
  // Step back over small timestamp regressions: real logs can contain a few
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
export function collectTimeline(session: { id?: string } | null | undefined, events: SessionEvent[], title: string, process?: unknown): SnapshotTimelineItem[] {
  const out: SnapshotTimelineItem[] = []
  const stepInfo = new Map<string, SnapshotStep>()
  const toolInfo = new Map<string, { tool: SnapshotTool; turn: unknown; step: number }>()
  const turnOfSeq: (number | null)[] = []
  let curTurn: number | null = null
  const jobTimes = new Map<string, number>()
  for (let i = 0; i < events.length; i++) {
    const e = rec(events[i])
    if (!e) {
      turnOfSeq.push(curTurn)
      continue
    }
    const data = rec(e.data) || {}
    if (e.type === 'turn/start') curTurn = num(data.turn) || curTurn
    else if (e.type === 'turn/end') curTurn = null
    turnOfSeq.push(curTurn)
    if (isReplacementEvent(e)) continue
    if (e.type === 'job/registered' && data.jobId) jobTimes.set(String(data.jobId), num(e.time))
  }
  for (const rawTurn of arr(rec(process)?.turns)) {
    const tr = rec(rawTurn)
    if (!tr) continue
    for (const rawStep of arr(tr.steps)) {
      const st = rec(rawStep) as unknown as SnapshotStep | null
      if (!st) continue
      const key = String(tr.turn) + ':' + String(st.step)
      stepInfo.set(key, st)
      for (const rawTool of arr(st.tools)) {
        const tool = rec(rawTool) as unknown as SnapshotTool | null
        if (tool && tool.callId) toolInfo.set(String(tool.callId), { tool, turn: tr.turn, step: st.step })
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
    const base = { sessionId: session?.id ?? '', at, seq: num(e.seq), turn: turnNo ?? null }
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
        const extra: Partial<SnapshotTimelineItem> = st ? { durationMs: st.modelMs, step: stepNo, ttftMs: st.ttftMs ?? null, usage: st.usage } : { step: stepNo }
        if (text) out.push({ ...base, ...extra, kind: 'assistant', title, text })
        break
      }
      case 'tool/call': {
        const cid = str(data.callId, 120)
        const found = cid ? toolInfo.get(cid) : null
        const extra: Partial<SnapshotTimelineItem> = found
          ? { step: found.step, durationMs: found.tool.durationMs, isError: found.tool.isError === true, state: found.tool.state }
          : { step: stepNo }
        out.push({ ...base, ...extra, kind: 'tool-call', title: str(data.name, 80), text: shortArgs(data.arguments) })
        break
      }
      case 'tool/result': {
        const msg = rec(data.message)
        if (msg?.isError) {
          const cid = str(rec(msg.source)?.callId || msg.toolCallId, 120)
          const found = cid ? toolInfo.get(cid) : null
          const extra: Partial<SnapshotTimelineItem> = found
            ? { step: found.step, durationMs: found.tool.durationMs, isError: true, state: 'error' }
            : { step: stepNo, isError: true, state: 'error' }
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
export function analyzeSession(
  session: SessionLike | null | undefined,
  docs: unknown,
  events: SessionEvent[],
  boundary: BoundaryLike | null | undefined,
  agent: Record<string, unknown> | null | undefined
): SessionAnalysis {
  const values = rec(docs) || {}
  // Inbox lives on the live Agent, not on the Session.
  const inbox = rec(agent?.inbox) || rec(session?.inbox)
  const nextTurn = arr(inbox?.nextTurn)
  const nextStep = arr(inbox?.nextStep)
  const queued: string[] = [...nextStep, ...nextTurn].map((m) => str(textOfContent(rec(m)?.content), 160)).filter(Boolean)
  const pendingApprovals: SnapshotPendingApproval[] = []
  const pendingQuestions: SnapshotPendingQuestion[] = []
  let openTurn: number | null = null
  let openTurnSince: number | null = null
  let openStep: number | null = null
  let openStepSince: number | null = null
  let lastToolCall: { callId: string; name: string; detail: string; at: number } | null = null
  let lastUser: { text: string; at: number } | null = null
  let lastAssistant: { text: string; at: number } | null = null
  let lastEventAt = 0
  let lastToolResult: { callId: string; isError: boolean; text: string; at: number } | null = null
  const asked = new Map<string, SnapshotPendingApproval>()
  const openCalls = new Map<string, { name: string; arguments: unknown; at: number }>()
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
          callId: str(rec(msg?.source)?.callId, 120),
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
      if (typeof call.arguments === 'string') parsed = JSON.parse(call.arguments)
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

export function stageFor(agent: Record<string, unknown> | null | undefined, analysis: SessionAnalysis, liveJobs: unknown[]): SnapshotStage {
  const pendingTotal = analysis.pendingApprovals.length + analysis.pendingQuestions.filter((q) => q.blocking !== false).length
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

export function summarizeProgress(events: SessionEvent[]): SnapshotProgressItem[] {
  const out: SnapshotProgressItem[] = []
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
