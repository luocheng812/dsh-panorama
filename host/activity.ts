// Per-session and fleet activity aggregation (30 one-minute buckets).
import { ACTIVITY_BUCKETS, ACTIVITY_BUCKET_MS, ACTIVITY_WINDOW_MS } from './constants.js'
import { addUsage, arr, isReplacementEvent, mergeIntervals, num, rec, usageFromAssistant, zeroUsage } from './util.js'

export interface ActivityBucket {
  t: number
  tools: number
  toolErrors: number
  errors: number
  steps: number
  tokens: number
  usage: ReturnType<typeof zeroUsage>
  modelMs: number
  toolMs: number
  waitingMs: number
  model: number
  tool: number
  calls: { name: string; count: number; ms: number }[]
}

export interface ActivityBase {
  windowMs: number
  bucketMs: number
  startAt: number
  endAt: number
  buckets: ActivityBucket[]
}

export interface Activity extends ActivityBase {
  totalSteps: number
  totalTools: number
  totalErrors: number
  totalTokens: number
}

export function emptyActivity(now: number): Activity {
  const bucketEnd = Math.ceil(now / ACTIVITY_BUCKET_MS) * ACTIVITY_BUCKET_MS
  const startAt = bucketEnd - ACTIVITY_WINDOW_MS
  const buckets: ActivityBucket[] = []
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
      calls: [] as ActivityBucket['calls']
    })
  }
  return { windowMs: ACTIVITY_WINDOW_MS, bucketMs: ACTIVITY_BUCKET_MS, startAt, endAt: bucketEnd, buckets, totalSteps: 0, totalTools: 0, totalErrors: 0, totalTokens: 0 }
}

/** The slice of a kept process turn that activity bucketing reads. */
export interface ActivityTurnTool {
  startedAt: number | null
  name?: string
  durationMs?: number | null
}

export interface ActivityTurnStep {
  tools: ActivityTurnTool[]
}

export interface ActivityTurnInput {
  steps: ActivityTurnStep[]
  _intervals?: { model?: unknown; tool?: unknown; wait?: unknown }
}

export function buildActivity(now: number, events: unknown, keptTurns: ActivityTurnInput[]) {
  // 30-minute, 1-minute-bucketed activity (newest bucket last).
  const activity = emptyActivity(now)
  const buckets = activity.buckets
  const startAt = activity.startAt
  const bucketIndex = (at: unknown) => {
    if (typeof at !== 'number' || !Number.isFinite(at)) return -1
    const idx = Math.floor((at - startAt) / ACTIVITY_BUCKET_MS)
    return idx >= 0 && idx < buckets.length ? idx : -1
  }
  const callAgg = buckets.map(() => new Map<string, { name: string; count: number; ms: number }>())
  const activitySpans: { model: number[][]; tool: number[][]; wait: number[][] } = { model: [], tool: [], wait: [] }
  try {
    for (const raw of arr(events)) {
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
    for (const tr of keptTurns) {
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
    const addSpan = (field: 'modelMs' | 'toolMs' | 'waitingMs', s: unknown, e: unknown) => {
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
    const modelSpans: unknown[] = []
    const toolSpans: unknown[] = []
    const waitSpans: unknown[] = []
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
  return { activity, activitySpans }
}

export function activityTotals(buckets: unknown) {
  let totalSteps = 0
  let totalTools = 0
  let totalErrors = 0
  let totalTokens = 0
  for (const raw of arr(buckets)) {
    const b = rec(raw)
    if (!b) continue
    totalSteps += num(b.steps)
    totalTools += num(b.tools)
    totalErrors += num(b.toolErrors !== undefined ? b.toolErrors : b.errors)
    totalTokens += num(b.tokens)
  }
  return { totalSteps, totalTools, totalErrors, totalTokens }
}
