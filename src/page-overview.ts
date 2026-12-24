// Client fragment — 此刻 tab 的正文（LoadingSkeleton / ErrorState / OverviewBody）。
// Order and boundaries are declared in src/manifest.json.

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
