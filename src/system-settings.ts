// Client fragment — settings.section 的只读设置区 PanoramaSettingsSection。
// Order and boundaries are declared in src/manifest.json.

  // ── Phase 3.5 · Settings section (settings.section) ──────────────────────
  // Read/write only the same browser-local display preferences the header
  // already uses (localStorage dsh-panorama.refreshMs); read-only definitions
  // below; no session, plugin, or profile writes.
  function PanoramaSettingsSection(props: { t?: PanoT }) {
    var t = props.t || function (key: string) { return key }
    var stateTuple = React.useState(function () { return readSavedRefresh() })
    var refreshMs = stateTuple[0]
    var setRefreshMs = stateTuple[1]
    var onChange = function (event: { target: { value: string } }) {
      var value = Number(event.target.value) || 0
      saveRefresh(value)
      setRefreshMs(value)
    }
    var labelOf = function (ms: number) { return ms === 0 ? tr(t, 'settings.off') : tr(t, 'settings.sec', { n: Math.round(ms / 1000) }) }
    return h('section', { className: 'dshpano-settings', 'aria-label': tr(t, 'settings.title') },
      h('h1', { className: 'dshpano-settings-title' }, tr(t, 'settings.title')),
      h('p', { className: 'dshpano-card-sub' }, tr(t, 'settings.sub')),
      h('div', { className: 'dshpano-card', style: { marginTop: '12px' } },
        h('label', { className: 'dshpano-settings-label', htmlFor: 'dshpano-settings-refresh' }, tr(t, 'settings.refresh')),
        h('select', { id: 'dshpano-settings-refresh', className: 'dshpano-select', value: String(refreshMs), onChange: onChange },
          REFRESH_OPTIONS.map(function (ms) { return h('option', { key: ms, value: String(ms) }, labelOf(ms)) })),
        h('p', { className: 'dshpano-card-sub' }, tr(t, 'settings.refreshHint')),
        h('p', { className: 'dshpano-card-sub', role: 'status' }, tr(t, 'settings.refreshSaved', { label: labelOf(refreshMs) }))),
      h('div', { className: 'dshpano-card', style: { marginTop: '12px' } },
        h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'settings.metricsTitle')),
        h('p', { className: 'dshpano-card-sub' }, tr(t, 'settings.metricsBody')),
        h('h2', { className: 'dshpano-card-mini-title', style: { marginTop: '10px' } }, tr(t, 'settings.scopeTitle')),
        h('p', { className: 'dshpano-card-sub' }, tr(t, 'settings.scopeBody'))),
      h('p', { className: 'dshpano-card-sub', style: { marginTop: '10px' } }, tr(t, 'settings.readonlyNote')))
  }
