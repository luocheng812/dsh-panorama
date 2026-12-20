// build/test/host-edge.test.mjs — port of preview/test-host-edge.mjs to node:test.
// Synthetic events only; no disk or live DSH services are touched.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collectOverview } from '../index.js'
import { makeCtx, makeSession, NOW } from './host-helpers.mjs'

function snapOf(events, opts = {}) {
  const built = makeSession({
    events,
    seq: opts.seq,
    readImpl: opts.readThrows
      ? () => {
          throw new Error('boom')
        }
      : undefined
  })
  const { ctx } = makeCtx([built], { boundaryFor: opts.boundary ? () => opts.boundary : undefined })
  return { built, ctx }
}

test('empty event list: everything present, empty, no throw', async () => {
  const built = makeSession({ events: [] })
  const { ctx } = makeCtx([built], { noAgents: true })
  const snap = await collectOverview(ctx, NOW)
  assert.equal(snap.sessions.length, 1)
  const s = snap.sessions[0]
  assert.deepEqual(s.process.turns, [])
  assert.equal(s.process.stepCount, 0)
  assert.equal(s.activity.buckets.length, 30)
  assert.equal(s.model, null)
  assert.equal(s.processSummary.turns, 0)
  assert.equal(snap.stats.totalMs, 0)
  assert.ok(Array.isArray(snap.timeline))
  assert.equal(snap.stats.steps30m, 0)
  assert.equal(snap.stats.tokens30m.total, 0)
})

test('truncated window: starts mid-turn mid-step, no turn/start, no step/start; open tool; then turn ends', async () => {
  const events = [
    {
      type: 'assistant/message',
      seq: 50,
      time: NOW - 9000,
      data: {
        turn: 3,
        step: 7,
        usage: { inputTokens: 100, outputTokens: 20, cacheReadTokens: 50, cacheWriteTokens: 0, totalTokens: 170 },
        message: { role: 'assistant', content: [{ type: 'text', text: 'hi there' }], source: { kind: 'model', provider: 'p', model: 'm1' } },
        stream: [
          { type: 'chunk', time: NOW - 8500, chunk: { type: 'block-start' } },
          { type: 'text-chunks', time0: NOW - 8500, dt: [100, 100], index: 0 }
        ]
      }
    },
    { type: 'tool/call', seq: 51, time: NOW - 8000, data: { turn: 3, step: 7, callId: 'c1', name: 'bash', arguments: '{"command":"echo hi"}' } },
    {
      type: 'tool/result',
      seq: 52,
      time: NOW - 7000,
      data: { turn: 3, step: 7, message: { source: { callId: 'c1' }, isError: true, content: [{ type: 'text', text: 'failed' }] } }
    },
    { type: 'step/end', seq: 53, time: NOW - 6500, data: { turn: 3, step: 7 } },
    { type: 'turn/end', seq: 54, time: NOW - 6000, data: { turn: 3, reason: { kind: 'completed' } } },
    { type: 'turn/start', seq: 55, time: NOW - 5000, data: { turn: 4 } },
    { type: 'user/message', seq: 56, time: NOW - 5000, data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'do next' }] } },
    { type: 'step/start', seq: 57, time: NOW - 4900, data: { turn: 4, step: 1 } },
    { type: 'request/header', seq: 58, time: NOW - 4800, data: { header: { config: { provider: 'p', model: 'm2', reasoningEffort: 'high' } } } },
    {
      type: 'assistant/message',
      seq: 59,
      time: NOW - 4000,
      data: {
        turn: 4,
        step: 1,
        usage: { inputTokens: 10, outputTokens: 5, cacheReadTokens: 0, cacheWriteTokens: 0, totalTokens: 15 },
        message: { role: 'assistant', content: [{ type: 'text', text: 'working' }] },
        stream: []
      }
    },
    { type: 'tool/call', seq: 60, time: NOW - 3900, data: { turn: 4, step: 1, callId: 'c2', name: 'run_code', arguments: '{"description":"pending tool","code":"..."}' } }
  ]
  // seq 1650 puts the read window start at seq 50, i.e. the log itself is
  // longer than the 1600-event tail, so the window is genuinely clipped.
  const { ctx } = snapOf(events, { seq: 1650 })
  const snap = await collectOverview(ctx, NOW)
  const s = snap.sessions[0]
  const t3 = s.process.turns.find((t) => t.turn === 3)
  assert.ok(t3, 'turn 3 exists even without turn/start')
  assert.equal(t3.state, 'done')
  assert.ok(t3.startedAt !== null && t3.startedAt <= NOW - 9000, 'implicit start from first observed event')
  assert.equal(t3.steps.length, 1)
  const st = t3.steps[0]
  assert.equal(st.startedAt, NOW - 9000)
  assert.equal(st.partial, true)
  assert.equal(st.endedAt, NOW - 6500)
  assert.equal(st.tools.length, 1)
  assert.equal(st.tools[0].isError, true)
  assert.equal(st.tools[0].state, 'error')
  assert.equal(st.tools[0].durationMs, 1000)
  assert.equal(st.tools[0].summary, 'echo hi')
  assert.equal(st.ttftMs, null, 'ttft stays null when step.startedAt is unknown')
  const t4 = s.process.turns.find((t) => t.turn === 4)
  assert.equal(t4.state, 'running')
  assert.equal(t4.endedAt, null)
  assert.equal(t4.durationMs, null)
  assert.equal(t4.userPreview, 'do next')
  assert.equal(t4.steps[0].state, 'running')
  assert.equal(t4.steps[0].endedAt, null)
  assert.equal(t4.steps[0].tools[0].state, 'running')
  assert.equal(t4.steps[0].tools[0].endedAt, null)
  assert.equal(t4.steps[0].tools[0].durationMs, null)
  assert.equal(s.model.model, 'm2')
  assert.equal(s.model.provider, 'p')
  assert.equal(s.model.reasoningEffort, 'high')
  assert.equal(s.processSummary.toolCalls, 2)
  assert.equal(s.processSummary.toolErrors, 1)
  assert.equal(s.processSummary.turns, 2)
  assert.ok(s.processSummary.currentTurnMs !== null && s.processSummary.currentTurnMs >= 4900)
  assert.equal(s.process.truncated, true)
})

test('approval wait is separated from model and tool time', async () => {
  const events = [
    { type: 'turn/start', seq: 1, time: NOW - 10000, data: { turn: 1 } },
    { type: 'step/start', seq: 2, time: NOW - 10000, data: { turn: 1, step: 1 } },
    { type: 'approval/asked', seq: 3, time: NOW - 9500, data: { id: 'a1', toolName: 'bash' } },
    { type: 'approval/decided', seq: 4, time: NOW - 7000, data: { id: 'a1' } },
    {
      type: 'assistant/message',
      seq: 5,
      time: NOW - 6000,
      data: {
        turn: 1,
        step: 1,
        usage: { inputTokens: 5, outputTokens: 5, cacheReadTokens: 0, cacheWriteTokens: 0, totalTokens: 10 },
        message: { role: 'assistant', content: [{ type: 'text', text: 'ok' }] },
        stream: []
      }
    },
    { type: 'step/end', seq: 6, time: NOW - 5500, data: { turn: 1, step: 1 } },
    { type: 'turn/end', seq: 7, time: NOW - 5000, data: { turn: 1, reason: { kind: 'completed' } } }
  ]
  const { ctx } = snapOf(events)
  const snap = await collectOverview(ctx, NOW)
  const st = snap.sessions[0].process.turns[0].steps[0]
  assert.equal(st.durationMs, 4500)
  assert.ok(st.waitingMs >= 2400 && st.waitingMs <= 2600, 'waiting ~= 2500, got ' + st.waitingMs)
  assert.equal(st.modelMs + st.toolMs + st.waitingMs + st.otherMs, st.durationMs)
})

test('throwing readEvents and hostile ctx do not throw', async () => {
  const built = makeSession({
    events: [],
    readImpl: () => {
      throw new Error('boom')
    }
  })
  const { ctx } = makeCtx([built])
  const snap = await collectOverview(ctx, NOW)
  assert.equal(snap.sessions.length, 1)
  assert.deepEqual(snap.sessions[0].process.turns, [])
  assert.equal(snap.sessions[0].activity.buckets.length, 30)
  let threw = false
  try {
    await collectOverview(
      {
        get() {
          return undefined
        }
      },
      NOW
    )
  } catch {
    threw = true
  }
  assert.equal(threw, false, 'missing services must not throw')
})

test('long history: trim to latest 4 turns and 40 steps; roll-ups agree after trimming', async () => {
  const events = []
  let seq = 0
  let t0 = NOW - 4 * 3600 * 1000
  for (let turn = 1; turn <= 6; turn++) {
    events.push({ type: 'turn/start', seq: ++seq, time: t0, data: { turn } })
    events.push({ type: 'user/message', seq: ++seq, time: t0 + 1, data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'prompt ' + turn }] } })
    for (let step = 1; step <= 12; step++) {
      const st = t0 + step * 1000
      events.push({ type: 'step/start', seq: ++seq, time: st, data: { turn, step } })
      events.push({
        type: 'assistant/message',
        seq: ++seq,
        time: st + 400,
        data: {
          turn,
          step,
          usage: { inputTokens: 10, outputTokens: 2, cacheReadTokens: 0, cacheWriteTokens: 0, totalTokens: 12 },
          message: { role: 'assistant', content: [{ type: 'text', text: 'x' }] },
          stream: []
        }
      })
      events.push({ type: 'tool/call', seq: ++seq, time: st + 410, data: { turn, step, callId: 'tc' + turn + '-' + step, name: 'read', arguments: '{"file_path":"a.txt"}' } })
      events.push({
        type: 'tool/result',
        seq: ++seq,
        time: st + 800,
        data: { turn, step, message: { source: { callId: 'tc' + turn + '-' + step }, isError: false, content: [{ type: 'text', text: 'ok' }] } }
      })
      events.push({ type: 'step/end', seq: ++seq, time: st + 900, data: { turn, step } })
    }
    events.push({ type: 'turn/end', seq: ++seq, time: t0 + 12 * 1000 + 1100, data: { turn, reason: { kind: 'completed' } } })
    t0 += 12 * 1000 + 5000
  }
  const { ctx } = snapOf(events)
  const snap = await collectOverview(ctx, NOW)
  const s = snap.sessions[0]
  assert.equal(s.process.turns.length, 4, 'latest 4 turns kept')
  assert.equal(s.process.turns[0].turn, 3)
  assert.equal(s.process.turns[3].turn, 6)
  assert.equal(s.process.stepCount, 40)
  assert.equal(s.process.turns[0].steps.length, 4, 'oldest kept turn trimmed to remaining budget')
  assert.equal(s.process.turns[0].steps[0].step, 9)
  assert.equal(s.process.truncated, true)
  const sum = s.process.turns.reduce((n, t) => n + t.steps.length, 0)
  assert.equal(s.processSummary.steps, sum)
  assert.equal(s.processSummary.turns, 4)
  assert.equal(s.processSummary.toolCalls, 40)
  const m = s.process.turns.reduce((n, t) => n + t.steps.reduce((a, x) => a + x.modelMs, 0), 0)
  assert.equal(s.processSummary.modelMs, m, 'summary modelMs == sum of retained step modelMs')
  const tm = s.process.turns.reduce((n, t) => n + t.steps.reduce((a, x) => a + x.toolMs, 0), 0)
  assert.equal(s.processSummary.toolMs, tm, 'summary toolMs == sum of retained step toolMs')
  assert.ok(
    Math.abs(s.processSummary.modelMs + s.processSummary.toolMs + s.processSummary.waitingMs + s.processSummary.otherMs - s.processSummary.totalMs) <= s.process.turns.length,
    'parts ~= total'
  )
  assert.equal(s.process.turns[0].usage.total, 4 * 12)
  assert.equal(
    s.activity.buckets.reduce((n, b) => n + b.tokens, 0),
    0,
    'old events outside 30min window do not count'
  )
  // 30-minute totals stay separate from the retained process window.
  assert.equal(snap.stats.steps, sum, 'retained stats.steps is the retained-process sum')
  assert.equal(snap.stats.steps30m, 0, '30-minute KPI is zero for old events')
})

test('legacy mock: readEvents(from) ignoring the exclusive upper bound is filtered by the host', async () => {
  const events = []
  for (let i = 0; i < 1700; i++) events.push({ type: 'noop/fill', seq: i, time: NOW - 2000 + i, data: {} })
  events[1699] = { type: 'step/start', seq: 1699, time: NOW - 10, data: { turn: 1, step: 1 } }
  const session = {
    id: 'legacy',
    seq: 1700,
    header: { id: 'legacy', cwd: 'C:\\w', createdAt: 1000, title: 'Legacy' },
    // old mock signature: ignores `to` and returns from..end (more than 1600 events)
    async readEvents(from) {
      return events.filter((e) => e.seq >= from)
    }
  }
  const { ctx } = makeCtx([session])
  const snap = await collectOverview(ctx, NOW)
  const s = snap.sessions[0]
  assert.equal(s.process.windowStartSeq, 100)
  assert.equal(s.process.windowEndSeq, 1699)
  assert.equal(snap.stats.eventCount, 1600, 'read window is exactly 1600 events')
})
