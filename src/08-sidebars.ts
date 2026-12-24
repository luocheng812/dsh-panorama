  // ── Phase 2 · NeedsYou (L1 ②) ───────────────────────────────────────────

  /** Flatten blocking pending items across top-level sessions into rows. */
  function needsYouItems(derived: PanoDerived, t: PanoT, now: number): PanoNeedsRow[] {
    var rows: PanoNeedsRow[] = []
    var top = derived.top || derived.sessions || []
    for (var i = 0; i < top.length; i++) {
      var s = top[i]
      if (!s || s.origin === 'subagent') continue
      var info = pendingInfo(s)
      var waited = s.activeSince ? Math.max(0, now - num(s.activeSince)) : 0
      for (var a = 0; a < info.approvals.length; a++) {
        var ap: PanoPendingApproval = info.approvals[a] || {}
        rows.push({
          key: 'a:' + s.id + ':' + (ap.id || a),
          sessionId: s.id, title: sessionTitle(s, t), kind: 'approval',
          text: ap.reason ? tr(t, 'needs.approvalReason', { tool: ap.toolName || 'tool', reason: ap.reason }) : tr(t, 'needs.approval', { tool: ap.toolName || 'tool' }),
          waited: waited, at: num(ap.at) || 0,
        })
      }
      for (var q = 0; q < info.blockingQ.length; q++) {
        var qq: PanoPendingQuestion = info.blockingQ[q] || {}
        rows.push({
          key: 'q:' + s.id + ':' + (qq.callId || q),
          sessionId: s.id, title: sessionTitle(s, t), kind: 'question',
          text: tr(t, 'needs.question', { title: qq.title || tr(t, 'pending.questionUntitled') }),
          waited: waited, at: 0,
        })
      }
    }
    rows.sort(function (a, b) {
      // Oldest wait first: the longest-blocked item is the most urgent.
      if (b.waited !== a.waited) return b.waited - a.waited
      return a.title < b.title ? -1 : a.title > b.title ? 1 : 0
    })
    return rows
  }

  function NeedsYou(props: { rows: PanoNeedsRow[]; t: PanoT; onOpen: (id?: string) => void; onAll: () => void }) {
    var rows = props.rows || []
    var t = props.t
    var onOpen = props.onOpen
    var onAll = props.onAll
    if (!rows.length) return null
    var shown = rows.slice(0, 3)
    return h('section', { className: 'dshpano-needs', 'aria-label': tr(t, 'needs.aria') },
      h('div', { className: 'dshpano-needs-head' },
        h('h2', { className: 'dshpano-needs-title' }, tr(t, 'needs.title')),
        h('span', { className: 'dshpano-needs-sub' }, tr(t, 'needs.sub', { n: rows.length })),
        rows.length > 3 ? h('button', { type: 'button', className: 'dshpano-linkbtn dshpano-needs-all', onClick: onAll }, tr(t, 'needs.more', { n: rows.length })) : null),
      h('ul', { className: 'dshpano-needs-list' }, shown.map(function (row: PanoNeedsRow) {
        return h('li', { key: row.key },
          h('button', { type: 'button', className: 'dshpano-needs-row', onClick: function () { onOpen(row.sessionId) }, title: tr(t, 'pending.act') },
            h('span', { className: 'dshpano-needs-kind ' + (row.kind === 'approval' ? 'is-approval' : 'is-question'), 'aria-hidden': 'true' }, h(Glyph, { name: row.kind === 'approval' ? 'shield' : 'question', size: 14 })),
            h('span', { className: 'dshpano-needs-session' }, row.title),
            h('span', { className: 'dshpano-needs-text' }, row.text),
            row.waited > 0 ? h('span', { className: 'dshpano-needs-wait' }, tr(t, 'needs.waited', { time: fmtWatch(row.waited) })) : null,
            h('span', { className: 'dshpano-needs-go', 'aria-hidden': 'true' }, '→')))
      })))
  }

  // ── Phase 2 · Today (L1 ⑤) ──────────────────────────────────────────────

  function TodayCard(props: { today: PanoToday | null; t: PanoT }) {
    var today = props.today
    var t = props.t
    if (!today) return null
    var hasCounts = today.turns !== null && today.turns !== undefined
    var u = today.usage || { input: 0, output: 0 }
    var rows: { key: string; label: string; value: string; warn?: boolean }[] = []
    rows.push({ key: 'sc', label: tr(t, 'today.sessions'), value: hasCounts ? fullNumber(today.sessions) + ' / ' + fullNumber(today.turns) : '—' })
    rows.push({ key: 'st', label: tr(t, 'today.steps'), value: hasCounts ? fullNumber(today.steps) + ' / ' + fullNumber(today.toolCalls) : '—' })
    rows.push({ key: 'er', label: tr(t, 'today.errors'), value: hasCounts ? fullNumber(today.toolErrors) : '—', warn: hasCounts && num(today.toolErrors) > 0 })
    rows.push({ key: 'tk', label: tr(t, 'today.tokens'), value: compactNumber(u.input) + ' / ' + compactNumber(u.output) })
    return h('section', { className: 'dshpano-card dshpano-today', 'aria-label': tr(t, 'today.title') },
      h('div', { className: 'dshpano-today-head' },
        h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'today.title')),
        h('span', { className: 'dshpano-card-sub' }, tr(t, 'today.sub'))),
      hasCounts ? null : h('p', { className: 'dshpano-today-note' }, tr(t, 'today.unavailable')),
      h('dl', { className: 'dshpano-today-rows' }, rows.map(function (r) {
        return h('div', { key: r.key, className: 'dshpano-today-row' + (r.warn ? ' is-warn' : '') },
          h('dt', null, r.label), h('dd', { className: 'dshpano-num' }, r.value))
      })))
  }

  // ── Phase 2 · Beyond the main line (L1 ⑥) ──────────────────────────────

  function OutsideCard(props: { derived: PanoDerived; t: PanoT; data: PanoSnapshot | null }) {
    var d = props.derived
    var t = props.t
    var data: PanoSnapshot = props.data || {}
    var auto = data.automation || {}
    var c = d.counts
    var runningJobs = c.activeJobs + c.stoppingJobs
    var totalJobs = d.jobs.length
    var autoAvail = auto && auto.available
    var autoText = autoAvail
      ? (num(auto.active) > 0 ? tr(t, 'outside.autoValue', { active: num(auto.active), time: auto.nextRunAt ? fmtClock(auto.nextRunAt) : '—' }) : tr(t, 'outside.autoNone'))
      : '—'
    var rows = [
      { key: 'jobs', label: tr(t, 'outside.jobs'), value: tr(t, 'outside.jobsValue', { running: runningJobs, total: totalJobs }) },
      { key: 'auto', label: tr(t, 'outside.auto'), value: autoText },
      { key: 'subs', label: tr(t, 'outside.subs'), value: tr(t, 'outside.subsValue', { active: c.activeSubagents, total: c.subagents }) },
    ]
    return h('section', { className: 'dshpano-card dshpano-outside', 'aria-label': tr(t, 'outside.title') },
      h('div', { className: 'dshpano-today-head' },
        h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'outside.title')),
        h('span', { className: 'dshpano-card-sub' }, tr(t, 'today.sub'))),
      h('dl', { className: 'dshpano-today-rows' }, rows.map(function (r) {
        return h('div', { key: r.key, className: 'dshpano-today-row' },
          h('dt', null, r.label), h('dd', null, r.value))
      })))
  }

  // ── Overview feed ───────────────────────────────────────────────────────

  function Feed(props: { derived: PanoDerived; t: PanoT; filter: string; onFilter: (period: string) => void; onOpen: (id?: string) => void; onProcess: (id?: string) => void; now: number; sessionById: Map<string, PanoSession>; modelCount?: number }) {
    var d = props.derived
    var t = props.t
    var filter = props.filter
    var onFilter = props.onFilter
    var onOpen = props.onOpen
    var onProcess = props.onProcess
    var now = props.now
    var sessions = d.sessions
    var byId = props.sessionById
    var childrenByParent: Record<string, PanoSession[]> = {}
    for (var i = 0; i < sessions.length; i++) {
      var cs = sessions[i]
      if (cs.origin === 'subagent' && cs.parentSessionId) {
        if (!childrenByParent[cs.parentSessionId]) childrenByParent[cs.parentSessionId] = []
        childrenByParent[cs.parentSessionId].push(cs)
      }
    }
    // v4.0.0: one flat, fixed-order list (needs you → running → background → idle,
    // then newest first). No workspace grouping; the filter pills sit in the
    // section header instead of a separate toolbar.
    var top = sessions.filter(function (s: PanoSession) { return s.origin !== 'subagent' })
    var topIds: Record<string, boolean> = {}
    for (var t0 = 0; t0 < top.length; t0++) topIds[top[t0].id || ''] = true
    var extra: PanoSession[] = []
    for (var si = 0; si < sessions.length; si++) {
      var s = sessions[si]
      if (s.origin === 'subagent' && s.status !== 'idle' && !topIds[s.id || '']) {
        var pp = s.parentSessionId ? byId.get(s.parentSessionId) : null
        if (pp && pp.origin !== 'subagent' && pp.status !== 'idle') continue
        extra.push(s)
      }
    }
    var candidates = top.concat(extra)
    function isWaitingSession(x: PanoSession) { return x.status === 'waiting' || blockingPendingCount(x) > 0 }
    function isTightSession(x: PanoSession) { var cx = contextOf(x); return !!(cx && cx.pct >= 85) }
    var filtered = filter === 'all' ? candidates
      : filter === 'waiting' ? candidates.filter(isWaitingSession)
      : filter === 'tight' ? candidates.filter(isTightSession)
      : filter === 'background' ? candidates.filter(function (x: PanoSession) { return x.status === 'background' })
      : filter === 'running' ? candidates.filter(function (x: PanoSession) { return x.status === 'running' || x.status === 'waiting' })
      : filter === 'idle' ? top.filter(function (x: PanoSession) { return x.status === 'idle' })
      : candidates
    var ordered = filtered.slice().sort(sessionSort)
    var els: PanoNode[] = []
    if (!ordered.length) {
      els.push(h('div', { key: 'empty', className: 'dshpano-v4-feed-empty' },
        h('span', { className: 'dshpano-state-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'overview', size: 20 })),
        h('p', { className: 'dshpano-state-title' }, filter === 'all' ? tr(t, 'feed.emptyAll') : tr(t, 'feed.emptyFilter')),
        h('p', { className: 'dshpano-state-body' }, filter === 'all' ? tr(t, 'feed.empty.body') : null)))
    } else {
      els.push(h('div', { key: 'list', className: 'dshpano-ws-body' }, ordered.map(function (s: PanoSession) {
        var kids = (childrenByParent[s.id || ''] || []).filter(function (k: PanoSession) { return k.status !== 'idle' })
        return h(SessionCard, { key: s.id, session: s, t: t, now: now, onOpen: onOpen, onProcess: onProcess, kids: kids, modelCount: props.modelCount })
      })))
    }
    var pills: [string, string][] = [['all', 'feed.filter.all'], ['running', 'feed.filter.running'], ['idle', 'feed.filter.idle']]
    return h('section', { className: 'dshpano-v4-feed', 'aria-label': tr(t, 'feed.titleSessions') },
      h('div', { className: 'dshpano-feed-head' },
        h('div', { className: 'dshpano-feed-title-line' },
          h('h2', { className: 'dshpano-feed-title' }, tr(t, 'feed.titleSessions')),
          h('span', { className: 'dshpano-feed-sub' }, tr(t, 'feed.total', { n: candidates.length })),
          h('span', { className: 'dshpano-feed-sub dshpano-feed-sort' }, tr(t, 'feed.sortHint'))),
        h('div', { className: 'dshpano-v4-pills' }, pills.map(function (pair) {
          return h('button', {
            key: pair[0], type: 'button', className: 'dshpano-v4-pill',
            'aria-pressed': filter === pair[0] ? 'true' : 'false',
            onClick: function () { onFilter(pair[0]) },
          }, tr(t, pair[1]))
        }))),
      els)
  }
