// Client fragment — 页面运行时桥：makeRuntime / fallbackRuntime / runtimeRef / OverviewEntry。
// Order and boundaries are declared in src/manifest.json.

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
