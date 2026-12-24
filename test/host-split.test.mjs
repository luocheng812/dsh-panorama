// test/host-split.test.mjs — regression coverage for the split host collectors.
// Exercises the helper boundaries crossed by collectOverview: pending prompts,
// implicit turn ends, model selection, boundary-only open turns, stale results,
// late PTC dispatch children and job/workspace assembly.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collectOverview } from '../index.js'
import { makeCtx, makeSession, NOW, turnStart, turnEnd, stepStart, stepEnd, assistant, toolCall, toolResult, userMessage } from './host-helpers.mjs'

test('pending user prompt, implicit turn end, model/selection and request/context are folded', async () => {
  const events = []
  let seq = 0
  events.push(userMessage(seq++, NOW - 9000, undefined, 'queued prompt'))
  events.push(turnStart(seq++, NOW - 8500, 1))
  events.push(stepStart(seq++, NOW - 8000, 1, 1))
  events.push({ type: 'model/selection', seq: seq++, time: NOW - 7900, data: { provider: 'p', model: 'm1', reasoningEffort: 'high' } })
  events.push({ type: 'request/context', seq: seq++, time: NOW - 7800, data: { contextWindow: 64000 } })
  events.push(assistant(seq++, NOW - 7500, 1, 1))
  events.push(turnStart(seq++, NOW - 7000, 2))
  events.push(userMessage(seq++, NOW - 6900, 2, 'second prompt'))
  events.push(stepStart(seq++, NOW - 6800, 2, 1))
  events.push(stepEnd(seq++, NOW - 6700, 2, 1))
  events.push(turnEnd(seq++, NOW - 6000, 2))
  const sm = makeSession({ id: 'MODEL', events, seq })
  const { ctx } = makeCtx([sm])
  const snap = await collectOverview(ctx, NOW)
  const s = snap.sessions[0]
  assert.equal(s.model.model, 'm1')
  assert.equal(s.model.reasoningEffort, 'high')
  assert.equal(s.model.contextWindow, 64000)
  const t1 = s.process.turns.find((t) => t.turn === 1)
  const t2 = s.process.turns.find((t) => t.turn === 2)
  assert.equal(t1.endedAt, NOW - 7000, 'turn/start implicitly ends an open earlier turn')
  assert.equal(t1.state, 'done')
  assert.equal(t1.userPreview, 'queued prompt', 'pending prompt attaches to the turn that opens')
  assert.equal(t2.userPreview, 'second prompt')
})

test('request/context without a model updates the existing model context window', async () => {
  const events = []
  let seq = 0
  events.push(turnStart(seq++, NOW - 8000, 1))
  events.push(stepStart(seq++, NOW - 7900, 1, 1))
  events.push(assistant(seq++, NOW - 7800, 1, 1))
  events.push({ type: 'request/context', seq: seq++, time: NOW - 7700, data: { contextWindow: 50000 } })
  events.push(stepEnd(seq++, NOW - 7600, 1, 1))
  events.push(turnEnd(seq++, NOW - 7500, 1))
  const sm = makeSession({ id: 'CTX', events, seq })
  const { ctx } = makeCtx([sm])
  const snap = await collectOverview(ctx, NOW)
  assert.equal(snap.sessions[0].model.contextWindow, 50000)
})

test('late PTC dispatch without a dispatch-start still attaches a partial child', async () => {
  const events = []
  let seq = 0
  events.push(turnStart(seq++, NOW - 5000, 1))
  events.push(stepStart(seq++, NOW - 4900, 1, 1))
  events.push(toolCall(seq++, NOW - 4800, 1, 1, 'root', 'run_code', '{"code":"x"}'))
  events.push({
    type: 'tool/ptc-dispatch',
    seq: seq++,
    time: NOW - 4700,
    data: { rootCallId: 'root', subCallId: 'late', name: 'pwsh', arguments: { command: 'echo hi' }, isError: false }
  })
  events.push(toolResult(seq++, NOW - 4600, 1, 1, 'root'))
  events.push(stepEnd(seq++, NOW - 4500, 1, 1))
  events.push(turnEnd(seq++, NOW - 4400, 1))
  const sm = makeSession({ id: 'PTC-LATE', events, seq })
  const { ctx } = makeCtx([sm])
  const snap = await collectOverview(ctx, NOW)
  const child = snap.sessions[0].process.turns[0].steps[0].tools[0].children[0]
  assert.equal(child.name, 'pwsh')
  assert.equal(child.startedAt, null)
  assert.equal(child.endedAt, NOW - 4700)
  assert.equal(child.durationMs, null)
})

test('a stale tool result after an ended turn creates no ghost turn or step', async () => {
  const events = []
  let seq = 0
  events.push(turnStart(seq++, NOW - 5000, 1))
  events.push(stepStart(seq++, NOW - 4900, 1, 1))
  events.push(toolCall(seq++, NOW - 4800, 1, 1, 'c1', 'read'))
  events.push(toolResult(seq++, NOW - 4700, 1, 1, 'c1'))
  events.push(stepEnd(seq++, NOW - 4600, 1, 1))
  events.push(turnEnd(seq++, NOW - 4500, 1))
  events.push({ type: 'tool/result', seq: seq++, time: NOW - 4000, data: { message: { source: { callId: 'ghost' }, isError: false, content: [{ type: 'text', text: 'stale' }] } } })
  events.push({ type: 'tool/result', seq: seq++, time: NOW - 3900, data: { turn: 99, message: { source: { callId: 'ghost2' }, isError: false, content: [] } } })
  events.push({ type: 'tool/result', seq: seq++, time: NOW - 3800, data: { turn: 0, message: { source: { callId: 'ghost3' }, isError: false, content: [] } } })
  const sm = makeSession({ id: 'STALE', events, seq })
  const { ctx } = makeCtx([sm])
  const snap = await collectOverview(ctx, NOW)
  const s = snap.sessions[0]
  assert.equal(s.process.turns.length, 1)
  assert.equal(s.process.stepCount, 1)
  assert.equal(s.process.turns[0].steps[0].tools.length, 1)
})

test('boundary-only open turn becomes a synthetic partial turn and step', async () => {
  const events = []
  let seq = 0
  events.push(turnStart(seq++, NOW - 9000, 1))
  events.push(stepStart(seq++, NOW - 8900, 1, 1))
  events.push(stepEnd(seq++, NOW - 8800, 1, 1))
  events.push(turnEnd(seq++, NOW - 8700, 1))
  const sm = makeSession({ id: 'BOUND', events, seq })
  const { ctx } = makeCtx([sm], { boundaryFor: () => ({ openTurnStartSeq: 77, lastStepBoundary: { kind: 'start' } }) })
  const snap = await collectOverview(ctx, NOW)
  const s = snap.sessions[0]
  assert.equal(s.process.turns.length, 2)
  const synthetic = s.process.turns[1]
  assert.equal(synthetic.turn, -1)
  assert.equal(synthetic.partial, true)
  assert.equal(synthetic.state, 'running')
  assert.equal(synthetic.steps.length, 1)
  assert.equal(synthetic.steps[0].step, -1)
  assert.equal(synthetic.steps[0].partial, true)
})

test('workspaces, archived ids, owned jobs and background start time assemble once', async () => {
  const sm = makeSession({ id: 'W1', events: [], seq: 0 })
  const built = makeCtx([sm], {
    noAgents: true,
    workspaces: [{ id: 'w1', title: 'WS', path: 'C:\\work\\demo\\' }],
    jobs: [{ id: 'j1', kind: 'shell', label: 'Job One', status: 'running', progress: '50%', detail: 'work', owner: 'W1', startedAt: NOW - 4000, finishedAt: 0 }]
  })
  const base = built.ctx.get.bind(built.ctx)
  /** @type {{ get: (name: string) => unknown }} */
  const ctx = {
    get: (name) => (name === 'workspaceRegistry' ? { list: () => [{ id: 'w1', title: 'WS', path: 'C:\\work\\demo\\' }], archivedSessionIds: () => ['W1'] } : base(name))
  }
  const snap = await collectOverview(ctx, NOW)
  const s = snap.sessions[0]
  assert.deepEqual(snap.workspaces, [{ id: 'w1', title: 'WS', path: 'C:\\work\\demo\\' }])
  assert.equal(s.workspaceId, 'w1')
  assert.equal(s.archived, true)
  assert.equal(s.status, 'background')
  assert.equal(s.activeSince, NOW - 4000)
  assert.equal(s.jobs.length, 1)
  assert.equal(s.jobs[0].id, 'j1')
  assert.equal(s.jobs[0].owner, 'W1')
  assert.equal(snap.jobs.length, 1)
  assert.equal(snap.jobs[0].owner, 'W1')
  assert.equal(snap.stats.runningJobs, 1)
  assert.equal(snap.stats.backgroundSessions, 1)
})

test('an unanswered approval makes the session waiting and anchors activeSince', async () => {
  const events = []
  let seq = 0
  events.push(turnStart(seq++, NOW - 8000, 1))
  events.push(stepStart(seq++, NOW - 7900, 1, 1))
  events.push({ type: 'approval/asked', seq: seq++, time: NOW - 7500, data: { id: 'a1', toolName: 'bash', reason: 'needs approval' } })
  const sm = makeSession({ id: 'WAIT', events, seq })
  const { ctx } = makeCtx([sm])
  const snap = await collectOverview(ctx, NOW)
  const s = snap.sessions[0]
  assert.equal(s.status, 'waiting')
  assert.equal(s.activeSince, NOW - 7500)
  assert.equal(snap.stats.waitingSessions, 1)
  assert.equal(snap.stats.pendingApprovals, 1)
})
