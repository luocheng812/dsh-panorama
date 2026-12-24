/**
 * Panorama — DSH configuration surface (current profile).
 *
 * Read side: every entry's live config as projected by DSH's own
 * `settings.describe({ redactSecrets: true })`, plus non-configurable entries
 * through `configEditor.configuration()` (schema-aware secret scrub).
 * Write side: only officially declared live (`volatile`) fields are exposed;
 * edits are persisted by DSH's `settings.mutate()` under the profile lock with
 * optimistic concurrency (`expectedRevision`). Panorama never edits YAML.
 */
import { arr, rec, str } from './util.js'
export const CONFIG_PATH = '/api/dsh-panorama/config'
const MAX_OPS = 24
const MAX_PATH = 6
const MAX_KEY = 120
const MAX_NS = 160
const MAX_VALUE_CHARS = 32 * 1024
const MAX_CONFIG_CHARS = 20000
const MAX_ENTRIES = 240
const PHASES = { 0: 'pending', 1: 'loading', 2: 'active', 3: 'failed', 4: 'disposed', 5: 'unloading' }
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype'])
const SECRET_KEY =
  /^(api[-_]?key|token|secret|password|passwd|authorization|cookie|credential|credentials|private[-_]?key|access[-_]?key|client[-_]?secret|refresh[-_]?token|access[-_]?token|bearer)$/i
/** Compound string names such as clientToken / authSecret are secrets too. */
const SECRET_SUFFIX = /(api[-_]?key|token|secret|password|passwd|authorization|cookie|credential|private[-_]?key|access[-_]?key)$/i
/**
 * Exact secret names always match. A compound suffix only counts for values
 * that can hold text, so numeric counters such as promptToken are not hidden
 * by mistake.
 */
function isSecretKeyName(key, textLike = true) {
  return SECRET_KEY.test(key) || (textLike && SECRET_SUFFIX.test(key))
}
function couldHoldText(value) {
  return typeof value !== 'number' && typeof value !== 'boolean'
}
function safeGet(ctx, name) {
  try {
    const c = rec(ctx)
    if (c && typeof c.get === 'function') return c.get(name)
  } catch {}
  return undefined
}
function isRef(value) {
  const r = rec(value)
  if (!r) return false
  if (Symbol.for('cosmokit.volatile.write') in r) return true
  return typeof r.get === 'function' && Object.keys(r).length <= 2
}
/** Convert runtime values (including volatile references) to bounded JSON data. */
function plain(value, depth = 0, seen = new Set()) {
  if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value
  if (typeof value === 'function' || typeof value === 'symbol' || typeof value === 'bigint') return undefined
  if (depth > 10) return '[depth]'
  if (typeof value === 'object') {
    if (isRef(value)) {
      try {
        return plain(value.get(), depth + 1, seen)
      } catch {
        return undefined
      }
    }
    if (seen.has(value)) return '[circular]'
    seen.add(value)
    try {
      if (Array.isArray(value))
        return value
          .slice(0, 200)
          .map((item) => plain(item, depth + 1, seen))
          .filter((item) => item !== undefined)
      const out = {}
      for (const [key, child] of Object.entries(value).slice(0, 300)) {
        const item = plain(child, depth + 1, seen)
        if (item !== undefined) out[key] = item
      }
      return out
    } finally {
      seen.delete(value)
    }
  }
  return undefined
}
/** Remove secret-looking keys from materialised data; records their paths. */
function scrubSecrets(value, path = [], hidden = [], depth = 0) {
  if (value === null || typeof value !== 'object') return value
  if (depth > 10) return '[depth]'
  if (Array.isArray(value)) return value.map((item, index) => scrubSecrets(item, [...path, String(index)], hidden, depth + 1))
  const out = {}
  for (const [key, child] of Object.entries(value)) {
    if (isSecretKeyName(key, couldHoldText(child))) {
      hidden.push([...path, key].join('.'))
      continue
    }
    out[key] = scrubSecrets(child, [...path, key], hidden, depth + 1)
  }
  return out
}
/** Schema-aware redaction over schemastery's JSON form (refs + uid). */
function redactBySchema(schema, value) {
  const json = rec(schema)
  const refs = json ? rec(json.refs) : null
  const root = json && typeof json.uid === 'number' ? json.uid : null
  if (!refs || root === null) return plain(value)
  function walk(uid, val, depth) {
    const node = rec(refs ? refs[uid] : null)
    if (!node) return plain(val)
    if (rec(node.meta)?.role === 'secret') return undefined
    if (depth > 10) return '[depth]'
    let raw = val
    if (isRef(raw)) {
      try {
        raw = raw.get()
      } catch {
        return undefined
      }
    }
    switch (node.type) {
      case 'object': {
        const src = rec(raw)
        const dict = rec(node.dict) || {}
        if (!src) return plain(raw)
        const out = {}
        for (const [key, child] of Object.entries(dict)) {
          if (!Object.prototype.hasOwnProperty.call(src, key)) continue
          const item = walk(Number(child), src[key], depth + 1)
          if (item !== undefined) out[key] = item
        }
        for (const [key, child] of Object.entries(src)) {
          if (Object.prototype.hasOwnProperty.call(dict, key)) continue
          const item = plain(child, depth + 1)
          if (item !== undefined) out[key] = item
        }
        return out
      }
      case 'dict': {
        const src = rec(raw)
        if (!src) return plain(raw)
        const out = {}
        for (const [key, child] of Object.entries(src)) {
          const item = typeof node.inner === 'number' ? walk(node.inner, child, depth + 1) : plain(child, depth + 1)
          if (item !== undefined) out[key] = item
        }
        return out
      }
      case 'array': {
        if (!Array.isArray(raw)) return plain(raw)
        const out = []
        raw.slice(0, 200).forEach((item) => {
          const next = typeof node.inner === 'number' ? walk(node.inner, item, depth + 1) : plain(item, depth + 1)
          if (next !== undefined) out.push(next)
        })
        return out
      }
      case 'union':
      case 'intersect': {
        let current = raw
        for (const branch of arr(node.list)) {
          current = walk(Number(branch), current, depth + 1)
          if (current === undefined) break
        }
        return current === undefined ? undefined : plain(current, depth + 1)
      }
      case 'transform':
        return typeof node.inner === 'number' ? walk(node.inner, raw, depth + 1) : plain(raw)
      default:
        return plain(raw, depth + 1)
    }
  }
  return walk(root, value, 0)
}
function readSchema(entry) {
  try {
    const e = rec(entry)
    const Config = rec(rec(e?.fiber)?.runtime)?.Config
    if (Config && typeof Config === 'object' && typeof Config.toJSON === 'function') {
      return Config.toJSON()
    }
  } catch {}
  return undefined
}
function readEffective(entry) {
  const e = rec(entry)
  try {
    const fiber = rec(e?.fiber)
    if (fiber && fiber.effectiveConfig !== undefined) return plain(fiber.effectiveConfig)
  } catch {}
  return plain(rec(e?.options)?.config)
}
function boundConfig(redacted) {
  try {
    const text = JSON.stringify(redacted)
    if (text !== undefined && text.length > MAX_CONFIG_CHARS) return { omitted: true, chars: text.length }
  } catch {}
  return redacted
}
function readEntries(ctx) {
  try {
    const editor = rec(safeGet(ctx, 'configEditor'))
    if (editor && typeof editor.configuration === 'function') return arr(editor.configuration())
  } catch {}
  try {
    const loader = rec(safeGet(ctx, 'loader'))
    if (loader && typeof loader.entries === 'function') return arr(loader.entries()).map((entry) => ({ entry }))
  } catch {}
  return []
}
/** Build the structured field list for one settings descriptor from its JSON schema. */
function buildFields(descriptor, hidden) {
  const schema = rec(descriptor.schema)
  const refs = schema ? rec(schema.refs) : null
  const rootUid = schema && typeof schema.uid === 'number' ? schema.uid : null
  if (!refs || rootUid === null) return []
  const rootNode = rec(refs[rootUid])
  if (!rootNode || rootNode.type !== 'object') return []
  const dict = rec(rootNode.dict) || {}
  const value = rec(descriptor.value) || {}
  const base = rec(descriptor.base) || {}
  const user = rec(descriptor.user) || {}
  const secretSet = new Map()
  for (const rawSecret of arr(descriptor.secrets)) {
    const secret = rec(rawSecret)
    if (!secret) continue
    const path = arr(secret.path).map(String)
    if (path.length === 1) secretSet.set(path[0], secret.set === true)
  }
  const fields = []
  for (const [key, uid] of Object.entries(dict)) {
    const node = rec(refs[Number(uid)])
    if (!node) continue
    const meta = rec(node.meta) || {}
    // Schema-declared secrets are stripped by DSH before this reaches us.
    // A key that only *looks* secret (apiKey, token, ...) is a second line of
    // defence: it is masked here too and never made editable.
    const secret = meta.role === 'secret' || isSecretKeyName(key, node.type !== 'number' && node.type !== 'boolean')
    const field = {
      key,
      path: [key],
      description: str(meta.description, 300),
      required: meta.required === true,
      overridden: Object.prototype.hasOwnProperty.call(user, key),
      type: 'complex'
    }
    if (secret) {
      field.type = 'secret'
      field.secret = true
      field.secretSet = secretSet.get(key) === true || value[key] !== undefined || base[key] !== undefined
      fields.push(field)
      continue
    }
    const type = String(node.type || 'unknown')
    if (type === 'union') {
      const branches = arr(node.list)
        .map((id) => rec(refs[Number(id)]))
        .filter((branch) => Boolean(branch))
      if (branches.length > 0 && branches.every((branch) => branch.type === 'const')) {
        field.type = 'select'
        field.options = branches.map((branch) => ({ value: branch.value }))
      } else {
        field.type = 'complex'
      }
    } else if (type === 'boolean' || type === 'number' || type === 'string') {
      field.type = type
      if (type === 'number') {
        if (typeof meta.min === 'number') field.min = meta.min
        if (typeof meta.max === 'number') field.max = meta.max
        if (typeof meta.step === 'number') field.step = meta.step
      }
    } else if (type === 'const') {
      field.type = 'select'
      field.options = [{ value: node.value }]
    }
    // Complex objects may embed secret-looking keys though the schema did not
    // mark them; scrub every value before it enters the browser payload.
    field.value = scrubSecrets(plain(value[key]), [key], hidden)
    if (base[key] !== undefined) field.inherited = scrubSecrets(plain(base[key]), [key], hidden)
    if ('default' in meta && meta.default !== undefined) field.default = scrubSecrets(plain(meta.default), [key], hidden)
    fields.push(field)
  }
  return fields
}
/** Redacted, bounded view of the current profile's plugin configuration. */
export function describeDshConfig(ctx) {
  const settings = rec(safeGet(ctx, 'settings'))
  const editor = rec(safeGet(ctx, 'configEditor'))
  const profileContext = rec(safeGet(ctx, 'profileContext'))
  let profile = null
  let documentPath = null
  try {
    if (profileContext && typeof profileContext.name === 'string') profile = str(profileContext.name, 80)
    if (editor && typeof editor.documentPath === 'string') documentPath = str(editor.documentPath, 260)
    else if (profileContext && typeof profileContext.patchPath === 'string') documentPath = str(profileContext.patchPath, 260)
  } catch {}
  const forms = []
  let settingsOk = false
  try {
    if (settings && typeof settings.describe === 'function') {
      const described = arr(settings.describe({ redactSecrets: true }))
        .map(rec)
        .filter((d) => d !== null)
      settingsOk = true
      for (const d of described) {
        const ns = str(d.ns, MAX_NS)
        if (!ns) continue
        const hidden = []
        const fields = buildFields(d, hidden)
        const form = {
          ns,
          revision: typeof d.revision === 'number' && Number.isFinite(d.revision) ? d.revision : 0,
          fields
        }
        if (hidden.length) form.hiddenFields = hidden.slice(0, 40)
        forms.push(form)
      }
    }
  } catch {}
  const entries = []
  let entriesOk = false
  try {
    const rows = readEntries(ctx)
    if (rows.length) entriesOk = true
    for (const row of rows.slice(0, MAX_ENTRIES)) {
      const entry = rec(rec(row)?.entry)
      if (!entry) continue
      const options = rec(entry.options) || {}
      const id = str(options.id, MAX_NS)
      if (!id) continue
      const form = forms.find((item) => item.ns === id)
      const item = {
        id,
        name: str(options.name, 160),
        phase: PHASES[Number(rec(entry.fiber)?.state)] || '',
        configurable: Boolean(form && form.fields.some((field) => field.type !== 'complex' && field.type !== 'secret'))
      }
      if (!form) {
        let redacted
        try {
          redacted = redactBySchema(readSchema(entry), readEffective(entry))
        } catch {
          redacted = readEffective(entry)
        }
        const hidden = []
        item.config = boundConfig(scrubSecrets(redacted, [], hidden))
        if (hidden.length) item.hiddenFields = hidden.slice(0, 40)
      }
      entries.push(item)
    }
  } catch {}
  const available = settingsOk || entriesOk
  const writable = Boolean(available && settings && typeof settings.mutate === 'function')
  for (const form of forms) {
    const entry = entries.find((item) => item.id === form.ns)
    form.name = entry ? entry.name : ''
    form.editable = writable && form.fields.some((field) => field.type !== 'complex' && field.type !== 'secret')
  }
  return {
    available,
    reason: available ? null : 'service-unavailable',
    writable,
    profile,
    documentPath,
    total: entries.length,
    editableCount: forms.filter((form) => form.editable === true).length,
    forms,
    entries
  }
}
export class DshConfigError extends Error {
  status
  code
  constructor(status, code, message) {
    super(message)
    this.name = 'DshConfigError'
    this.status = status
    this.code = code
  }
}
function bad(message) {
  throw new DshConfigError(400, 'invalid', message)
}
function jsonSafe(value, depth = 0) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true
  if (typeof value === 'number') return Number.isFinite(value)
  if (depth > 8) return false
  if (Array.isArray(value)) return value.length <= 300 && value.every((item) => jsonSafe(item, depth + 1))
  const r = rec(value)
  if (!r) return false
  const entries = Object.entries(r)
  return entries.length <= 300 && entries.every(([, child]) => child !== undefined && jsonSafe(child, depth + 1))
}
/** Validate an untrusted edit request before it reaches DSH settings. */
export function parseDshConfigRequest(input) {
  const r = rec(input)
  if (!r) bad('request body must be a JSON object')
  const ns = typeof r.ns === 'string' ? r.ns.trim() : ''
  if (!ns || ns.length > MAX_NS) bad('ns must be a non-empty entry id')
  const expectedRevision = r.expectedRevision
  if (typeof expectedRevision !== 'number' || !Number.isInteger(expectedRevision) || expectedRevision < 0) bad('expectedRevision must be a non-negative integer')
  const inputOps = arr(r.ops)
  if (inputOps.length === 0 || inputOps.length > MAX_OPS) bad('ops must contain 1-' + MAX_OPS + ' operations')
  const ops = []
  for (const rawOp of inputOps) {
    const op = rec(rawOp)
    if (!op) bad('each op must be an object')
    if (op.op !== 'set' && op.op !== 'unset') bad('op must be set or unset')
    const rawPath = arr(op.path)
    if (rawPath.length === 0 || rawPath.length > MAX_PATH) bad('path must contain 1-' + MAX_PATH + ' segments')
    const path = []
    for (const part of rawPath) {
      if (typeof part !== 'string' || part.length === 0 || part.length > MAX_KEY || BAD_KEYS.has(part)) bad('path contains an invalid segment')
      path.push(part)
    }
    if (op.op === 'set') {
      if (!('value' in op) || !jsonSafe(op.value)) bad('set requires a finite JSON value')
      const size = JSON.stringify(op.value)?.length ?? 0
      if (size > MAX_VALUE_CHARS) bad('value is too large')
      ops.push({ op: 'set', path, value: op.value })
    } else {
      ops.push({ op: 'unset', path })
    }
  }
  return { ns, expectedRevision, ops }
}
/** Cross-check ops against the fields actually exposed for that namespace. */
export function validateDshConfigOps(described, request) {
  const view = rec(described)
  const form = arr(view?.forms)
    .map(rec)
    .find((item) => item && item.ns === request.ns)
  if (!form) return 'unknown configuration namespace'
  if (form.editable !== true) return 'configuration namespace is not editable'
  const byPath = new Map()
  for (const rawField of arr(form.fields)) {
    const field = rec(rawField)
    if (field) byPath.set(arr(field.path).join('.'), field)
  }
  for (const op of request.ops) {
    const key = op.path.join('.')
    const field = byPath.get(key)
    if (!field) return 'field is not editable: ' + key
    if (field.type === 'complex' || field.type === 'secret') return 'field is not editable: ' + key
    if (op.op === 'set') {
      const value = op.value
      if (field.type === 'boolean') {
        if (typeof value !== 'boolean') return 'expected a boolean for ' + key
      } else if (field.type === 'number') {
        if (typeof value !== 'number' || !Number.isFinite(value)) return 'expected a number for ' + key
        if (typeof field.min === 'number' && value < field.min) return 'value below minimum for ' + key
        if (typeof field.max === 'number' && value > field.max) return 'value above maximum for ' + key
      } else if (field.type === 'string') {
        if (typeof value !== 'string') return 'expected a string for ' + key
      } else if (field.type === 'select') {
        const allowed = arr(field.options).map((option) => rec(option)?.value)
        if (!allowed.some((candidate) => candidate === value)) return 'value is not one of the allowed options for ' + key
      } else {
        return 'unsupported field type for ' + key
      }
    }
  }
  return null
}
/** Read the fields of an error thrown by DSH settings without trusting its shape. */
function errorInfo(error) {
  const e = rec(error)
  const message = typeof e?.message === 'string' ? e.message : error instanceof Error ? error.message : String(error)
  return {
    message,
    code: typeof e?.code === 'string' ? e.code : '',
    expected: e?.expected,
    actual: e?.actual
  }
}
function jsonResponse(body, status = 200) {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
}
function failure(status, code, message, extra) {
  return jsonResponse({ ok: false, error: { code, message, ...(extra || {}) } }, status)
}
/** One Fetch handler for GET (describe) and POST (mutate one namespace). */
export async function handleDshConfig(ctx, request) {
  try {
    if (request.method === 'GET') return jsonResponse(describeDshConfig(ctx))
    if (request.method !== 'POST') return failure(405, 'method-not-allowed', 'only GET and POST are supported')
    const headers = request.headers
    if (headers && typeof headers.get === 'function' && headers.get('sec-fetch-site') === 'cross-site')
      return failure(403, 'forbidden', 'cross-site configuration writes are not allowed')
    const mediaType = String((headers && typeof headers.get === 'function' && headers.get('content-type')) || '')
      .split(';', 1)[0]
      .trim()
      .toLowerCase()
    if (mediaType !== 'application/json') return failure(415, 'unsupported-media-type', 'content-type must be application/json')
    const settings = rec(safeGet(ctx, 'settings'))
    if (!settings || typeof settings.mutate !== 'function') return failure(503, 'unavailable', 'DSH settings service is unavailable in this profile')
    if (typeof request.json !== 'function') return failure(400, 'invalid', 'request body must be valid JSON')
    let body
    try {
      body = await request.json()
    } catch {
      return failure(400, 'invalid', 'request body must be valid JSON')
    }
    let parsed
    try {
      parsed = parseDshConfigRequest(body)
    } catch (error) {
      if (error instanceof DshConfigError) return failure(error.status, error.code, error.message)
      throw error
    }
    const described = describeDshConfig(ctx)
    const invalid = validateDshConfigOps(described, parsed)
    if (invalid) return failure(400, 'invalid', invalid)
    try {
      await settings.mutate(parsed.ns, parsed.ops, parsed.expectedRevision)
      return jsonResponse({ ok: true, ns: parsed.ns })
    } catch (error) {
      const info = errorInfo(error)
      const message = str(info.message, 300)
      if (info.code === 'SETTINGS_CONFLICT') {
        return failure(409, 'conflict', message, { expected: info.expected, actual: info.actual })
      }
      if (error instanceof TypeError || /volatile|No configurable plugin entry|no volatile fields|out of range|not volatile/i.test(message)) return failure(400, 'invalid', message)
      return failure(500, 'save-failed', message || 'configuration save failed')
    }
  } catch (error) {
    return failure(500, 'error', str(errorInfo(error).message, 300))
  }
}
