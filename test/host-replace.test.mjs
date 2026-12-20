// build/test/host-replace.test.mjs — regression tests for DSH compaction / surface
// replacement replay (surfaceOp: replace, sourceEventSeqs) and the P1-1/P1-5 bugs.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collectOverview } from '../index.js'
import { makeCtx, makeSession, NOW, turnStart, turnEnd, stepStart, stepEnd, assistant, toolCall, toolResult, userMessage } from './host-helpers.mjs'

function build(events, opts = {}) {
  const built = makeSession({ events, seq: opts.seq })
  const { ctx } = makeCtx([built], opts)
  return { built, ctx }
}

// The exact 7-event repro from review/host-qa/q0-ghost-repro.mjs (without the
// replace marker): stale old-turn tool/results must not create ghost turns.
test('ghost turns from stale tool/result without a matching tool/call are not created', async () => {
  const T = NOW - 100000
  let seq = 100
  const events = []
  events.push({ type: 'compaction/prune', seq: ++seq, time: T, data: {} })
  events.push(turnStart(++seq, T + 1000, 6))
  events.push(stepStart(++seq, T + 1100, 6, 1))
  events.push(userMessage(++seq, T + 1200, 6, 'new task'))
  events.push({ type: 'compaction/prune', seq: ++seq, time: T + 2000, data: {} })
  events.push(toolResult(++seq, T + 2010, 2, 1, 'old-call-1', { text: 'stale result' }))
  events.push(toolResult(++seq, T + 2020, 4, 45, 'old-call-2', { text: 'stale result 2' }))
  const { ctx } = build(events)
  const snap = await collectOverview(ctx, NOW)
  const s = snap.sessions[0]
  assert.deepEqual(
    s.process.turns.map((t) => t.turn),
    [6],
    'only the real current turn survives'
  )
  assert.equal(s.process.stepCount, 1)
  assert.equal(s.processSummary.toolCalls, 0)
  assert.equal(s.process.turns[0].state, 'running', 'the real turn 6 is still running')
  assert.equal(s.process.turns[0].steps[0].startedAt, T + 1100, 'real step start is preserved')
  assert.equal(s.process.turns[0].endedAt, null, 'stale results never end the real turn')
  assert.equal(s.processSummary.totalMs, NOW - (T + 1000))
  assert.ok(s.processSummary.modelMs <= NOW - (T + 1100), 'model time is the real open step span only')
  assert.equal(s.processSummary.currentTurnMs, NOW - (T + 1000))
  assert.deepEqual(
    snap.timeline.filter((x) => x.kind === 'tool-call' || x.kind === 'tool-error'),
    [],
    'stale results never enter the timeline'
  )
  assert.equal(snap.timeline.length, 1, 'only the real user prompt is on the timeline')
  assert.equal(snap.timeline[0].kind, 'user')
})

test('surfaceOp replace tool/result: updates an existing tool only, never creates turns', async () => {
  const T = NOW - 100000
  let seq = 0
  const events = [
    turnStart(++seq, T, 1),
    stepStart(++seq, T + 10, 1, 1),
    assistant(++seq, T + 100, 1, 1),
    toolCall(++seq, T + 200, 1, 1, 'c1', 'read'),
    toolResult(++seq, T + 500, 1, 1, 'c1', { text: 'original' }),
    stepEnd(++seq, T + 600, 1, 1),
    turnEnd(++seq, T + 700, 1),
    turnStart(++seq, T + 800, 2),
    stepStart(++seq, T + 810, 2, 1),
    assistant(++seq, T + 900, 2, 1),
    toolCall(++seq, T + 1000, 2, 1, 'c2', 'run_code'),
    // A compaction in turn 2 flushes a rewrite of turn 1's result at T + 5000.
    toolResult(++seq, T + 5000, 1, 1, 'c1', { surfaceOp: { op: 'replace', startSeq: 5, endSeq: 5 }, sourceEventSeqs: [5], text: 'rewritten' }),
    toolResult(++seq, T + 5010, 4, 45, 'old-call-2', { surfaceOp: { op: 'replace', startSeq: 5, endSeq: 5 }, sourceEventSeqs: [5], text: 'stale' }),
    toolResult(++seq, T + 6000, 2, 1, 'c2', { text: 'done' }),
    stepEnd(++seq, T + 6500, 2, 1),
    turnEnd(++seq, T + 7000, 2)
  ]
  const { ctx } = build(events)
  const snap = await collectOverview(ctx, NOW)
  const s = snap.sessions[0]
  assert.deepEqual(
    s.process.turns.map((t) => t.turn),
    [1, 2],
    'no ghost turn 4'
  )
  const t1 = s.process.turns[0]
  const tool1 = t1.steps[0].tools[0]
  assert.equal(tool1.callId, 'c1')
  assert.equal(tool1.endedAt, T + 500, 'replace result never overwrites the append result endedAt')
  assert.equal(tool1.durationMs, 300)
  const t2 = s.process.turns[1]
  assert.equal(t2.steps[0].tools[0].endedAt, T + 6000)
  assert.equal(t2.steps[0].tools[0].durationMs, 5000)
  assert.equal(snap.timeline.filter((x) => x.kind === 'tool-error').length, 0)
})

test('replace user/message checkpoint is not treated as the live user prompt or timeline row', async () => {
  const T = NOW - 60000
  let seq = 0
  const events = [
    turnStart(++seq, T, 1),
    stepStart(++seq, T + 10, 1, 1),
    userMessage(++seq, T + 20, 1, 'real prompt'),
    assistant(++seq, T + 100, 1, 1),
    turnEnd(++seq, T + 200, 1),
    // Compaction checkpoint: user/message with replace and sourceEventSeqs.
    {
      ...userMessage(++seq, T + 3000, undefined, 'This is an automatically generated checkpoint condensing an earlier span of the conversation'),
      surfaceOp: { op: 'replace', startSeq: 1, endSeq: 5 },
      sourceEventSeqs: [1, 2, 3, 4, 5]
    },
    turnStart(++seq, T + 4000, 2),
    stepStart(++seq, T + 4010, 2, 1),
    userMessage(++seq, T + 4020, 2, 'second prompt'),
    assistant(++seq, T + 4100, 2, 1),
    turnEnd(++seq, T + 4200, 2)
  ]
  const { ctx } = build(events)
  const snap = await collectOverview(ctx, NOW)
  const s = snap.sessions[0]
  assert.equal(s.lastUser && s.lastUser.text, 'second prompt', 'checkpoint text must not become lastUser')
  assert.equal(s.process.turns[0].userPreview, 'real prompt')
  assert.equal(s.process.turns[1].userPreview, 'second prompt')
  assert.ok(!snap.timeline.some((t) => /checkpoint condensing/.test(t.text || '')), 'checkpoint text not in timeline')
  assert.ok(!(s.progress || []).some((p) => /checkpoint condensing/.test(p.text || '')), 'checkpoint text not in progress')
})

test('sourceEventSeqs alone (no surfaceOp) is treated as a replay as well', async () => {
  const T = NOW - 60000
  let seq = 0
  const events = [
    turnStart(++seq, T, 1),
    stepStart(++seq, T + 10, 1, 1),
    assistant(++seq, T + 100, 1, 1),
    toolCall(++seq, T + 200, 1, 1, 'c1', 'read'),
    toolResult(++seq, T + 400, 1, 1, 'c1', { text: 'ok' }),
    stepEnd(++seq, T + 500, 1, 1),
    turnEnd(++seq, T + 600, 1),
    turnStart(++seq, T + 700, 2),
    stepStart(++seq, T + 710, 2, 1),
    assistant(++seq, T + 800, 2, 1),
    // No surfaceOp object, but it points at an earlier source event.
    { ...toolResult(++seq, T + 3000, 9, 9, 'nonexistent', { text: 'x' }), sourceEventSeqs: [6] }
  ]
  const { ctx } = build(events)
  const snap = await collectOverview(ctx, NOW)
  assert.deepEqual(
    snap.sessions[0].process.turns.map((t) => t.turn),
    [1, 2]
  )
  assert.equal(snap.sessions[0].processSummary.toolCalls, 1)
})

test('duplicate tool/call and duplicate tool/result are idempotent; first result wins', async () => {
  const T = NOW - 60000
  let seq = 0
  const events = [
    turnStart(++seq, T, 1),
    stepStart(++seq, T + 10, 1, 1),
    assistant(++seq, T + 100, 1, 1),
    toolCall(++seq, T + 200, 1, 1, 'c1', 'pwsh'),
    toolResult(++seq, T + 400, 1, 1, 'c1', { text: 'first' }),
    stepEnd(++seq, T + 500, 1, 1),
    turnEnd(++seq, T + 600, 1),
    // Replayed tool/call + duplicate result (append-origin) without a long gap.
    toolCall(++seq, T + 3000, 1, 1, 'c1', 'pwsh'),
    toolResult(++seq, T + 3500, 1, 1, 'c1', { text: 'second' })
  ]
  const { ctx } = build(events)
  const snap = await collectOverview(ctx, NOW)
  const s = snap.sessions[0]
  assert.equal(s.processSummary.toolCalls, 1, 'duplicate callId is not counted twice')
  const tool = s.process.turns[0].steps[0].tools[0]
  assert.equal(tool.endedAt, T + 400, 'the first result fixes the end time')
  assert.equal(tool.durationMs, 200)
  assert.ok(tool.endedAt <= T + 500)
})

test('a tool that ends after its step is clamped to the step end (real 4ae35ef5 pattern)', async () => {
  const T = NOW - 120000
  let seq = 0
  const events = [
    turnStart(++seq, T, 9),
    stepStart(++seq, T + 1000, 9, 2),
    assistant(++seq, T + 2000, 9, 2),
    toolCall(++seq, T + 5000, 9, 2, 'c1', 'pwsh'),
    toolResult(++seq, T + 6000, 9, 2, 'c1', { text: 'first' }),
    stepEnd(++seq, T + 8000, 9, 2),
    // Replace result arrives 15 s later, outside the step that contains the call.
    toolResult(++seq, T + 23000, 9, 2, 'c1', { surfaceOp: { op: 'replace', startSeq: 5, endSeq: 5 }, sourceEventSeqs: [5], text: 'rewrite' })
  ]
  const { ctx } = build(events)
  const snap = await collectOverview(ctx, NOW)
  const s = snap.sessions[0]
  const st = s.process.turns[0].steps[0]
  assert.equal(st.tools[0].endedAt, T + 6000)
  assert.equal(st.tools[0].durationMs, 1000)
  assert.ok(st.tools[0].durationMs <= st.durationMs)
})

test('real-ish compaction flood: 12 stale replaced results across 2 finished turns add no turns/steps/time', async () => {
  const T = NOW - 900000
  let seq = 0
  const events = []
  // two complete turns, 3 steps each: 1000ms each, 2 tools each
  for (let turn = 1; turn <= 2; turn++) {
    events.push(turnStart(++seq, T + turn * 20000, turn))
    for (let step = 1; step <= 3; step++) {
      const st = T + turn * 20000 + step * 2000
      events.push(stepStart(++seq, st, turn, step))
      events.push(assistant(++seq, st + 300, turn, step, { input: 5, output: 5 }))
      events.push(toolCall(++seq, st + 400, turn, step, 't' + turn + '-' + step, 'read'))
      events.push(toolResult(++seq, st + 800, turn, step, 't' + turn + '-' + step))
      events.push(stepEnd(++seq, st + 1000, turn, step))
    }
    events.push(turnEnd(++seq, T + turn * 20000 + 7500, turn))
  }
  const finishTime = T + 2 * 20000 + 7500
  // Compaction floods rewrite copies for both old turns, all at nearly the same
  // instant (like the real 4d6c23bd 08:31:59 flood): each carries a fake time.
  for (let i = 0; i < 12; i++) {
    const turn = i % 2 === 0 ? 1 : 2
    const step = (i % 3) + 1
    events.push(
      toolResult(++seq, finishTime + 40000 + i * 5, turn, step, 't' + turn + '-' + step, {
        surfaceOp: { op: 'replace', startSeq: 1, endSeq: 1 },
        sourceEventSeqs: [1],
        text: 'rewrite ' + i
      })
    )
  }
  // A real new turn 3 starts after the flood.
  events.push(turnStart(++seq, finishTime + 60000, 3))
  events.push(stepStart(++seq, finishTime + 60010, 3, 1))
  events.push(userMessage(++seq, finishTime + 60020, 3, 'next'))
  events.push(assistant(++seq, finishTime + 60900, 3, 1, { input: 100, output: 100 }))
  const { ctx } = build(events)
  const snap = await collectOverview(ctx, NOW)
  const s = snap.sessions[0]
  assert.deepEqual(
    s.process.turns.map((t) => t.turn),
    [1, 2, 3]
  )
  assert.equal(s.process.turns[0].modelMs, 1200, '3 steps x (first tool at +400ms)')
  assert.equal(s.process.turns[1].modelMs, 1200)
  assert.equal(s.process.turns[2].modelMs, 890, 'assistant at +890ms from step start')
  assert.equal(s.process.turns[0].toolMs, 1200, '3 tools x 400ms')
  assert.equal(s.process.turns[2].steps[0].tools.length, 0, 'stale results never attach to the new turn')
  assert.equal(s.process.turns[2].userPreview, 'next')
  assert.equal(s.processSummary.steps, 7)
  assert.equal(s.processSummary.toolCalls, 6)
  // step parts must close for each kept step
  for (const t of s.process.turns)
    for (const st of t.steps) {
      if (st.startedAt !== null && st.endedAt !== null) {
        assert.equal(st.modelMs + st.toolMs + st.waitingMs + st.otherMs, st.durationMs, 'parts close ' + t.turn + '/' + st.step)
      }
    }
  assert.equal(
    s.activity.buckets.reduce((n, b) => n + b.toolErrors, 0),
    0
  )
})

test('replace tool/result can annotate an existing tool but cannot revive an ended older turn', async () => {
  const T = NOW - 90000
  let seq = 0
  const events = [
    turnStart(++seq, T, 1),
    stepStart(++seq, T + 10, 1, 1),
    assistant(++seq, T + 100, 1, 1),
    toolCall(++seq, T + 200, 1, 1, 'c1', 'read'),
    toolResult(++seq, T + 500, 1, 1, 'c1', { text: 'ok' }),
    stepEnd(++seq, T + 600, 1, 1),
    turnEnd(++seq, T + 700, 1),
    turnStart(++seq, T + 800, 2),
    stepStart(++seq, T + 810, 2, 1),
    assistant(++seq, T + 900, 2, 1),
    // Result for a tool that is NOT in the window, aimed at the already-ended turn 1.
    toolResult(++seq, T + 2000, 1, 1, 'unknown-old', { surfaceOp: { op: 'replace', startSeq: 1, endSeq: 1 }, sourceEventSeqs: [1], isError: true }),
    stepEnd(++seq, T + 3000, 2, 1),
    turnEnd(++seq, T + 3100, 2)
  ]
  const { ctx } = build(events)
  const snap = await collectOverview(ctx, NOW)
  const s = snap.sessions[0]
  assert.equal(s.process.turns.length, 2)
  assert.equal(s.process.turns[0].steps[0].tools.length, 1, 'ended older turn was not reopened or bloated')
  assert.equal(s.process.turns[0].steps[0].tools[0].callId, 'c1')
  assert.equal(s.processSummary.toolErrors, 0)
})
