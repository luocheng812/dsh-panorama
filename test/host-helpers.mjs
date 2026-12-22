// build/test/host-helpers.mjs — shared synthetic-event helpers for host tests.
// Pure in-memory mock ctx; no file IO and no real DSH services are touched.

export const NOW = 1_800_000_000_000

/**
 * @param {{ id?: string, events?: any[], seq?: number, header?: Record<string, any>, readImpl?: (from: number, to?: number) => any[] }} [options]
 */
export function makeSession({ id = 'sess-test', events = [], seq, header = {}, readImpl } = {}) {
  const calls = []
  const maxSeq = events.reduce((m, e) => (typeof e.seq === 'number' && e.seq > m ? e.seq : m), -1)
  const total = seq !== undefined ? seq : maxSeq + 1
  const session = {
    id,
    seq: total,
    header: { id, cwd: 'C:\\work\\demo', createdAt: 1000, title: 'Demo', ...header },
    async readEvents(from, to) {
      calls.push([from, to])
      if (readImpl) return readImpl(from, to)
      if (to === undefined) return events.filter((e) => typeof e.seq !== 'number' || e.seq >= from)
      return events.filter((e) => typeof e.seq !== 'number' || (e.seq >= from && e.seq < to))
    }
  }
  return { session, calls, total }
}

export function makeCtx(sessionSpecs, opts = {}) {
  const built = sessionSpecs.map((spec) =>
    spec && spec.session ? spec : spec && typeof spec.readEvents === 'function' ? { session: spec, calls: [], total: spec.seq } : makeSession(spec)
  )
  const sessions = built.map((b) => b.session)
  const liveAgents = opts.noAgents
    ? []
    : sessions.map((s) => ({
        id: s.id,
        status: opts.status || 'running',
        session: s,
        inbox: { nextTurn: [], nextStep: [] }
      }))
  const records = sessions.map((s) => ({
    header: { id: s.id, cwd: s.header.cwd, createdAt: s.header.createdAt, title: s.header.title },
    live: true
  }))
  const valuesFor =
    opts.valuesFor ||
    (() => ({
      title: 'Demo',
      tokenUsage: { uncachedInputTokens: 1, outputTokens: 2, cacheReadTokens: 3, cacheWriteTokens: 4 }
    }))
  const ctx = {
    get(name) {
      switch (name) {
        case 'agents':
          return { list: () => liveAgents, turnBoundaryOf: opts.boundaryFor ? (s) => opts.boundaryFor(s) : undefined }
        case 'sessions':
          return { list: () => sessions, get: (id) => sessions.find((s) => s.id === id) }
        case 'sessionQuery':
          return { listSessions: async () => (opts.noRecords ? [] : records) }
        case 'sessionProjections':
          return { getProjections: (s) => ({ values: valuesFor(s) }) }
        case 'jobs':
          return { list: () => opts.jobs || [] }
        case 'workspaceRegistry':
          return { list: () => opts.workspaces || [], archivedSessionIds: [] }
        default:
          return undefined
      }
    }
  }
  return { ctx, built, sessions }
}

export const at = (base, offset = 0) => base + offset
export const turnStart = (seq, time, turn) => ({ type: 'turn/start', seq, time, data: { turn } })
export const turnEnd = (seq, time, turn, reason = { kind: 'completed' }) => ({ type: 'turn/end', seq, time, data: { turn, reason } })
export const stepStart = (seq, time, turn, step) => ({ type: 'step/start', seq, time, data: { turn, step } })
export const stepEnd = (seq, time, turn, step) => ({ type: 'step/end', seq, time, data: { turn, step } })
export function assistant(seq, time, turn, step, { text = 'ok', input = 10, output = 5, cacheRead = 0, cacheWrite = 0, stream = [] } = {}) {
  return {
    type: 'assistant/message',
    seq,
    time,
    data: {
      turn,
      step,
      usage: { inputTokens: input, outputTokens: output, cacheReadTokens: cacheRead, cacheWriteTokens: cacheWrite, totalTokens: input + output + cacheRead + cacheWrite },
      message: { role: 'assistant', content: [{ type: 'text', text }], source: { kind: 'model', provider: 'p', model: 'm1' } },
      stream
    }
  }
}
export const toolCall = (seq, time, turn, step, callId, name = 'read', args = '{"file_path":"a.txt"}') => ({
  type: 'tool/call',
  seq,
  time,
  data: { turn, step, callId, name, arguments: args }
})
/**
 * @param {number} seq
 * @param {number} time
 * @param {number} turn
 * @param {number} step
 * @param {string} callId
 * @param {{ isError?: boolean, text?: string, surfaceOp?: any, sourceEventSeqs?: number[] }} [options]
 */
export function toolResult(seq, time, turn, step, callId, { isError = false, text = 'ok', surfaceOp, sourceEventSeqs } = {}) {
  const event = {
    type: 'tool/result',
    seq,
    time,
    data: { turn, step, message: { source: { kind: 'tool', callId }, isError, content: [{ type: 'text', text }] } }
  }
  if (surfaceOp !== undefined) event.surfaceOp = surfaceOp
  if (sourceEventSeqs !== undefined) event.sourceEventSeqs = sourceEventSeqs
  return event
}
export function userMessage(seq, time, turn, text, kind = 'user') {
  const event = { type: 'user/message', seq, time, data: { source: { kind }, content: [{ type: 'text', text }] } }
  if (turn !== undefined) event.data.turn = turn
  return event
}

/** A tiny deterministic PRNG so fixtures stay stable across runs. */
export function fillN(prefix, fromSeq, count, time) {
  const out = []
  for (let i = 0; i < count; i++) out.push({ type: 'noop/fill', seq: fromSeq + i, time: time + i, data: {} })
  return out
}
