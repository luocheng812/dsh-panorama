import { MAX_TEXT, PREVIEW_MAX } from './constants.js'

export function str(value: unknown, max = MAX_TEXT): string {
  if (typeof value !== 'string') return ''
  const trimmed = value.replace(/\s+/g, ' ').trim()
  return trimmed.length > max ? trimmed.slice(0, max - 1) + '…' : trimmed
}

export function rec(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

/**
 * True for a compaction/surface rewrite copy: `surfaceOp.op === 'replace'`,
 * or an event that references earlier source events (sourceEventSeqs).
 */
export function isReplacementEvent(event: unknown) {
  const r = rec(event)
  const surface = rec(r?.surfaceOp)
  if (surface && surface.op === 'replace') return true
  const src = arr(r?.sourceEventSeqs)
  return src.length > 0
}

export function arr(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

export function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

export function textOfContent(content: unknown) {
  if (typeof content === 'string') return str(content)
  if (!Array.isArray(content)) return ''
  const parts = []
  for (const block of content) {
    const b = rec(block)
    if (b && b.type === 'text' && typeof b.text === 'string') parts.push(b.text)
  }
  return str(parts.join(' '))
}

export function shortArgs(raw: unknown) {
  if (typeof raw !== 'string') return ''
  const s = raw.trim()
  if (!s) return ''
  try {
    const parsed = JSON.parse(s)
    const r = rec(parsed)
    if (r) {
      for (const key of ['description', 'path', 'file_path', 'command', 'query', 'url', 'name']) {
        if (typeof r[key] === 'string' && r[key].trim()) return str(r[key], 140)
      }
      const keys = Object.keys(r)
      if (keys.length > 0) return str(keys.slice(0, 5).join(', '), 140)
    }
  } catch {}
  return str(s, 140)
}

export function numOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** Same argument summariser, but for events whose arguments are already objects. */
export function shortArgsAny(raw: unknown) {
  if (raw === null || raw === undefined) return ''
  if (typeof raw === 'string') return shortArgs(raw)
  try {
    return shortArgs(JSON.stringify(raw))
  } catch {
    return ''
  }
}

export interface Usage {
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  total: number
}

export function zeroUsage(): Usage {
  return { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 }
}

export function copyUsage(u: unknown): Usage {
  const r = rec(u) || {}
  return {
    input: num(r.input),
    output: num(r.output),
    cacheRead: num(r.cacheRead),
    cacheWrite: num(r.cacheWrite),
    total: num(r.total)
  }
}

export function addUsage(target: Usage | null | undefined, usage: unknown): Usage | null | undefined {
  const u = rec(usage)
  if (!target || !u) return target
  target.input += num(u.input)
  target.output += num(u.output)
  target.cacheRead += num(u.cacheRead)
  target.cacheWrite += num(u.cacheWrite)
  target.total += num(u.total)
  return target
}

/** Token usage carried by one `assistant/message` event. */
export function usageFromAssistant(data: unknown): Usage {
  const u = rec(rec(data)?.usage) || {}
  const out: Usage = {
    input: num(u.inputTokens),
    output: num(u.outputTokens),
    cacheRead: num(u.cacheReadTokens),
    cacheWrite: num(u.cacheWriteTokens),
    total: 0
  }
  out.total = out.input + out.output + out.cacheRead + out.cacheWrite
  if (out.total === 0) out.total = num(u.totalTokens)
  return out
}

export function rawTextOfContent(content: unknown) {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  const parts = []
  for (const block of content) {
    const b = rec(block)
    if (b && b.type === 'text' && typeof b.text === 'string') parts.push(b.text)
  }
  return parts.join('\n')
}

/**
 * A user-facing prompt preview for a turn. Only actual user / agent messages
 * count; runtime context, skill catalogs, time reminders and other injected
 * snapshots are skipped.
 */
export function userPreviewFromEvent(event: unknown, previewMax: number = PREVIEW_MAX) {
  const data = rec(rec(event)?.data)
  if (!data) return ''
  const kind = rec(data.source)?.kind
  const text = rawTextOfContent(data.content)
  if (!text) return ''
  if (kind === 'user' || kind === 'agent-message') return str(text, previewMax)
  if (typeof kind === 'string' && kind) return ''
  const cleaned = text.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/gi, ' ').trim()
  return cleaned ? str(cleaned, previewMax) : ''
}

export function normalizeReason(raw: unknown) {
  const r = rec(raw)
  if (!r) return null
  const out: { kind: string; detail?: string; message?: string } = { kind: str(r.kind, 40) || 'unknown' }
  const nested = rec(r.reason)
  if (nested && typeof nested.kind === 'string') out.detail = str(nested.kind, 80)
  else if (typeof r.reason === 'string') out.detail = str(r.reason, 80)
  if (typeof r.message === 'string') out.message = str(r.message, 160)
  return out
}

/**
 * Derive TTFT / stream bounds from `assistant/message.data.stream`.
 * `reasoning-chunks` etc. carry `time0` plus per-token `dt`; plain
 * `chunk` entries carry an absolute `time`. Missing data yields nulls.
 */
export function streamTiming(data: unknown, startedAt: unknown) {
  const stream = arr(rec(data)?.stream)
  let firstAt = 0
  let lastAt = 0
  for (const raw of stream) {
    const s = rec(raw)
    if (!s) continue
    let at = num(s.time) || num(s.time0)
    if (!at) continue
    if (!firstAt || at < firstAt) firstAt = at
    let endAt = at
    if (Array.isArray(s.dt)) {
      let sum = 0
      for (const v of s.dt) sum += num(v)
      endAt = at + sum
    }
    if (s.type === 'chunk') endAt = num(s.time) || at
    if (endAt > lastAt) lastAt = endAt
  }
  if (!firstAt) return { ttftMs: null, streamStartAt: null, streamEndAt: null }
  const ttftMs = typeof startedAt === 'number' ? Math.max(0, firstAt - startedAt) : null
  return { ttftMs, streamStartAt: firstAt, streamEndAt: lastAt || null }
}

/* ------------------------------------------------------------------ *
 * Process / activity analytics (derived read-only from the event tail)
 * ------------------------------------------------------------------ */

export type Interval = [number, number]

export function mergeIntervals(list: unknown): Interval[] {
  const xs: Interval[] = []
  for (const raw of arr(list)) {
    if (!Array.isArray(raw)) continue
    const a = numOrNull(raw[0])
    const b = numOrNull(raw[1])
    if (a === null || b === null || b <= a) continue
    xs.push([a, b])
  }
  xs.sort((x, y) => x[0] - y[0] || x[1] - y[1])
  const out: Interval[] = []
  for (const iv of xs) {
    const last = out[out.length - 1]
    if (last && iv[0] <= last[1]) {
      if (iv[1] > last[1]) last[1] = iv[1]
    } else {
      out.push([iv[0], iv[1]])
    }
  }
  return out
}

export function clipIntervals(list: unknown, from: unknown, to: unknown): Interval[] {
  if (typeof from !== 'number' || typeof to !== 'number' || to <= from) return []
  const out: Interval[] = []
  for (const iv of arr(list) as Interval[]) {
    const a = Math.max(iv[0], from)
    const b = Math.min(iv[1], to)
    if (b > a) out.push([a, b] as Interval)
  }
  return out
}

export function subtractIntervals(base: unknown, cuts: unknown): Interval[] {
  let cur = mergeIntervals(base)
  for (const cut of mergeIntervals(cuts)) {
    const next: Interval[] = []
    for (const iv of cur) {
      if (cut[1] <= iv[0] || cut[0] >= iv[1]) {
        next.push(iv)
        continue
      }
      if (iv[0] < cut[0]) next.push([iv[0], cut[0]])
      if (cut[1] < iv[1]) next.push([cut[1], iv[1]])
    }
    cur = next
  }
  return cur
}

export function sumIntervals(list: unknown) {
  let out = 0
  for (const iv of arr(list) as Interval[]) out += Math.max(0, iv[1] - iv[0])
  return out
}

/** Model name from projection values, as a best-effort fallback. */
export function modelFromValues(values: unknown) {
  const v = rec(values)
  if (!v) return null
  const candidates = ['model', 'modelSelection', 'activeModel', 'llm', 'requestContext']
  for (const key of candidates) {
    const m = rec(v[key])
    if (!m) continue
    const name = typeof m.model === 'string' ? m.model : typeof m.name === 'string' ? m.name : ''
    if (!name) continue
    const provider = typeof m.provider === 'string' && m.provider ? m.provider : null
    return {
      provider,
      model: name,
      id: (provider ? provider + '/' : '') + name,
      reasoningEffort: typeof m.reasoningEffort === 'string' ? m.reasoningEffort : null,
      contextWindow: typeof m.contextWindow === 'number' && Number.isFinite(m.contextWindow) ? m.contextWindow : null
    }
  }
  if (typeof v.modelName === 'string' && v.modelName) {
    return { provider: null, model: v.modelName, id: v.modelName, reasoningEffort: null, contextWindow: null }
  }
  return null
}
