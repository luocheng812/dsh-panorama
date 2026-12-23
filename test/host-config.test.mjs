// test/host-config.test.mjs — Host Config schema + effective limit plumbing.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Config, apply, collectOverview } from '../index.js'
import { DEFAULT_CONFIG, resolveConfig } from '../host/config.js'
import { makeCtx, makeSession, NOW, turnStart, stepStart, assistant, stepEnd, turnEnd } from './host-helpers.mjs'

/** @returns {any} */
const validateConfig = (value) => Config['~standard'].validate(value)

test('Config is a native schemastery schema with defaults and bounds', () => {
  assert.equal(Reflect.get(Config, Symbol.for('schemastery')), true)
  assert.equal(Config.type, 'object')
  const ok = validateConfig({})
  assert.equal(ok.issues, undefined)
  assert.deepEqual(ok.value, DEFAULT_CONFIG)
  assert.equal(validateConfig({ readWindow: 200 }).value.readWindow, 200)
  const bad = validateConfig({ readWindow: 1 })
  assert.ok(Array.isArray(bad.issues) && bad.issues.length === 1)
  assert.match(bad.issues[0].message, /readWindow/)
})

test('resolveConfig clamps and falls back without the Loader', () => {
  assert.deepEqual(resolveConfig(undefined), DEFAULT_CONFIG)
  assert.deepEqual(resolveConfig(null), DEFAULT_CONFIG)
  assert.equal(resolveConfig({ maxTurns: 999 }).maxTurns, 20)
  assert.equal(resolveConfig(/** @type {any} */ ({ previewMax: 'x' })).previewMax, DEFAULT_CONFIG.previewMax)
  assert.equal(resolveConfig({ maxSteps: 0 }).maxSteps, 1)
})

test('collectOverview accepts a config and honors readWindow/maxSteps/maxTurns', async () => {
  const events = [
    turnStart(1, NOW - 5000, 1),
    stepStart(2, NOW - 4900, 1, 1),
    assistant(3, NOW - 4800, 1, 1, { text: 'hello' }),
    stepEnd(4, NOW - 4700, 1, 1),
    turnEnd(5, NOW - 4600, 1),
    turnStart(6, NOW - 4000, 2),
    stepStart(7, NOW - 3900, 2, 1),
    assistant(8, NOW - 3800, 2, 1, { text: 'again' }),
    stepEnd(9, NOW - 3700, 2, 1),
    turnEnd(10, NOW - 3600, 2)
  ]
  const sm = makeSession({ id: 'CFG', events, seq: 10 })
  const { ctx } = makeCtx([sm])
  const snap = await collectOverview(ctx, NOW, undefined, { readWindow: 5, maxTurns: 1, maxSteps: 1 })
  const s = snap.sessions[0]
  assert.equal(s.process.maxTurns, 1)
  assert.equal(s.process.maxSteps, 1)
  assert.ok(s.process.turns.length <= 1)
  assert.ok(s.process.stepCount <= 1)
  assert.equal(s.process.truncated, true)
})

test('apply passes the resolved config to the snapshot route', async () => {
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
      return inner.get(n)
    },
    effect(fn) {
      fn()
    }
  }
  apply(ctx, { maxTurns: 2, maxSteps: 3 })
  const res = await handler({ signal: new AbortController().signal })
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.equal(body.sessions[0].process.maxTurns, 2)
  assert.equal(body.sessions[0].process.maxSteps, 3)
})
