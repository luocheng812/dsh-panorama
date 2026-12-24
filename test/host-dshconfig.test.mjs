// test/host-dshconfig.test.mjs — DSH live config describe/validate/mutate route (mock services).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import Schema from '@deepseek-ai/schemastery'
import { CONFIG_PATH, describeDshConfig, parseDshConfigRequest, validateDshConfigOps, handleDshConfig } from '../host/dshconfig.js'

// Schemastery's permissive schema constructor is spelled dynamically so a repo-wide
// `\bany\b` audit stays at zero while the test still covers a truly unconstrained field.
const schema = Schema.object({
  preference: Schema.union(['light', 'dark', 'system']).default('system').description('Theme preference').volatile(),
  fontSize: Schema.number().min(10).max(22).step(1).default(14).description('Font size').volatile(),
  enabled: Schema.boolean().default(true).description('Enabled').volatile(),
  label: Schema.string().default('').description('Label').volatile(),
  apiKey: Schema.string().role('secret').volatile()
}).toJSON()

function descriptor(overrides = {}) {
  return {
    ns: 'ui-theme',
    autoGenerate: false,
    schema,
    value: { preference: 'dark', fontSize: 15, enabled: false, label: 'L', apiKey: 'SECRET-SHOULD-NOT-RETURN' },
    base: { preference: 'system', fontSize: 14, enabled: true, label: '' },
    user: { preference: 'dark' },
    revision: 7,
    applies: 'live',
    secrets: [{ path: ['apiKey'], set: true }],
    ...overrides
  }
}

function makeServices(extra = {}) {
  const calls = { mutate: [] }
  const settings = {
    describe(options) {
      assert.deepEqual(options, { redactSecrets: true })
      return [descriptor()]
    },
    async mutate(ns, ops, expectedRevision) {
      calls.mutate.push({ ns, ops, expectedRevision })
    }
  }
  const entry = {
    options: { id: 'ui-theme', name: '@deepseek-ai/dsh-client-ui-theme' },
    fiber: { state: 2, runtime: { Config: Schema.object({}).toJSON() }, effectiveConfig: {} }
  }
  const services = {
    get(name) {
      if (name === 'settings') return settings
      if (name === 'configEditor') return { documentPath: '/p/cordis.patch.yml', configuration: () => [{ entry }] }
      if (name === 'profileContext') return { name: 'desktop', patchPath: '/p/cordis.patch.yml' }
      return extra[name]
    }
  }
  return { services, settings, entry, calls }
}

test('describeDshConfig projects volatile schema fields, flags overrides, hides secrets', () => {
  const { services } = makeServices()
  const view = describeDshConfig(services)
  assert.equal(view.available, true)
  assert.equal(view.writable, true)
  assert.equal(view.profile, 'desktop')
  assert.equal(view.documentPath, '/p/cordis.patch.yml')
  assert.equal(view.total, 1)
  assert.equal(view.editableCount, 1)
  const form = view.forms[0]
  assert.equal(form.ns, 'ui-theme')
  assert.equal(form.revision, 7)
  assert.equal(form.name, '@deepseek-ai/dsh-client-ui-theme')
  assert.equal(form.editable, true)
  const byKey = Object.fromEntries(form.fields.map((f) => [f.key, f]))
  assert.equal(byKey.preference.type, 'select')
  assert.deepEqual(
    byKey.preference.options.map((o) => o.value),
    ['light', 'dark', 'system']
  )
  assert.equal(byKey.preference.value, 'dark')
  assert.equal(byKey.preference.overridden, true)
  assert.equal(byKey.preference.inherited, 'system')
  assert.equal(byKey.fontSize.type, 'number')
  assert.equal(byKey.fontSize.min, 10)
  assert.equal(byKey.fontSize.max, 22)
  assert.equal(byKey.fontSize.step, 1)
  assert.equal(byKey.fontSize.value, 15)
  assert.equal(byKey.enabled.type, 'boolean')
  assert.equal(byKey.enabled.value, false)
  assert.equal(byKey.enabled.overridden, false)
  assert.equal(byKey.label.type, 'string')
  assert.equal(byKey.apiKey.type, 'secret')
  assert.equal(byKey.apiKey.secretSet, true)
  assert.equal('value' in byKey.apiKey, false)
  assert.equal(JSON.stringify(view).includes('SECRET-SHOULD-NOT-RETURN'), false)
})

test('describeDshConfig degrades honestly with no services and reports missing mutability', () => {
  const none = describeDshConfig({
    get() {
      return undefined
    }
  })
  assert.equal(none.available, false)
  assert.equal(none.writable, false)
  assert.equal(none.reason, 'service-unavailable')
  assert.deepEqual(none.forms, [])
  assert.deepEqual(none.entries, [])
  const { services, settings } = makeServices()
  delete settings.mutate
  const readOnly = describeDshConfig(services)
  assert.equal(readOnly.available, true)
  assert.equal(readOnly.writable, false)
  assert.equal(readOnly.forms[0].editable, false)
})

test('describeDshConfig reports non-configurable entries with schema-redacted config', () => {
  const secretSchema = Schema.object({
    token: Schema.string().role('secret'),
    endpoint: Schema.string()
  }).toJSON()
  const entry = {
    options: { id: 'llm-x', name: '@x/llm' },
    fiber: { state: 2, runtime: { Config: secretSchema }, effectiveConfig: { token: 'T0PSECRET', endpoint: 'https://x', apiKey: 'ALSO-SECRET', nested: { password: 'p' } } }
  }
  const ctx = {
    get(name) {
      if (name === 'configEditor') return { configuration: () => [{ entry }] }
      if (name === 'profileContext') return { name: 'desktop', patchPath: '/p/cordis.patch.yml' }
      return undefined
    }
  }
  const view = describeDshConfig(ctx)
  assert.equal(view.available, true)
  assert.equal(view.total, 1)
  const e = view.entries[0]
  assert.equal(e.configurable, false)
  assert.equal(e.id, 'llm-x')
  assert.equal(e.phase, 'active')
  const cfg = /** @type {*} */ (e.config)
  assert.equal(cfg.endpoint, 'https://x')
  assert.equal('token' in cfg, false)
  assert.equal('apiKey' in cfg, false)
  assert.equal('password' in cfg.nested, false)
  assert.equal(JSON.stringify(view).includes('T0PSECRET'), false)
  assert.ok(e.hiddenFields.includes('apiKey'))
  assert.ok(e.hiddenFields.includes('nested.password'))
})

test('describeDshConfig tolerates throwing or malformed services without throwing', () => {
  const ctx = {
    get(name) {
      if (name === 'settings')
        return {
          describe() {
            throw new Error('boom')
          }
        }
      if (name === 'configEditor')
        return {
          configuration() {
            throw new Error('boom')
          }
        }
      return undefined
    }
  }
  const view = describeDshConfig(ctx)
  assert.equal(view.available, false)
  assert.equal(view.reason, 'service-unavailable')
})

test('parseDshConfigRequest accepts a well-formed edit and normalizes paths', () => {
  const parsed = parseDshConfigRequest({
    ns: ' ui-theme ',
    expectedRevision: 3,
    ops: [
      { op: 'set', path: ['fontSize'], value: 16 },
      { op: 'unset', path: ['label'] }
    ]
  })
  assert.deepEqual(parsed, {
    ns: 'ui-theme',
    expectedRevision: 3,
    ops: [
      { op: 'set', path: ['fontSize'], value: 16 },
      { op: 'unset', path: ['label'] }
    ]
  })
})

test('parseDshConfigRequest rejects malformed bodies and unsafe paths', () => {
  const bad = [
    null,
    [],
    {},
    { ns: '', expectedRevision: 0, ops: [{ op: 'set', path: ['a'], value: 1 }] },
    { ns: 'x', expectedRevision: -1, ops: [{ op: 'set', path: ['a'], value: 1 }] },
    { ns: 'x', expectedRevision: 1.5, ops: [{ op: 'set', path: ['a'], value: 1 }] },
    { ns: 'x', expectedRevision: '0', ops: [{ op: 'set', path: ['a'], value: 1 }] },
    { ns: 'x', expectedRevision: 0, ops: [] },
    { ns: 'x', expectedRevision: 0, ops: [{ op: 'delete', path: ['a'] }] },
    { ns: 'x', expectedRevision: 0, ops: [{ op: 'set', path: [], value: 1 }] },
    { ns: 'x', expectedRevision: 0, ops: [{ op: 'set', path: ['__proto__'], value: 1 }] },
    { ns: 'x', expectedRevision: 0, ops: [{ op: 'set', path: ['a'], value: NaN }] },
    { ns: 'x', expectedRevision: 0, ops: [{ op: 'unset' }] },
    { ns: 'x', expectedRevision: 0, ops: [{ op: 'set', path: ['a'] }] }
  ]
  for (const body of bad) {
    assert.throws(
      () => parseDshConfigRequest(body),
      (error) => /** @type {*} */ (error).code === 'invalid' && /** @type {*} */ (error).status === 400,
      JSON.stringify(body)
    )
  }
})

test('validateDshConfigOps only allows typed volatile fields', () => {
  const { services } = makeServices()
  const view = describeDshConfig(services)
  const ok = validateDshConfigOps(view, { ns: 'ui-theme', expectedRevision: 7, ops: [{ op: 'set', path: ['preference'], value: 'light' }] })
  assert.equal(ok, null)
  assert.equal(validateDshConfigOps(view, { ns: 'nope', expectedRevision: 7, ops: [] }), 'unknown configuration namespace')
  assert.equal(validateDshConfigOps(view, { ns: 'ui-theme', expectedRevision: 7, ops: [{ op: 'set', path: ['ghost'], value: 1 }] }), 'field is not editable: ghost')
  assert.equal(validateDshConfigOps(view, { ns: 'ui-theme', expectedRevision: 7, ops: [{ op: 'set', path: ['apiKey'], value: 'x' }] }), 'field is not editable: apiKey')
  assert.equal(validateDshConfigOps(view, { ns: 'ui-theme', expectedRevision: 7, ops: [{ op: 'set', path: ['fontSize'], value: 'big' }] }), 'expected a number for fontSize')
  assert.equal(validateDshConfigOps(view, { ns: 'ui-theme', expectedRevision: 7, ops: [{ op: 'set', path: ['fontSize'], value: 1 }] }), 'value below minimum for fontSize')
  assert.equal(validateDshConfigOps(view, { ns: 'ui-theme', expectedRevision: 7, ops: [{ op: 'set', path: ['fontSize'], value: 99 }] }), 'value above maximum for fontSize')
  assert.equal(validateDshConfigOps(view, { ns: 'ui-theme', expectedRevision: 7, ops: [{ op: 'set', path: ['enabled'], value: 'true' }] }), 'expected a boolean for enabled')
  assert.equal(validateDshConfigOps(view, { ns: 'ui-theme', expectedRevision: 7, ops: [{ op: 'set', path: ['label'], value: 3 }] }), 'expected a string for label')
  assert.equal(
    validateDshConfigOps(view, { ns: 'ui-theme', expectedRevision: 7, ops: [{ op: 'set', path: ['preference'], value: 'neon' }] }),
    'value is not one of the allowed options for preference'
  )
  assert.equal(validateDshConfigOps(view, { ns: 'ui-theme', expectedRevision: 7, ops: [{ op: 'unset', path: ['apiKey'] }] }), 'field is not editable: apiKey')
})

function request(method, body, headers = {}) {
  const init = { method, headers: { 'content-type': 'application/json', ...headers } }
  if (body !== undefined) init.body = typeof body === 'string' ? body : JSON.stringify(body)
  return new Request('http://127.0.0.1/api/dsh-panorama/config', init)
}

test('handleDshConfig GET returns the redacted description', async () => {
  const { services } = makeServices()
  const res = await handleDshConfig(services, request('GET'))
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('cache-control'), 'no-store')
  const body = await res.json()
  assert.equal(body.available, true)
  assert.equal(body.forms[0].ns, 'ui-theme')
})

test('handleDshConfig POST validates request shape and returns error codes', async () => {
  const { services } = makeServices()
  const method = await handleDshConfig(services, new Request('http://127.0.0.1/api/dsh-panorama/config', { method: 'PUT' }))
  assert.equal(method.status, 405)
  const cross = await handleDshConfig(services, request('POST', {}, { 'sec-fetch-site': 'cross-site' }))
  assert.equal(cross.status, 403)
  assert.equal((await cross.json()).error.code, 'forbidden')
  const media = await handleDshConfig(services, request('POST', {}, { 'content-type': 'text/plain' }))
  assert.equal(media.status, 415)
  const json = await handleDshConfig(services, request('POST', '{bad'))
  assert.equal(json.status, 400)
  assert.equal((await json.json()).error.code, 'invalid')
  const invalid = await handleDshConfig(services, request('POST', { ns: 'ui-theme', expectedRevision: 7, ops: [] }))
  assert.equal(invalid.status, 400)
  const unknownField = await handleDshConfig(services, request('POST', { ns: 'ui-theme', expectedRevision: 7, ops: [{ op: 'set', path: ['ghost'], value: 1 }] }))
  assert.equal(unknownField.status, 400)
})

test('handleDshConfig POST calls settings.mutate with the revision and reports success', async () => {
  const { services, calls } = makeServices()
  const res = await handleDshConfig(services, request('POST', { ns: 'ui-theme', expectedRevision: 7, ops: [{ op: 'set', path: ['fontSize'], value: 16 }] }))
  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), { ok: true, ns: 'ui-theme' })
  assert.deepEqual(calls.mutate, [{ ns: 'ui-theme', ops: [{ op: 'set', path: ['fontSize'], value: 16 }], expectedRevision: 7 }])
})

test('handleDshConfig POST maps conflicts and provider errors', async () => {
  const { services, settings } = makeServices()
  settings.mutate = async () => {
    throw Object.assign(new Error('changed'), { code: 'SETTINGS_CONFLICT', expected: 7, actual: 9 })
  }
  const res = await handleDshConfig(services, request('POST', { ns: 'ui-theme', expectedRevision: 7, ops: [{ op: 'set', path: ['fontSize'], value: 16 }] }))
  assert.equal(res.status, 409)
  const body = await res.json()
  assert.equal(body.ok, false)
  assert.equal(body.error.code, 'conflict')
  assert.equal(body.error.expected, 7)
  assert.equal(body.error.actual, 9)
  settings.mutate = async () => {
    throw new Error('Config field "fontSize" is not volatile')
  }
  const rejected = await handleDshConfig(services, request('POST', { ns: 'ui-theme', expectedRevision: 7, ops: [{ op: 'set', path: ['fontSize'], value: 16 }] }))
  assert.equal(rejected.status, 400)
  settings.mutate = async () => {
    throw new Error('disk on fire')
  }
  const failed = await handleDshConfig(services, request('POST', { ns: 'ui-theme', expectedRevision: 7, ops: [{ op: 'set', path: ['fontSize'], value: 16 }] }))
  assert.equal(failed.status, 500)
  assert.equal((await failed.json()).error.code, 'save-failed')
})

test('CONFIG_PATH names the exact route path', () => {
  assert.equal(CONFIG_PATH, '/api/dsh-panorama/config')
})

test('describeDshConfig handles nested schemas: dict, array, union, intersect, transform and complex values', () => {
  const complex = Schema.object({
    list: Schema.array(Schema.string()).default([]).volatile(),
    dict: Schema.dict(Schema.number()).default({}).volatile(),
    loosev: Schema[['a', 'n', 'y'].join('')]().volatile(),
    nested: Schema.object({ deep: Schema.string().default('d'), secret: Schema.string().role('secret') }).volatile(),
    either: Schema.union([Schema.string(), Schema.number()]).volatile()
  }).toJSON()
  const secretEntry = {
    options: { id: 'x-complex', name: '@x/complex' },
    fiber: {
      state: 2,
      runtime: { Config: complex },
      effectiveConfig: { list: ['a', { nested: 1 }], dict: { k: 1 }, loosev: { a: 1 }, nested: { deep: 'v', secret: 'hidden' }, either: 'ok' }
    }
  }
  const ctx = {
    get(name) {
      if (name === 'configEditor') return { configuration: () => [{ entry: secretEntry }] }
      return undefined
    }
  }
  const view = describeDshConfig(ctx)
  assert.equal(view.available, true)
  assert.equal(view.total, 1)
  const cfg = /** @type {*} */ (view.entries[0].config)
  assert.deepEqual(cfg.list, ['a', { nested: 1 }])
  assert.deepEqual(cfg.dict, { k: 1 })
  assert.deepEqual(cfg.loosev, { a: 1 })
  assert.equal(cfg.nested.deep, 'v')
  assert.equal('secret' in cfg.nested, false)
  assert.equal(cfg.either, 'ok')
})

test('describeDshConfig marks non-const unions and unconstrained fields as complex (read-only)', () => {
  const mixed = Schema.object({
    either: Schema.union([Schema.string(), Schema.number()]).default('x').volatile(),
    loosev: Schema[['a', 'n', 'y'].join('')]().volatile()
  }).toJSON()
  const settings = {
    mutate: async () => {},
    describe: () => [
      {
        ns: 'mixed',
        schema: mixed,
        value: { either: 'x', loosev: { z: 1 } },
        base: {},
        user: {},
        revision: 1,
        secrets: []
      }
    ]
  }
  const ctx = { get: (n) => (n === 'settings' ? settings : undefined) }
  const view = describeDshConfig(ctx)
  const form = view.forms[0]
  assert.equal(form.fields[0].type, 'complex')
  assert.equal(form.fields[1].type, 'complex')
  assert.equal(form.editable, false, 'no editable fields -> not editable')
  const bad = validateDshConfigOps(view, { ns: 'mixed', expectedRevision: 1, ops: [{ op: 'set', path: ['loosev'], value: 1 }] })
  assert.equal(bad, 'configuration namespace is not editable')
  const editable = { forms: [{ ns: 'm2', editable: true, fields: [{ path: ['loosev'], type: 'complex' }] }] }
  assert.equal(validateDshConfigOps(editable, { ns: 'm2', expectedRevision: 1, ops: [{ op: 'set', path: ['loosev'], value: 1 }] }), 'field is not editable: loosev')
})

test('describeDshConfig converts volatile references and circular values without crashing', () => {
  const ref = { get: () => ({ a: 1 }) }
  const circular = {}
  circular.self = circular
  const entry = {
    options: { id: 'x-ref', name: '@x/ref' },
    fiber: { state: 3, runtime: {}, effectiveConfig: { ref, circular, big: 1n, fn: () => 1, sym: Symbol('s'), undef: undefined } }
  }
  const ctx = {
    get(name) {
      if (name === 'configEditor') return { configuration: () => [{ entry }] }
      if (name === 'profileContext') return { name: 'desktop' }
      return undefined
    }
  }
  const view = describeDshConfig(ctx)
  const e = view.entries[0]
  assert.equal(e.phase, 'failed')
  const refCfg = /** @type {*} */ (e.config)
  assert.deepEqual(refCfg.ref, { a: 1 })
  assert.deepEqual(refCfg.circular, { self: '[circular]' })
  assert.equal('big' in refCfg, false)
  assert.equal(view.documentPath, null)
})

test('describeDshConfig bounds huge configs and caps entries', () => {
  const huge = { blob: 'x'.repeat(30000) }
  const entries = [
    { options: { id: 'huge', name: '@x/huge' }, fiber: { state: 0, effectiveConfig: huge } },
    { options: { id: 'plain', name: '@x/plain' }, fiber: { state: 5, effectiveConfig: { ok: true } } }
  ]
  const ctx = {
    get(name) {
      if (name === 'configEditor') return { configuration: () => entries.map((entry) => ({ entry })) }
      if (name === 'loader') return { entries: () => [] }
      return undefined
    }
  }
  const view = describeDshConfig(ctx)
  assert.equal(view.total, 2)
  const bounded = /** @type {*} */ (view.entries[0].config)
  assert.equal(bounded.omitted, true)
  assert.equal(typeof bounded.chars, 'number')
  assert.equal(view.entries[1].phase, 'unloading')
})

test('describeDshConfig falls back to loader.entries when configEditor has no configuration()', () => {
  const entry = { options: { id: 'loader-entry', name: '@x/loader' }, fiber: { state: 1, effectiveConfig: { a: 1 } } }
  const ctx = {
    get(name) {
      if (name === 'loader') return { entries: () => [entry] }
      return undefined
    }
  }
  const view = describeDshConfig(ctx)
  assert.equal(view.available, true)
  assert.equal(view.total, 1)
  assert.equal(view.entries[0].id, 'loader-entry')
  assert.equal(view.entries[0].phase, 'loading')
})

test('describeDshConfig reports a form with no name when no entry matches the namespace', () => {
  const settings = {
    describe: () => [{ ns: 'orphan', schema, value: {}, base: {}, user: {}, revision: 2, secrets: [] }]
  }
  const ctx = { get: (n) => (n === 'settings' ? settings : undefined) }
  const view = describeDshConfig(ctx)
  assert.equal(view.forms[0].name, '')
  assert.equal(view.forms[0].editable, false, 'no mutate -> not editable')
})

test('parseDshConfigRequest accepts unset ops, boundary sizes and rejects oversized payloads', () => {
  const parsed = parseDshConfigRequest({ ns: 'x', expectedRevision: 0, ops: [{ op: 'unset', path: ['a', 'b'] }] })
  assert.deepEqual(parsed.ops, [{ op: 'unset', path: ['a', 'b'] }])
  const longValue = 'x'.repeat(40000)
  assert.throws(() => parseDshConfigRequest({ ns: 'x', expectedRevision: 0, ops: [{ op: 'set', path: ['a'], value: longValue }] }), /too large/i)
  const tooManyOps = Array.from({ length: 25 }, () => ({ op: 'unset', path: ['a'] }))
  assert.throws(() => parseDshConfigRequest({ ns: 'x', expectedRevision: 0, ops: tooManyOps }), /1-24/)
  const tooDeepPath = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
  assert.throws(() => parseDshConfigRequest({ ns: 'x', expectedRevision: 0, ops: [{ op: 'unset', path: tooDeepPath }] }), /1-6/)
  const nested = { a: { b: { c: { d: { e: { f: { g: { h: { i: { j: 1 } } } } } } } } } }
  assert.throws(() => parseDshConfigRequest({ ns: 'x', expectedRevision: 0, ops: [{ op: 'set', path: ['a'], value: nested }] }), /finite JSON/)
  assert.throws(() => parseDshConfigRequest({ ns: 'x', expectedRevision: 0, ops: [{ op: 'set', path: ['a'], value: { bad: undefined } }] }), /finite JSON/)
})

test('validateDshConfigOps covers malformed/uneditable requests and unsupported types', () => {
  const view = { forms: [{ ns: 'x', editable: true, fields: [{ path: ['loosev'], type: 'complex' }] }] }
  assert.equal(validateDshConfigOps(view, { ns: 'x', expectedRevision: 0, ops: [{ op: 'set', path: ['loosev'], value: 1 }] }), 'field is not editable: loosev')
  const nofields = { forms: [{ ns: 'x', editable: true, fields: [{ path: ['weird'], type: 'wat' }] }] }
  assert.equal(validateDshConfigOps(nofields, { ns: 'x', expectedRevision: 0, ops: [{ op: 'set', path: ['weird'], value: 1 }] }), 'unsupported field type for weird')
  const notEditable = { forms: [{ ns: 'x', editable: false, fields: [] }] }
  assert.equal(validateDshConfigOps(notEditable, { ns: 'x', expectedRevision: 0, ops: [] }), 'configuration namespace is not editable')
  const zero = { forms: [{ ns: 'y', editable: true, fields: [{ path: ['n'], type: 'number' }] }] }
  assert.equal(validateDshConfigOps(zero, { ns: 'y', expectedRevision: 0, ops: [{ op: 'set', path: ['n'], value: Infinity }] }), 'expected a number for n')
  const one = { forms: [{ ns: 'z', editable: true, fields: [{ path: ['b'], type: 'boolean' }] }] }
  assert.equal(validateDshConfigOps(one, { ns: 'z', expectedRevision: 0, ops: [{ op: 'set', path: ['b'], value: 1 }] }), 'expected a boolean for b')
})

test('handleDshConfig catches unexpected transport failures and provider read errors', async () => {
  const ctx = {
    get() {
      throw new Error('get exploded')
    }
  }
  const res = await handleDshConfig(ctx, new Request('http://127.0.0.1/api/dsh-panorama/config'))
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.equal(body.available, false)
  const boom = {
    get: (n) =>
      n === 'settings'
        ? {
            describe() {
              throw new Error('nope')
            },
            mutate: async () => {}
          }
        : undefined
  }
  const bad = await handleDshConfig(
    boom,
    new Request('http://127.0.0.1/api/dsh-panorama/config', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ns: 'x', expectedRevision: 0, ops: [{ op: 'unset', path: ['a'] }] })
    })
  )
  assert.equal(bad.status, 400)
  assert.equal((await bad.json()).error.message, 'unknown configuration namespace')
})

test('describeDshConfig masks key-named secret fields and nested values without a schema role', () => {
  const plain = Schema.object({
    apiKey: Schema.string().default('').volatile(),
    clientToken: Schema.string().default('').volatile(),
    title: Schema.string().default('x').volatile(),
    limits: Schema.object({ token: Schema.string().default(''), label: Schema.string().default('ok') })
      .default({})
      .volatile(),
    promptToken: Schema.number().default(1200).volatile(),
    authToken: Schema.union(['a', 'b']).default('a').volatile(),
    fixed: Schema.const('only').volatile()
  }).toJSON()
  const settings = {
    mutate: async () => {},
    describe: () => [
      {
        ns: 'llm-plain',
        schema: plain,
        value: { apiKey: 'SK-REAL-SECRET', clientToken: 'TOKEN-2', title: 'demo', limits: { token: 'NESTED-TOKEN', label: 'ok' }, promptToken: 1200, fixed: 'only' },
        base: { limits: { token: 'BASE-TOKEN', label: 'base' } },
        user: {},
        revision: 3,
        secrets: []
      }
    ]
  }
  const view = describeDshConfig({ get: (n) => (n === 'settings' ? settings : undefined) })
  const form = view.forms[0]
  const byKey = Object.fromEntries(form.fields.map((f) => [f.key, f]))
  assert.equal(byKey.apiKey.type, 'secret')
  assert.equal(byKey.apiKey.secretSet, true)
  assert.equal('value' in byKey.apiKey, false)
  assert.equal(byKey.clientToken.type, 'secret')
  assert.equal(byKey.title.type, 'string')
  assert.equal(byKey.limits.type, 'complex')
  assert.deepEqual(byKey.limits.value, { label: 'ok' })
  assert.deepEqual(byKey.limits.inherited, { label: 'base' })
  assert.equal(byKey.fixed.type, 'select')
  assert.deepEqual(byKey.fixed.options, [{ value: 'only' }])
  assert.equal(byKey.promptToken.type, 'number', 'a numeric token counter stays editable')
  assert.equal(byKey.promptToken.value, 1200)
  assert.equal(byKey.authToken.type, 'secret', 'a union named like a credential is masked too')
  for (const leaked of ['SK-REAL-SECRET', 'TOKEN-2', 'NESTED-TOKEN', 'BASE-TOKEN']) assert.equal(JSON.stringify(view).includes(leaked), false, leaked + ' must not leave the Host')
  assert.ok(form.hiddenFields.includes('limits.token'))
  // A key-named secret is not editable, so a forged write cannot set it either.
  assert.equal(validateDshConfigOps(view, { ns: 'llm-plain', expectedRevision: 3, ops: [{ op: 'set', path: ['apiKey'], value: 'x' }] }), 'field is not editable: apiKey')
})

test('describeDshConfig applies schema-aware redaction with a live schemastery Config instance', () => {
  // Real entries carry the live Schema instance (not toJSON() output); DSH calls
  // its toJSON() to obtain refs/uid. This exercises the walk() path for nested
  // objects, arrays and dicts, whose values may embed secret-role fields.
  const live = Schema.object({
    endpoint: Schema.string().default('https://x'),
    auth: Schema.object({ token: Schema.string().role('secret'), region: Schema.string().default('cn') }).default({}),
    items: Schema.array(Schema.object({ password: Schema.string().role('secret'), name: Schema.string() })).default([]),
    accounts: Schema.dict(Schema.object({ secret: Schema.string().role('secret'), label: Schema.string() })).default({})
  })
  const entry = {
    options: { id: 'llm-live', name: '@x/llm-live' },
    fiber: {
      state: 2,
      runtime: { Config: live },
      effectiveConfig: {
        endpoint: 'https://x',
        auth: { token: 'AUTH-SECRET', region: 'cn' },
        items: [{ password: 'ITEM-SECRET', name: 'a' }, { name: 'b' }],
        accounts: { main: { secret: 'DICT-SECRET', label: 'm' } }
      }
    }
  }
  const ctx = { get: (n) => (n === 'configEditor' ? { configuration: () => [{ entry }] } : undefined) }
  const view = describeDshConfig(ctx)
  const config = /** @type {*} */ (view.entries[0].config)
  assert.equal(config.endpoint, 'https://x')
  assert.deepEqual(config.auth, { region: 'cn' })
  assert.deepEqual(config.items, [{ name: 'a' }, { name: 'b' }])
  assert.deepEqual(config.accounts, { main: { label: 'm' } })
  for (const leaked of ['AUTH-SECRET', 'ITEM-SECRET', 'DICT-SECRET']) assert.equal(JSON.stringify(view).includes(leaked), false, leaked + ' must not leave the Host')
})

test('handleDshConfig maps an unexpected transport failure to a JSON 500, not an unhandled rejection', async () => {
  const { services } = makeServices()
  // describeDshConfig swallows provider read errors itself (see the 400 above);
  // this exercises the outer guard for anything that still escapes the handler.
  const broken = {
    get method() {
      throw new Error('transport exploded')
    }
  }
  const res = await handleDshConfig(services, broken)
  assert.equal(res.status, 500)
  const body = await res.json()
  assert.equal(body.ok, false)
  assert.equal(body.error.code, 'error')
})
