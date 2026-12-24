// Client fragment — 会话 tab 左栏：可搜索/筛选的会话轨道，以及检查器插槽占位。
// Order and boundaries are declared in src/manifest.json.

  // ── v4 · session rail (left column of the 会话 tab) ───────────────────
  // v4.0.0: the left rail is a compact, searchable session list. Clicking a
  // row selects that session in place (no page navigation, no new view).
  function SessionRail(props: { sessions: PanoSession[]; t: PanoT; selectedId?: string | null; onSelect: (id?: string) => void }) {
    var sessions = props.sessions || []
    var t = props.t
    var selectedId = props.selectedId
    var onSelect = props.onSelect
    var qState = React.useState<string>('')
    var query = qState[0]
    var setQuery = qState[1]
    var fState = React.useState<string>('all')
    var filter = fState[0]
    var setFilter = fState[1]

    var needle = String(query || '').trim().toLowerCase()
    var rows = sessions.filter(function (s: PanoSession) {
      if (needle && sessionTitle(s, t).toLowerCase().indexOf(needle) < 0) return false
      if (filter === 'running') return s.status === 'running' || s.status === 'waiting'
      if (filter === 'idle') return s.status === 'idle'
      return true
    }).slice().sort(sessionSort)

    return h('aside', { className: 'dshpano-v4-rail', 'aria-label': tr(t, 'v4.sessions.railAria') },
      h('div', { className: 'dshpano-v4-rail-top' },
        h('input', {
          className: 'dshpano-v4-search', type: 'search', value: query,
          placeholder: tr(t, 'v4.sessions.search'), 'aria-label': tr(t, 'v4.sessions.searchAria'),
          onChange: function (event: { target: { value: string } }) { setQuery(event.target.value) },
        }),
        h('div', { className: 'dshpano-v4-railpills' },
          [['all', 'feed.filter.all'], ['running', 'feed.filter.running'], ['idle', 'feed.filter.idle']].map(function (pair) {
            return h('button', {
              key: pair[0], type: 'button', className: 'dshpano-v4-pill',
              'aria-pressed': filter === pair[0] ? 'true' : 'false',
              onClick: function () { setFilter(pair[0]) },
            }, tr(t, pair[1]))
          }))),
      h('div', { className: 'dshpano-v4-rail-list' },
        rows.length
          ? rows.map(function (s: PanoSession) {
            var ctx = contextOf(s)
            var st = s.status || 'idle'
            return h('button', {
              key: s.id, type: 'button', className: 'dshpano-v4-railbtn',
              'aria-current': s.id === selectedId ? 'true' : 'false',
              onClick: function () { onSelect(s.id) },
              title: sessionTitle(s, t),
            },
              h('span', { className: 'dshpano-v4-railbtn-title' }, sessionTitle(s, t)),
              h('span', { className: 'dshpano-v4-railbtn-meta' },
                h('span', { className: 'dshpano-status-dot is-sm', 'data-status': st, 'aria-hidden': 'true' }),
                h('span', null, tr(t, 'status.' + (STATUS_RANK[st] !== undefined ? st : 'idle'))),
                ctx ? h('span', null, ' · ' + tr(t, 'session.context', { pct: ctx.pct })) : null))
          })
          : h('p', { className: 'dshpano-v4-rail-empty' }, tr(t, 'v4.sessions.empty'))))
  }

  // v4.0.0: every inspector card is always on screen; when the host sends no
  // data for one, it shows a one-line placeholder instead of disappearing, so
  // the right column keeps a stable shape while selecting sessions.
  function V4InspectorSlot(props: { card?: PanoNode; t: PanoT; label: string; glyph?: string; tag?: string }) {
    if (props.card) return props.card
    var t = props.t
    return h('section', { className: 'dshpano-card dshpano-v4-icard is-empty', 'aria-label': props.label },
      h('div', { className: 'dshpano-card-head', style: { marginBottom: '4px' } },
        h('div', { className: 'dshpano-card-head-main' },
          h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: props.glyph || 'layers', size: 15 })),
          h('h2', { className: 'dshpano-card-mini-title' }, props.label),
          props.tag ? h('span', { className: 'dshpano-card-sub' }, props.tag) : null)),
      h('p', { className: 'dshpano-card-sub' }, tr(t, 'v4.sessions.emptyCard')))
  }
