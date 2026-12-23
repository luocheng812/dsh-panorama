// build/test/host-coverage.test.mjs — v2.2 read-only coverage domains (automation / plugins / mcp).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { apply } from '../index.js'
import { makeCtx } from './host-helpers.mjs'

function makeSnapshotCtx(services = {}) {
  let handler = null
  const { ctx: inner } = makeCtx([{ events: [], seq: 0 }])
  const ctx = {
    get(n) {
      if (n === 'connection')
        return {
          fetch: {
            register(route) {
              if (route.path === '/api/dsh-panorama/snapshot') handler = route.fetch
            }
          }
        }
      if (Object.prototype.hasOwnProperty.call(services, n)) return services[n]
      return inner.get(n)
    },
    effect(fn) {
      fn()
    }
  }
  apply(ctx)
  return async () => {
    const res = await handler({ signal: new AbortController().signal })
    assert.equal(res.status, 200)
    return res.json()
  }
}

test('coverage domains degrade to available:false when services are absent (not an empty list)', async () => {
  const snap = await makeSnapshotCtx()()
  for (const key of ['automation', 'plugins', 'mcp']) {
    assert.equal(snap[key].available, false, key + ' unavailable')
    assert.equal(snap[key].reason, 'service-unavailable')
    assert.equal(snap[key].total, 0)
  }
  assert.deepEqual(snap.automation.items, [])
  assert.deepEqual(snap.plugins.diagnostics, [])
  assert.deepEqual(snap.mcp.items, [])
})

test('automation catalog is summarised read-only without prompts', async () => {
  let called = 0
  const schedule = {
    async catalog() {
      called += 1
      return [
        { id: 'a1', title: '每日巡检', status: 'active', kind: 'daily', scheduledAt: '2026-12-21T01:00:00.000Z', prompt: 'SECRET PROMPT', executionActive: true },
        { id: 'a2', title: '周报', status: 'active', kind: 'weekly', scheduledAt: '2026-12-22T01:00:00.000Z', prompt: 'SECRET' },
        { id: 'a3', title: '旧任务', status: 'ended', kind: 'at', scheduledAt: '2026-12-01T01:00:00.000Z' },
        { id: 'a4', title: '暂停', status: 'paused', kind: 'every', scheduledAt: 'bad-date' }
      ]
    }
  }
  const snap = await makeSnapshotCtx({ schedule })()
  assert.equal(called, 1)
  const a = snap.automation
  assert.equal(a.available, true)
  assert.equal(a.total, 4)
  assert.equal(a.active, 2)
  assert.equal(a.paused, 1)
  assert.equal(a.ended, 1)
  assert.equal(a.executionActive, 1)
  assert.equal(a.nextRunAt, Date.parse('2026-12-21T01:00:00.000Z'))
  assert.equal(a.nextRunTitle, '每日巡检')
  assert.equal(a.items.length, 3)
  assert.equal(a.items[0].scheduledAt, Date.parse('2026-12-21T01:00:00.000Z'))
  assert.equal('prompt' in a.items[0], false)
  assert.equal(JSON.stringify(snap.automation).includes('SECRET'), false, 'prompt text is never exposed')
})

test('plugins and mcp expose counts, failed diagnostics and tool totals', async () => {
  const inv = {
    async list() {
      return {
        entries: [
          { entryId: 'include:a', moduleName: '@x/a', enabled: true, fiberPhase: 'active' },
          { entryId: 'include:b', moduleName: '@x/b', enabled: false, fiberPhase: null },
          { entryId: 'include:c', moduleName: '@x/c', enabled: true, fiberPhase: 'failed', diagnostic: 'boom' }
        ]
      }
    }
  }
  const mcpManager = {
    list() {
      return [
        { name: 'alpha', configured: true, status: { state: 'connected', toolCount: 7 } },
        { name: 'beta', configured: true, status: { state: 'connected', toolCount: 2 } },
        { name: 'gamma', configured: true, status: { state: 'reconnecting', lastError: 'SECRET' } },
        { name: 'delta', configured: false, status: { state: 'disabled' } },
        { name: 'eps', configured: true, status: { state: 'failed', lastError: 'SECRET' } }
      ]
    }
  }
  const snap = await makeSnapshotCtx({ pluginInventory: inv, mcpManager })()
  assert.equal(snap.plugins.available, true)
  assert.equal(snap.plugins.total, 3)
  assert.equal(snap.plugins.enabled, 2)
  assert.equal(snap.plugins.disabled, 1)
  assert.equal(snap.plugins.failed, 1)
  assert.equal(snap.plugins.diagnostics[0].entryId, 'include:c')
  assert.equal(snap.plugins.diagnostics[0].diagnostic, 'boom')
  const m = snap.mcp
  assert.equal(m.available, true)
  assert.equal(m.total, 5)
  assert.equal(m.connected, 2)
  assert.equal(m.reconnecting, 1)
  assert.equal(m.failed, 1)
  assert.equal(m.disabled, 1)
  assert.equal(m.tools, 9)
  assert.equal(JSON.stringify(m).includes('SECRET'), false, 'lastError is never exposed')
})

test('a throwing coverage service yields available:false reason:error without failing the snapshot', async () => {
  const bad = {
    async catalog() {
      throw new Error('catalog boom')
    },
    list() {
      throw new Error('boom')
    }
  }
  const snap = await makeSnapshotCtx({ schedule: bad, pluginInventory: bad, mcpManager: bad })()
  assert.equal(snap.automation.available, false)
  assert.equal(snap.automation.reason, 'error')
  assert.equal(snap.plugins.available, false)
  assert.equal(snap.plugins.reason, 'error')
  assert.equal(snap.mcp.available, false)
  assert.equal(snap.mcp.reason, 'error')
  assert.ok(Array.isArray(snap.sessions))
})
