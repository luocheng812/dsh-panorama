
  // ── Token donut ──────────────────────────────────────────────────────────

  var TOKEN_PARTS = [
    { key: 'input', cls: 'is-input', tone: 'is-model', labelKey: 'tokens.input' },
    { key: 'output', cls: 'is-output', tone: 'is-done', labelKey: 'tokens.output' },
    { key: 'cacheRead', cls: 'is-cacheRead', tone: 'is-ok', labelKey: 'tokens.cacheRead' },
    { key: 'cacheWrite', cls: 'is-cacheWrite', tone: 'is-warn', labelKey: 'tokens.cacheWrite' },
  ]

  function TokenDonut(props) {
    var tk = props.tokens || { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 }
    var t = props.t
    var caption = props.caption || tr(t, 'tokens.totalLabel')
    var total = num(tk.input) + num(tk.output) + num(tk.cacheRead) + num(tk.cacheWrite)
    if (!total) total = num(tk.total)
    var R = 44, C = 2 * Math.PI * R
    var gap = 2.5
    var segs = []
    var offset = 0
    for (var i = 0; i < TOKEN_PARTS.length; i++) {
      var part = TOKEN_PARTS[i]
      var val = num(tk[part.key])
      if (val <= 0 || total <= 0) continue
      var rawLen = (val / total) * C
      var segLen = Math.max(1.5, rawLen - gap)
      segs.push(h('circle', {
        key: part.key, className: 'dshpano-donut-seg ' + part.cls,
        cx: 60, cy: 60, r: R, fill: 'none', strokeWidth: 12,
        strokeDasharray: segLen.toFixed(2) + ' ' + (C - segLen).toFixed(2),
        strokeDashoffset: (-offset).toFixed(2),
        transform: 'rotate(-90 60 60)',
      }, h('title', null, tr(t, part.labelKey) + ' ' + fullNumber(val) + ' (' + pctOf(val, total) + '%)')))
      offset += rawLen
    }
    var aria = total > 0 ? tr(t, 'tokens.aria', {
      label: caption, total: fullNumber(total), input: fullNumber(tk.input), output: fullNumber(tk.output),
      cacheRead: fullNumber(tk.cacheRead), cacheWrite: fullNumber(tk.cacheWrite),
    }) : tr(t, 'tokens.empty')
    return h('div', { className: 'dshpano-token-wrap' },
      h('div', { className: 'dshpano-donut' },
        h('svg', { viewBox: '0 0 120 120', role: 'img', 'aria-label': aria, focusable: 'false' },
          h('circle', { className: 'dshpano-donut-track', cx: 60, cy: 60, r: R, fill: 'none', strokeWidth: 12 }),
          segs),
        h('div', { className: 'dshpano-donut-center', 'aria-hidden': 'true' },
          h('span', { className: 'dshpano-donut-total' }, total > 0 ? compactNumber(total) : '—'),
          h('span', { className: 'dshpano-donut-caption' }, caption))),
      total > 0
        ? h('div', { className: 'dshpano-token-legend' },
          TOKEN_PARTS.map(function (part) {
            var val = num(tk[part.key])
            return h('div', { key: part.key, className: 'dshpano-token-row', title: tr(t, part.labelKey) + ': ' + fullNumber(val) },
              h('span', { className: 'dshpano-swatch ' + part.tone, 'aria-hidden': 'true' }),
              h('span', { className: 'dshpano-token-name' }, tr(t, part.labelKey)),
              h('span', { className: 'dshpano-token-val' }, compactNumber(val)),
              h('span', { className: 'dshpano-token-pct' }, pctOf(val, total) + '%'))
          }))
        : h('div', { className: 'dshpano-token-empty' }, tr(t, 'tokens.empty')))
  }

  function TokenCard(props) {
    var d = props.derived
    var t = props.t
    var caption = d.tokenScope === 'today' ? tr(t, 'tokens.todayLabel') : tr(t, 'tokens.totalLabel')
    var scopeLabel = d.tokenScope === 'today' ? tr(t, 'tokens.today') : tr(t, 'tokens.sessionTotal')
    var mix = d.mix
    var segs = []
    var total = mix.sum
    var useAll = total <= 0
    if (useAll && mix.totalMs > 0) {
      segs.push({ key: 'all', cls: 'is-all', label: tr(t, 'timeMix.all'), value: mix.totalMs })
      total = mix.totalMs
    } else {
      segs.push({ key: 'model', cls: 'is-model', label: tr(t, 'timeMix.model'), value: mix.modelMs })
      segs.push({ key: 'tools', cls: 'is-tools', label: tr(t, 'timeMix.tools'), value: mix.toolMs })
      segs.push({ key: 'waiting', cls: 'is-waiting', label: tr(t, 'timeMix.waiting'), value: mix.waitingMs })
      segs.push({ key: 'other', cls: 'is-other', label: tr(t, 'timeMix.other'), value: mix.otherMs || 0 })
    }
    var shown = segs.filter(function (s) { return s.value > 0 })
    return h('section', { className: 'dshpano-card', 'aria-label': tr(t, 'tokens.title') },
      h('div', { className: 'dshpano-card-head' },
        h('div', { className: 'dshpano-card-head-main' },
          h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'tokens', size: 15 })),
          h('h2', { className: 'dshpano-card-title' }, tr(t, 'tokens.title'))),
        h('span', { className: 'dshpano-card-sub' }, scopeLabel)),
      h(TokenDonut, { tokens: d.tokens, t: t, caption: caption }),
      h('hr', { className: 'dshpano-divider' }),
      h('div', { className: 'dshpano-timemix-head' },
        h('span', { className: 'dshpano-timemix-title' }, tr(t, 'timeMix.title')),
        h('span', { className: 'dshpano-timemix-total' }, total > 0 ? tr(t, 'timeMix.total', { time: fmtMs(total, t) }) : '')),
      total > 0
        ? h(React.Fragment, null,
          h('div', { className: 'dshpano-timemix-bar', role: 'img', 'aria-label': shown.map(function (s) { return s.label + ' ' + fmtMs(s.value, t) + ' ' + pctInt(s.value, total) + '%' }).join(' · ') },
            shown.map(function (s) {
              return h('span', { key: s.key, className: 'dshpano-timemix-seg ' + s.cls, style: { width: ((s.value / total) * 100).toFixed(2) + '%' }, title: s.label + ' ' + fmtMs(s.value, t) })
            })),
          h('div', { className: 'dshpano-timemix-legend' },
            shown.map(function (s) {
              return h('span', { key: s.key, className: 'dshpano-timemix-item' },
                h('span', { className: 'dshpano-swatch ' + s.cls, 'aria-hidden': 'true' }),
                h('span', null, s.label),
                h('span', { className: 'dshpano-timemix-val' }, fmtMs(s.value, t)),
                h('span', null, pctInt(s.value, total) + '%'))
            })))
        : h('div', { className: 'dshpano-token-empty' }, tr(t, 'timeMix.empty')),
      h('div', { className: 'dshpano-card-sub', style: { marginTop: '6px' } }, tr(t, 'timeMix.note')))
  }

  // ── Context levels ───────────────────────────────────────────────────────

  function ContextCard(props) {
    var sessions = props.sessions || []
    var t = props.t
    var rows = []
    for (var i = 0; i < sessions.length; i++) {
      var s = sessions[i]
      var ctx = contextOf(s)
      if (!ctx) continue
      rows.push({ s: s, ctx: ctx })
    }
    if (!rows.length) return null
    rows.sort(function (a, b) { return b.ctx.pct - a.ctx.pct })
    rows = rows.slice(0, 5)
    return h('section', { className: 'dshpano-card', 'aria-label': tr(t, 'context.title') },
      h('div', { className: 'dshpano-card-head', style: { marginBottom: '6px' } },
        h('div', { className: 'dshpano-card-head-main' },
          h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'layers', size: 15 })),
          h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'context.title'))),
        h('span', { className: 'dshpano-card-sub' }, tr(t, 'context.subtitle'))),
      h('div', { className: 'dshpano-ctx-list' },
        rows.map(function (row) {
          var title = sessionTitle(row.s, t)
          var pct = row.ctx.pct
          var tight = pct >= 85
          return h('button', {
            key: row.s.id, type: 'button', className: 'dshpano-ctx-row', onClick: function () { props.onSelect(row.s.id) },
            title: tr(t, 'context.aria', { pressure: fullNumber(row.ctx.pressure), window: fullNumber(row.ctx.window), pct: pct }),
            style: { border: 0, background: 'transparent', padding: 0, textAlign: 'left', color: 'inherit', cursor: 'pointer', width: '100%', display: 'block' },
          },
            h('div', { className: 'dshpano-ctx-top' },
              h('span', { className: 'dshpano-status-dot is-sm', 'data-status': row.s.status, 'aria-hidden': 'true' }),
              h('span', { className: 'dshpano-ctx-name' }, title),
              tight ? h('span', { className: 'dshpano-chip dshpano-chip-err' }, h('span', { className: 'dshpano-ctx-tight', 'aria-hidden': 'true' }), tr(t, 'context.tight')) : null,
              h('span', { className: 'dshpano-ctx-pct' }, pct + '%')),
            h('span', { className: 'dshpano-ctx-track-lg', 'aria-hidden': 'true' },
              h('span', { className: 'dshpano-ctx-fill ' + ctxColorClass(pct), style: { width: pct + '%' } })))
        })))
  }
