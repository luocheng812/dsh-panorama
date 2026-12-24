// Client fragment — 页面根组件 OverviewPage，以及 factory / slot 注册 / ModuleLoader 入口。
// Order and boundaries are declared in src/manifest.json.

  // ── v4 · the page ───────────────────────────────────────────────────────

  function OverviewPage(props: { t: PanoT; runtime: PanoRuntime }) {
    var t = props.t
    var runtime = props.runtime
    var snap = useSnapshot(runtime)
    var state = snap.state
    var now = snap.now
    var refreshMs = snap.refreshMs
    var onRefresh = snap.onRefresh
    var onRefreshPick = snap.onRefreshPick
    var onRetry = snap.onRetry
    var slotsInfo = useSlotsInfo(runtime)
    var nav = usePageNav()
    var setView = nav.setView
    var selectedId = nav.selectedId
    var setSelectedId = nav.setSelectedId
    var focus = nav.focus
    var setFocus = nav.setFocus
    var tab = nav.tab
    var setTabState = nav.setTabState
    var applyTab = nav.applyTab
    var onTabKeyDown = nav.onTabKeyDown
    var look = useAppearance()
    var theme = look.theme
    var onTheme = look.onTheme
    var density = look.density
    var onDensity = look.onDensity
    var defaultTab = look.defaultTab
    var onDefaultTab = look.onDefaultTab
    var sysDark = look.sysDark
    var filterTuple = React.useState('all')
    var filter = filterTuple[0]
    var setFilter = filterTuple[1]
    var rootRef = React.useRef<HTMLElement | null>(null)
    var onOpen = React.useCallback(function (sessionId: string) { runtime.openSession(sessionId) }, [])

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
