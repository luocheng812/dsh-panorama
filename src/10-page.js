
  // ── Loading / error / empty ─────────────────────────────────────────────

  function LoadingSkeleton(props) {
    var t = props.t
    return h('div', { 'aria-busy': 'true', 'aria-label': tr(t, 'loading') },
      h('div', { className: 'dshov-kpis' }, [0, 1, 2, 3].map(function (i) {
        return h('div', { key: i, className: 'dshov-kpi dshov-skel-kpi' },
          h('div', { className: 'dshov-skel dshov-skel-line', style: { width: '42%', height: '12px' } }),
          h('div', { className: 'dshov-skel', style: { width: '58%', height: '30px', marginTop: '9px' } }),
          h('div', { className: 'dshov-skel dshov-skel-line', style: { width: '72%', marginTop: '6px' } }),
          h('div', { className: 'dshov-skel', style: { width: '100%', height: '24px', marginTop: '10px' } }))
      })),
      h('div', { className: 'dshov-card', style: { marginBottom: '16px' } },
        h('div', { className: 'dshov-skel', style: { width: '140px', height: '16px', marginBottom: '12px' } }),
        h('div', { className: 'dshov-skel dshov-skel-block', style: { height: '104px' } })),
      h('div', { className: 'dshov-grid' },
        h('div', { className: 'dshov-main', style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
          [0, 1].map(function (i) {
            return h('div', { key: i, className: 'dshov-card' },
              h('div', { className: 'dshov-skel', style: { width: '52%', height: '18px' } }),
              h('div', { className: 'dshov-skel dshov-skel-line', style: { width: '32%', marginTop: '9px' } }),
              h('div', { className: 'dshov-skel', style: { width: '100%', height: '27px', marginTop: '11px' } }),
              h('div', { className: 'dshov-skel dshov-skel-line', style: { width: '72%', marginTop: '10px' } }))
          })),
        h('div', { className: 'dshov-side' },
          h('div', { className: 'dshov-card' }, h('div', { className: 'dshov-skel dshov-skel-block', style: { height: '178px' } })),
          h('div', { className: 'dshov-card' }, h('div', { className: 'dshov-skel dshov-skel-block', style: { height: '96px' } })))))
  }

  function ErrorState(props) {
    var t = props.t
    return h('div', { className: 'dshov-state dshov-state-error', role: 'alert' },
      h('span', { className: 'dshov-state-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'alert', size: 20 })),
      h('p', { className: 'dshov-state-title' }, tr(t, 'error.title')),
      h('p', { className: 'dshov-state-body' }, errorText(props.error, t)),
      h('div', { className: 'dshov-state-action' },
        h('button', { type: 'button', className: 'dshov-btn dshov-btn-primary', onClick: props.onRetry }, tr(t, 'error.retry'))))
  }

  // ── Overview body ───────────────────────────────────────────────────────

  function OverviewBody(props) {
    var d = props.derived
    var t = props.t
    var now = props.now
    var data = props.data
    var byId = props.sessionById
    var filter = props.filter
    var setFilter = props.setFilter
    var showIdle = props.showIdle
    var setShowIdle = props.setShowIdle
    var limit = props.timelineLimit
    var setLimit = props.setTimelineLimit

    // Loose jobs: active jobs whose owner is not an active session card.
    var activeIds = {}
    for (var i = 0; i < d.sessions.length; i++) {
      if (d.sessions[i].status !== 'idle') activeIds[d.sessions[i].id] = true
    }
    var looseJobs = d.jobs.filter(function (j) {
      return (j.status === 'running' || j.status === 'stopping') && (!j.owner || !activeIds[j.owner])
    })
    // v2.2 IA: the first screen is "who needs me → who is running → 30-minute
    // pulse". Everything else (token mix, agent fleet, context ranking, loose
    // jobs, recent timeline) lives in a collapsed disclosure below the feed, so
    // the same numbers are no longer shown twice side by side.
    var secondary = [
      h(CoverageCard, { key: 'coverage', data: data, t: t }),
      h(TokenCard, { key: 'token', derived: d, t: t }),
      h(FleetCard, { key: 'fleet', derived: d, t: t, now: now, onProcess: props.onProcess, sessionById: byId }),
      h(ContextCard, { key: 'ctx', sessions: d.sessions, t: t, onSelect: props.onProcess }),
      looseJobs.length ? h(JobsCard, { key: 'jobs', jobs: looseJobs, t: t, now: now, sessionById: byId, onOpen: props.onOpen }) : null,
      h(Timeline, {
        key: 'timeline', data: data, t: t, now: now, onOpen: props.onOpen, sessionById: byId,
        limit: limit, showMore: true,
        onMore: function () { setLimit(function (n) { return n + TIMELINE_STEP }) },
      }),
    ]
    return h('div', null,
      h(KpiRow, { derived: d, t: t, onFilter: setFilter }),
      h(ActivityPulse, { activity: d.activity, t: t }),
      h(Feed, {
        derived: d, t: t, now: now, sessionById: byId,
        onOpen: props.onOpen, onProcess: props.onProcess,
        filter: filter, onFilter: setFilter,
        showIdle: showIdle, onToggleIdle: function () { setShowIdle(function (v) { return !v }) },
        modelCount: props.modelCount,
      }),
      h('details', { className: 'dshov-details' },
        h('summary', null, tr(t, 'details.summary', { n: secondary.length })),
        h('div', { className: 'dshov-details-body' }, secondary)))
  }

  // ── Storage helpers for view state ──────────────────────────────────────

  var STORAGE_KEY = 'dsh.view-overview.refreshMs'
  var VIEW_KEY = 'dsh.view-overview.view'
  var SEL_KEY = 'dsh.view-overview.session'

  function readSavedRefresh() {
    try {
      var raw = window.localStorage && window.localStorage.getItem(STORAGE_KEY)
      if (raw === null || raw === undefined || raw === '') return DEFAULT_REFRESH_MS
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

  function readSavedView() {
    try {
      if (window.localStorage && window.localStorage.getItem(VIEW_KEY) === 'process') return 'process'
    } catch (err) {}
    return 'overview'
  }

  function saveView(value) {
    try { if (window.localStorage) window.localStorage.setItem(VIEW_KEY, value) } catch (err) {}
  }

  function readSavedSession() {
    try {
      if (window.localStorage) return window.localStorage.getItem(SEL_KEY) || null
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
    var idleTuple = React.useState(false)
    var showIdle = idleTuple[0]
    var setShowIdle = idleTuple[1]
    var limitTuple = React.useState(TIMELINE_PAGE)
    var timelineLimit = limitTuple[0]
    var setTimelineLimit = limitTuple[1]
    var focusTuple = React.useState(null)
    var focus = focusTuple[0]
    var setFocus = focusTuple[1]
    var abortRef = React.useRef(null)
    var mountedRef = React.useRef(true)
    var rootRef = React.useRef(null)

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
      saveView('process')
      if (sessionId) { setSelectedId(sessionId); saveSession(sessionId) }
      setFocus(turnNo != null ? { turn: turnNo, step: stepNo != null ? stepNo : null } : null)
    }, [])

    var onSelectProcess = React.useCallback(function (sessionId) {
      setSelectedId(sessionId)
      saveSession(sessionId)
      setFocus(null)
    }, [])

    var onTab = React.useCallback(function (next) {
      setView(next)
      saveView(next)
      if (next === 'process') setFocus(null)
    }, [])

    var onTabKeyDown = React.useCallback(function (event) {
      var key = event.key
      if (key !== 'ArrowRight' && key !== 'ArrowLeft' && key !== 'Home' && key !== 'End') return
      event.preventDefault()
      var next = key === 'Home' ? 'overview' : key === 'End' ? 'process' : (view === 'overview' ? 'process' : 'overview')
      onTab(next)
      // Focus the target tab directly. Querying [aria-selected="true"] here
      // (before React commits) returned the OLD tab, leaving focus on the
      // now-unselected tab with tabIndex=-1.
      var el = typeof document !== 'undefined' ? document.getElementById('dshov-tab-' + next) : null
      if (el && el.focus) { try { el.focus() } catch (err) {} }
    }, [view, onTab])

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
    } else if (view === 'process') {
      bodyEl = h(ProcessView, {
        data: data, derived: derived, t: t, now: now, selectedId: resolvedSelectedId,
        onSelect: onSelectProcess, onOpen: onOpen,
        onBack: function () { onTab('overview') },
        focus: focus,
        timelineLimit: timelineLimit,
        setTimelineLimit: setTimelineLimit,
        sessionById: sessionById,
      })
    } else {
      bodyEl = h(OverviewBody, {
        derived: derived, t: t, now: now, data: data, sessionById: sessionById,
        onOpen: onOpen, onProcess: onProcess,
        filter: filter, setFilter: setFilter,
        showIdle: showIdle, setShowIdle: setShowIdle,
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
      var firstModelMissing = false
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
      h('div', { className: 'dshov-root', ref: rootRef },
        h('div', { className: 'dshov-shell' },
          h('header', { className: 'dshov-header' },
            h('div', { className: 'dshov-heading' },
              h('p', { className: 'dshov-eyebrow' }, h('span', { className: 'dshov-live-dot', 'aria-hidden': 'true' }), tr(t, 'page.eyebrow')),
              h('h1', { className: 'dshov-title' }, tr(t, 'page.title')),
              h('p', { className: 'dshov-subtitle' }, tr(t, 'page.subtitle'))),
            h('div', { className: 'dshov-controls' },
              h('div', { className: 'dshov-controls-row' },
                h('label', { className: 'dshov-select-wrap', title: tr(t, 'header.autoRefresh') },
                  h('span', { 'aria-hidden': 'true' }, tr(t, 'header.autoRefresh')),
                  h('select', {
                    className: 'dshov-select', value: String(refreshMs), onChange: onChooseRefresh,
                    'aria-label': tr(t, 'header.autoRefresh'),
                  }, REFRESH_OPTIONS.map(function (ms) {
                    return h('option', { key: ms, value: String(ms) }, ms > 0 ? tr(t, 'header.seconds', { n: Math.round(ms / 1000) }) : tr(t, 'header.off'))
                  }))),
                h('button', {
                  type: 'button', className: 'dshov-btn', onClick: onRefresh, disabled: !!state.refreshing,
                  'aria-busy': state.refreshing ? 'true' : undefined,
                },
                  h('span', { className: state.refreshing ? 'dshov-spin' : undefined, style: { display: 'inline-flex' }, 'aria-hidden': 'true' }, h(Glyph, { name: 'refresh', size: 14 })),
                  h('span', null, state.refreshing ? tr(t, 'header.refreshing') : tr(t, 'header.refreshNow')))),
              h('div', { className: 'dshov-updated' }, updatedLabel))),
          h('div', { className: 'dshov-sr', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' }, liveText),
          h('div', { className: 'dshov-toolbar' },
            h('div', { className: 'dshov-tabs', role: 'tablist', 'aria-label': tr(t, 'view.tablist'), onKeyDown: onTabKeyDown },
              h('button', {
                type: 'button', role: 'tab', className: 'dshov-tab', id: 'dshov-tab-overview',
                'aria-selected': view === 'overview' ? 'true' : 'false', 'aria-controls': 'dshov-panel',
                tabIndex: view === 'overview' ? 0 : -1, onClick: function () { onTab('overview') },
              }, h(Glyph, { name: 'overview', size: 14 }), tr(t, 'view.overview')),
              h('button', {
                type: 'button', role: 'tab', className: 'dshov-tab', id: 'dshov-tab-process',
                'aria-selected': view === 'process' ? 'true' : 'false', 'aria-controls': 'dshov-panel',
                tabIndex: view === 'process' ? 0 : -1, onClick: function () { onTab('process') },
              }, h(Glyph, { name: 'activity', size: 14 }), tr(t, 'view.process'),
                derived && derived.counts.activeSessions > 0 ? h('span', { className: 'dshov-tab-count' }, String(derived.counts.activeSessions)) : null)),
            modelHint ? h('span', { className: 'dshov-model-hint', title: modelHint.title }, modelHint.text) : null),
          stale
            ? h('div', { className: 'dshov-stale', role: 'status' },
              h('span', { className: 'dshov-stale-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'alert', size: 15 })),
              h('span', { className: 'dshov-stale-text' },
                tr(t, 'header.stale', { time: fmtClock(state.updatedAt) }) + ' — ' + errorText(state.error, t),
                h('small', null, tr(t, 'footer.staleHint'))),
              h('button', { type: 'button', className: 'dshov-btn', onClick: onRefresh }, tr(t, 'state.retry')))
            : null,
          h('div', { id: 'dshov-panel', role: 'tabpanel', 'aria-labelledby': view === 'overview' ? 'dshov-tab-overview' : 'dshov-tab-process' }, bodyEl),
          h('footer', { className: 'dshov-footer' },
            h('span', null, refreshMs > 0 ? tr(t, 'footer.auto', { seconds: Math.round(refreshMs / 1000) }) : tr(t, 'footer.manual')),
            h('span', { 'aria-hidden': 'true', className: 'dshov-footer-sep' }, String.fromCharCode(183)),
            h('span', null, tr(t, 'footer.interval', { label: intervalLabel }))))))
  }

  /** Runtime bridge handed to the page: timers/navigation/interval preference. */
  function makeRuntime(ctx) {
    var runtime = {
      defaultRefreshMs: readSavedRefresh(),
      saveRefreshMs: function (value) { saveRefresh(value) },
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
  }

  // The runtime object is created inside apply(); the page reads it from here.
  // It lives only as long as the plugin's effect scope.
  var runtimeRef = null

  function factory(require) {
    React = require('react')
    h = React.createElement
    return {
      name: 'dsh-view-overview-client',
      inject: ['slots', 'layout', 'locale'],
      apply: function (ctx) {
        var runtime = makeRuntime(ctx)
        runtimeRef = runtime
        ctx.effect(function () { return ctx.locale.register(NS, { zh: zh, en: en }) }, 'dsh-view-overview: dictionaries')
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
        ctx.effect(function () {
          return function () {
            for (var i = 0; i < disposers.length; i++) {
              try { disposers[i]() } catch (err) {}
            }
            if (runtimeRef === runtime) runtimeRef = null
          }
        }, 'dsh-view-overview: slots')
      },
    }
  }

  window.__ModuleLoader__.load({
    id: PACKAGE,
    factory: factory,
  })
})()
