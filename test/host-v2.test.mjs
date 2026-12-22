// build/test/host-v2.test.mjs — schema v2 data layer: todos, goal, worktree,
// boundaries, subagent summary, skills/models domains, and inject separation.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collectOverview } from '../index.js'
import { makeCtx, makeSession, NOW, turnStart, stepStart, assistant, toolCall, toolResult, stepEnd, turnEnd } from './host-helpers.mjs'

const valuesWith = (extra) => () => ({ title: 'Demo', tokenUsage: { uncachedInputTokens: 1, outputTokens: 2, cacheReadTokens: 3, cacheWriteTokens: 4 }, ...extra })

test('schema v2 snapshot carries todo, goal and worktree projections verbatim (sanitized)', async () => {
  const sm = makeSession({ id: 'V2', events: [], seq: 0 })
  const { ctx } = makeCtx([sm], {
    valuesFor: valuesWith({
      todos: [
        { content: 'Read the code', status: 'completed' },
        { content: 'Write plan', status: 'in_progress' },
        { content: 'Implement', status: 'pending' }
      ],
      goal: {
        goal: { id: 'g1', revision: 3, objective: 'Finish Phase 3', phase: 'active', maxGoalRounds: 12 },
        roundsStarted: 2,
        createdAt: 100,
        updatedAt: 200
      },
      worktree: [{ worktree: { path: 'C:\\wt\\x', branch: 'feat/x', baseCommit: 'abc', repositoryRoot: 'C:\\repo' }, owned: true }]
    })
  })
  const snap = await collectOverview(ctx, NOW)
  assert.equal(snap.schemaVersion, 2)
  const s = snap.sessions[0]
  assert.deepEqual(s.todos, [
    { content: 'Read the code', status: 'completed' },
    { content: 'Write plan', status: 'in_progress' },
    { content: 'Implement', status: 'pending' }
  ])
  assert.equal(s.goal.objective, 'Finish Phase 3')
  assert.equal(s.goal.phase, 'active')
  assert.equal(s.goal.roundsStarted, 2)
  assert.equal(s.goal.maxGoalRounds, 12)
  assert.equal(s.boundaries.worktrees[0].branch, 'feat/x')
  assert.equal(s.boundaries.worktrees[0].path, 'C:\\wt\\x')
})

test('missing todo/goal projections stay null; blocked goal keeps its reason', async () => {
  const a = makeSession({ id: 'NONE', events: [], seq: 0 })
  const b = makeSession({ id: 'BLOCKED', events: [], seq: 0 })
  const { ctx } = makeCtx([a, b], {
    valuesFor: (s) =>
      s.id === 'BLOCKED'
        ? {
            title: 'B',
            goal: {
              goal: { id: 'g2', revision: 1, objective: 'x', phase: 'blocked', maxGoalRounds: 3, blockedReason: { code: 'waiting', message: 'needs approval' } },
              roundsStarted: 1,
              createdAt: 1,
              updatedAt: 2
            }
          }
        : { title: 'A' }
  })
  const snap = await collectOverview(ctx, NOW)
  const none = snap.sessions.find((x) => x.id === 'NONE')
  assert.equal(none.todos, null)
  assert.equal(none.goal, null)
  const blocked = snap.sessions.find((x) => x.id === 'BLOCKED')
  assert.equal(blocked.goal.phase, 'blocked')
  assert.deepEqual(blocked.goal.blockedReason, { code: 'waiting', message: 'needs approval' })
  assert.equal(blocked.todos, null)
})

test('boundaries count compactions once per compaction id and window truncation', async () => {
  const events = []
  let seq = 0
  events.push(turnStart(seq++, NOW - 5000, 1))
  events.push(stepStart(seq++, NOW - 4900, 1, 1))
  events.push(assistant(seq++, NOW - 4800, 1, 1))
  events.push(toolCall(seq++, NOW - 4700, 1, 1, 'c1', 'read'))
  events.push(toolResult(seq++, NOW - 4600, 1, 1, 'c1', { isError: true }))
  events.push(stepEnd(seq++, NOW - 4500, 1, 1))
  events.push(turnEnd(seq++, NOW - 4400, 1))
  events.push({ type: 'compaction/start', seq: seq++, time: NOW - 4000, data: { compactionId: 'cmp1', turn: null } })
  events.push({ type: 'compaction/start', seq: seq++, time: NOW - 3900, data: { compactionId: 'cmp1', turn: null } })
  events.push({ type: 'compaction/start', seq: seq++, time: NOW - 3800, data: { compactionId: 'cmp2', turn: null } })
  for (let i = 0; i < 50; i++) events.push({ type: 'noop/fill', seq: seq++, time: NOW - 3000 + i, data: {} })
  const sm = makeSession({ id: 'BND', events, seq })
  const { ctx } = makeCtx([sm])
  const snap = await collectOverview(ctx, NOW)
  const s = snap.sessions[0]
  assert.equal(s.boundaries.compactions, 2, 'same compactionId counted once')
  assert.equal(s.boundaries.failedSteps, 1)
  assert.equal(s.boundaries.eventsRead, events.length)
  assert.equal(s.boundaries.truncated, false)
  assert.deepEqual(s.boundaries.worktrees, [])
})

test('subagent summary lists direct children with active count and caps the list', async () => {
  const parent = makeSession({ id: 'P', events: [], seq: 0 })
  const kids = []
  for (let i = 0; i < 25; i++) kids.push(makeSession({ id: 'k' + i, events: [], seq: 0, header: { parentSession: 'P', origin: 'subagent' } }))
  const built = makeCtx([parent, ...kids], { status: 'running' })
  const ctx = built.ctx
  const base = ctx.get.bind(ctx)
  const records = built.sessions.map((s) => ({
    header: { id: s.id, cwd: s.header.cwd, createdAt: s.header.createdAt, title: s.header.title, origin: s.header.origin, parentSession: s.header.parentSession },
    live: true
  }))
  ctx.get = (name) => (name === 'sessionQuery' ? { listSessions: async () => records } : base(name))
  const snap = await collectOverview(ctx, NOW)
  const p = snap.sessions.find((x) => x.id === 'P')
  assert.equal(p.subagents.total, 25)
  assert.equal(p.subagents.children.length, 20, 'capped at 20')
  assert.ok(p.subagents.children.every((c) => c.id.startsWith('k')))
})

test('skills and models domains report available:false honestly when services are absent', async () => {
  const sm = makeSession({ id: 'X', events: [], seq: 0 })
  const { ctx } = makeCtx([sm])
  const snap = await collectOverview(ctx, NOW)
  assert.equal(snap.skills.available, false)
  assert.equal(snap.skills.reason, 'service-unavailable')
  assert.equal(snap.models.available, false)
  assert.equal(snap.models.reason, 'service-unavailable')
})

test('skills and models domains read optional services and stay isolated on errors', async () => {
  const sm = makeSession({ id: 'Y', events: [], seq: 0 })
  const { ctx } = makeCtx([sm])
  const base = ctx.get.bind(ctx)
  ctx.get = /** @type {any} */ (
    (name) => {
      if (name === 'skills')
        return {
          list: async () => [
            { name: 'a', description: 'd', provider: 'p1', source: { kind: 'fs' } },
            { name: 'b', description: '', provider: 'p1' },
            { name: 'c', provider: 'p2' }
          ]
        }
      if (name === 'llm') return { listProviders: () => [{ id: 'p1', name: 'P1' }], listModels: async () => [{ provider: 'p1', id: 'm1', name: 'M1' }] }
      return base(name)
    }
  )
  const snap = await collectOverview(ctx, NOW)
  assert.equal(snap.skills.available, true)
  assert.equal(snap.skills.total, 3)
  assert.deepEqual(snap.skills.byProvider, [
    { provider: 'p1', count: 2 },
    { provider: 'p2', count: 1 }
  ])
  assert.equal(snap.skills.items[0].name, 'a')
  assert.equal(snap.models.available, true)
  assert.equal(snap.models.total, 1)
  assert.equal(snap.models.providers[0].id, 'p1')
  assert.equal(snap.models.items[0].id, 'm1')

  // A throwing skills service must not fail the snapshot.
  const { ctx: ctx2 } = makeCtx([sm])
  const base2 = ctx2.get.bind(ctx2)
  ctx2.get = (name) =>
    name === 'skills'
      ? {
          list: async () => {
            throw new Error('nope')
          }
        }
      : base2(name)
  const snap2 = await collectOverview(ctx2, NOW)
  assert.equal(snap2.skills.available, false)
  assert.equal(snap2.skills.reason, 'error')
  assert.equal(snap2.models.available, false)
})

test('collectOverview accepts injected core services without ctx.get for them', async () => {
  const sm = makeSession({ id: 'INJ', events: [], seq: 0 })
  const { ctx } = makeCtx([sm])
  let coreCalls = 0
  const orig = ctx.get.bind(ctx)
  ctx.get = (name) => {
    if (['agents', 'sessions', 'sessionQuery', 'sessionProjections', 'jobs', 'workspaceRegistry'].includes(name)) coreCalls++
    return orig(name)
  }
  const services = {
    agents: orig('agents'),
    sessions: orig('sessions'),
    sessionQuery: orig('sessionQuery'),
    sessionProjections: orig('sessionProjections'),
    jobs: orig('jobs'),
    workspaceRegistry: orig('workspaceRegistry')
  }
  const snap = await collectOverview(ctx, NOW, services)
  assert.equal(snap.sessions.length, 1)
  assert.equal(coreCalls, 0, 'injected core services must not be re-read from ctx.get')
})

// ── v3.3: deliverables (deliverables/presented + workspace/changes) ──────
test('deliverables: presented files and workspace/changes summaries are read-only facts', async () => {
  const events = [
    {
      type: 'deliverables/presented',
      seq: 1,
      time: NOW - 5000,
      data: { turn: 1, files: [{ path: 'C:\\work\\a.md', description: 'report' }, { path: 'C:\\work\\a.md', description: 'dup' }, { path: 'C:\\work\\b.svg' }] }
    },
    { type: 'workspace/changes', seq: 2, time: NOW - 4000, data: { turn: 1 } }
  ]
  const sm = makeSession({ id: 'DEL', events, seq: 3 })
  const { ctx } = makeCtx([sm])
  const orig = ctx.get.bind(ctx)
  ctx.get = /** @type {any} */ (
    (name) => {
      if (name === 'workspaceChanges')
        return {
          summary: (sid, seq) =>
            sid === 'DEL' && seq === 2
              ? {
                  turn: 1,
                  total: 2,
                  added: 12,
                  deleted: 3,
                  files: [
                    { path: 'src/a.js', added: 10, deleted: 1 },
                    { path: 'src/b.js', added: 2, deleted: 2 }
                  ]
                }
              : undefined
        }
      return orig(name)
    }
  )
  const snap = await collectOverview(ctx, NOW)
  const d = snap.sessions.find((x) => x.id === 'DEL').deliverables
  assert.equal(d.available, true)
  assert.equal(d.totalFiles, 2, 'presented paths are deduplicated')
  assert.deepEqual(d.files[0], { path: 'C:\\work\\a.md', description: 'report' })
  assert.equal(d.changes.length, 1)
  assert.equal(d.changes[0].seq, 2)
  assert.equal(d.changes[0].total, 2)
  assert.equal(d.changes[0].added, 12)
  assert.equal(d.changes[0].files[0].path, 'src/a.js')
  assert.equal(d.totalAdded, 12)
  assert.equal(d.totalDeleted, 3)
})

test('deliverables: absent workspaceChanges service still lists presented files, and no events yields empty facts', async () => {
  const events = [{ type: 'deliverables/presented', seq: 5, time: NOW - 1000, data: { files: [{ path: 'D:\\out\\x.md' }] } }]
  const sm = makeSession({ id: 'DEL2', events, seq: 6 })
  const { ctx } = makeCtx([sm])
  const snap = await collectOverview(ctx, NOW)
  const d = snap.sessions.find((x) => x.id === 'DEL2').deliverables
  assert.equal(d.available, true)
  assert.equal(d.totalFiles, 1)
  assert.equal(d.changes.length, 0)

  const sm3 = makeSession({ id: 'EMPTY', events: [], seq: 0 })
  const { ctx: ctx3 } = makeCtx([sm3])
  const snap3 = await collectOverview(ctx3, NOW)
  const d3 = snap3.sessions.find((x) => x.id === 'EMPTY').deliverables
  assert.equal(d3.available, true)
  assert.equal(d3.totalFiles, 0)
  assert.equal(d3.changes.length, 0)
})
