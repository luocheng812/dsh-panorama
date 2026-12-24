
  // ── Loading / error / empty ─────────────────────────────────────────────

  function LoadingSkeleton(props: { t: PanoT }) {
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

  function ErrorState(props: { t: PanoT; error?: unknown; onRetry: () => void }) {
    var t = props.t
    return h('div', { className: 'dshpano-state dshpano-state-error', role: 'alert' },
      h('span', { className: 'dshpano-state-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'alert', size: 20 })),
      h('p', { className: 'dshpano-state-title' }, tr(t, 'error.title')),
      h('p', { className: 'dshpano-state-body' }, errorText(props.error, t)),
      h('div', { className: 'dshpano-state-action' },
        h('button', { type: 'button', className: 'dshpano-btn dshpano-btn-primary', onClick: props.onRetry }, tr(t, 'error.retry'))))
  }

  // ── v4 · Overview (此刻) body ───────────────────────────────────────────

  function OverviewBody(props: OverviewBodyProps) {
    var d = props.derived
    var t = props.t
    var now = props.now
    var data = props.data
    var byId = props.sessionById
    var filter = props.filter
    var setFilter = props.setFilter
    var needs = needsYouItems(d, t, now)
    return h('div', { className: 'dshpano-l1 dshpano-v4-now' },
      h(KpiRow, { derived: d, t: t, onFilter: setFilter }),
      h('div', { className: 'dshpano-v4-nowgrid' },
        h('div', { className: 'dshpano-main dshpano-v4-nowmain' },
          h(NeedsYou, { rows: needs, t: t, onOpen: props.onOpen, onAll: function () { setFilter('waiting') } }),
          h(Feed, {
            derived: d, t: t, now: now, sessionById: byId,
            onOpen: props.onOpen, onProcess: props.onProcess,
            filter: filter, onFilter: setFilter,
            modelCount: props.modelCount,
          })),
        h('div', { className: 'dshpano-side dshpano-v4-nowside' },
          h(ActivityPulse, { activity: d.activity, t: t }),
          h(TodayCard, { today: d.today, derived: d, t: t }),
          h(OutsideCard, { derived: d, t: t, now: now, data: data }))))
  }

  // ── v4 · storage helpers for view state ─────────────────────────────────

  var STORAGE_KEY = 'dsh-panorama.refreshMs'
  var SEL_KEY = 'dsh-panorama.session'
  // One-time fallback for the 2.x key prefix (users keep their saved view state).
  var LEGACY_PREFIX = 'dsh.view-overview.'

  function readStored(key: string, suffix: string) {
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

  function saveRefresh(value: number) {
    try {
      if (window.localStorage) window.localStorage.setItem(STORAGE_KEY, String(value))
    } catch (err) {}
  }

  // v4.0.0 preferences: all browser-local, all optional (read failures fall
  // back to the documented default), all written inside try/catch because the
  // desktop shell may refuse localStorage writes.
  function readPref(key: string, allowed: string[], fallback: string | null) {
    try {
      if (!window.localStorage) return fallback
      var value = window.localStorage.getItem(key)
      if (value !== null && allowed.indexOf(value) >= 0) return value
    } catch (err) {}
    return fallback
  }
  function writePref(key: string, value: string) {
    try { if (window.localStorage) window.localStorage.setItem(key, String(value)) } catch (err) {}
  }
  function readSavedTheme(): string { return readPref(V4_THEME_KEY, ['auto', 'light', 'dark'], 'auto') || 'auto' }
  function saveTheme(value: string) { writePref(V4_THEME_KEY, value) }
  function readSavedDensity(): string { return readPref(V4_DENSITY_KEY, ['comfortable', 'compact'], 'comfortable') || 'comfortable' }
  function saveDensity(value: string) { writePref(V4_DENSITY_KEY, value) }
  function readSavedDefaultTab(): string { return readPref(V4_DEFAULT_TAB_KEY, ['now', 'sessions', 'system'], 'now') || 'now' }
  function saveDefaultTab(value: string) { writePref(V4_DEFAULT_TAB_KEY, value) }
  function readSavedTab() { return readPref(V4_TAB_KEY, V4_TABS, null) }
  function saveTab(value: string) { writePref(V4_TAB_KEY, value) }

  var PENDING_VIEW_KEY = 'dsh-panorama.pendingView'
  // In-memory deep-link request shared by the slim section and the page in the
  // same browser realm. localStorage in the desktop shell is read-only from
  // plugin JS (setItem is silently refused), so the view request cannot ride on
  // it; a module variable + window event works in every host with a shared realm.
  var viewRequest: PanoViewRequest | null = null
  function requestPanoramaSession(sessionId: string) {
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
    // v4.0.0: a session's workspace is the 会话 tab; the slim panel's pending
    // request opens the 会话 tab with that session selected.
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

  function saveSession(id: string | null | undefined) {
    try { if (window.localStorage) { if (id) window.localStorage.setItem(SEL_KEY, id); else window.localStorage.removeItem(SEL_KEY) } } catch (err) {}
  }

  /** Pick a default session to inspect: waiting → running → background → idle. */
  function pickDefaultSession(data: PanoSnapshot | null | undefined) {
    var sessions = arrOf(data && data.sessions)
    if (!sessions.length) return null
    var ordered = sessions.slice().sort(sessionSort)
    for (var i = 0; i < ordered.length; i++) if (ordered[i].origin !== 'subagent') return ordered[i].id
    return ordered[0].id
  }

  /** URL hash: #now | #sessions | #system | #settings, and #sessions/<id>. */
  function parseHash() {
    var raw = ''
    try { raw = String(window.location.hash || '').replace(/^#/, '') } catch (err) {}
    if (!raw) return null
    var parts = raw.split('/')
    var tab = parts[0]
    if (V4_TABS.indexOf(tab) < 0) return null
    return { tab: tab, sessionId: parts.length > 1 ? decodeURIComponent(parts.slice(1).join('/')) : '' }
  }
  function hashFor(tab: string, sessionId?: string | null) {
    if (tab === 'sessions' && sessionId) return '#sessions/' + encodeURIComponent(sessionId)
    return '#' + tab
  }
  function writeHash(tab: string, sessionId?: string | null) {
    var next = hashFor(tab, sessionId)
    try {
      if (window.history && typeof window.history.replaceState === 'function') window.history.replaceState(null, '', next)
      else if (window.location) window.location.hash = next
    } catch (err) {}
  }

  // ── v4 · theme switch / settings tab ────────────────────────────────────

  function ThemeSwitch(props: { t: PanoT; theme: string; onTheme: (value: string) => void }) {
    var t = props.t
    return h('div', { className: 'dshpano-v4-seg', role: 'group', 'aria-label': tr(t, 'v4.theme.aria') },
      ['auto', 'light', 'dark'].map(function (id) {
        return h('button', {
          key: id, type: 'button', className: 'dshpano-v4-segbtn',
          'aria-pressed': props.theme === id ? 'true' : 'false',
          title: tr(t, 'v4.theme.' + id),
          onClick: function () { props.onTheme(id) },
        }, tr(t, 'v4.theme.' + id))
      }))
  }

  function SettingsTab(props: SettingsTabProps) {
    var t = props.t
    function row<T extends string | number>(titleKey: string, descKey: string, options: [T, string][], current: T, onPick: (value: T) => void) {
      return h('div', { className: 'dshpano-v4-setrow' },
        h('div', { className: 'dshpano-v4-setdesc' },
          h('div', { className: 'dshpano-v4-setname' }, tr(t, titleKey)),
          h('div', { className: 'dshpano-v4-sethelp' }, tr(t, descKey))),
        h('div', { className: 'dshpano-v4-opts', role: 'group', 'aria-label': tr(t, titleKey) },
          options.map(function (o: [T, string]) {
            return h('button', {
              key: o[0], type: 'button', className: 'dshpano-v4-opt',
              'aria-pressed': current === o[0] ? 'true' : 'false',
              onClick: function () { onPick(o[0]) },
            }, tr(t, o[1]))
          })))
    }
    return h('div', { className: 'dshpano-v4-settings' },
      h('div', { className: 'dshpano-v4-sethead' },
        h('h2', { className: 'dshpano-v4-systemtitle' }, tr(t, 'v4.settings.title')),
        h('span', { className: 'dshpano-v4-systemsub' }, tr(t, 'v4.settings.sub'))),
      h('div', { className: 'dshpano-card dshpano-v4-setcard' },
        row('v4.settings.theme', 'v4.settings.themeDesc', [['auto', 'v4.theme.auto'], ['light', 'v4.theme.light'], ['dark', 'v4.theme.dark']], props.theme, props.onTheme),
        row('v4.settings.refresh', 'v4.settings.refreshDesc', [[10000, 'v4.settings.sec10'], [30000, 'v4.settings.sec30'], [60000, 'v4.settings.sec60']], props.refreshMs, props.onRefreshPick),
        row('v4.settings.defaultTab', 'v4.settings.defaultTabDesc', [['now', 'v4.tab.now'], ['sessions', 'v4.tab.sessions'], ['system', 'v4.tab.system']], props.defaultTab, props.onDefaultTab),
        row('v4.settings.density', 'v4.settings.densityDesc', [['comfortable', 'v4.settings.densityComfortable'], ['compact', 'v4.settings.densityCompact']], props.density, props.onDensity)),
      h(DshConfigCard, { t: t }),
      h('div', { className: 'dshpano-v4-about' },
        h('span', null, 'dsh-panorama 0.1.0 · ' + tr(t, 'v4.settings.foot')),
        h('span', null, tr(t, 'v4.foot.shortcut'))))
  }

  // ── v4 · the page ───────────────────────────────────────────────────────

  function OverviewPage(props: { t: PanoT; runtime: PanoRuntime }) {
    var t = props.t
    var runtime = props.runtime
    var stateTuple = React.useState<PanoPageState>(function () { return { data: null, error: null, loading: true, refreshing: false, updatedAt: 0 } })
    var state = stateTuple[0]
    var setState = stateTuple[1]
    var nowTuple = React.useState(function () { return Date.now() })
    var now = nowTuple[0]
    var setNow = nowTuple[1]
    var refreshTuple = React.useState(function () { return runtime.defaultRefreshMs })
    var refreshMs = refreshTuple[0]
    var setRefreshMs = refreshTuple[1]
    var viewTuple = React.useState<string>(function () { return readSavedView() })
    var view = viewTuple[0]
    var setView = viewTuple[1]
    var selTuple = React.useState<string | null>(function () {
      var h0 = parseHash()
      return (h0 && h0.sessionId) || readSavedSession()
    })
    var selectedId = selTuple[0]
    var setSelectedId = selTuple[1]
    var filterTuple = React.useState('all')
    var filter = filterTuple[0]
    var setFilter = filterTuple[1]
    var focusTuple = React.useState<PanoFocus | null>(null)
    var focus = focusTuple[0]
    var setFocus = focusTuple[1]
    var tabTuple = React.useState<string>(function () {
      var h0 = parseHash()
      var saved = readSavedTab()
      var initial = h0 ? h0.tab : (view === 'process' ? 'sessions' : (saved || readSavedDefaultTab()))
      return initial
    })
    var tab = tabTuple[0]
    var setTabState = tabTuple[1]
    var themeTuple = React.useState<string>(function () { return readSavedTheme() })
    var theme = themeTuple[0]
    var setThemeState = themeTuple[1]
    var densityTuple = React.useState<string>(function () { return readSavedDensity() })
    var density = densityTuple[0]
    var setDensityState = densityTuple[1]
    var defaultTabTuple = React.useState<string>(function () { return readSavedDefaultTab() })
    var defaultTab = defaultTabTuple[0]
    var setDefaultTabState = defaultTabTuple[1]
    var sysDarkTuple = React.useState(function () {
      try { return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) } catch (err) { return false }
    })
    var sysDark = sysDarkTuple[0]
    var setSysDark = sysDarkTuple[1]
    var abortRef = React.useRef<AbortController | null>(null)
    var mountedRef = React.useRef(true)
    var rootRef = React.useRef<HTMLElement | null>(null)
    var ctxRef: PanoClientContext | null = runtime.ctx || null
    var slotsTuple = React.useState<PanoSlotsInfo>(function () { return { available: false, nodes: [], reason: 'not-read' } })
    var slotsInfo = slotsTuple[0]
    var setSlotsInfo = slotsTuple[1]

    var readSlotsInfo = React.useCallback(function () {
      try {
        var slotsSvc = ctxRef && ctxRef.slots
        if (!slotsSvc || typeof slotsSvc.snapshot !== 'function') {
          setSlotsInfo({ available: false, nodes: [], reason: 'service-unavailable' })
          return
        }
        var out: PanoSlotNode[] = []
        function walk(list: unknown, depth: number) {
          var xs = arrOf(list)
          for (var wi = 0; wi < xs.length && out.length < 160; wi++) {
            var n = recOf(xs[wi])
            if (!n || n.type !== 'slot') { if (n && arrOf(n.children).length && depth < 6) walk(n.children, depth + 1); continue }
            out.push({ name: strOf(n.name), kind: strOf(n.kind), scope: strOf(n.scope), occupants: arrOf(n.occupants) })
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
      setState(function (prev: PanoPageState) {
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
        setState(function (prev: PanoPageState) {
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
        setTabState('sessions')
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

    // Follow the OS theme while the preference is "auto".
    React.useEffect(function () {
      try {
        if (!window.matchMedia) return undefined
        var mq = window.matchMedia('(prefers-color-scheme: dark)')
        var onChange = function (event: { matches: boolean }) { setSysDark(!!event.matches) }
        if (mq.addEventListener) mq.addEventListener('change', onChange)
        else if (mq.addListener) mq.addListener(onChange)
        return function () {
          try {
            if (mq.removeEventListener) mq.removeEventListener('change', onChange)
            else if (mq.removeListener) mq.removeListener(onChange)
          } catch (err) {}
        }
      } catch (err) { return undefined }
    }, [])

    // Keep the URL hash in sync with the active tab / selected session.
    React.useEffect(function () {
      writeHash(tab, tab === 'sessions' ? (selectedId || '') : '')
    }, [tab, selectedId])

    // Back/forward or a hand-edited hash moves between tabs.
    React.useEffect(function () {
      function onHashChange() {
        var h1 = parseHash()
        if (!h1) return
        setTabState(h1.tab)
        if (h1.tab === 'sessions' && h1.sessionId) setSelectedId(h1.sessionId)
        setFocus(null)
      }
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('hashchange', onHashChange)
      return function () {
        try { if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') window.removeEventListener('hashchange', onHashChange) } catch (err) {}
      }
    }, [])

    var applyTab = React.useCallback(function (next: string) {
      if (V4_TABS.indexOf(next) < 0) return
      setTabState(next)
      saveTab(next)
      setFocus(null)
    }, [])

    var onTabKeyDown = React.useCallback(function (event: PanoKeyboardEvent) {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      var target = event.target
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return
      if (event.preventDefault) event.preventDefault()
      var cur = V4_TABS.indexOf(tab)
      var next = event.key === 'ArrowRight' ? (cur + 1) % V4_TABS.length : (cur + V4_TABS.length - 1) % V4_TABS.length
      applyTab(V4_TABS[next])
      try {
        var btn = document.getElementById('dshpano-tab-' + V4_TABS[next])
        if (btn && typeof btn.focus === 'function') btn.focus()
      } catch (err) {}
    }, [tab, applyTab])

    var onRefresh = React.useCallback(function () { load() }, [load])
    var onRefreshPick = React.useCallback(function (value: string | number) {
      var ms = Number(value) || 0
      if (REFRESH_OPTIONS.indexOf(ms) < 0) return
      setRefreshMs(ms)
      runtime.saveRefreshMs(ms)
    }, [runtime])
    var onTheme = React.useCallback(function (value: string) {
      if (['auto', 'light', 'dark'].indexOf(value) < 0) return
      setThemeState(value)
      saveTheme(value)
    }, [])
    var onDensity = React.useCallback(function (value: string) {
      if (value !== 'comfortable' && value !== 'compact') return
      setDensityState(value)
      saveDensity(value)
    }, [])
    var onDefaultTab = React.useCallback(function (value: string) {
      if (['now', 'sessions', 'system'].indexOf(value) < 0) return
      setDefaultTabState(value)
      saveDefaultTab(value)
    }, [])
    var onOpen = React.useCallback(function (sessionId: string) { runtime.openSession(sessionId) }, [])
    var onRetry = React.useCallback(function () { load() }, [load])

    var data = state.data
    var derived = data ? deriveView(data, now) : null
    var sessionById = React.useMemo(function () {
      var map = new Map<string, PanoSession>()
      for (var i = 0; i < arrOf(data && data.sessions).length; i++) {
        var sess = recOf(arrOf(data && data.sessions)[i])
        var sid = strOf(sess && sess.id)
        if (sid) map.set(sid, sess as unknown as PanoSession)
      }
      return map
    }, [data])

    // v2.3: one model in use -> one hint; several -> count + per-card chips.
    // (v4.0.0 fixes a hoisting bug: this used to be computed after bodyEl.)
    var modelHint = null
    var modelCount = 0
    if (derived && derived.sessions && derived.sessions.length) {
      var modelIds: Record<string, boolean> = {}
      var modelLabel = ''
      for (var mi = 0; mi < derived.sessions.length; mi++) {
        var mm = derived.sessions[mi].model
        if (!mm) continue
        var mInfo = typeof mm === 'string' ? { id: mm, display: mm, model: mm } : (recOf(mm) || {})
        var mid = strOf(mInfo.id || mInfo.model)
        if (!mid) continue
        if (!modelIds[mid]) { modelIds[mid] = true; if (!modelLabel) modelLabel = strOf(mInfo.display || mInfo.id || mInfo.model) }
      }
      modelCount = Object.keys(modelIds).length
      if (modelCount === 1 && modelLabel) modelHint = { text: tr(t, 'toolbar.model', { model: modelLabel }), title: tr(t, 'toolbar.modelTitle', { model: modelLabel }) }
      else if (modelCount > 1) modelHint = { text: tr(t, 'toolbar.models', { n: modelCount }), title: tr(t, 'toolbar.modelsTitle', { n: modelCount }) }
    }

    var onProcess = React.useCallback(function (sessionId: string | null | undefined, turnNo?: number | string | null, stepNo?: number | string | null) {
      setView('process')
      setTabState('sessions')
      if (sessionId) { setSelectedId(sessionId); saveSession(sessionId) }
      setFocus(turnNo != null ? { turn: turnNo, step: stepNo != null ? stepNo : null } : null)
    }, [])

    // Clicking a session in «此刻» opens it in the 会话 tab (it must not jump
    // away to the native chat). Clicking the open-in-chat button still does.
    var onOverviewOpen = React.useCallback(function (sessionId: string) { onProcess(sessionId, null, null) }, [onProcess])

    var onSelectProcess = React.useCallback(function (sessionId: string) {
      setSelectedId(sessionId)
      saveSession(sessionId)
      setFocus(null)
    }, [])

    var resolvedSelectedId = selectedId && sessionById.has(selectedId)
      ? selectedId
      : (data ? pickDefaultSession(data) : selectedId)
    var stale = state.error && data
    var updatedLabel = ''
    if (data) {
      updatedLabel = state.error
        ? tr(t, 'header.stale', { time: fmtClock(state.updatedAt) })
        : updatedText(now, state.updatedAt, t)
    }
    var intervalLabel = refreshMs > 0 ? tr(t, 'header.seconds', { n: Math.round(refreshMs / 1000) }) : tr(t, 'header.off')
    var liveText = ''
    if (data) {
      liveText = state.error
        ? tr(t, 'header.stale', { time: fmtClock(state.updatedAt) })
        : tr(t, 'state.refreshed', { time: fmtClock(state.updatedAt) })
    }
    var resolvedTheme = theme === 'auto' ? (sysDark ? 'dark' : 'light') : theme

    var bodyEl = null
    if (data === null) {
      bodyEl = state.loading
        ? h(LoadingSkeleton, { t: t })
        : state.error ? h(ErrorState, { error: state.error, t: t, onRetry: onRetry }) : null
    } else if (tab === 'system') {
      bodyEl = h(SystemPage, {
        data: data, derived: derived, t: t, now: now,
        slotsInfo: slotsInfo,
      })
    } else if (tab === 'sessions') {
      bodyEl = h(ProcessView, {
        data: data, derived: derived, t: t, now: now, selectedId: resolvedSelectedId,
        onSelect: onSelectProcess, onOpen: onOpen,
        onBack: function () { applyTab('now') },
        focus: focus,
        sessionById: sessionById,
      })
    } else if (tab === 'settings') {
      bodyEl = h(SettingsTab, {
        t: t, theme: theme, onTheme: onTheme,
        refreshMs: refreshMs, onRefreshPick: onRefreshPick,
        defaultTab: defaultTab, onDefaultTab: onDefaultTab,
        density: density, onDensity: onDensity,
      })
    } else {
      bodyEl = h(OverviewBody, {
        derived: derived, t: t, now: now, data: data, sessionById: sessionById,
        onOpen: onOverviewOpen, onProcess: onProcess,
        filter: filter, setFilter: setFilter,
        modelCount: modelCount,
      })
    }

    var tabMeta = tab === 'now'
      ? (refreshMs > 0 ? tr(t, 'v4.meta.now', { seconds: Math.round(refreshMs / 1000) }) : tr(t, 'v4.meta.manual')) + (modelHint ? ' · ' + modelHint.text : '')
      : tr(t, 'v4.meta.' + tab)
    var panelLabel = tab === 'sessions' ? tr(t, 'l2.aria') : tab === 'system' ? tr(t, 'system.aria') : tab === 'settings' ? tr(t, 'v4.settings.title') : tr(t, 'page.title')

    return h(React.Fragment, null,
      h('style', null, CSS_TEXT),
      h('div', {
        className: 'dshpano-root', ref: rootRef,
        'data-theme': resolvedTheme, 'data-density': density, 'data-tab': tab,
      },
        h('div', { className: 'dshpano-shell' },
          h('header', { className: 'dshpano-header dshpano-v4-head' },
            h('div', { className: 'dshpano-heading dshpano-v4-brand' },
              h('p', { className: 'dshpano-eyebrow' }, h('span', { className: 'dshpano-live-dot', 'aria-hidden': 'true' }), tr(t, 'page.eyebrow')),
              h('h1', { className: 'dshpano-title' }, tr(t, 'page.title')),
              h('p', { className: 'dshpano-v4-tagline' }, tr(t, 'v4.tagline'))),
            h('div', { className: 'dshpano-controls' },
              h('div', { className: 'dshpano-controls-row' },
                h(ThemeSwitch, { theme: theme, t: t, onTheme: onTheme }),
                h('button', {
                  type: 'button', className: 'dshpano-v4-refreshbtn', onClick: onRefresh, disabled: !!state.refreshing,
                  'aria-busy': state.refreshing ? 'true' : undefined,
                },
                  h('span', { className: state.refreshing ? 'dshpano-spin' : undefined, style: { display: 'inline-flex' }, 'aria-hidden': 'true' }, h(Glyph, { name: 'refresh', size: 13 })),
                  h('span', null, state.refreshing ? tr(t, 'header.refreshing') : tr(t, 'header.refreshNow')))),
              h('div', { className: 'dshpano-updated' }, updatedLabel))),
          h('div', { className: 'dshpano-sr', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' }, liveText),
          h('div', { className: 'dshpano-v4-tabrow' },
            h('div', { className: 'dshpano-tabs dshpano-v4-tabs', role: 'tablist', 'aria-label': tr(t, 'view.tablist'), onKeyDown: onTabKeyDown },
              V4_TABS.map(function (id) {
                return h('button', {
                  key: id, type: 'button', role: 'tab', id: 'dshpano-tab-' + id,
                  className: 'dshpano-tab dshpano-v4-tab' + (tab === id ? ' is-active' : ''),
                  'aria-selected': tab === id ? 'true' : 'false',
                  'aria-controls': 'dshpano-panel',
                  tabIndex: tab === id ? 0 : -1,
                  onClick: function () { applyTab(id) },
                }, tr(t, 'v4.tab.' + id))
              })),
            h('div', { className: 'dshpano-v4-tabmeta' }, tabMeta)),
          stale
            ? h('div', { className: 'dshpano-stale', role: 'status' },
              h('span', { className: 'dshpano-stale-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'alert', size: 15 })),
              h('span', { className: 'dshpano-stale-text' },
                tr(t, 'header.stale', { time: fmtClock(state.updatedAt) }) + ' — ' + errorText(state.error, t),
                h('small', null, tr(t, 'footer.staleHint'))),
              h('button', { type: 'button', className: 'dshpano-btn', onClick: onRefresh }, tr(t, 'state.retry')))
            : null,
          h('div', {
            id: 'dshpano-panel', role: 'tabpanel', 'aria-labelledby': 'dshpano-tab-' + tab,
            'aria-label': panelLabel, tabIndex: -1,
          }, bodyEl),
          h('footer', { className: 'dshpano-footer dshpano-v4-footer' },
            h('span', null, tr(t, 'v4.foot.readonly')),
            h('span', { 'aria-hidden': 'true', className: 'dshpano-footer-sep' }, String.fromCharCode(183)),
            h('span', null, tr(t, 'footer.interval', { label: intervalLabel }))))))
  }

  /** Runtime bridge handed to the page: timers/navigation/interval preference. */
  function makeRuntime(ctx: PanoClientContext): PanoRuntime {
    var runtime: PanoRuntime = {
      ctx: ctx || null,
      defaultRefreshMs: readSavedRefresh(),
      saveRefreshMs: function (value: number) { saveRefresh(value) },
      openPanoramaSession: function (sessionId: string) {
        requestPanoramaSession(sessionId)
        try { if (ctx.layout && ctx.layout.selectPanel) ctx.layout.selectPanel(PANEL_ID) } catch (err) {}
      },
      openSession: function (sessionId: string) {
        try {
          var uiWorkspace = recOf(ctx.get('uiWorkspace'))
          if (uiWorkspace && typeof uiWorkspace.openSession === 'function') {
            ;(uiWorkspace.openSession as (id: string) => void)(sessionId)
            return
          }
        } catch (err) {}
        try {
          var sessions = recOf(ctx.get('sessions'))
          if (sessions && typeof sessions.select === 'function') {
            ;(sessions.select as (id: string) => void)(sessionId)
            ctx.layout.selectPanel(null)
            return
          }
        } catch (err) {}
        try { ctx.layout.selectPanel(null) } catch (err) {}
      },
    }
    return runtime
  }

  function OverviewEntry(props: { t: PanoT }) {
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
  var runtimeRef: PanoRuntime | null = null

  function factory(require: (id: string) => unknown) {
    React = require('react') as PanoReactLike
    h = React.createElement
    return {
      name: 'dsh-panorama-client',
      inject: ['slots', 'layout', 'locale'],
      apply: function (ctx: PanoClientContext) {
        var runtime = makeRuntime(ctx)
        runtimeRef = runtime
        ctx.effect(function () { return ctx.locale.register(NS, { zh: zh, en: en }) }, 'dsh-panorama: dictionaries')
        var t = ctx.locale.bind(NS)
        var disposers: (() => void)[] = []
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
