
  function emptyBucket(t) {
    return { t: t, steps: 0, tools: 0, errors: 0, tokens: 0, calls: [], usage: null }
  }

  /** Accumulate a bucket's usage breakdown (raw host buckets carry it; derived ones do not). */
  function addBucketUsage(slot, u) {
    if (!u || typeof u !== 'object') return
    if (!slot.usage) slot.usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 }
    slot.usage.input += num(u.input); slot.usage.output += num(u.output)
    slot.usage.cacheRead += num(u.cacheRead); slot.usage.cacheWrite += num(u.cacheWrite)
    slot.usage.total += num(u.total) || (num(u.input) + num(u.output) + num(u.cacheRead) + num(u.cacheWrite))
  }

  function normalizeActivity(data, sessions, generatedAt) {
    var stats = isObj(data && data.stats) ? data.stats : null
    var raw = stats && isObj(stats.activity) ? stats.activity : null
    var bucketMs = raw && num(raw.bucketMs) > 0 ? num(raw.bucketMs) : 60000
    var src = []
    var derived = false
    if (raw && Array.isArray(raw.buckets) && raw.buckets.length) src = raw.buckets
    if (!src.length) {
      var merged = {}
      for (var i = 0; i < sessions.length; i++) {
        var a = sessions[i] && sessions[i].activity
        if (!a || !Array.isArray(a.buckets)) continue
        if (num(a.bucketMs) > 0 && !raw) bucketMs = num(a.bucketMs)
        for (var j = 0; j < a.buckets.length; j++) {
          var b = a.buckets[j] || {}
          var key = Number(b.t) || 0
          if (!merged[key]) merged[key] = emptyBucket(key)
          merged[key].steps += num(b.steps); merged[key].tools += num(b.tools); merged[key].errors += num(b.errors); merged[key].tokens += num(b.tokens)
          addBucketUsage(merged[key], b.usage)
          if (Array.isArray(b.calls)) merged[key].calls = merged[key].calls.concat(b.calls)
        }
      }
      for (var mk in merged) if (Object.prototype.hasOwnProperty.call(merged, mk)) src.push(merged[mk])
    }
    var t0 = generatedAt || Date.now()
    if (!src.length) {
      var tl = arrOf(data && data.timeline)
      if (tl.length) { src = tl; derived = true }
    }
    if (!src.length) return { buckets: [], bucketMs: bucketMs, hasData: false, derived: false, totalSteps: 0, totalTools: 0, totalErrors: 0, totalTokens: 0 }
    var lastT = Math.floor(t0 / bucketMs) * bucketMs
    if (!derived) {
      var maxT = 0
      for (var m = 0; m < src.length; m++) {
        var bt = num(src[m] && src[m].t)
        if (bt > maxT) maxT = bt
      }
      if (maxT > 0) lastT = Math.floor(maxT / bucketMs) * bucketMs
    }
    var slots = []
    for (var s = 0; s < 30; s++) slots.push(emptyBucket(lastT - (29 - s) * bucketMs))
    if (derived) {
      for (var k = 0; k < src.length; k++) {
        var item = src[k] || {}
        var at = num(item.at)
        if (!at) continue
        var idx = 29 - Math.floor((lastT - at) / bucketMs)
        if (idx < 0 || idx > 29) continue
        var kind = item.kind || 'event'
        if (kind === 'tool-call' || kind === 'tool-error' || kind === 'tool') slots[idx].tools++
        else if (kind === 'assistant' || kind === 'turn' || kind === 'step') slots[idx].steps++
        if (kind === 'tool-error') slots[idx].errors++
        slots[idx].tokens += num(item.tokens)
        if ((kind === 'tool-call' || kind === 'tool-error') && item.title) {
          var calls = slots[idx].calls
          var found = null
          for (var c = 0; c < calls.length; c++) if (calls[c].name === item.title) { found = calls[c]; break }
          if (found) found.count++
          else calls.push({ name: item.title, count: 1 })
        }
      }
    } else {
      for (var r = 0; r < src.length; r++) {
        var bb = src[r] || {}
        var t = num(bb.t)
        if (!t) continue
        var idx2 = 29 - Math.round((lastT - t) / bucketMs)
        if (idx2 < 0 || idx2 > 29) continue
        slots[idx2].steps += num(bb.steps)
        slots[idx2].tools += num(bb.tools)
        slots[idx2].errors += num(bb.errors)
        slots[idx2].tokens += num(bb.tokens)
        addBucketUsage(slots[idx2], bb.usage)
        if (Array.isArray(bb.calls)) {
          for (var cc = 0; cc < bb.calls.length; cc++) {
            var cobj = bb.calls[cc] || {}
            var cname = cobj.name || cobj.tool || cobj.label
            if (!cname) continue
            var existing = null
            for (var e = 0; e < slots[idx2].calls.length; e++) if (slots[idx2].calls[e].name === cname) { existing = slots[idx2].calls[e]; break }
            if (existing) existing.count += num(cobj.count) || 1
            else slots[idx2].calls.push({ name: String(cname), count: num(cobj.count) || 1 })
          }
        }
      }
    }
    var totalSteps = 0, totalTools = 0, totalErrors = 0, totalTokens = 0
    for (var x = 0; x < slots.length; x++) {
      totalSteps += slots[x].steps; totalTools += slots[x].tools; totalErrors += slots[x].errors; totalTokens += slots[x].tokens
    }
    return {
      buckets: slots, bucketMs: bucketMs, hasData: totalSteps + totalTools + totalTokens > 0,
      derived: derived, totalSteps: totalSteps, totalTools: totalTools, totalErrors: totalErrors, totalTokens: totalTokens,
    }
  }

  function deriveView(data, now) {
    var sessions = arrOf(data && data.sessions)
    var workspaces = arrOf(data && data.workspaces)
    var jobs = arrOf(data && data.jobs)
    var stats = isObj(data && data.stats) ? data.stats : {}
    var top = [], subs = []
    for (var i = 0; i < sessions.length; i++) {
      if (sessions[i].origin === 'subagent') subs.push(sessions[i])
      else top.push(sessions[i])
    }
    var running = 0, waiting = 0, background = 0
    for (var j = 0; j < top.length; j++) {
      if (top[j].status === 'running') running++
      else if (top[j].status === 'waiting') waiting++
      else if (top[j].status === 'background') background++
    }
    var activeSub = 0
    for (var k = 0; k < subs.length; k++) if (subs[k].status !== 'idle') activeSub++
    var activeJobs = 0, stoppingJobs = 0
    for (var m = 0; m < jobs.length; m++) {
      if (jobs[m].status === 'running') activeJobs++
      else if (jobs[m].status === 'stopping') stoppingJobs++
    }
    var pendingApprovals = 0, pendingQuestions = 0
    for (var pi = 0; pi < sessions.length; pi++) {
      var info = pendingInfo(sessions[pi])
      pendingApprovals += info.approvals.length
      pendingQuestions += info.blockingQ.length
    }
    if (stats.pendingApprovals !== undefined || stats.pendingQuestions !== undefined) {
      pendingApprovals = num(stats.pendingApprovals)
      pendingQuestions = num(stats.pendingQuestions)
    }
    var activity = normalizeActivity(data, sessions, num(data && data.generatedAt) || now)
    // KPI reads the SAME 30-minute buckets as the Activity pulse — never
    // stats.steps/toolCalls/toolErrors, which are the retained-process window
    // (up to 4 turns / 40 steps) and used to disagree with the pulse on screen.
    var kpiSteps = activity.totalSteps
    var kpiTools = activity.totalTools
    var kpiErrors = activity.totalErrors
    var hasBuckets = activity.buckets && activity.buckets.length > 0
    var kpiTokens = hasBuckets ? activity.totalTokens : (isObj(stats.tokensToday) ? num(stats.tokensToday.total) : activity.totalTokens)
    // Breakdown of that same 30-minute window. Older hosts only send a scalar
    // total; then the hint falls back to that total (never to the all-time
    // session sum, which is a different scope).
    var kpiUsage30 = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0, known: false }
    for (var ku = 0; ku < activity.buckets.length; ku++) {
      var u30 = activity.buckets[ku] && activity.buckets[ku].usage
      if (isObj(u30)) {
        kpiUsage30.input += num(u30.input); kpiUsage30.output += num(u30.output)
        kpiUsage30.cacheRead += num(u30.cacheRead); kpiUsage30.cacheWrite += num(u30.cacheWrite)
        kpiUsage30.known = true
      }
    }
    if (kpiUsage30.known) kpiUsage30.total = kpiUsage30.input + kpiUsage30.output + kpiUsage30.cacheRead + kpiUsage30.cacheWrite
    if (!kpiUsage30.known && isObj(stats.tokens30m)) {
      kpiUsage30.input = num(stats.tokens30m.input); kpiUsage30.output = num(stats.tokens30m.output)
      kpiUsage30.cacheRead = num(stats.tokens30m.cacheRead); kpiUsage30.cacheWrite = num(stats.tokens30m.cacheWrite)
      kpiUsage30.total = num(stats.tokens30m.total) || (kpiUsage30.input + kpiUsage30.output + kpiUsage30.cacheRead + kpiUsage30.cacheWrite)
      kpiUsage30.known = true
    }
    if (!kpiUsage30.known) kpiUsage30.total = kpiTokens
    var todayUsage = isObj(stats.tokensToday)
      ? { input: num(stats.tokensToday.input), output: num(stats.tokensToday.output), cacheRead: num(stats.tokensToday.cacheRead), cacheWrite: num(stats.tokensToday.cacheWrite) }
      : null
    var tokenScope = 'sessions'
    var tokenRaw = null
    if (isObj(stats.tokenTotals)) { tokenRaw = stats.tokenTotals; tokenScope = 'total' }
    else if (isObj(stats.tokensToday)) { tokenRaw = stats.tokensToday; tokenScope = 'today' }
    if (!tokenRaw) {
      var agg = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 }
      for (var ti = 0; ti < sessions.length; ti++) {
        var tk = tokensOf(sessions[ti])
        agg.input += tk.input; agg.output += tk.output; agg.cacheRead += tk.cacheRead; agg.cacheWrite += tk.cacheWrite; agg.total += tk.total
      }
      tokenRaw = agg
    }
    var tokens = { input: num(tokenRaw.input), output: num(tokenRaw.output), cacheRead: num(tokenRaw.cacheRead), cacheWrite: num(tokenRaw.cacheWrite), total: num(tokenRaw.total) }
    if (!tokens.total) tokens.total = tokens.input + tokens.output + tokens.cacheRead + tokens.cacheWrite
    var summModel = 0, summTool = 0, summWait = 0, summOther = 0
    for (var si = 0; si < sessions.length; si++) {
      var sm = summaryOf(sessions[si], now)
      summModel += sm.modelMs; summTool += sm.toolMs; summWait += sm.waitingMs; summOther += sm.otherMs
    }
    var modelMs = stats.modelMs !== undefined ? num(stats.modelMs) : summModel
    var toolMs = stats.toolMs !== undefined ? num(stats.toolMs) : summTool
    var waitingMs = stats.waitingMs !== undefined ? num(stats.waitingMs) : summWait
    var otherMs = stats.otherMs !== undefined ? num(stats.otherMs) : summOther
    var mix = { modelMs: modelMs, toolMs: toolMs, waitingMs: waitingMs, otherMs: otherMs, totalMs: stats.totalMs !== undefined ? num(stats.totalMs) : 0 }
    mix.sum = modelMs + toolMs + waitingMs + otherMs
    var activeSessions = stats.activeSessions !== undefined ? num(stats.activeSessions) : (running + waiting + background)
    // Local-day roll-up. Hosts that know the day send stats.today; older
    // snapshots only carry tokensToday, so sessions/turns/steps stay unknown
    // (null) rather than silently being reported as zero.
    var today = null
    var stToday = stats.today
    if (isObj(stToday)) {
      var tu = isObj(stToday.usage) ? stToday.usage : {}
      var todaySessions = 0
      for (var ts = 0; ts < sessions.length; ts++) {
        var td = sessions[ts].today
        if (sessions[ts].origin !== 'subagent' && isObj(td) && (num(td.turns) > 0 || num(td.steps) > 0 || num(td.toolCalls) > 0 || num(td.toolErrors) > 0 || num(td.usage && td.usage.total) > 0)) todaySessions++
      }
      today = {
        sessions: todaySessions, turns: num(stToday.turns), steps: num(stToday.steps), toolCalls: num(stToday.toolCalls), toolErrors: num(stToday.toolErrors),
        usage: { input: num(tu.input), output: num(tu.output), cacheRead: num(tu.cacheRead), cacheWrite: num(tu.cacheWrite) },
      }
    } else if (isObj(stats.tokensToday)) {
      today = { sessions: null, turns: null, steps: null, toolCalls: null, toolErrors: null,
        usage: { input: num(stats.tokensToday.input), output: num(stats.tokensToday.output), cacheRead: num(stats.tokensToday.cacheRead), cacheWrite: num(stats.tokensToday.cacheWrite) } }
    }
    // v3.2.0: goal roll-up from the per-session goal projection (null when the
    // host does not send goal data at all, so the UI can hide rather than fake 0).
    var goalItems = []
    var goalSummary = { total: 0, active: 0, paused: 0, blocked: 0, complete: 0 }
    for (var gi = 0; gi < sessions.length; gi++) {
      var gs = sessions[gi]
      var gv = gs && gs.goal
      if (!isObj(gv)) continue
      var gphase = gv.phase || 'active'
      goalSummary.total++
      if (goalSummary[gphase] !== undefined) goalSummary[gphase]++
      goalItems.push({
        sessionId: gs.id,
        title: gs.title || '',
        objective: gv.objective || '',
        phase: gphase,
        roundsStarted: num(gv.roundsStarted),
        maxGoalRounds: num(gv.maxGoalRounds),
        blockedReason: gv.blockedReason || null,
      })
    }
    goalItems.sort(function (a, b) { return (a.phase === 'blocked' ? 0 : a.phase === 'active' ? 1 : 2) - (b.phase === 'blocked' ? 0 : b.phase === 'active' ? 1 : 2) })
    return {
      sessions: sessions, workspaces: workspaces, jobs: jobs, stats: stats,
      goals: goalItems, goalSummary: goalSummary,
      top: top, subs: subs,
      counts: { running: running, waiting: waiting, background: background, activeSessions: activeSessions, subagents: subs.length, activeSubagents: activeSub, activeJobs: activeJobs, stoppingJobs: stoppingJobs, pendingApprovals: pendingApprovals, pendingQuestions: pendingQuestions, pending: pendingApprovals + pendingQuestions },
      activity: activity, kpi: { steps: kpiSteps, toolCalls: kpiTools, toolErrors: kpiErrors, tokens: kpiTokens, usage30: kpiUsage30, todayUsage: todayUsage, hasBuckets: hasBuckets },
      tokens: tokens, tokenScope: tokenScope, mix: mix,
      today: today,
    }
  }

  /** Children (subagents) of a session, active first then recent. */
  function childrenOf(sessionId, sessions) {
    var out = []
    for (var i = 0; i < sessions.length; i++) {
      var s = sessions[i]
      if (s && s.origin === 'subagent' && s.parentSessionId === sessionId) out.push(s)
    }
    out.sort(function (a, b) {
      var ra = (STATUS_RANK[a.status] === undefined ? 9 : STATUS_RANK[a.status])
      var rb = (STATUS_RANK[b.status] === undefined ? 9 : STATUS_RANK[b.status])
      if (ra !== rb) return ra - rb
      return (b.lastEventAt || 0) - (a.lastEventAt || 0)
    })
    return out
  }

  function sessionSort(a, b) {
    var ra = (STATUS_RANK[a.status] === undefined ? 9 : STATUS_RANK[a.status])
    var rb = (STATUS_RANK[b.status] === undefined ? 9 : STATUS_RANK[b.status])
    if (ra !== rb) return ra - rb
    return (b.lastEventAt || 0) - (a.lastEventAt || 0)
  }

