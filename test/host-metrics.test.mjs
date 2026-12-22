// build/test/host-metrics.test.mjs — 30-minute KPI consistency, cross-session
// activity union, and real local-day tokensToday (beyond the read window).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collectOverview } from '../index.js'
import { makeCtx, makeSession, NOW, turnStart, turnEnd, stepStart, stepEnd, assistant, toolCall, toolResult } from './host-helpers.mjs'

function localMidnight(ms) {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}
// Pick a NOW such that local midnight is safely in the past, and all our test
// events can sit between midnight and NOW without crossing it.
const T = NOW
const MID = localMidnight(T)
const DAY_OFFSET = 12 * 3600 * 1000 // noon-ish
const TODAY0 = MID + DAY_OFFSET
const OLD = MID + 60 * 1000 // 00:01 local, same local day

/** One finished turn with a model span and tool span; all timestamps explicit. */
function turnWithTime(seq, t, turn, { modelMs = 1000, toolMs = 0, input = 10, output = 5 } = {}) {
  const events = []
  events.push(turnStart(seq++, t, turn))
  events.push(stepStart(seq++, t + 10, turn, 1))
  events.push(assistant(seq++, t + 10 + modelMs, turn, 1, { input, output }))
  if (toolMs > 0) {
    events.push(toolCall(seq++, t + 10 + modelMs, turn, 1, 'c' + turn, 'read'))
    events.push(toolResult(seq++, t + 10 + modelMs + toolMs, turn, 1, 'c' + turn))
  }
  events.push(stepEnd(seq++, t + 10 + modelMs + toolMs, turn, 1))
  events.push(turnEnd(seq++, t + 15 + modelMs + toolMs, turn))
  return { events, nextSeq: seq }
}

test('global 30-min activity unions concurrent sessions instead of adding their ms', async () => {
  const start = Math.floor(T / 60000) * 60000 - 10 * 60000
  // Two sessions run the SAME wall-clock window in parallel: 30 s of model each.
  const a = turnWithTime(0, start, 1, { modelMs: 30000 })
  const b = turnWithTime(0, start + 5000, 1, { modelMs: 30000 })
  const sa = makeSession({ id: 'A', events: a.events, seq: a.nextSeq })
  const sb = makeSession({ id: 'B', events: b.events, seq: b.nextSeq })
  const { ctx } = makeCtx([sa, sb])
  const snap = await collectOverview(ctx, T)
  const idx = Math.floor(start / 60000) * 60000
  const bucket = snap.activity.buckets.find((x) => x.t === idx)
  assert.ok(bucket, 'bucket for the overlapping minute exists')
  // A: [start, start+30000]; B: [start+5000, start+35000] => union 35000ms (not 60000).
  assert.equal(bucket.modelMs, 35000, 'union of overlapping model intervals, not a sum')
  assert.ok(bucket.modelMs + bucket.toolMs + bucket.waitingMs <= 60000)
  // Per-session sums still add (each session's own bucket is 30000).
  assert.equal(
    snap.sessions.reduce((n, s) => n + s.activity.buckets.reduce((m, x) => m + x.modelMs, 0), 0),
    60000
  )
  // No bucket anywhere can exceed 60 seconds.
  for (const b of snap.activity.buckets) {
    assert.ok(b.modelMs + b.toolMs + b.waitingMs <= 60000, 'bucket <= 60s at ' + b.t)
  }
  // Global activity totals are the sums of global buckets.
  assert.equal(
    snap.activity.totalSteps,
    snap.activity.buckets.reduce((n, x) => n + x.steps, 0)
  )
  assert.equal(
    snap.activity.totalTools,
    snap.activity.buckets.reduce((n, x) => n + x.tools, 0)
  )
  assert.equal(
    snap.activity.totalTokens,
    snap.activity.buckets.reduce((n, x) => n + x.tokens, 0)
  )
  assert.equal(
    snap.activity.totalErrors,
    snap.activity.buckets.reduce((n, x) => n + x.toolErrors, 0)
  )
})

test('cross-layer overlap (model vs tool, wait vs model) is counted once and never > 60 s', async () => {
  const start = Math.floor(T / 60000) * 60000 - 8 * 60000
  // Session A: model 30 s then tool 30 s. Session B: model 30 s overlapping A's tool.
  const a = turnWithTime(0, start, 1, { modelMs: 30000, toolMs: 30000 })
  const b = turnWithTime(0, start + 30000, 1, { modelMs: 30000 })
  const sa = makeSession({ id: 'A', events: a.events, seq: a.nextSeq })
  const sb = makeSession({ id: 'B', events: b.events, seq: b.nextSeq })
  const { ctx } = makeCtx([sa, sb])
  const snap = await collectOverview(ctx, T)
  const idx = Math.floor(start / 60000) * 60000
  const bkt = snap.activity.buckets.find((x) => x.t === idx)
  assert.ok(bkt)
  assert.ok(bkt.modelMs + bkt.toolMs + bkt.waitingMs <= 60000, 'no double counting across layers')
  assert.ok(bkt.modelMs <= 60000, 'model union can be up to 60s but never more')
  assert.ok(bkt.toolMs <= 30000 + 1000)
  // A's tool ran while B's model was still running: the wall clock is shared,
  // so the sum of all layers stays within the minute.
  assert.ok(bkt.modelMs + bkt.toolMs + bkt.waitingMs <= 60000)
})

test('KPI aliases equal the 30-minute buckets; retained-process stats stay separate', async () => {
  const start = Math.floor(T / 60000) * 60000 - 5 * 60000
  const a = turnWithTime(0, start, 1, { modelMs: 1000, toolMs: 500, input: 10, output: 5 })
  const b = turnWithTime(0, start + 60000, 2, { modelMs: 2000, toolMs: 100, input: 20, output: 7 })
  const events = [...a.events, ...b.events]
  const seq = b.nextSeq
  const sm = makeSession({ id: 'K', events, seq })
  const { ctx } = makeCtx([sm])
  const snap = await collectOverview(ctx, T)
  const sums = { steps: 0, tools: 0, toolErrors: 0, tokens: 0 }
  for (const x of snap.activity.buckets) {
    sums.steps += x.steps
    sums.tools += x.tools
    sums.toolErrors += x.toolErrors
    sums.tokens += x.tokens
  }
  assert.equal(snap.stats.steps30m, sums.steps)
  assert.equal(snap.stats.toolCalls30m, sums.tools)
  assert.equal(snap.stats.toolErrors30m, sums.toolErrors)
  assert.equal(snap.stats.tokens30, sums.tokens)
  assert.equal(snap.stats.tokens30m.total, sums.tokens)
  assert.equal(snap.stats.tokens30m.input + snap.stats.tokens30m.output + snap.stats.tokens30m.cacheRead + snap.stats.tokens30m.cacheWrite, sums.tokens)
  assert.equal(sums.steps, 2)
  assert.equal(sums.tools, 2)
  assert.equal(snap.stats.steps, 2, 'retained stats.steps happens to match for 2 turns')
  assert.equal(snap.stats.steps30m, snap.activity.totalSteps)
  assert.equal(snap.stats.toolCalls30m, snap.activity.totalTools)
})

test('tokensToday counts the whole local day, including events older than the 1600-event read window', async () => {
  const events = []
  let seq = 0
  // Today, 00:01 local: one early turn whose usage sits BEFORE the read window.
  events.push(turnStart(seq++, OLD, 1))
  events.push(stepStart(seq++, OLD + 10, 1, 1))
  events.push(assistant(seq++, OLD + 100, 1, 1, { input: 1000, output: 100, cacheRead: 5000, cacheWrite: 0 }))
  events.push(toolCall(seq++, OLD + 200, 1, 1, 'oc1', 'read'))
  events.push(toolResult(seq++, OLD + 300, 1, 1, 'oc1'))
  events.push(stepEnd(seq++, OLD + 400, 1, 1))
  events.push(turnEnd(seq++, OLD + 500, 1))
  // 1588 filler events older than the window.
  for (let i = 0; i < 1588; i++) events.push({ type: 'noop/fill', seq: seq++, time: TODAY0 + i, data: {} })
  // The newest turn (inside the window): usage 30.
  events.push(turnStart(seq++, TODAY0 + 20000, 3))
  events.push(stepStart(seq++, TODAY0 + 20010, 3, 1))
  events.push(assistant(seq++, TODAY0 + 20500, 3, 1, { input: 20, output: 7, cacheRead: 3, cacheWrite: 0 }))
  events.push(toolCall(seq++, TODAY0 + 20600, 3, 1, 'nc1', 'read'))
  events.push(toolResult(seq++, TODAY0 + 20700, 3, 1, 'nc1'))
  events.push(stepEnd(seq++, TODAY0 + 20800, 3, 1))
  events.push(turnEnd(seq++, TODAY0 + 20900, 3))
  // 10 trailing fillers push the 1600-event window start past the early turn.
  for (let i = 0; i < 10; i++) events.push({ type: 'noop/fill', seq: seq++, time: TODAY0 + 30000 + i, data: {} })
  assert.equal(seq, 1612, 'total log has 1612 events')
  const sm = makeSession({ id: 'D', events, seq })
  const { ctx } = makeCtx([sm])
  const snap = await collectOverview(ctx, T)
  const s = snap.sessions[0]
  assert.equal(s.process.windowStartSeq, seq - 1600, 'window starts at seq 12')
  assert.ok(s.process.windowStartSeq > 6, 'window actually clips the early today events')
  for (const t of s.process.turns)
    for (const st of t.steps)
      for (const tool of st.tools) {
        assert.notEqual(tool.callId, 'oc1', 'the early turn is outside the read window')
      }
  // old (1000+100+5000=6100) + new (20+7+3=30)
  assert.equal(s.tokensToday.total, 6130, 'all of today, not only the 1600-event tail')
  assert.equal(s.tokensToday.input, 1020)
  assert.equal(s.tokensToday.output, 107)
  assert.equal(s.tokensToday.cacheRead, 5003)
  assert.equal(snap.stats.tokensToday.total, 6130)
  // The in-window turn's usage equals the retained process sum (early one is absent).
  assert.equal(
    s.process.turns.reduce((n, t) => n + t.usage.total, 0),
    30
  )
})

test('tokensToday excludes events before local midnight', async () => {
  const events = []
  let seq = 0
  events.push(assistant(seq++, MID - 60000, 0, 1, { input: 100, output: 20 }))
  events.push(assistant(seq++, MID - 1, 0, 1, { input: 50, output: 5 }))
  events.push(assistant(seq++, MID + 1, 1, 1, { input: 7, output: 3 }))
  const sm = makeSession({ id: 'M', events, seq })
  const { ctx } = makeCtx([sm])
  const snap = await collectOverview(ctx, T)
  assert.equal(snap.sessions[0].tokensToday.total, 10)
  assert.equal(snap.sessions[0].tokensToday.input, 7)
})

test('tokensToday excludes replacement assistant copies (no double counting)', async () => {
  const events = []
  let seq = 0
  events.push(assistant(seq++, T - 5000, 1, 1, { input: 100, output: 10 }))
  events.push({ ...assistant(seq++, T - 4000, 1, 1, { input: 100, output: 10 }), surfaceOp: { op: 'replace', startSeq: 1, endSeq: 1 }, sourceEventSeqs: [0] })
  const sm = makeSession({ id: 'R', events, seq })
  const { ctx } = makeCtx([sm])
  const snap = await collectOverview(ctx, T)
  assert.equal(snap.sessions[0].tokensToday.total, 110)
  assert.equal(snap.sessions[0].process.turns.length, 1)
  assert.equal(snap.sessions[0].process.turns[0].steps.length, 1)
})

test('model.contextWindow falls back to projection / contextPressure values', async () => {
  let seq = 0
  const events = [
    turnStart(seq++, T - 5000, 1),
    stepStart(seq++, T - 4900, 1, 1),
    assistant(seq++, T - 4000, 1, 1),
    toolCall(seq++, T - 3900, 1, 1, 'cc', 'read'),
    stepEnd(seq++, T - 3000, 1, 1),
    turnEnd(seq++, T - 2900, 1)
  ]
  const sm = makeSession({ id: 'CW', events, seq })
  const { ctx } = makeCtx([sm], { valuesFor: () => ({ title: 'CW', contextPressure: { pressureTokens: 5, contextWindow: 1000000 } }) })
  const snap = await collectOverview(ctx, T)
  assert.equal(snap.sessions[0].model.contextWindow, 1000000, 'model.contextWindow must not stay null when the session knows it')
})

test('all 30 buckets: invariants and ordering', async () => {
  const start = Math.floor(T / 60000) * 60000 - 20 * 60000
  const a = turnWithTime(0, start, 1, { modelMs: 20000, toolMs: 20000 })
  const sm = makeSession({ id: 'O', events: a.events, seq: a.nextSeq })
  const { ctx } = makeCtx([sm])
  const snap = await collectOverview(ctx, T)
  assert.equal(snap.activity.buckets.length, 30)
  for (let i = 1; i < 30; i++) assert.equal(snap.activity.buckets[i].t - snap.activity.buckets[i - 1].t, 60000)
  assert.equal(snap.activity.buckets[29].t, snap.activity.endAt - 60000)
  assert.equal(snap.activity.endAt, Math.ceil(T / 60000) * 60000, 'buckets are aligned to ceil(now)')
  for (const b of snap.activity.buckets) {
    assert.ok(b.modelMs + b.toolMs + b.waitingMs <= 60000)
    assert.equal(b.model, b.modelMs)
    assert.equal(b.tool, b.toolMs)
    assert.equal(b.errors, b.toolErrors)
  }
})

test('today roll-up is local-day scoped and includes events before the read window', async () => {
  const events = []
  let seq = 0
  // Before local midnight: must not count.
  events.push(turnStart(seq++, MID - 60000, 1))
  events.push(stepStart(seq++, MID - 59900, 1, 1))
  events.push(assistant(seq++, MID - 59000, 1, 1, { input: 100, output: 20 }))
  events.push(toolCall(seq++, MID - 58900, 1, 1, 'old1', 'read'))
  events.push(toolResult(seq++, MID - 58800, 1, 1, 'old1'))
  events.push(turnEnd(seq++, MID - 58000, 1))
  // Today, early: outside the read window.
  events.push(turnStart(seq++, OLD, 2))
  events.push(stepStart(seq++, OLD + 10, 2, 1))
  events.push(assistant(seq++, OLD + 100, 2, 1, { input: 1000, output: 100 }))
  events.push(toolCall(seq++, OLD + 200, 2, 1, 'oc1', 'read'))
  events.push({
    ...toolResult(seq++, OLD + 300, 2, 1, 'oc1'),
    data: { ...toolResult(0, 0, 2, 1, 'oc1').data, message: { ...toolResult(0, 0, 2, 1, 'oc1').data.message, isError: true } }
  })
  events.push(stepEnd(seq++, OLD + 400, 2, 1))
  events.push(turnEnd(seq++, OLD + 500, 2))
  for (let i = 0; i < 1588; i++) events.push({ type: 'noop/fill', seq: seq++, time: TODAY0 + i, data: {} })
  // A newest in-window turn plus trailing fillers push the window past the early turn.
  events.push(turnStart(seq++, TODAY0 + 20000, 3))
  events.push(stepStart(seq++, TODAY0 + 20010, 3, 1))
  events.push(assistant(seq++, TODAY0 + 20500, 3, 1, { input: 20, output: 7 }))
  events.push(stepEnd(seq++, TODAY0 + 20800, 3, 1))
  events.push(turnEnd(seq++, TODAY0 + 20900, 3))
  for (let i = 0; i < 20; i++) events.push({ type: 'noop/fill', seq: seq++, time: TODAY0 + 30000 + i, data: {} })
  const sm = makeSession({ id: 'DT', events, seq })
  const { ctx } = makeCtx([sm])
  const snap = await collectOverview(ctx, T)
  const s = snap.sessions[0]
  assert.ok(s.process.windowStartSeq > 10, 'window actually clips the early today turn')
  assert.equal(s.today.turns, 2, 'both today turns count, including the pre-window one')
  assert.equal(s.today.steps, 2)
  assert.equal(s.today.toolCalls, 1)
  assert.equal(s.today.toolErrors, 1, 'error result before the window is counted')
  assert.equal(s.today.usage.total, 1000 + 100 + 20 + 7)
  assert.equal(snap.stats.today.turns, 2)
  assert.equal(snap.stats.today.toolErrors, 1)
  assert.equal(snap.stats.today.usage.total, 1127)
})
