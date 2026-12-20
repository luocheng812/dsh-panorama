// build/test/host-apply.test.mjs — read-only route registration contract.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { apply, name, inject } from '../index.js'
import { makeCtx } from './host-helpers.mjs'

test('apply registers exactly one owner-authenticated GET route and unwinds via ctx.effect', async () => {
  let registered = null
  let effectLabel = null
  let disposed = false
  const ctx = {
    get(n) {
      return n === 'connection'
        ? {
            fetch: {
              register(route) {
                registered = route
                return () => {
                  disposed = true
                }
              }
            }
          }
        : undefined
    },
    effect(fn, label) {
      effectLabel = label
      return fn()
    }
  }
  apply(ctx)
  assert.equal(name, 'dsh-view-overview')
  assert.deepEqual(inject, ['connection'])
  assert.ok(registered, 'fetch route registered')
  assert.equal(registered.path, '/api/dsh-view-overview/snapshot')
  assert.deepEqual(registered.methods, ['GET'])
  assert.equal(registered.requestBody, 'buffered')
  assert.equal(typeof registered.fetch, 'function')
  assert.match(effectLabel, /read-only snapshot route/)
  assert.equal(typeof disposed, 'boolean')
})

test('route handler returns a no-store JSON snapshot and 500 on failure', async () => {
  let handler = null
  const { ctx: inner } = makeCtx([{ events: [], seq: 0 }])
  const ctx = {
    get(n) {
      if (n === 'connection')
        return {
          fetch: {
            register(route) {
              handler = route.fetch
            }
          }
        }
      return inner.get(n)
    },
    effect(fn) {
      fn()
    }
  }
  apply(ctx)
  const res = await handler({ signal: new AbortController().signal })
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('cache-control'), 'no-store')
  const body = await res.json()
  assert.ok(Array.isArray(body.sessions) && Array.isArray(body.timeline))
  assert.ok(body.stats && body.activity)
  // A throwing service must yield a JSON 500, not an exception.
  const bad = {
    get(n) {
      if (n === 'connection')
        return {
          fetch: {
            register(route) {
              handler = route.fetch
            }
          }
        }
      if (n === 'agents')
        return {
          list() {
            throw new Error('boom')
          },
          turnBoundaryOf() {
            return null
          }
        }
      return undefined
    },
    effect(fn) {
      fn()
    }
  }
  apply(bad)
  const err = await handler({ signal: new AbortController().signal })
  assert.equal(err.status, 500)
  assert.equal(err.headers.get('cache-control'), 'no-store')
  const errBody = await err.json()
  assert.equal(errBody.ok, false)
  assert.equal(errBody.error, 'boom')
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
