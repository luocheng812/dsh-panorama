
  var STATUS_RANK: Record<string, number> = { waiting: 0, running: 1, background: 2, idle: 3 }

  function isObj(v: unknown): v is Record<string, unknown> { return !!v && typeof v === 'object' && !Array.isArray(v) }
  function arrOf<T = Record<string, unknown>>(v: unknown): T[] { return (Array.isArray(v) ? v : []) as T[] }
  function recOf(v: unknown): Record<string, unknown> | null { return isObj(v) ? v : null }
  function strOf(v: unknown): string { return v === null || v === undefined ? '' : String(v) }

  /** Pending items that genuinely block on the user (continued asks do not). */
  function blockingPendingCount(session: PanoSession | null | undefined) {
    var p = recOf(session && session.pending) || {}
    var approvals = arrOf(p.approvals).length
    var questions = arrOf(p.questions)
    var blocking = 0
    for (var i = 0; i < questions.length; i++) {
      if (questions[i] && questions[i].state !== 'continued') blocking++
    }
    return approvals + blocking
  }

  function pendingInfo(session: PanoSession | null | undefined): PanoPendingInfo {
    var p = recOf(session && session.pending) || {}
    var approvals = arrOf<PanoPendingApproval>(p.approvals)
    var questions = arrOf<PanoPendingQuestion>(p.questions)
    var queued = arrOf<string>(p.queued)
    var blockingQ = []
    var continuedQ = []
    for (var i = 0; i < questions.length; i++) {
      var q = questions[i]
      if (!q) continue
      if (q.state === 'continued') continuedQ.push(q)
      else blockingQ.push(q)
    }
    return {
      approvals: approvals, blockingQ: blockingQ, continuedQ: continuedQ, queued: queued,
      count: approvals.length + blockingQ.length,
      hasAny: approvals.length + blockingQ.length + continuedQ.length + queued.length > 0,
    }
  }

  function shortId(id: unknown) {
    var s = String(id || '')
    var m = s.match(/^session-(.{8})/)
    if (m) return m[1]
    return s.slice(0, 8)
  }

  function sessionTitle(session: PanoSession | null | undefined, t: unknown) {
    var title = session && session.title ? String(session.title) : ''
    if (session && session.origin === 'subagent') {
      // Subagent "titles" are usually the long delegated prompt. Keep a clean,
      // short label instead of a sentence fragment.
      if (title && title.length <= 34) return title
      return tr(t, 'session.subagentShort', { id: shortId(session.id) })
    }
    return title || tr(t, 'session.noTitle')
  }

  /** Full title (long prompt for subagents), used for tooltips. */
  function modelInfoOf(session: PanoSession | null | undefined) {
    var m = session && session.model
    if (!m && session && session.process && !Array.isArray(session.process)) m = session.process.model
    if (typeof m === 'string') return { id: m, display: lastSeg(m), reasoningEffort: '' }
    if (isObj(m)) {
      var id = String(m.id || m.name || m.model || m.modelId || '')
      var disp = String(m.model || (id.indexOf('/') >= 0 ? lastSeg(id) : id) || '')
      return { id: id, display: disp, reasoningEffort: String(m.reasoningEffort || m.effort || m.reasoning || '') }
    }
    if (session && session.modelName) return { id: String(session.modelName), display: lastSeg(String(session.modelName)), reasoningEffort: '' }
    return { id: '', display: '', reasoningEffort: '' }
  }

  function lastSeg(s: unknown) {
    var parts = String(s || '').split('/')
    return parts[parts.length - 1] || String(s || '')
  }

  function tokensOf(session: PanoSession | null | undefined) {
    var tk = recOf(session && session.tokens) || {}
    var input = num(tk.input)
    var output = num(tk.output)
    var cacheRead = num(tk.cacheRead)
    var cacheWrite = num(tk.cacheWrite)
    var total = num(tk.total)
    if (!total) total = input + output + cacheRead + cacheWrite
    return { input: input, output: output, cacheRead: cacheRead, cacheWrite: cacheWrite, total: total }
  }

  function usageOf(u: unknown) {
    if (!u && u !== 0) return { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0, known: false }
    if (typeof u === 'number') return { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: num(u), known: u > 0 }
    if (!isObj(u)) return { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0, known: false }
    var input = num(u.input !== undefined ? u.input : u.inputTokens)
    var output = num(u.output !== undefined ? u.output : u.outputTokens)
    var cacheRead = num(u.cacheRead !== undefined ? u.cacheRead : u.cacheReadTokens)
    var cacheWrite = num(u.cacheWrite !== undefined ? u.cacheWrite : u.cacheWriteTokens)
    var total = num(u.total !== undefined ? u.total : u.totalTokens)
    if (!total) total = input + output + cacheRead + cacheWrite
    return { input: input, output: output, cacheRead: cacheRead, cacheWrite: cacheWrite, total: total, known: total > 0 || input + output + cacheRead + cacheWrite > 0 }
  }

  function contextOf(session: PanoSession | null | undefined) {
    var win = num(session && session.contextWindow)
    var pressure = session && session.pressureTokens
    if (!(win > 0) || pressure === null || pressure === undefined || !isFinite(Number(pressure))) return null
    pressure = num(pressure)
    return { pressure: pressure, window: win, pct: clamp(Math.round((pressure / win) * 100), 0, 100) }
  }

  function ctxTone(pct: number) {
    if (pct >= 85) return 'is-err'
    if (pct >= 70) return 'is-warn'
    return ''
  }

  function processOf(session: PanoSession | null | undefined) {
    var raw = session && session.process
    if (!raw) return null
    var turns = []
    if (Array.isArray(raw)) turns = raw
    else if (isObj(raw) && Array.isArray(raw.turns)) turns = raw.turns
    else return null
    return {
      turns: turns,
      stepCount: isObj(raw) ? num(raw.stepCount) : 0,
      truncated: isObj(raw) ? !!raw.truncated : false,
      windowStartSeq: isObj(raw) ? raw.windowStartSeq : undefined,
      model: isObj(raw) ? raw.model : null,
    }
  }

  function stepState(step: PanoStep | null | undefined) {
    if (!step) return 'done'
    if (step.state === 'running' || step.running === true || step.isRunning === true) return 'running'
    if (step.state === 'error' || step.error) return 'error'
    if (step.state === 'done' || step.state === 'completed' || step.state === 'open') return step.state === 'open' ? 'open' : 'done'
    if (step.endedAt != null) return 'done'
    if (step.durationMs != null && step.durationMs >= 0) return 'done'
    return 'running'
  }

  function stepIsRunning(step: PanoStep | null | undefined) {
    return stepState(step) === 'running'
  }

  function toolIsRunning(tool: PanoTool | null | undefined) {
    if (!tool) return false
    if (tool.running === true || tool.isRunning === true || tool.state === 'running') return true
    if (tool.endedAt != null) return false
    if (tool.durationMs != null && tool.isError !== true) return false
    if (tool.state === 'done' || tool.state === 'error' || tool.state === 'completed') return false
    return tool.startedAt != null || tool.endedAt === null
  }

  function stepDuration(step: PanoStep | null | undefined, now: number) {
    if (!step) return null
    if (step.durationMs != null && isFinite(Number(step.durationMs))) return Math.max(0, num(step.durationMs))
    if (step.startedAt != null && step.endedAt != null) return Math.max(0, num(step.endedAt) - num(step.startedAt))
    if (stepIsRunning(step) && step.startedAt != null) return Math.max(0, now - num(step.startedAt))
    return null
  }

  function toolDuration(tool: PanoTool | null | undefined, now: number) {
    if (!tool) return null
    if (tool.durationMs != null && isFinite(Number(tool.durationMs))) return Math.max(0, num(tool.durationMs))
    if (tool.startedAt != null && tool.endedAt != null) return Math.max(0, num(tool.endedAt) - num(tool.startedAt))
    if (toolIsRunning(tool) && tool.startedAt != null) return Math.max(0, now - num(tool.startedAt))
    return null
  }

  function turnState(turn: PanoTurn | null | undefined) {
    if (!turn) return 'open'
    if (turn.state === 'running' || turn.running === true) return 'running'
    if (turn.state === 'done' || turn.state === 'completed') return 'done'
    if (turn.state === 'error') return 'error'
    if (turn.endedAt != null) return 'done'
    if (turn.state === 'open') return 'open'
    return 'open'
  }

  function turnDuration(turn: PanoTurn | null | undefined, now: number) {
    if (!turn) return null
    if (turn.durationMs != null && isFinite(Number(turn.durationMs))) return Math.max(0, num(turn.durationMs))
    if (turn.startedAt != null && turn.endedAt != null) return Math.max(0, num(turn.endedAt) - num(turn.startedAt))
    if (turnState(turn) === 'running' && turn.startedAt != null) return Math.max(0, now - num(turn.startedAt))
    return null
  }

  function turnToolCount(turn: PanoTurn | null | undefined) {
    var steps = arrOf(turn && turn.steps)
    var n = 0
    for (var i = 0; i < steps.length; i++) n += arrOf(steps[i] && steps[i].tools).length
    return n
  }

  function turnUsage(turn: PanoTurn | null | undefined) {
    if (!turn) return { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0, known: false }
    var u = usageOf(turn.usage)
    if (u.total > 0) return u
    var steps = arrOf(turn.steps)
    var sum = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0, known: false }
    for (var i = 0; i < steps.length; i++) {
      var su = usageOf(steps[i] && steps[i].usage)
      if (su.total > 0) sum.known = true
      sum.input += su.input; sum.output += su.output; sum.cacheRead += su.cacheRead; sum.cacheWrite += su.cacheWrite; sum.total += su.total
    }
    return sum
  }

  function turnHasError(turn: PanoTurn | null | undefined) {
    if (!turn) return false
    var steps = arrOf(turn.steps)
    for (var i = 0; i < steps.length; i++) {
      var st = steps[i]
      if (stepState(st) === 'error') return true
      var tools = arrOf(st && st.tools)
      for (var j = 0; j < tools.length; j++) if (tools[j] && tools[j].isError) return true
    }
    return false
  }
