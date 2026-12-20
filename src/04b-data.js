
  /** Normalised process summary. Falls back to computing from process steps. */
  function summaryOf(session, now) {
    var ps = isObj(session && session.processSummary) ? session.processSummary : null
    var p = processOf(session)
    var out = { turns: 0, steps: 0, toolCalls: 0, toolErrors: 0, modelMs: 0, toolMs: 0, waitingMs: 0, otherMs: 0, totalMs: 0, currentTurnMs: 0, known: false, hasErrors: false }
    if (ps) {
      out.turns = num(ps.turns)
      out.steps = num(ps.steps)
      out.toolCalls = num(ps.toolCalls !== undefined ? ps.toolCalls : ps.tools)
      out.toolErrors = num(ps.toolErrors !== undefined ? ps.toolErrors : ps.errors)
      out.modelMs = num(ps.modelMs)
      out.toolMs = num(ps.toolMs)
      out.waitingMs = num(ps.waitingMs)
      out.otherMs = num(ps.otherMs)
      out.totalMs = num(ps.totalMs !== undefined ? ps.totalMs : ps.durationMs)
      out.currentTurnMs = num(ps.currentTurnMs)
      out.known = true
    }
    if (p && p.turns.length) {
      var totalSteps = 0, totalTools = 0, totalErrors = 0, calcModel = 0, calcTool = 0, calcWait = 0
      for (var i = 0; i < p.turns.length; i++) {
        var turn = p.turns[i] || {}
        var st = arrOf(turn.steps)
        totalSteps += st.length
        for (var j = 0; j < st.length; j++) {
          var s = st[j] || {}
          var tl = arrOf(s.tools)
          totalTools += tl.length
          for (var k = 0; k < tl.length; k++) if (tl[k] && tl[k].isError) totalErrors++
          calcModel += num(s.modelMs)
          calcTool += num(s.toolMs)
          calcWait += num(s.waitingMs)
        }
      }
      if (!ps || (!out.steps && !out.turns && !out.toolCalls && !out.modelMs && !out.toolMs)) {
        out.turns = p.turns.length
        out.steps = totalSteps
        out.toolCalls = totalTools
        out.toolErrors = totalErrors
        out.modelMs = calcModel
        out.toolMs = calcTool
        out.waitingMs = calcWait
        out.known = true
      }
      if (!out.modelMs) out.modelMs = calcModel
      if (!out.toolMs) out.toolMs = calcTool
      if (!out.waitingMs) out.waitingMs = calcWait
      if (!out.turns) out.turns = p.turns.length
      if (!out.steps) out.steps = totalSteps
      if (!out.toolCalls) out.toolCalls = totalTools
    }
    var lastTurn = p && p.turns.length ? p.turns[p.turns.length - 1] : null
    if (!out.currentTurnMs && lastTurn) out.currentTurnMs = num(turnDuration(lastTurn, now))
    if (!out.totalMs) out.totalMs = out.modelMs + out.toolMs + out.waitingMs
    out.hasErrors = out.toolErrors > 0
    return out
  }

  function elapsedOf(session, now, p) {
    if (session && session.activeSince) {
      var since = num(session.activeSince)
      if (since > 0) return Math.max(0, now - since)
    }
    if (p && p.turns.length) {
      var last = p.turns[p.turns.length - 1]
      var d = turnDuration(last, now)
      if (d != null) return d
    }
    return 0
  }

  function phaseWeight(durationMs) {
    if (durationMs == null || !isFinite(durationMs)) return 80
    return Math.max(80, durationMs)
  }

  /** Build ribbon phases from the latest turn that has steps.
   *  One phase per model step / tool call (v2 granularity), then adjacent
   *  phases of the same kind and signature merge into one aggregate (e.g.
   *  run_code ×8 or 思考 ×4). The band shows at most RIBBON_MAX aggregates;
   *  the rest collapse into the leading +N segment. Labels are whole words and
   *  the band's min-width is max-content, so a label is never truncated. */
  function ribbonOf(session, now) {
    var p = processOf(session)
    if (!p || !p.turns.length) return null
    var chosen = null
    for (var i = p.turns.length - 1; i >= 0; i--) {
      var t = p.turns[i]
      if (t && arrOf(t.steps).length) { chosen = t; break }
    }
    if (!chosen) return null
    var steps = arrOf(chosen.steps).slice().sort(function (a, b) {
      return num(a && a.step) - num(b && b.step) || num(a && a.startedAt) - num(b && b.startedAt)
    })
    var raw = []
    function pushRaw(ph) {
      var prev = raw.length ? raw[raw.length - 1] : null
      if (prev && prev.sig === ph.sig && prev.count < 4) {
        prev.count++
        prev.steps.push(ph.step)
        prev.durationMs += ph.durationMs
        prev.running = prev.running || ph.running
        prev.isError = prev.isError || ph.isError
        return
      }
      raw.push(ph)
    }
    for (var si = 0; si < steps.length; si++) {
      var step = steps[si] || {}
      var running = stepIsRunning(step)
      var stTools = arrOf(step.tools)
      var anyToolRunning = false, anyErr = false
      for (var q = 0; q < stTools.length; q++) {
        if (toolIsRunning(stTools[q])) anyToolRunning = true
        if (stTools[q] && stTools[q].isError) anyErr = true
      }
      var u = usageOf(step.usage)
      var hasModel = (step.modelMs != null && num(step.modelMs) > 0) || u.total > 0 || stTools.length === 0 || running
      if (hasModel) {
        var md = null
        if (step.modelMs != null && isFinite(Number(step.modelMs))) md = Math.max(0, num(step.modelMs))
        else if (step.durationMs != null || (step.startedAt != null && step.endedAt != null)) {
          var sd = stepDuration(step, now)
          md = Math.max(0, (sd || 0) - num(step.toolMs) - num(step.waitingMs))
        } else if (running && step.startedAt != null) {
          md = Math.max(0, now - num(step.startedAt) - num(step.toolMs))
        }
        pushRaw({ kind: 'model', name: '', sig: '__model', step: step.step, steps: [step.step], count: 1, durationMs: md || 0, running: running && !anyToolRunning, isError: false })
      }
      for (var ti = 0; ti < stTools.length; ti++) {
        var tool = stTools[ti] || {}
        var nm = String(tool.name || 'tool')
        pushRaw({ kind: 'tool', name: nm, sig: 'tool:' + nm, step: step.step, steps: [step.step], count: 1, durationMs: num(toolDuration(tool, now)), running: toolIsRunning(tool), isError: !!tool.isError })
      }
      if (session.status === 'waiting' && num(step.waitingMs) > 0) {
        pushRaw({ kind: 'wait', name: '', sig: '__wait', step: step.step, steps: [step.step], count: 1, durationMs: num(step.waitingMs), running: true, isError: false })
      }
    }
    if (!raw.length) return null
    var phases = raw
    var older = 0
    if (phases.length > RIBBON_MAX) {
      var dropped = phases.slice(0, phases.length - RIBBON_MAX)
      for (var di = 0; di < dropped.length; di++) older += dropped[di].count
      phases = phases.slice(phases.length - RIBBON_MAX)
    }
    var totalW = 0
    for (var w = 0; w < phases.length; w++) {
      phases[w].weight = phaseWeight(phases[w].durationMs)
      totalW += phases[w].weight
    }
    var turnUsageV = turnUsage(chosen)
    return {
      turn: chosen, turnNo: chosen.turn, steps: steps.length, tools: turnToolCount(chosen),
      tokens: turnUsageV.total, phases: phases, older: older, totalWeight: totalW,
      running: turnState(chosen) === 'running',
    }
  }
