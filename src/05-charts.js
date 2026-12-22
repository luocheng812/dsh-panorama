
  // ── Small visual primitives ──────────────────────────────────────────────

  function ctxColorClass(pct) {
    if (pct >= 85) return 'is-err'
    if (pct >= 70) return 'is-warn'
    return ''
  }

  function KpiRow(props) {
    var d = props.derived
    var t = props.t
    var onFilter = props.onFilter
    var c = d.counts
    var act = d.activity
    var buckets = act.buckets || []
    var stepVals = buckets.map(function (b) { return b.steps })
    var tokenVals = buckets.map(function (b) { return b.tokens })
    var hasStepViz = act.buckets && act.buckets.length > 0
    var pending = c.pending
    // Token KPI follows the same window as the Activity pulse whenever the
    // snapshot carries 30-minute usage. Legacy snapshots (no stats/activity)
    // fall back to the all-time session total and say so in the label.
    var u30 = d.kpi.usage30 || { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0, known: false }
    var todayU = d.kpi.todayUsage
    var tokenTitle, tokenValue, tokenHint, tokenVizVals = null
    function usageHint(u) {
      var hit = u.cacheRead + u.input > 0 ? pctInt(u.cacheRead, u.cacheRead + u.input) : 0
      return tr(t, 'kpi.tokensHint', { input: compactNumber(u.input), output: compactNumber(u.output), pct: hit })
    }
    if (hasStepViz && (u30.known || act.totalTokens > 0)) {
      tokenTitle = tr(t, 'kpi.tokens30')
      tokenValue = d.kpi.tokens
      tokenHint = u30.known ? usageHint(u30) : tr(t, 'kpi.tokensHintTotal', { n: compactNumber(u30.total || d.kpi.tokens) })
      tokenVizVals = tokenVals
    } else if (todayU) {
      tokenTitle = tr(t, 'kpi.tokensToday')
      tokenValue = num(todayU.input) + num(todayU.output) + num(todayU.cacheRead) + num(todayU.cacheWrite)
      tokenHint = usageHint(todayU)
    } else {
      tokenTitle = tr(t, 'tokens.sessionTotal')
      tokenValue = d.tokens.total
      tokenHint = usageHint(d.tokens)
      tokenVizVals = null
    }
    var acceptHint = c.background > 0
      ? tr(t, 'kpi.activeHint', { running: c.running, waiting: c.waiting, background: c.background })
      : tr(t, 'kpi.activeHint', { running: c.running, waiting: c.waiting, background: 0 })
    // v2.2: one "right now" strip replaces the four big KPI cards. Pending
    // comes first (what needs you), then who is running, then the 30-minute
    // pulse totals and tokens — the same numbers as the chart below.
    function trendBars(vals) {
      if (!vals || !vals.length) return null
      var max = 1
      for (var ti = 0; ti < vals.length; ti++) if (vals[ti] > max) max = vals[ti]
      return h('span', { className: 'dshpano-now-trend', 'aria-hidden': 'true' }, vals.map(function (v, vi) {
        return h('span', { key: vi, className: vi === vals.length - 1 ? 'is-last' : undefined, style: { height: Math.max(2, Math.round((v / max) * 14)) + 'px' } })
      }))
    }
    var pendingHint = pending > 0
      ? tr(t, 'kpi.pendingHint', { approvals: c.pendingApprovals, questions: c.pendingQuestions })
      : tr(t, 'kpi.pendingNone')
    var tight = []
    for (var ct = 0; ct < d.sessions.length; ct++) {
      var csess = d.sessions[ct]
      if (!csess || csess.origin === 'subagent') continue
      var cctx = contextOf(csess)
      if (cctx && cctx.pct >= 85) tight.push({ id: csess.id, title: sessionTitle(csess, t), pct: cctx.pct })
    }
    var tightCell = tight.length
      ? h('button', {
        type: 'button', className: 'dshpano-now-cell is-tight is-clickable',
        onClick: function () { if (typeof onFilter === 'function') onFilter('tight') },
        'aria-label': tr(t, 'kpi.contextTight', { n: tight.length }) + ': ' + tight.map(function (x) { return x.title + ' ' + x.pct + '%' }).join(', '),
        title: tr(t, 'kpi.contextTightHint'),
      },
        h('div', { className: 'dshpano-now-cap' },
          h('span', { className: 'dshpano-kpi-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'alert', size: 14 })),
          h('span', null, tr(t, 'kpi.contextTight', { n: tight.length }))),
        h('div', { className: 'dshpano-now-val' }, tight[0].pct + '%', h('span', { className: 'dshpano-now-unit' }, tr(t, 'kpi.contextPeak'))),
        h('div', { className: 'dshpano-now-hint', title: tight.map(function (x) { return x.title }).join(' · ') }, tight.map(function (x) { return x.title }).join(' · ')))
      : null
    return h('section', { className: 'dshpano-now dshpano-nowbar', 'aria-label': tr(t, 'kpi.nowAria') },
      pending > 0
        ? h('button', {
          type: 'button', className: 'dshpano-now-cell is-pending is-hot is-clickable',
          onClick: function () { if (typeof onFilter === 'function') onFilter('waiting') },
          'aria-label': tr(t, 'kpi.pendingGo', { n: pending }) + ' — ' + pendingHint,
          title: tr(t, 'kpi.pendingGo', { n: pending }),
        },
          h('div', { className: 'dshpano-now-cap' },
            h('span', { className: 'dshpano-kpi-pulse-dot', 'aria-hidden': 'true' }),
            h('span', { className: 'dshpano-kpi-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'alert', size: 14 })),
            h('span', null, tr(t, 'kpi.pending')),
            h('span', { className: 'dshpano-now-go', 'aria-hidden': 'true' }, '→')),
          h('div', { className: 'dshpano-now-val', title: pendingHint }, String(pending)),
          h('div', { className: 'dshpano-now-hint', title: pendingHint }, pendingHint))
        : h('div', { className: 'dshpano-now-cell is-pending' },
          h('div', { className: 'dshpano-now-cap' },
            h('span', { className: 'dshpano-kpi-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'shield', size: 14 })),
            h('span', null, tr(t, 'kpi.pending'))),
          h('div', { className: 'dshpano-now-val', title: pendingHint }, String(pending)),
          h('div', { className: 'dshpano-now-hint', title: pendingHint }, pending > 0 ? pendingHint : tr(t, 'kpi.pendingNone'))),
      h('div', { className: 'dshpano-now-cell' },
        h('div', { className: 'dshpano-now-cap' },
          h('span', { className: 'dshpano-kpi-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'overview', size: 14 })),
          h('span', null, tr(t, 'kpi.active'))),
        h('div', { className: 'dshpano-now-val' }, String(c.activeSessions), h('span', { className: 'dshpano-now-unit' }, tr(t, 'now.sessionsUnit'))),
        h('div', { className: 'dshpano-now-hint', title: acceptHint }, acceptHint)),
      h('div', { className: 'dshpano-now-cell' },
        h('div', { className: 'dshpano-now-cap' },
          h('span', { className: 'dshpano-kpi-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'activity', size: 14 })),
          h('span', null, tr(t, 'kpi.steps30')),
          trendBars(stepVals)),
        h('div', { className: 'dshpano-now-val', title: fullNumber(d.kpi.steps) + ' ' + tr(t, 'activity.legend.model') }, fullNumber(d.kpi.steps)),
        h('div', { className: 'dshpano-now-hint', title: d.kpi.toolErrors > 0 ? tr(t, 'kpi.stepsHint', { tools: fullNumber(d.kpi.toolCalls), errors: fullNumber(d.kpi.toolErrors) }) : tr(t, 'kpi.stepsHintNoErr', { tools: fullNumber(d.kpi.toolCalls) }) },
          d.kpi.toolErrors > 0 ? tr(t, 'kpi.stepsHint', { tools: fullNumber(d.kpi.toolCalls), errors: fullNumber(d.kpi.toolErrors) }) : tr(t, 'kpi.stepsHintNoErr', { tools: fullNumber(d.kpi.toolCalls) }))),
      h('div', { className: 'dshpano-now-cell' },
        h('div', { className: 'dshpano-now-cap' },
          h('span', { className: 'dshpano-kpi-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'tokens', size: 14 })),
          h('span', null, tokenTitle),
          trendBars(tokenVizVals)),
        h('div', { className: 'dshpano-now-val', title: fullNumber(tokenValue) + ' tokens' }, compactNumber(tokenValue)),
        h('div', { className: 'dshpano-now-hint', title: tokenHint }, tokenHint)),
      tightCell)
  }

  // ── Activity pulse chart ────────────────────────────────────────────────

  function ActivityPulse(props) {
    var act = props.activity
    var t = props.t
    var buckets = act.buckets || []
    var hoverState = React.useState(-1)
    var hoverIdx = hoverState[0]
    var setHoverIdx = hoverState[1]
    var n = buckets.length
    var VB_W = 600, VB_H = 68
    var step = n > 0 ? VB_W / n : VB_W
    var barW = Math.max(3, step - 4)
    var maxVal = 1
    for (var i = 0; i < n; i++) {
      var total = (buckets[i].steps || 0) + (buckets[i].tools || 0)
      if (total > maxVal) maxVal = total
    }
    // nice y max
    var yMax = niceCeil(maxVal)
    var plotH = 58
    var baseY = 62
    var bars = []
    for (var k = 0; k < n; k++) {
      var b = buckets[k] || emptyBucket(0)
      var x = k * step + (step - barW) / 2
      var hSteps = b.steps > 0 ? Math.max(1.5, (b.steps / yMax) * plotH) : 0
      var hTools = b.tools > 0 ? Math.max(1.5, (b.tools / yMax) * plotH) : 0
      var yTools = baseY - hSteps - hTools
      if (hSteps > 0) bars.push(h('rect', { key: 's' + k, className: 'dshpano-pbar-steps', x: x.toFixed(2), y: (baseY - hSteps).toFixed(2), width: barW.toFixed(2), height: hSteps.toFixed(2), rx: 1.2 }))
      if (hTools > 0) bars.push(h('rect', { key: 't' + k, className: 'dshpano-pbar-tools', x: x.toFixed(2), y: yTools.toFixed(2), width: barW.toFixed(2), height: hTools.toFixed(2), rx: 1.2 }))
      if (b.errors > 0) {
        bars.push(h('circle', { key: 'e' + k, className: 'dshpano-pbar-err', cx: (x + barW / 2).toFixed(2), cy: Math.max(3, yTools - 4).toFixed(2), r: 2.4 }))
      }
      if (hoverIdx === k) bars.push(h('rect', { key: 'h' + k, className: 'dshpano-pbar-hover', x: (k * step - 1).toFixed(2), y: 0, width: (step + 2).toFixed(2), height: VB_H, rx: 3 }))
      // Bind the bucket index per column. (A directly captured loop var used to
      // leave every handler pointing at index n, so hover state went out of
      // range and the tooltip never rendered.)
      bars.push(h('rect', Object.assign({
        key: 'hit' + k, className: 'dshpano-phit', x: (k * step).toFixed(2), y: 0, width: step.toFixed(2), height: VB_H,
      }, hoverHandlers(k))))
    }
    function hoverHandlers(idx) {
      return {
        onMouseEnter: function () { setHoverIdx(idx) },
        onMouseMove: function () { setHoverIdx(idx) },
        onMouseLeave: function () { setHoverIdx(function (cur) { return cur === idx ? -1 : cur }) },
      }
    }
    function onPulseKeyDown(event) {
      if (!n) return
      var cur = hoverIdx >= 0 ? hoverIdx : n - 1
      var next = null
      if (event.key === 'ArrowLeft') next = Math.max(0, cur - 1)
      else if (event.key === 'ArrowRight') next = Math.min(n - 1, cur + 1)
      else if (event.key === 'Home') next = 0
      else if (event.key === 'End') next = n - 1
      else if (event.key === 'Escape') { setHoverIdx(-1); return }
      if (next === null) return
      event.preventDefault()
      setHoverIdx(next)
    }
    var yTicks = [0, Math.round(yMax / 2), yMax]
    var xTicks = []
    for (var xi = 0; xi < n; xi++) {
      var ago = n - 1 - xi
      if (ago === 0 || ago === 5 || ago === 10 || ago === 15 || ago === 20 || ago === 25 || ago === 29) {
        xTicks.push({ idx: xi, label: ago === 0 ? tr(t, 'activity.now') : String(ago) })
      }
    }
    var peakIdx = -1, peakVal = 0
    for (var pi = 0; pi < n; pi++) {
      var pv = (buckets[pi].steps || 0) + (buckets[pi].tools || 0)
      if (pv > peakVal) { peakVal = pv; peakIdx = pi }
    }
    var aria = peakIdx >= 0 && peakVal > 0
      ? tr(t, 'activity.ariaPeak', { steps: act.totalSteps, tools: act.totalTools, errors: act.totalErrors, time: fmtClockShort(buckets[peakIdx].t) })
      : tr(t, 'activity.aria', { steps: act.totalSteps || 0, tools: act.totalTools || 0, errors: act.totalErrors || 0 })
    var hovered = hoverIdx >= 0 && hoverIdx < n ? buckets[hoverIdx] : null
    var tipLeft = hoverIdx >= 0 ? clamp((hoverIdx + 0.5) / Math.max(1, n) * 100, 12, 88) : 0
    return h('section', { className: 'dshpano-card dshpano-pulse-card', 'aria-label': tr(t, 'activity.title') },
      h('div', { className: 'dshpano-pulse-head' },
        h('div', { className: 'dshpano-pulse-title-wrap' },
          h('div', { className: 'dshpano-pulse-title-line' },
            h('h2', { className: 'dshpano-pulse-title' }, tr(t, 'activity.title')),
            h('span', { className: 'dshpano-pulse-sub' }, tr(t, 'activity.subtitle')))),
        h('div', { className: 'dshpano-legend' },
          h('span', { className: 'dshpano-legend-item' }, h('span', { className: 'dshpano-swatch is-model', 'aria-hidden': 'true' }), tr(t, 'activity.legend.model')),
          h('span', { className: 'dshpano-legend-item' }, h('span', { className: 'dshpano-swatch is-tools', 'aria-hidden': 'true' }), tr(t, 'activity.legend.tools')),
          h('span', { className: 'dshpano-legend-item' }, h('span', { className: 'dshpano-swatch is-err', 'aria-hidden': 'true' }), tr(t, 'activity.legend.errors')))),
      h('div', { className: 'dshpano-pulse-body' },
        h('div', { className: 'dshpano-pulse-yaxis', 'aria-hidden': 'true' },
          yTicks.map(function (v, yti) {
            return h('span', { key: yti, className: 'dshpano-pulse-ytick', style: { top: (baseY - (v / yMax) * plotH) + 'px', transform: 'translateY(-50%)' } }, v > 0 ? compactNumber(v) : '0')
          })),
        h('div', { className: 'dshpano-pulse-plot' },
          h('svg', {
            className: 'dshpano-pulse-svg', viewBox: '0 0 ' + VB_W + ' ' + VB_H, preserveAspectRatio: 'none',
            role: 'img', 'aria-label': aria + ' ' + tr(t, 'activity.kbHint'), tabIndex: 0, focusable: 'true',
            onKeyDown: onPulseKeyDown,
            onFocus: function () { if (hoverIdx < 0 && n > 0) setHoverIdx(n - 1) },
            onBlur: function () { setHoverIdx(-1) },
          },
            [4, 33, 62].map(function (y, gi) { return h('line', { key: 'g' + gi, className: 'dshpano-pgrid', x1: 0, y1: y, x2: VB_W, y2: y }) }),
            bars),
          !act.hasData ? h('div', { className: 'dshpano-pulse-empty' }, tr(t, 'activity.empty')) : null,
          hovered ? h('div', { className: 'dshpano-pulse-tip', style: { left: tipLeft + '%' }, role: 'status', 'aria-live': 'polite' },
            h('div', { className: 'dshpano-pulse-tip-title' }, tr(t, 'activity.tooltipTime', { from: fmtClockShort(hovered.t), to: fmtClockShort((hovered.t || 0) + (act.bucketMs || 60000)) })),
            h('div', { className: 'dshpano-pulse-tip-row' },
              h('span', { className: 'dshpano-swatch is-model' }), h('span', null, tr(t, 'activity.tooltipSteps', { n: hovered.steps })),
              h('span', { className: 'dshpano-swatch is-tools' }), h('span', null, tr(t, 'activity.tooltipTools', { n: hovered.tools })),
              hovered.errors > 0 ? h('span', { className: 'dshpano-swatch is-err' }) : null,
              hovered.errors > 0 ? h('span', null, tr(t, 'activity.tooltipErrors', { n: hovered.errors })) : null),
            hovered.tokens > 0 ? h('div', { className: 'dshpano-pulse-tip-meta' }, tr(t, 'activity.tooltipTokens', { n: fullNumber(hovered.tokens) })) : null,
            hovered.calls && hovered.calls.length ? h('div', { className: 'dshpano-pulse-tip-meta' }, hovered.calls.slice(0, 2).map(function (cl) { return cl.name + ' ×' + cl.count }).join(' · ')) : null,
          ) : null),
        h('div', { className: 'dshpano-pulse-xaxis', 'aria-hidden': 'true' },
          xTicks.map(function (tk, xti) {
            var left = n > 1 ? (tk.idx / (n - 1)) * 100 : 0
            var tx = 'translateX(-50%)'
            if (tk.idx === 0) tx = 'translateX(0)'
            if (tk.idx === n - 1) tx = 'translateX(-100%)'
            return h('span', { key: xti, className: 'dshpano-pulse-xtick', style: { left: left + '%', transform: tx } }, tk.idx === n - 1 ? tr(t, 'activity.now') : tk.label)
          }))))
  }

  function niceCeil(v) {
    if (!(v > 0)) return 1
    if (v <= 4) return 4
    if (v <= 8) return 8
    if (v <= 12) return 12
    if (v <= 20) return 20
    if (v <= 40) return 40
    if (v <= 60) return 60
    if (v <= 100) return 100
    var mag = Math.pow(10, Math.floor(Math.log10(v)))
    return Math.ceil(v / mag) * mag
  }
