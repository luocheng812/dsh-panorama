
  /** Normalised process summary. Falls back to computing from process steps. */
  function summaryOf(session: PanoSession | null | undefined, now: number) {
    var snap = session || {}
    var ps: PanoRec | null = isObj(snap.processSummary) ? (snap.processSummary as PanoRec) : null
    var p = processOf(snap)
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
    if (p && p.turns && p.turns.length) {
      var totalSteps = 0, totalTools = 0, totalErrors = 0, calcModel = 0, calcTool = 0, calcWait = 0
      for (var i = 0; i < p.turns.length; i++) {
        var turn: PanoTurn = p.turns[i] || {}
        var st = arrOf<PanoStep>(turn.steps)
        totalSteps += st.length
        for (var j = 0; j < st.length; j++) {
          var s: PanoStep = st[j] || {}
          var tl = arrOf<PanoTool>(s.tools)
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
    var lastTurn = p && p.turns && p.turns.length ? p.turns[p.turns.length - 1] : null
    if (!out.currentTurnMs && lastTurn) out.currentTurnMs = num(turnDuration(lastTurn, now))
    if (!out.totalMs) out.totalMs = out.modelMs + out.toolMs + out.waitingMs
    out.hasErrors = out.toolErrors > 0
    return out
  }

  function elapsedOf(session: PanoSession | null | undefined, now: number, p: PanoProcess | null) {
    if (session && session.activeSince) {
      var since = num(session.activeSince)
      if (since > 0) return Math.max(0, now - since)
    }
    if (p && p.turns && p.turns.length) {
      var last = p.turns[p.turns.length - 1]
      var d = turnDuration(last, now)
      if (d != null) return d
    }
    return 0
  }
