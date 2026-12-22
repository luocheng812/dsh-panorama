
  // ── Fleet tree ──────────────────────────────────────────────────────────

  function FleetCard(props) {
    var d = props.derived
    var t = props.t
    var now = props.now
    var onProcess = props.onProcess
    var sessions = d.sessions
    var byId = props.sessionById
    var roots = []
    var childMap = {}
    for (var i = 0; i < sessions.length; i++) {
      var s = sessions[i]
      if (s.origin === 'subagent' && s.parentSessionId && byId.has(s.parentSessionId)) {
        if (!childMap[s.parentSessionId]) childMap[s.parentSessionId] = []
        childMap[s.parentSessionId].push(s)
      }
    }
    for (var pid in childMap) {
      if (!Object.prototype.hasOwnProperty.call(childMap, pid)) continue
      childMap[pid].sort(sessionSort)
    }
    for (var r = 0; r < sessions.length; r++) {
      var sr = sessions[r]
      if (!childMap[sr.id]) continue
      roots.push(sr)
    }
    roots.sort(function (a, b) {
      var ka = childMap[a.id] || [], kb = childMap[b.id] || []
      var aa = 0, ab = 0
      for (var x = 0; x < ka.length; x++) if (ka[x].status !== 'idle') aa++
      for (var y = 0; y < kb.length; y++) if (kb[y].status !== 'idle') ab++
      if (aa !== ab) return ab - aa
      return sessionSort(a, b)
    })
    var activeCount = 0
    for (var sc = 0; sc < d.subs.length; sc++) if (d.subs[sc].status !== 'idle') activeCount++
    return h('section', { className: 'dshpano-card', 'aria-label': tr(t, 'fleet.title') },
      h('div', { className: 'dshpano-card-head', style: { marginBottom: '8px' } },
        h('div', { className: 'dshpano-card-head-main' },
          h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'branch', size: 15 })),
          h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'fleet.title'))),
        h('span', { className: 'dshpano-card-sub' }, tr(t, 'fleet.count', { total: d.subs.length, active: activeCount }))),
      roots.length === 0
        ? h('div', { className: 'dshpano-fleet-empty' },
          h('span', { className: 'dshpano-fleet-empty-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'branch', size: 14 })),
          h('span', null, tr(t, 'fleet.empty')))
        : h('div', { className: 'dshpano-fleet' }, roots.slice(0, 3).map(function (root) {
          var kids = childMap[root.id] || []
          var shown = kids.slice(0, 6)
          var rs = summaryOf(root, now)
          var rp = processOf(root)
          var rel = elapsedOf(root, now, rp)
          var rtitle = sessionTitle(root, t)
          var rmeta = rs.steps ? tr(t, 'session.steps', { n: rs.steps }) : ''
          if (!rmeta && root.openTurn != null) rmeta = 'T' + root.openTurn
          return h('div', { key: root.id, className: 'dshpano-fleet-group' },
            h('button', { type: 'button', className: 'dshpano-fleet-root', onClick: function () { onProcess(root.id) }, title: sessionFullTitle(root) || tr(t, 'session.openProcess', { title: rtitle }) },
              h('span', { className: 'dshpano-status-dot is-sm', 'data-status': root.status || 'idle', 'aria-hidden': 'true' }),
              h('span', { className: 'dshpano-fleet-title' }, rtitle),
              rmeta ? h('span', { className: 'dshpano-fleet-meta' }, rmeta) : null,
              rel > 0 ? h('span', { className: 'dshpano-fleet-meta' }, fmtDuration(rel, t)) : null),
            h('div', { className: 'dshpano-fleet-tree' }, shown.map(function (kid) {
              var ktitle = sessionTitle(kid, t)
              var kp = processOf(kid)
              var ks = summaryOf(kid, now)
              var kel = elapsedOf(kid, now, kp)
              var kstage = stageView(kid, t)
              return h('button', { key: kid.id, type: 'button', className: 'dshpano-fleet-child', onClick: function () { onProcess(kid.id) }, title: (sessionFullTitle(kid) || ktitle) + ' · ' + tr(t, 'session.openProcess', { title: ktitle }) },
                h('span', { className: 'dshpano-status-dot is-sm', 'data-status': kid.status || 'idle', 'aria-hidden': 'true' }),
                h('span', { className: 'dshpano-fleet-title' }, ktitle),
                kid.status === 'running' || kid.status === 'waiting'
                  ? h('span', { className: 'dshpano-fleet-meta', title: kstage.detail || kstage.label }, kstage.detail ? truncate(kstage.detail, 28) : '')
                  : null,
                h('span', { className: 'dshpano-fleet-meta' }, kel > 0 ? fmtDuration(kel, t) : (ks.turns ? 'T' + ks.turns : '')))
            }), kids.length > 6 ? h('div', { className: 'dshpano-fleet-more' }, tr(t, 'fleet.more', { n: kids.length - 6 })) : null))
        }))
    )
  }

  // ── Jobs ────────────────────────────────────────────────────────────────

  function jobStatusKey(status) {
    if (status === 'running' || status === 'stopping' || status === 'completed' || status === 'killed' || status === 'failed') return 'jobs.' + status
    return 'jobs.running'
  }

  function JobRow(props) {
    var job = props.job
    var t = props.t
    var now = props.now
    var status = job.status || 'running'
    var elapsed = job.startedAt && (status === 'running' || status === 'stopping') ? Math.max(0, now - num(job.startedAt)) : 0
    var ownerTitle = props.ownerTitle || ''
    var onOpen = props.onOpen
    var content = [
      h('span', { key: 'top', className: 'dshpano-job-top' },
        h('span', { className: 'dshpano-job-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: status === 'stopping' ? 'clock' : 'play', size: 12 })),
        h('span', { className: 'dshpano-job-label', title: job.label || job.id }, job.label || job.id),
        h('span', { className: 'dshpano-job-status' },
          h('span', { className: 'dshpano-job-status-dot', 'data-status': status, 'aria-hidden': 'true' }),
          tr(t, jobStatusKey(status)), elapsed > 0 ? ' · ' + fmtDuration(elapsed, t) : '')),
    ]
    var sub = []
    if (ownerTitle) sub.push(h('span', { key: 'owner', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, ownerTitle))
    if (job.kind || job.detail || job.progress) sub.push(h('span', { key: 'detail', className: 'dshpano-job-detail' }, job.detail || job.progress || job.kind))
    if (sub.length) content.push(h('span', { key: 'sub', className: 'dshpano-job-sub' }, sub))
    if (onOpen && job.owner) {
      return h('button', { type: 'button', className: 'dshpano-job', onClick: function () { onOpen(job.owner) }, title: tr(t, 'jobs.open') + (ownerTitle ? ' · ' + ownerTitle : '') }, content)
    }
    return h('div', { className: 'dshpano-job' }, content)
  }

  function JobsCard(props) {
    var jobs = props.jobs || []
    var t = props.t
    var now = props.now
    var byId = props.sessionById
    var onOpen = props.onOpen
    if (!jobs.length) return null
    return h('section', { className: 'dshpano-card', 'aria-label': tr(t, 'jobs.title') },
      h('div', { className: 'dshpano-card-head', style: { marginBottom: '6px' } },
        h('div', { className: 'dshpano-card-head-main' },
          h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'job', size: 15 })),
          h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'jobs.title'))),
        h('span', { className: 'dshpano-card-sub' }, jobs.length + '')),
      h('div', { className: 'dshpano-jobs' }, jobs.map(function (job) {
        var owner = job.owner ? byId.get(job.owner) : null
        return h(JobRow, {
          key: job.id, job: job, t: t, now: now, onOpen: owner ? onOpen : null,
          ownerTitle: owner ? sessionTitle(owner, t) : (job.owner || ''),
        })
      })))
  }


  // ── CoverageCard (v2.3): read-only host domains with honest availability ──
  function numOr0(v) { return num(v) }
  function CoverageCard(props) {
    var data = props.data
    var t = props.t
    if (!data) return null
    var hasAny = (data.automation !== undefined || data.plugins !== undefined || data.mcp !== undefined)
    if (!hasAny) return null
    function unavailable() {
      return h('span', { className: 'dshpano-cov-na' }, tr(t, 'coverage.unavailable'))
    }
    var auto = data.automation, plg = data.plugins, mcp = data.mcp
    var rows = []
    if (auto && typeof auto === 'object') {
      rows.push(h('div', { key: 'auto', className: 'dshpano-cov-row' },
        h('span', { className: 'dshpano-cov-name' }, tr(t, 'coverage.automation')),
        auto.available
          ? h('span', { className: 'dshpano-cov-val' }, tr(t, 'coverage.autoValue', { active: numOr0(auto.active), total: numOr0(auto.total), paused: numOr0(auto.paused) }))
          : unavailable()))
    }
    if (plg && typeof plg === 'object') {
      rows.push(h('div', { key: 'plugins', className: 'dshpano-cov-row' },
        h('span', { className: 'dshpano-cov-name' }, tr(t, 'coverage.plugins')),
        plg.available
          ? h('span', { className: 'dshpano-cov-val' }, tr(t, 'coverage.pluginsValue', { enabled: numOr0(plg.enabled), total: numOr0(plg.total), failed: numOr0(plg.failed) }))
          : unavailable()))
    }
    if (mcp && typeof mcp === 'object') {
      rows.push(h('div', { key: 'mcp', className: 'dshpano-cov-row' },
        h('span', { className: 'dshpano-cov-name' }, tr(t, 'coverage.mcp')),
        mcp.available
          ? h('span', { className: 'dshpano-cov-val' }, tr(t, 'coverage.mcpValue', { connected: numOr0(mcp.connected), total: numOr0(mcp.total), tools: numOr0(mcp.tools) }))
          : unavailable()))
    }
    return h('section', { className: 'dshpano-card dshpano-cov-card', 'aria-label': tr(t, 'coverage.title') },
      h('div', { className: 'dshpano-card-head', style: { marginBottom: '6px' } },
        h('div', { className: 'dshpano-card-head-main' },
          h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'shield', size: 15 })),
          h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'coverage.title'))),
        h('span', { className: 'dshpano-card-sub' }, tr(t, 'coverage.sub'))),
      h('div', { className: 'dshpano-cov-rows' }, rows),
      h('p', { className: 'dshpano-card-sub dshpano-cov-note' }, tr(t, 'coverage.hint')))
  }

  // ── Timeline ────────────────────────────────────────────────────────────

  function timelineTone(kind) {
    if (kind === 'user') return 'tone-user'
    if (kind === 'assistant' || kind === 'tool-call' || kind === 'turn') return 'tone-tools'
    if (kind === 'tool-error') return 'tone-err'
    if (kind === 'approval') return 'tone-warn'
    if (kind === 'job' || kind === 'job-end') return 'tone-ok'
    return ''
  }

  function Timeline(props) {
    var data = props.data
    var t = props.t
    var now = props.now
    var onOpen = props.onOpen
    var limit = props.limit
    var onMore = props.onMore
    var showMore = props.showMore
    var items = arrOf(props.items || data.timeline)
    var shown = items.slice(0, limit)
    var byId = props.sessionById
    var sessionName = function (id) {
      var s = byId.get(id)
      return s ? sessionTitle(s, t) : ''
    }
    return h('section', { className: 'dshpano-card', 'aria-label': tr(t, 'timeline.title') },
      h('div', { className: 'dshpano-card-head', style: { marginBottom: '6px' } },
        h('div', { className: 'dshpano-card-head-main' },
          h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'clock', size: 15 })),
          h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'timeline.title'))),
        h('span', { className: 'dshpano-card-sub' }, items.length ? items.length + '' : tr(t, 'timeline.subtitle'))),
      items.length === 0
        ? h('p', { className: 'dshpano-tl-empty' }, tr(t, 'timeline.empty'))
        : h('div', { className: 'dshpano-tl-list' },
          shown.map(function (item, idx) {
            var sid = item.sessionId
            var known = byId.has(sid)
            var kind = item.kind || 'event'
            var text = item.text || ''
            var key = 'kind.' + kind
            var label = tr(t, key)
            if (label === key) label = tr(t, 'kind.event')
            var prefix = item.title || ''
            return h('button', {
              key: String(sid) + ':' + String(item.seq) + ':' + kind + ':' + idx, type: 'button', className: 'dshpano-tl-item',
              onClick: function () { if (known) onOpen(sid) },
              title: known ? tr(t, 'timeline.open') + ' · ' + sessionName(sid) : undefined,
            },
              h('span', { className: 'dshpano-tl-icon ' + timelineTone(kind), 'aria-hidden': 'true' }, h(Glyph, { name: kindGlyph(kind), size: 13 })),
              h('span', { className: 'dshpano-tl-body' },
                h('span', { className: 'dshpano-tl-top' },
                  h('span', { className: 'dshpano-tl-kind' }, label),
                  kind === 'tool-call' || kind === 'tool-error' || kind === 'approval' ? (prefix ? h('span', { className: 'dshpano-tl-name' }, prefix) : null) : null,
                  item.durationMs != null ? h('span', { className: 'dshpano-tl-kind' }, '· ' + fmtMs(item.durationMs, t)) : null,
                  h('span', { className: 'dshpano-tl-when' }, fmtAgo(item.at, now, t))),
                text ? h('span', { className: 'dshpano-tl-text' }, text) : null,
                h('span', { className: 'dshpano-tl-session' }, sessionName(sid) || (sid ? shortId(sid) : ''))))
          }),
          showMore && items.length > limit
            ? h('div', { className: 'dshpano-tl-more' },
              h('button', { type: 'button', className: 'dshpano-btn dshpano-btn-ghost', onClick: onMore },
                tr(t, 'timeline.more', { n: items.length - limit })))
            : null))
  }

  // ── Phase 2 · NeedsYou (L1 ②) ───────────────────────────────────────────

  /** Flatten blocking pending items across top-level sessions into rows. */
  function needsYouItems(derived, t, now) {
    var rows = []
    var top = derived.top || derived.sessions || []
    for (var i = 0; i < top.length; i++) {
      var s = top[i]
      if (!s || s.origin === 'subagent') continue
      var info = pendingInfo(s)
      var waited = s.activeSince ? Math.max(0, now - num(s.activeSince)) : 0
      for (var a = 0; a < info.approvals.length; a++) {
        var ap = info.approvals[a] || {}
        rows.push({
          key: 'a:' + s.id + ':' + (ap.id || a),
          sessionId: s.id, title: sessionTitle(s, t), kind: 'approval',
          text: ap.reason ? tr(t, 'needs.approvalReason', { tool: ap.toolName || 'tool', reason: ap.reason }) : tr(t, 'needs.approval', { tool: ap.toolName || 'tool' }),
          waited: waited, at: num(ap.at) || 0,
        })
      }
      for (var q = 0; q < info.blockingQ.length; q++) {
        var qq = info.blockingQ[q] || {}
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

  function NeedsYou(props) {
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
      h('ul', { className: 'dshpano-needs-list' }, shown.map(function (row) {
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

  function TodayCard(props) {
    var today = props.today
    var d = props.derived
    var t = props.t
    if (!today) return null
    var hasCounts = today.turns !== null && today.turns !== undefined
    var u = today.usage || { input: 0, output: 0 }
    var mix = d.mix || { modelMs: 0, toolMs: 0, totalMs: 0 }
    var mixTotal = num(mix.modelMs) + num(mix.toolMs)
    var rows = []
    rows.push({ key: 'sc', label: tr(t, 'today.sessions'), value: hasCounts ? fullNumber(today.sessions) + ' / ' + fullNumber(today.turns) : '—' })
    rows.push({ key: 'st', label: tr(t, 'today.steps'), value: hasCounts ? fullNumber(today.steps) + ' / ' + fullNumber(today.toolCalls) : '—' })
    rows.push({ key: 'er', label: tr(t, 'today.errors'), value: hasCounts ? fullNumber(today.toolErrors) : '—', warn: hasCounts && today.toolErrors > 0 })
    rows.push({ key: 'tk', label: tr(t, 'today.tokens'), value: compactNumber(u.input) + ' / ' + compactNumber(u.output) })
    rows.push({ key: 'mx', label: tr(t, 'today.mix'), value: mixTotal > 0 ? pctInt(mix.modelMs, mixTotal) + '% / ' + pctInt(mix.toolMs, mixTotal) + '%' : '—' })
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

  function OutsideCard(props) {
    var d = props.derived
    var t = props.t
    var data = props.data || {}
    var auto = data.automation || {}
    var c = d.counts
    var runningJobs = c.activeJobs + c.stoppingJobs
    var totalJobs = d.jobs.length
    var autoAvail = auto && auto.available
    var autoText = autoAvail
      ? (auto.active > 0 ? tr(t, 'outside.autoValue', { active: auto.active, time: auto.nextRunAt ? fmtClock(auto.nextRunAt) : '—' }) : tr(t, 'outside.autoNone'))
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

  function Feed(props) {
    var d = props.derived
    var t = props.t
    var now = props.now
    var filter = props.filter
    var onFilter = props.onFilter
    var onOpen = props.onOpen
    var onProcess = props.onProcess
    var sessions = d.sessions
    var byId = props.sessionById
    var childrenByParent = {}
    for (var i = 0; i < sessions.length; i++) {
      var cs = sessions[i]
      if (cs.origin === 'subagent' && cs.parentSessionId) {
        if (!childrenByParent[cs.parentSessionId]) childrenByParent[cs.parentSessionId] = []
        childrenByParent[cs.parentSessionId].push(cs)
      }
    }
    // Phase 2: the first screen is ONE flat, fixed-order list (needs you →
    // running → background → idle, then newest first). No workspace grouping.
    var top = sessions.filter(function (s) { return s.origin !== 'subagent' })
    var topIds = {}
    for (var t0 = 0; t0 < top.length; t0++) topIds[top[t0].id] = true
    var extra = []
    for (var si = 0; si < sessions.length; si++) {
      var s = sessions[si]
      if (s.origin === 'subagent' && s.status !== 'idle' && !topIds[s.id]) {
        var p = s.parentSessionId ? byId.get(s.parentSessionId) : null
        if (p && p.origin !== 'subagent' && p.status !== 'idle') continue
        extra.push(s)
      }
    }
    var candidates = top.concat(extra)
    function isWaitingSession(x) { return x.status === 'waiting' || blockingPendingCount(x) > 0 }
    function isTightSession(x) { var cx = contextOf(x); return !!(cx && cx.pct >= 85) }
    var filtered = filter === 'all' ? candidates
      : filter === 'waiting' ? candidates.filter(isWaitingSession)
      : filter === 'tight' ? candidates.filter(isTightSession)
      : filter === 'background' ? candidates.filter(function (x) { return x.status === 'background' })
      : filter === 'running' ? candidates.filter(function (x) { return x.status === 'running' || x.status === 'waiting' })
      : filter === 'idle' ? top.filter(function (x) { return x.status === 'idle' })
      : candidates
    var ordered = filtered.slice().sort(sessionSort)
    var els = []
    if (!ordered.length) {
      els.push(h('div', { key: 'empty', className: 'dshpano-state' },
        h('span', { className: 'dshpano-state-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'overview', size: 20 })),
        h('p', { className: 'dshpano-state-title' }, filter === 'all' ? tr(t, 'feed.emptyAll') : tr(t, 'feed.emptyFilter')),
        h('p', { className: 'dshpano-state-body' }, filter === 'all' ? tr(t, 'feed.empty.body') : null)))
    } else {
      els.push(h('div', { key: 'list', className: 'dshpano-ws-body' }, ordered.map(function (s) {
        var kids = (childrenByParent[s.id] || []).filter(function (k) { return k.status !== 'idle' })
        return h(SessionCard, { key: s.id, session: s, t: t, now: now, onOpen: onOpen, onProcess: onProcess, kids: kids, modelCount: props.modelCount })
      })))
    }
    var filterName = filter === 'waiting' ? tr(t, 'feed.filter.waiting')
      : filter === 'tight' ? tr(t, 'feed.filter.tight')
      : filter === 'background' ? tr(t, 'feed.filter.background')
      : filter === 'running' ? tr(t, 'feed.filter.running')
      : filter === 'idle' ? tr(t, 'feed.filter.idle') : ''
    return h('div', null,
      h('div', { className: 'dshpano-feed-head' },
        h('div', { className: 'dshpano-feed-title-line' },
          h('h2', { className: 'dshpano-feed-title' }, tr(t, 'feed.titleSessions')),
          h('span', { className: 'dshpano-feed-sub' }, tr(t, 'feed.total', { n: candidates.length })),
          h('span', { className: 'dshpano-feed-sub dshpano-feed-sort' }, tr(t, 'feed.sortHint'))),
        filter !== 'all'
          ? h('div', { className: 'dshpano-filter-on' },
            h('span', null, filterName),
            h('button', { type: 'button', className: 'dshpano-linkbtn', onClick: function () { onFilter('all') } }, '✕'))
          : null),
      els)
  }
