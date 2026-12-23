// test/host-apply.test.mjs — route registration contract for snapshot + DSH config routes.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { apply, name, inject } from '../index.js'
import { makeCtx } from './host-helpers.mjs'

function installConnection(ctx) {
  const routes = new Map()
  const get = ctx.get.bind(ctx)
  ctx.get = (n) =>
    n === 'connection'
      ? {
          fetch: {
            register(route) {
              routes.set(route.path, route)
              return () => {}
            }
          }
        }
      : get(n)
  return routes
}

function captureRoutes(ctx) {
  const labels = []
  const disposers = []
  const routes = installConnection(ctx)
  const proxy = {
    get(n) {
      return ctx.get(n)
    },
    effect(fn, label) {
      labels.push(label)
      const dispose = fn()
      if (typeof dispose === 'function') disposers.push(dispose)
      return dispose
    }
  }
  apply(proxy)
  return { routes, labels, disposers }
}

test('apply registers a GET snapshot route and a GET/POST config route, each unwound via ctx.effect', () => {
  let disposed = 0
  const { ctx } = makeCtx([{ events: [], seq: 0 }])
  const anyCtx = /** @type {any} */ (ctx)
  const get = anyCtx.get.bind(anyCtx)
  anyCtx.get = (n) =>
    n === 'connection'
      ? {
          fetch: {
            register() {
              return () => {
                disposed++
              }
            }
          }
        }
      : get(n)
  const labels = []
  const disposers = []
  const proxy = {
    get: (n) => ctx.get(n),
    effect(fn, label) {
      labels.push(label)
      const dispose = fn()
      if (typeof dispose === 'function') disposers.push(dispose)
      return dispose
    }
  }
  apply(proxy)
  assert.equal(name, 'dsh-panorama')
  assert.deepEqual(inject, ['connection'])
  assert.equal(labels.length, 2, 'two effect-scoped routes')
  assert.match(labels[0], /snapshot route/)
  assert.match(labels[1], /DSH config route/)
  assert.equal(disposers.length, 2, 'each route hands back a disposer')
  for (const dispose of disposers) dispose()
  assert.equal(disposed, 2, 'unwinding both effects disposes both routes')
})

test('registered routes are exact, buffered, and path-addressed', () => {
  const { ctx } = makeCtx([{ events: [], seq: 0 }])
  const { routes, labels } = captureRoutes(ctx)
  assert.deepEqual([...routes.keys()].sort(), ['/api/dsh-panorama/config', '/api/dsh-panorama/snapshot'])
  const snap = routes.get('/api/dsh-panorama/snapshot')
  assert.deepEqual(snap.methods, ['GET'])
  assert.equal(snap.requestBody, 'buffered')
  assert.equal(typeof snap.fetch, 'function')
  const cfg = routes.get('/api/dsh-panorama/config')
  assert.deepEqual(cfg.methods, ['GET', 'POST'])
  assert.equal(cfg.requestBody, 'buffered')
  assert.equal(typeof cfg.fetch, 'function')
  assert.equal(labels.length, 2)
})

test('snapshot route returns a no-store JSON snapshot and 500 on failure', async () => {
  const { ctx: inner } = makeCtx([{ events: [], seq: 0 }])
  const { routes } = captureRoutes(inner)
  const handler = routes.get('/api/dsh-panorama/snapshot').fetch
  const res = await handler({ signal: new AbortController().signal })
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('cache-control'), 'no-store')
  const body = await res.json()
  assert.ok(Array.isArray(body.sessions) && Array.isArray(body.timeline))
  assert.ok(body.stats && body.activity)
  // A throwing service must yield a JSON 500, not an exception.
  const bad = {
    get(n) {
      if (n === 'agents')
        return {
          list() {
            throw new Error('boom')
          },
          turnBoundaryOf() {
            return null
          }
        }
      return inner.get(n)
    },
    effect(fn) {
      fn()
    }
  }
  const { routes: badRoutes } = captureRoutes(bad)
  const err = await badRoutes.get('/api/dsh-panorama/snapshot').fetch({ signal: new AbortController().signal })
  assert.equal(err.status, 500)
  assert.equal(err.headers.get('cache-control'), 'no-store')
  const errBody = await err.json()
  assert.equal(errBody.ok, false)
  assert.equal(errBody.error, 'boom')
})

test('config route GET is safe without services and POST refuses missing settings', async () => {
  const { ctx } = makeCtx([{ events: [], seq: 0 }])
  const { routes } = captureRoutes(ctx)
  const handler = routes.get('/api/dsh-panorama/config').fetch
  const get = await handler(new Request('http://localhost/api/dsh-panorama/config'))
  assert.equal(get.status, 200)
  assert.equal(get.headers.get('cache-control'), 'no-store')
  const body = await get.json()
  assert.equal(body.available, false)
  assert.equal(body.reason, 'service-unavailable')
  const post = await handler(
    new Request('http://localhost/api/dsh-panorama/config', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ns: 'x', expectedRevision: 0, ops: [] })
    })
  )
  assert.equal(post.status, 503)
  assert.equal((await post.json()).error.code, 'unavailable')
})

test('apply is a no-op when connection.fetch.register is unavailable', () => {
  assert.doesNotThrow(() =>
    apply({
      get() {
        return undefined
      },
      effect() {
        throw new Error('must not run effect')
      }
    })
  )
  assert.doesNotThrow(() =>
    apply({
      get() {
        return { fetch: {} }
      },
      effect() {
        throw new Error('must not run effect')
      }
    })
  )
})
