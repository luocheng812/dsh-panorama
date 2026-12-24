// Client fragment — 页面 hooks：快照轮询、slots 清点、导航（tab / 会话 / hash）、外观偏好。
// Order and boundaries are declared in src/manifest.json.

  // ── v4 · snapshot polling hook (state / now ticker / auto-refresh timer) ──

  function useSnapshot(runtime: PanoRuntime) {
    var stateTuple = React.useState<PanoPageState>(function () { return { data: null, error: null, loading: true, refreshing: false, updatedAt: 0 } })
    var state = stateTuple[0]
    var setState = stateTuple[1]
    var nowTuple = React.useState(function () { return Date.now() })
    var now = nowTuple[0]
    var setNow = nowTuple[1]
    var refreshTuple = React.useState(function () { return runtime.defaultRefreshMs })
    var refreshMs = refreshTuple[0]
    var setRefreshMs = refreshTuple[1]
    var abortRef = React.useRef<AbortController | null>(null)
    var mountedRef = React.useRef(true)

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
    var onRefresh = React.useCallback(function () { load() }, [load])
    var onRefreshPick = React.useCallback(function (value: string | number) {
      var ms = Number(value) || 0
      if (REFRESH_OPTIONS.indexOf(ms) < 0) return
      setRefreshMs(ms)
      runtime.saveRefreshMs(ms)
    }, [runtime])
    var onRetry = React.useCallback(function () { load() }, [load])
    return { state: state, now: now, refreshMs: refreshMs, load: load, onRefresh: onRefresh, onRefreshPick: onRefreshPick, onRetry: onRetry }
  }

  // ── v4 · slot inventory hook (client-read ctx.slots.snapshot, not in the snapshot) ──

  function useSlotsInfo(runtime: PanoRuntime) {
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
    return slotsInfo
  }

  // ── v4 · navigation hook (tab / selected session / focus / hash) ─────────

  function usePageNav() {
    var viewTuple = React.useState<string>(function () { return readSavedView() })
    var view = viewTuple[0]
    var setView = viewTuple[1]
    var selTuple = React.useState<string | null>(function () {
      var h0 = parseHash()
      return (h0 && h0.sessionId) || readSavedSession()
    })
    var selectedId = selTuple[0]
    var setSelectedId = selTuple[1]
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
    return { view: view, setView: setView, selectedId: selectedId, setSelectedId: setSelectedId, focus: focus, setFocus: setFocus, tab: tab, setTabState: setTabState, applyTab: applyTab, onTabKeyDown: onTabKeyDown }
  }

  // ── v4 · appearance / preference hook (theme, density, default tab, OS theme) ──

  function useAppearance() {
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
    return { theme: theme, onTheme: onTheme, density: density, onDensity: onDensity, defaultTab: defaultTab, onDefaultTab: onDefaultTab, sysDark: sysDark }
  }
