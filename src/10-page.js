
  // ── Loading / error / empty ─────────────────────────────────────────────

  function LoadingSkeleton(props) {
    var t = props.t
    return h('div', { 'aria-busy': 'true', 'aria-label': tr(t, 'loading') },
      h('div', { className: 'dshpano-kpis' }, [0, 1, 2, 3].map(function (i) {
        return h('div', { key: i, className: 'dshpano-now dshpano-skel-now' },
          h('div', { className: 'dshpano-skel dshpano-skel-line', style: { width: '42%', height: '12px' } }),
          h('div', { className: 'dshpano-skel', style: { width: '34%', height: '24px', marginTop: '7px' } }),
          h('div', { className: 'dshpano-skel dshpano-skel-line', style: { width: '72%', marginTop: '6px' } }))
      })),
      h('div', { className: 'dshpano-grid' },
        h('div', { className: 'dshpano-main', style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
          [0, 1, 2].map(function (i) {
            return h('div', { key: i, className: 'dshpano-card' },
              h('div', { className: 'dshpano-skel', style: { width: '52%', height: '18px' } }),
              h('div', { className: 'dshpano-skel dshpano-skel-line', style: { width: '32%', marginTop: '9px' } }),
              h('div', { className: 'dshpano-skel', style: { width: '100%', height: '27px', marginTop: '11px' } }))
          })),
        h('div', { className: 'dshpano-side' },
          h('div', { className: 'dshpano-card' }, h('div', { className: 'dshpano-skel dshpano-skel-block', style: { height: '122px' } })),
          h('div', { className: 'dshpano-card' }, h('div', { className: 'dshpano-skel dshpano-skel-block', style: { height: '96px' } })),
          h('div', { className: 'dshpano-card' }, h('div', { className: 'dshpano-skel dshpano-skel-block', style: { height: '72px' } })))))
  }

  function ErrorState(props) {
    var t = props.t
    return h('div', { className: 'dshpano-state dshpano-state-error', role: 'alert' },
      h('span', { className: 'dshpano-state-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'alert', size: 20 })),
      h('p', { className: 'dshpano-state-title' }, tr(t, 'error.title')),
      h('p', { className: 'dshpano-state-body' }, errorText(props.error, t)),
      h('div', { className: 'dshpano-state-action' },
        h('button', { type: 'button', className: 'dshpano-btn dshpano-btn-primary', onClick: props.onRetry }, tr(t, 'error.retry'))))
  }

  // ── Overview body ───────────────────────────────────────────────────────

  /** One footer disclosure. Native <details> gives keyboard + a11y for free. */
  function Fold(props) {
    return h('details', { className: 'dshpano-fold', key: props.foldKey },
      h('summary', { className: 'dshpano-fold-summary' },
        h('span', { className: 'dshpano-fold-label' }, props.label),
        props.meta ? h('span', { className: 'dshpano-fold-meta' }, props.meta) : null),
      h('div', { className: 'dshpano-fold-body' }, props.children))
  }

  /** Compact session row for the "all sessions" fold. */
  function FoldSessionRow(props) {
    var s = props.session
    var t = props.t
    var now = props.now
    var ctx = contextOf(s)
    var status = s.status || 'idle'
    return h('button', {
      type: 'button', className: 'dshpano-fold-session', 'data-status': status,
      onClick: function () { props.onOpen(s.id) }, title: tr(t, 'session.openHint'),
    },
      h('span', { className: 'dshpano-status-dot is-sm', 'data-status': status, 'aria-hidden': 'true' }),
      h('span', { className: 'dshpano-fold-session-title' }, sessionTitle(s, t)),
      s.origin === 'subagent' ? h('span', { className: 'dshpano-chip dshpano-chip-soft' }, tr(t, 'session.subagent')) : null,
      ctx ? h('span', { className: 'dshpano-fold-session-meta' }, tr(t, 'session.context', { pct: ctx.pct })) : null,
      h('span', { className: 'dshpano-fold-session-meta' }, tr(t, 'status.' + (STATUS_RANK[status] !== undefined ? status : 'idle'))),
      h('span', { className: 'dshpano-fold-session-meta' }, fmtAgo(s.lastEventAt || s.createdAt, now, t)))
  }

  function OverviewBody(props) {
    var d = props.derived
    var t = props.t
    var now = props.now
    var data = props.data
    var byId = props.sessionById
    var filter = props.filter
    var setFilter = props.setFilter
    var limit = props.timelineLimit
    var setLimit = props.setTimelineLimit
    var onSystem = props.onSystem

    // Phase 2 L1: exactly six first-screen blocks — the now strip, "needs you"
    // (only when something blocks), the flat session list, the pulse, today and
    // "beyond the main line". Everything else moves into five footer folds.
    var needs = needsYouItems(d, t, now)
    var allSessions = d.sessions.slice().sort(sessionSort)
    var allJobs = d.jobs.slice().sort(function (a, b) { return num(b.startedAt) - num(a.startedAt) })
    var auto = data && data.automation && data.automation.available ? data.automation : null
    var autoItems = auto ? arrOf(auto.items) : []
    var autoCount = auto ? num(auto.total) : 0
    var foldSessions = h('div', { className: 'dshpano-fold-list' },
      allSessions.length
        ? allSessions.map(function (s) { return h(FoldSessionRow, { key: s.id, session: s, t: t, now: now, onOpen: props.onOpen }) })
        : h('p', { className: 'dshpano-card-sub' }, tr(t, 'fold.sessions.empty')))
    var foldJobs = allJobs.length
      ? h(JobsCard, { jobs: allJobs, t: t, now: now, sessionById: byId, onOpen: props.onOpen })
      : h('p', { className: 'dshpano-card-sub' }, tr(t, 'fold.sessions.empty'))
    var scheduleBlock = auto
      ? (autoItems.length
        ? h('div', { className: 'dshpano-fold-list' }, autoItems.map(function (it) {
          return h('div', { key: it.id, className: 'dshpano-fold-schedule' },
            h('span', { className: 'dshpano-fold-schedule-title' }, it.title || it.id || ''),
            h('span', { className: 'dshpano-card-sub' }, tr(t, 'fold.auto.' + (it.status === 'active' ? 'active' : it.status === 'paused' ? 'paused' : 'ended')))
          )
        }))
        : h('p', { className: 'dshpano-card-sub' }, tr(t, 'fold.auto.empty')))
      : h('p', { className: 'dshpano-card-sub' }, tr(t, 'fold.auto.unavailable'))
    var foldGoals = (d.goals || []).length
      ? h('div', { className: 'dshpano-fold-list' }, d.goals.map(function (g) {
        return h('div', { key: g.sessionId, className: 'dshpano-fold-goal' },
          h('span', { className: 'dshpano-fold-session-title' }, g.objective || '—'),
          h('span', { className: 'dshpano-card-sub' }, tr(t, 'goal.phase.' + g.phase) + ' · ' + tr(t, 'goal.rounds', { n: g.roundsStarted, max: g.maxGoalRounds })),
          g.blockedReason ? h('span', { className: 'dshpano-card-sub' }, g.blockedReason.message || g.blockedReason.code || '') : null,
          h('button', { type: 'button', className: 'dshpano-linkbtn', onClick: function () { props.onProcess(g.sessionId) } }, g.title || g.sessionId))
      }))
      : h('p', { className: 'dshpano-card-sub' }, tr(t, 'fold.goals.empty'))
    var foldSchedule = h(React.Fragment, null, scheduleBlock, foldGoals)
    var foldSystem = h(React.Fragment, null,
      h('p', { className: 'dshpano-card-sub' }, tr(t, 'fold.system.note')),
      h('p', null, h('button', { type: 'button', className: 'dshpano-btn', onClick: onSystem }, tr(t, 'system.open'))),
      h(CoverageCard, { key: 'coverage', data: data, t: t }),
      h(FleetCard, { key: 'fleet', derived: d, t: t, now: now, onProcess: props.onProcess, sessionById: byId }))
    var foldUsage = h(React.Fragment, null,
      h(TokenCard, { key: 'token', derived: d, t: t }),
      h(ContextCard, { key: 'ctx', sessions: d.sessions, t: t, onSelect: props.onProcess }))
    var foldTimeline = h(Timeline, {
      key: 'timeline', data: data, t: t, now: now, onOpen: props.onOpen, sessionById: byId,
      limit: limit, showMore: true,
      onMore: function () { setLimit(function (n) { return n + TIMELINE_STEP }) },
    })

    return h('div', { className: 'dshpano-l1' },
      h(KpiRow, { derived: d, t: t, onFilter: setFilter }),
      h('div', { className: 'dshpano-grid' },
        h('div', { className: 'dshpano-main', style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
          h(NeedsYou, { rows: needs, t: t, onOpen: props.onOpen, onAll: function () { setFilter('waiting') } }),
          h(Feed, {
            derived: d, t: t, now: now, sessionById: byId,
            onOpen: props.onOpen, onProcess: props.onProcess,
            filter: filter, onFilter: setFilter,
            modelCount: props.modelCount,
          })),
        h('div', { className: 'dshpano-side' },
          h(ActivityPulse, { activity: d.activity, t: t }),
          h(TodayCard, { today: d.today, derived: d, t: t }),
          h(OutsideCard, { derived: d, t: t, now: now, data: data }))),
      h('section', { className: 'dshpano-folds', 'aria-label': tr(t, 'fold.hint') },
        h(Fold, { foldKey: 'all', label: tr(t, 'fold.all', { n: allSessions.length }) }, foldSessions, foldTimeline),
        h(Fold, { foldKey: 'jobs', label: tr(t, 'fold.jobs', { n: allJobs.length }) }, foldJobs),
        h(Fold, { foldKey: 'schedule', label: tr(t, 'fold.schedule', { n: autoCount + (d.goals || []).length }) }, foldSchedule),
        h(Fold, { foldKey: 'system', label: tr(t, 'fold.system') }, foldSystem),
        h(Fold, { foldKey: 'usage', label: tr(t, 'fold.usage') }, foldUsage)))
  }

  // ── Storage helpers for view state ──────────────────────────────────────

  var STORAGE_KEY = 'dsh-panorama.refreshMs'
  var SEL_KEY = 'dsh-panorama.session'
  // One-time fallback for the 2.x key prefix (users keep their saved view state).
  var LEGACY_PREFIX = 'dsh.view-overview.'

  function readStored(key, suffix) {
    if (!window.localStorage) return null
    var value = window.localStorage.getItem(key)
    if (value === null || value === undefined) value = window.localStorage.getItem(LEGACY_PREFIX + suffix)
    return value === undefined ? null : value
  }

  function readSavedRefresh() {
    try {
      var raw = readStored(STORAGE_KEY, 'refreshMs')
      if (raw === null || raw === '' ) return DEFAULT_REFRESH_MS
      var value = Number(raw)
      if (REFRESH_OPTIONS.indexOf(value) >= 0) return value
    } catch (err) {}
    return DEFAULT_REFRESH_MS
  }

  function saveRefresh(value) {
    try {
      if (window.localStorage) window.localStorage.setItem(STORAGE_KEY, String(value))
    } catch (err) {}
  }

  var PENDING_VIEW_KEY = 'dsh-panorama.pendingView'
  // In-memory deep-link request shared by the slim section and the page in the
  // same browser realm. localStorage in the desktop shell is read-only from
  // plugin JS (setItem is silently refused), so the view request cannot ride on
  // it; a module variable + window event works in any host with a shared realm.
  var viewRequest = null
  function requestPanoramaSession(sessionId) {
    viewRequest = { view: 'process', sessionId: sessionId }
    try {
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') window.dispatchEvent(new Event('dsh-panorama:view-request'))
    } catch (err) {}
  }
  function takeViewRequest() {
    var r = viewRequest
    viewRequest = null
    return r
  }

  function readSavedView() {
    // Phase 2: the global Process tab is gone. A session's workspace is a
    // drill-down from the overview, so an old saved `process` preference
    // must not reopen a stale selection on load.
    // Phase 3: the session-panel slim summary may request one drill-down into
    // a specific session's L2 workspace via localStorage (pendingView).
    try {
      if (window.localStorage && window.localStorage.getItem(PENDING_VIEW_KEY) === 'process') {
        window.localStorage.removeItem(PENDING_VIEW_KEY)
        return 'process'
      }
    } catch (err) {}
    if (viewRequest && viewRequest.view === 'process') return 'process'
    return 'overview'
  }

  function readSavedSession() {
    if (viewRequest && viewRequest.sessionId) return viewRequest.sessionId
    try {
      if (window.localStorage) return readStored(SEL_KEY, 'session') || null
    } catch (err) {}
    return null
  }

  function saveSession(id) {
    try { if (window.localStorage) { if (id) window.localStorage.setItem(SEL_KEY, id); else window.localStorage.removeItem(SEL_KEY) } } catch (err) {}
  }

  /** Pick a default session to inspect: waiting → running → background → idle. */
  function pickDefaultSession(data) {
    var sessions = arrOf(data && data.sessions)
    if (!sessions.length) return null
    var ordered = sessions.slice().sort(sessionSort)
    for (var i = 0; i < ordered.length; i++) if (ordered[i].origin !== 'subagent') return ordered[i].id
    return ordered[0].id
  }

  // ── The page ────────────────────────────────────────────────────────────

  function OverviewPage(props) {
    var t = props.t
    var runtime = props.runtime
    var stateTuple = React.useState(function () { return { data: null, error: null, loading: true, refreshing: false, updatedAt: 0 } })
    var state = stateTuple[0]
    var setState = stateTuple[1]
    var nowTuple = React.useState(function () { return Date.now() })
    var now = nowTuple[0]
    var setNow = nowTuple[1]
    var refreshTuple = React.useState(function () { return runtime.defaultRefreshMs })
    var refreshMs = refreshTuple[0]
    var setRefreshMs = refreshTuple[1]
    var viewTuple = React.useState(function () { return readSavedView() })
    var view = viewTuple[0]
    var setView = viewTuple[1]
    var selTuple = React.useState(function () { return readSavedSession() })
    var selectedId = selTuple[0]
    var setSelectedId = selTuple[1]
    var filterTuple = React.useState('all')
    var filter = filterTuple[0]
    var setFilter = filterTuple[1]
    var limitTuple = React.useState(TIMELINE_PAGE)
    var timelineLimit = limitTuple[0]
    var setTimelineLimit = limitTuple[1]
    var focusTuple = React.useState(null)
    var focus = focusTuple[0]
    var setFocus = focusTuple[1]
    var abortRef = React.useRef(null)
    var mountedRef = React.useRef(true)
    var rootRef = React.useRef(null)
    var ctxRef = runtime.ctx || null
    var slotsTuple = React.useState(function () { return { available: false, nodes: [], reason: 'not-read' } })
    var slotsInfo = slotsTuple[0]
    var setSlotsInfo = slotsTuple[1]

    var readSlotsInfo = React.useCallback(function () {
      try {
        var slotsSvc = ctxRef && ctxRef.slots
        if (!slotsSvc || typeof slotsSvc.snapshot !== 'function') {
          setSlotsInfo({ available: false, nodes: [], reason: 'service-unavailable' })
          return
        }
        var out = []
        function walk(list, depth) {
          var xs = arrOf(list)
          for (var wi = 0; wi < xs.length && out.length < 160; wi++) {
            var n = xs[wi]
            if (!n || n.type !== 'slot') { if (n && arrOf(n.children).length && depth < 6) walk(n.children, depth + 1); continue }
            out.push({ name: n.name || '', kind: n.kind || '', scope: n.scope || '', occupants: arrOf(n.occupants) })
            if (arrOf(n.children).length && depth < 6) walk(n.children, depth + 1)
          }
        }
        walk(slotsSvc.snapshot(), 0)
        setSlotsInfo({ available: true, nodes: out, reason: null })
      } catch (err) {
        setSlotsInfo({ available: false, nodes: [], reason: 'error' })
      }
    }, [])
    React.useEffect(function () { readSlotsInfo() }, [readSlotsInfo])

    var load = React.useCallback(function () {
      if (abortRef.current) {
        try { abortRef.current.abort() } catch (err) {}
      }
      var controller = typeof AbortController !== 'undefined' ? new AbortController() : null
      abortRef.current = controller
      setState(function (prev) {
        return { data: prev.data, error: null, loading: prev.data === null, refreshing: true, updatedAt: prev.updatedAt }
      })
      fetchSnapshot(controller ? controller.signal : undefined).then(function (json) {
        if (!mountedRef.current || abortRef.current !== controller) return
        abortRef.current = null
        setState({ data: json, error: null, loading: false, refreshing: false, updatedAt: Date.now() })
      }).catch(function (err) {
        if (err && err.name === 'AbortError') return
        if (!mountedRef.current || abortRef.current !== controller) return
        abortRef.current = null
        setState(function (prev) {
          return { data: prev.data, error: err, loading: false, refreshing: false, updatedAt: prev.updatedAt }
        })
      })
    }, [])

    React.useEffect(function () {
      function onViewRequest() {
        var req = takeViewRequest()
        if (!req) return
        if (req.sessionId) { setSelectedId(req.sessionId); saveSession(req.sessionId) }
        setView(req.view || 'process')
        setFocus(null)
      }
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('dsh-panorama:view-request', onViewRequest)
      onViewRequest()
      return function () {
        try { if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') window.removeEventListener('dsh-panorama:view-request', onViewRequest) } catch (err) {}
      }
    }, [])

    React.useEffect(function () {
      mountedRef.current = true
      load()
      return function () {
        mountedRef.current = false
        if (abortRef.current) {
          try { abortRef.current.abort() } catch (err) {}
          abortRef.current = null
        }
      }
    }, [load])

    React.useEffect(function () {
      var id = setInterval(function () { setNow(Date.now()) }, 1000)
      return function () { clearInterval(id) }
    }, [])

    React.useEffect(function () {
      var ms = refreshMs
      if (!ms || ms <= 0) return undefined
      function tick() {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
        load()
      }
      var id = setInterval(tick, ms)
      return function () { clearInterval(id) }
    }, [refreshMs, load])

    // Scroll the page back to the top whenever the main view changes.
    React.useEffect(function () {
      if (rootRef.current) rootRef.current.scrollTop = 0
    }, [view])

    var onRefresh = React.useCallback(function () { load() }, [load])
    var onChooseRefresh = React.useCallback(function (event) {
      var value = Number(event.target.value) || 0
      setRefreshMs(value)
      runtime.saveRefreshMs(value)
    }, [])
    var onOpen = React.useCallback(function (sessionId) { runtime.openSession(sessionId) }, [])
    var onRetry = React.useCallback(function () { load() }, [load])

    var data = state.data
    var derived = data ? deriveView(data, now) : null
    var sessionById = React.useMemo(function () {
      var map = new Map()
      if (data) for (var i = 0; i < data.sessions.length; i++) map.set(data.sessions[i].id, data.sessions[i])
      return map
    }, [data])

    var onProcess = React.useCallback(function (sessionId, turnNo, stepNo) {
      setView('process')
      if (sessionId) { setSelectedId(sessionId); saveSession(sessionId) }
      setFocus(turnNo != null ? { turn: turnNo, step: stepNo != null ? stepNo : null } : null)
    }, [])

    var onSelectProcess = React.useCallback(function (sessionId) {
      setSelectedId(sessionId)
      saveSession(sessionId)
      setFocus(null)
    }, [])

    var resolvedSelectedId = selectedId && sessionById.has(selectedId)
      ? selectedId
      : (data && view === 'process' ? pickDefaultSession(data) : selectedId)

    var stale = state.error && data
    var updatedLabel = ''
    if (data) {
      updatedLabel = state.error
        ? tr(t, 'header.stale', { time: fmtClock(state.updatedAt) })
        : updatedText(now, state.updatedAt, t)
    }
    var intervalLabel = refreshMs > 0 ? tr(t, 'header.seconds', { n: Math.round(refreshMs / 1000) }) : tr(t, 'header.off')
    // Screen-reader announcements only on refresh completion / new failure —
    // never the once-per-second relative "updated" label.
    var liveText = ''
    if (data) {
      liveText = state.error
        ? tr(t, 'header.stale', { time: fmtClock(state.updatedAt) })
        : tr(t, 'state.refreshed', { time: fmtClock(state.updatedAt) })
    }

    var bodyEl = null
    if (data === null) {
      bodyEl = state.loading
        ? h(LoadingSkeleton, { t: t })
        : state.error ? h(ErrorState, { error: state.error, t: t, onRetry: onRetry }) : null
    } else if (view === 'system') {
      bodyEl = h(SystemPage, {
        data: data, derived: derived, t: t, now: now,
        slotsInfo: slotsInfo,
        onBack: function () { setView('overview'); setFocus(null) },
      })
    } else if (view === 'process') {
      bodyEl = h(ProcessView, {
        data: data, derived: derived, t: t, now: now, selectedId: resolvedSelectedId,
        onSelect: onSelectProcess, onOpen: onOpen,
        onBack: function () { setView('overview'); setFocus(null) },
        focus: focus,
        timelineLimit: timelineLimit,
        setTimelineLimit: setTimelineLimit,
        sessionById: sessionById,
      })
    } else {
      bodyEl = h(OverviewBody, {
        derived: derived, t: t, now: now, data: data, sessionById: sessionById,
        onOpen: onOpen, onProcess: onProcess,
        onSystem: function () { setView('system'); setFocus(null) },
        filter: filter, setFilter: setFilter,
        timelineLimit: timelineLimit, setTimelineLimit: setTimelineLimit,
        modelCount: modelCount,
      })
    }


    // v2.3: one model in use -> a single toolbar hint; several models ->
    // toolbar says how many and each session card carries its own chip.
    var modelHint = null
    var modelCount = 0
    if (derived && derived.sessions && derived.sessions.length) {
      var modelIds = {}
      var modelLabel = ''
      for (var mi = 0; mi < derived.sessions.length; mi++) {
        var mm = derived.sessions[mi].model
        if (!mm) continue
        var mid = mm.id || mm.model || ''
        if (!mid) continue
        if (!modelIds[mid]) { modelIds[mid] = true; if (!modelLabel) modelLabel = mm.display || mm.id || mm.model || '' }
      }
      modelCount = Object.keys(modelIds).length
      if (modelCount === 1 && modelLabel) modelHint = { text: tr(t, 'toolbar.model', { model: modelLabel }), title: tr(t, 'toolbar.modelTitle', { model: modelLabel }) }
      else if (modelCount > 1) modelHint = { text: tr(t, 'toolbar.models', { n: modelCount }), title: tr(t, 'toolbar.modelsTitle', { n: modelCount }) }
    }
    return h(React.Fragment, null,
      h('style', null, CSS),
      h('div', { className: 'dshpano-root', ref: rootRef },
        h('div', { className: 'dshpano-shell' },
          h('header', { className: 'dshpano-header' },
            h('div', { className: 'dshpano-heading' },
              h('p', { className: 'dshpano-eyebrow' }, h('span', { className: 'dshpano-live-dot', 'aria-hidden': 'true' }), tr(t, 'page.eyebrow')),
              h('h1', { className: 'dshpano-title' }, tr(t, 'page.title')),
              h('p', { className: 'dshpano-subtitle' }, tr(t, 'page.subtitle'))),
            h('div', { className: 'dshpano-controls' },
              h('div', { className: 'dshpano-controls-row' },
                h('label', { className: 'dshpano-select-wrap', title: tr(t, 'header.autoRefresh') },
                  h('span', { 'aria-hidden': 'true' }, tr(t, 'header.autoRefresh')),
                  h('select', {
                    className: 'dshpano-select', value: String(refreshMs), onChange: onChooseRefresh,
                    'aria-label': tr(t, 'header.autoRefresh'),
                  }, REFRESH_OPTIONS.map(function (ms) {
                    return h('option', { key: ms, value: String(ms) }, ms > 0 ? tr(t, 'header.seconds', { n: Math.round(ms / 1000) }) : tr(t, 'header.off'))
                  }))),
                h('button', {
                  type: 'button', className: 'dshpano-btn', onClick: onRefresh, disabled: !!state.refreshing,
                  'aria-busy': state.refreshing ? 'true' : undefined,
                },
                  h('span', { className: state.refreshing ? 'dshpano-spin' : undefined, style: { display: 'inline-flex' }, 'aria-hidden': 'true' }, h(Glyph, { name: 'refresh', size: 14 })),
                  h('span', null, state.refreshing ? tr(t, 'header.refreshing') : tr(t, 'header.refreshNow')))),
              h('div', { className: 'dshpano-updated' }, updatedLabel))),
          h('div', { className: 'dshpano-sr', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' }, liveText),
          view === 'process'
            ? h('div', { className: 'dshpano-l2bar' },
              h('button', { type: 'button', className: 'dshpano-btn dshpano-l2back', onClick: function () { setView('overview'); setFocus(null) } },
                h(Glyph, { name: 'chevronRight', size: 13, className: 'dshpano-rot180' }), tr(t, 'l2.back')),
              modelHint ? h('span', { className: 'dshpano-model-hint', title: modelHint.title }, modelHint.text) : null)
            : modelHint
              ? h('div', { className: 'dshpano-toolbar dshpano-toolbar-l1' },
                h('span', { className: 'dshpano-model-hint', title: modelHint.title }, modelHint.text))
              : null,
          stale
            ? h('div', { className: 'dshpano-stale', role: 'status' },
              h('span', { className: 'dshpano-stale-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'alert', size: 15 })),
              h('span', { className: 'dshpano-stale-text' },
                tr(t, 'header.stale', { time: fmtClock(state.updatedAt) }) + ' — ' + errorText(state.error, t),
                h('small', null, tr(t, 'footer.staleHint'))),
              h('button', { type: 'button', className: 'dshpano-btn', onClick: onRefresh }, tr(t, 'state.retry')))
            : null,
          h('div', { id: 'dshpano-panel', role: 'region', 'aria-label': tr(t, view === 'process' ? 'l2.aria' : view === 'system' ? 'system.aria' : 'page.title') }, bodyEl),
          h('footer', { className: 'dshpano-footer' },
            h('span', null, refreshMs > 0 ? tr(t, 'footer.auto', { seconds: Math.round(refreshMs / 1000) }) : tr(t, 'footer.manual')),
            h('span', { 'aria-hidden': 'true', className: 'dshpano-footer-sep' }, String.fromCharCode(183)),
            h('span', null, tr(t, 'footer.interval', { label: intervalLabel }))))))
  }

  /** Runtime bridge handed to the page: timers/navigation/interval preference. */
  function makeRuntime(ctx) {
    var runtime = {
      ctx: ctx,
      defaultRefreshMs: readSavedRefresh(),
      saveRefreshMs: function (value) { saveRefresh(value) },
      openPanoramaSession: function (sessionId) {
        requestPanoramaSession(sessionId)
        try { ctx.layout.selectPanel(PANEL_ID) } catch (err) {}
      },
      openSession: function (sessionId) {
        try {
          var uiWorkspace = ctx.get('uiWorkspace')
          if (uiWorkspace && typeof uiWorkspace.openSession === 'function') {
            uiWorkspace.openSession(sessionId)
            return
          }
        } catch (err) {}
        try {
          var sessions = ctx.get('sessions')
          if (sessions && typeof sessions.select === 'function') {
            sessions.select(sessionId)
            ctx.layout.selectPanel(null)
            return
          }
        } catch (err) {}
        try { ctx.layout.selectPanel(null) } catch (err) {}
      },
    }
    return runtime
  }

  function OverviewEntry(props) {
    return h(OverviewPage, Object.assign({}, props, { runtime: runtimeRef || fallbackRuntime }))
  }

  // Defensive stand-in used only if a stale render outlives teardown.
  var fallbackRuntime = {
    defaultRefreshMs: DEFAULT_REFRESH_MS,
    saveRefreshMs: function () {},
    openSession: function () {},
    openPanoramaSession: function () {},
  }

  // The runtime object is created inside apply(); the page reads it from here.
  // It lives only as long as the plugin's effect scope.
  var runtimeRef = null

  function factory(require) {
    React = require('react')
    h = React.createElement
    return {
      name: 'dsh-panorama-client',
      inject: ['slots', 'layout', 'locale'],
      apply: function (ctx) {
        var runtime = makeRuntime(ctx)
        runtimeRef = runtime
        ctx.effect(function () { return ctx.locale.register(NS, { zh: zh, en: en }) }, 'dsh-panorama: dictionaries')
        var t = ctx.locale.bind(NS)
        var disposers = []
        disposers.push(ctx.slots.inject('sidebar.panellist', function () {
          return ctx.slots.register({
            name: 'sidebar.panellist',
            id: PANEL_ID,
            order: 40,
            label: function () { return tr(t, 'entry.label') },
            locale: NS,
          }, EntryIcon)
        }))
        disposers.push(ctx.slots.inject('main', function () {
          return ctx.slots.register({
            name: 'main',
            key: PANEL_ID,
            locale: NS,
          }, OverviewEntry)
        }))
        // Phase 3: one read-only "Panorama" section in DSH's native session
        // panel (dsh-client-ui-session-panel, order 30 after Environment 0 and
        // Change requests 100 → before Subagents 200). The section only renders
        // while the official panel is open for a Chat session.
        disposers.push(ctx.slots.inject('conversation.session.panel.section', function () {
          return ctx.slots.register({
            name: 'conversation.session.panel.section',
            id: PANEL_ID,
            order: 30,
            label: function () { return tr(t, 'slim.title') },
            locale: NS,
          }, SessionSlimPanel)
        }))
        // Phase 3.5: a read-only settings page in DSH's official Settings shell
        // (settings.section + settings.section.icon). It only edits the same
        // localStorage display preference the header already owns.
        disposers.push(ctx.slots.inject('settings.section', function () {
          return ctx.slots.register({
            name: 'settings.section',
            id: PANEL_ID,
            order: 60,
            label: function () { return tr(t, 'settings.nav') },
            locale: NS,
          }, PanoramaSettingsSection)
        }))
        disposers.push(ctx.slots.inject('settings.section.icon', function () {
          return ctx.slots.register({
            name: 'settings.section.icon',
            id: PANEL_ID,
            order: 60,
            label: function () { return tr(t, 'settings.nav') },
            locale: NS,
          }, EntryIcon)
        }))
        ctx.effect(function () {
          return function () {
            for (var i = 0; i < disposers.length; i++) {
              try { disposers[i]() } catch (err) {}
            }
            if (runtimeRef === runtime) runtimeRef = null
          }
        }, 'dsh-panorama: slots')
      },
    }
  }

  window.__ModuleLoader__.load({
    id: PACKAGE,
    factory: factory,
  })
})()
