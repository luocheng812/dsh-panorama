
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
    var top = sessions.filter(function (s) { return s.origin !== 'subagent' && s.status !== 'idle' })
    // Active subagents whose parent is not shown become their own root.
    var rendered = {}
    for (var t0 = 0; t0 < top.length; t0++) rendered[top[t0].id] = true
    var extra = []
    for (var si = 0; si < sessions.length; si++) {
      var s = sessions[si]
      if (s.origin === 'subagent' && s.status !== 'idle' && !rendered[s.id]) {
        if (s.parentSessionId && rendered[s.parentSessionId]) { rendered[s.id] = true; continue }
        // child of an active subagent already rendered (multi-level)
        var p = s.parentSessionId ? byId.get(s.parentSessionId) : null
        if (p && p.status !== 'idle' && rendered[p.id]) { rendered[s.id] = true; continue }
        rendered[s.id] = true
        extra.push(s)
      }
    }
    var allActive = top.concat(extra)
    var idle = sessions.filter(function (s) { return s.origin !== 'subagent' && s.status === 'idle' })
    // Counts for filter chips
    var cRunning = 0, cWaiting = 0, cAll = allActive.length
    for (var fi = 0; fi < allActive.length; fi++) {
      if (blockingPendingCount(allActive[fi]) > 0) cWaiting++
      else if (allActive[fi].status === 'running' || allActive[fi].status === 'background') cRunning++
    }
    cRunning = d.counts.running + d.counts.background
    var cBackground = d.counts.background
    var cTight = 0
    for (var ct = 0; ct < allActive.length; ct++) {
      var cctx = contextOf(allActive[ct])
      if (cctx && cctx.pct >= 85) cTight++
    }
    function isWaitingSession(s) { return s.status === 'waiting' || blockingPendingCount(s) > 0 }
    function isTightSession(s) { var cx = contextOf(s); return !!(cx && cx.pct >= 85) }
    var filtered = filter === 'all' ? allActive
      : filter === 'waiting' ? allActive.filter(isWaitingSession)
      : filter === 'tight' ? allActive.filter(isTightSession)
      : filter === 'background' ? allActive.filter(function (s) { return s.status === 'background' })
      : filter === 'running' ? allActive.filter(function (s) { return s.status === 'running' || s.status === 'waiting' })
      : []
    var ordered = filtered.slice().sort(sessionSort)
    var wsOrder = []
    var wsMap = {}
    for (var w = 0; w < d.workspaces.length; w++) {
      var ws = d.workspaces[w]
      if (!ws || !ws.id) continue
      wsOrder.push(ws.id)
      wsMap[ws.id] = { id: ws.id, title: ws.title || basename(ws.path) || tr(t, 'workspaces.untitled'), path: ws.path || '', sessions: [] }
    }
    for (var v = 0; v < ordered.length; v++) {
      var sv = ordered[v]
      var wid = sv.workspaceId && wsMap[sv.workspaceId] ? sv.workspaceId : ''
      if (!wid) {
        var npath = normPath(sv.cwd)
        if (npath) {
          for (var wk in wsMap) if (Object.prototype.hasOwnProperty.call(wsMap, wk) && normPath(wsMap[wk].path) === npath) { wid = wk; break }
        }
      }
      if (wid && wsMap[wid]) wsMap[wid].sessions.push(sv)
      else {
        if (!wsMap['__other__']) { wsMap['__other__'] = { id: '__other__', title: tr(t, 'workspaces.unnamed'), path: '', sessions: [] }; wsOrder.push('__other__') }
        wsMap['__other__'].sessions.push(sv)
      }
    }
    var groups = []
    for (var gi = 0; gi < wsOrder.length; gi++) {
      var grp = wsMap[wsOrder[gi]]
      if (grp && grp.sessions.length) groups.push(grp)
    }
    var els = []
    if (groups.length === 0) {
      els.push(h('div', { key: 'empty', className: 'dshpano-state' },
        h('span', { className: 'dshpano-state-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'overview', size: 20 })),
        h('p', { className: 'dshpano-state-title' }, filter === 'all' ? tr(t, 'feed.empty.title') : tr(t, 'feed.emptyFilter')),
        h('p', { className: 'dshpano-state-body' }, filter === 'all' ? tr(t, 'feed.empty.body') : null)))
    }
    for (var gIdx = 0; gIdx < groups.length; gIdx++) {
      (function (group) {
        var cards = 0
        var pending = 0
        for (var ii = 0; ii < group.sessions.length; ii++) {
          pending += blockingPendingCount(group.sessions[ii])
          cards++
        }
        els.push(h('section', { key: 'ws-' + group.id, className: 'dshpano-ws', 'aria-label': group.title },
          h('div', { className: 'dshpano-ws-head' },
            h('span', { className: 'dshpano-ws-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'folder', size: 14 })),
            h('h3', { className: 'dshpano-ws-title', title: group.title }, group.title),
            group.path ? h('span', { className: 'dshpano-ws-path', title: group.path }, group.path) : null,
            h('span', { className: 'dshpano-ws-chips' },
              pending > 0 ? h('span', { className: 'dshpano-chip dshpano-chip-warn' }, tr(t, 'workspaces.waiting', { n: pending })) : null,
              h('span', { className: 'dshpano-chip' }, tr(t, 'workspaces.count', { n: cards })))),
          h('div', { className: 'dshpano-ws-body' }, group.sessions.map(function (s) {
            var kids = (childrenByParent[s.id] || []).filter(function (k) { return k.status !== 'idle' })
            return h(SessionCard, { key: s.id, session: s, t: t, now: now, onOpen: onOpen, onProcess: onProcess, kids: kids, modelCount: props.modelCount })
          }))))
      })(groups[gIdx])
    }
    // v2.2: only show chips that can actually match something. "运行中" is
    // running+waiting sessions; background sessions get their own count; a
    // zero "等待处理" chip and the duplicate idle chip are gone.
    var filterDefs = [{ id: 'all', label: tr(t, 'feed.filter.all'), n: cAll }]
    var cMainRunning = cRunning - cBackground
    if (cMainRunning > 0) filterDefs.push({ id: 'running', label: tr(t, 'feed.filter.running'), n: cMainRunning })
    if (cBackground > 0) filterDefs.push({ id: 'background', label: tr(t, 'feed.filter.background'), n: cBackground })
    if (cWaiting > 0) filterDefs.push({ id: 'waiting', label: tr(t, 'feed.filter.waiting'), n: cWaiting })
    if (cTight > 0) filterDefs.push({ id: 'tight', label: tr(t, 'feed.filter.tight'), n: cTight })
    if (idle.length > 0) filterDefs.push({ id: 'idle', label: tr(t, 'feed.filter.idle'), n: idle.length })
    return h('div', null,
      h('div', { className: 'dshpano-feed-head' },
        h('div', { className: 'dshpano-feed-title-line' },
          h('h2', { className: 'dshpano-feed-title' }, tr(t, 'feed.title'))),
        h('div', { className: 'dshpano-filters', role: 'group', 'aria-label': tr(t, 'feed.title') },
          filterDefs.map(function (fd) {
            return h('button', {
              key: fd.id, type: 'button', className: 'dshpano-filter', 'aria-pressed': filter === fd.id ? 'true' : 'false',
              onClick: function () { onFilter(fd.id) },
            }, h('span', null, fd.label), h('span', { className: 'dshpano-filter-num' }, String(fd.n)))
          }))),
      filter === 'idle'
        ? (idle.length ? h('div', { className: 'dshpano-ws-body', style: { gap: '12px' } }, idle.slice().sort(sessionSort).map(function (s) {
            return h(SessionCard, { key: s.id, session: s, t: t, now: now, onOpen: onOpen, onProcess: onProcess, kids: [] })
          })) : h('div', { className: 'dshpano-state' }, h('p', { className: 'dshpano-state-body' }, tr(t, 'feed.emptyFilter'))))
        : els)
  }
