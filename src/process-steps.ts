// Client fragment — 过程页的模型步 / 工具步卡片与步骤组。
// Order and boundaries are declared in src/manifest.json.

  // ── Process view: step cards ─────────────────────────────────────────────

  function ModelStepCard(props: { step: PanoStep; t: PanoT; now: number; open?: boolean; onToggle?: () => void }) {
    var step = props.step
    var t = props.t
    var now = props.now
    var open = props.open
    var onToggle = props.onToggle
    var running = stepIsRunning(step)
    var u = usageOf(step.usage)
    var md = step.modelMs != null && isFinite(Number(step.modelMs)) ? Math.max(0, num(step.modelMs)) : null
    if (md == null && step.startedAt != null) {
      var sd = stepDuration(step, now)
      if (sd != null) md = Math.max(0, sd - num(step.toolMs) - num(step.waitingMs))
    }
    var cachePct = u.input + u.cacheRead > 0 ? pctInt(u.cacheRead, u.input + u.cacheRead) : 0
    var hasDetail = u.known || md != null || step.ttftMs != null || step.streamStartAt != null
    var rows: PanoNode[] = []
    if (u.known) {
      rows.push(h('div', { key: 'in', className: 'dshpano-detail-line' }, h('span', { className: 'dshpano-detail-key' }, tr(t, 'tokens.input')), h('span', { className: 'dshpano-detail-val' }, fullNumber(u.input))))
      rows.push(h('div', { key: 'out', className: 'dshpano-detail-line' }, h('span', { className: 'dshpano-detail-key' }, tr(t, 'tokens.output')), h('span', { className: 'dshpano-detail-val' }, fullNumber(u.output))))
      rows.push(h('div', { key: 'cr', className: 'dshpano-detail-line' }, h('span', { className: 'dshpano-detail-key' }, tr(t, 'tokens.cacheRead')), h('span', { className: 'dshpano-detail-val' }, fullNumber(u.cacheRead) + ' (' + cachePct + '%)')))
      rows.push(h('div', { key: 'cw', className: 'dshpano-detail-line' }, h('span', { className: 'dshpano-detail-key' }, tr(t, 'tokens.cacheWrite')), h('span', { className: 'dshpano-detail-val' }, fullNumber(u.cacheWrite))))
      rows.push(h('div', { key: 'total', className: 'dshpano-detail-line' }, h('span', { className: 'dshpano-detail-key' }, tr(t, 'tokens.totalValue')), h('span', { className: 'dshpano-detail-val' }, fullNumber(u.total))))
    }
    if (step.ttftMs != null) rows.push(h('div', { key: 'ttft', className: 'dshpano-detail-line' }, h('span', { className: 'dshpano-detail-key' }, tr(t, 'process.ttft', { time: '' }).trim()), h('span', { className: 'dshpano-detail-val' }, fmtMs(step.ttftMs, t))))
    if (step.streamStartAt != null || step.streamEndAt != null) {
      rows.push(h('div', { key: 'stream', className: 'dshpano-detail-line' }, h('span', { className: 'dshpano-detail-key' }, tr(t, 'process.streamSpan')), h('span', { className: 'dshpano-detail-val is-plain' }, fmtClock(num(step.streamStartAt)) + ' → ' + fmtClock(num(step.streamEndAt)))))
    }
    if (step.startedAt != null) {
      var spanEnd = step.endedAt != null ? fmtClock(step.endedAt) : tr(t, 'process.inProgress')
      rows.push(h('div', { key: 'span', className: 'dshpano-detail-line' },
        h('span', { className: 'dshpano-detail-key' }, tr(t, 'process.startEnd')),
        h('span', { className: 'dshpano-detail-val is-plain' }, fmtClock(step.startedAt) + ' → ' + spanEnd)))
    }
    if (step.waitingMs) rows.push(h('div', { key: 'wait', className: 'dshpano-detail-line' }, h('span', { className: 'dshpano-detail-key' }, tr(t, 'timeMix.waiting')), h('span', { className: 'dshpano-detail-val' }, fmtMs(step.waitingMs, t))))

    var subBits: PanoNode[] = []
    if (u.known) {
      subBits.push(h('span', { key: 'in' }, tr(t, 'process.tokensIn', { n: compactNumber(u.input) })))
      subBits.push(h('span', { key: 'cr' }, tr(t, 'process.cacheReadPct', { n: compactNumber(u.cacheRead), pct: cachePct })))
      subBits.push(h('span', { key: 'out' }, tr(t, 'process.out', { n: compactNumber(u.output) })))
      if (u.cacheWrite > 0) subBits.push(h('span', { key: 'cw' }, tr(t, 'process.cacheWrite', { n: compactNumber(u.cacheWrite) })))
    }
    if (step.ttftMs != null) subBits.push(h('span', { key: 'ttft' }, tr(t, 'process.ttft', { time: fmtMs(step.ttftMs, t) })))
    if (md != null) subBits.push(h('span', { key: 'mt' }, tr(t, 'process.modelTime', { time: fmtMs(md, t) })))
    return h('div', { className: 'dshpano-stepcard' + (running ? ' is-running' : '') + (open ? ' is-open' : ''), 'data-stepcard': 'model' },
      h('div', { className: 'dshpano-stepcard-head' },
        h('span', { className: 'dshpano-stepcard-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'tokens', size: 13 })),
        h('span', { className: 'dshpano-stepcard-role' }, tr(t, 'process.modelRole')),
        h('span', { className: 'dshpano-stepcard-name' }, running ? tr(t, 'process.modelNameRunning') : tr(t, 'process.modelName')),
        running ? h('span', { className: 'dshpano-stepcard-state' }, h('span', { className: 'dshpano-ribbon-now', 'aria-hidden': 'true' }), tr(t, 'process.inProgress')) : null,
        h('span', { className: 'dshpano-stepcard-dur' }, md != null ? fmtMs(md, t) : '—'),
        hasDetail ? h('button', {
          type: 'button', className: 'dshpano-stepcard-chev',
          onClick: onToggle, 'aria-expanded': open ? 'true' : 'false', 'aria-label': tr(t, 'process.stepN', { n: step.step != null ? step.step : '' }),
        }, h(Glyph, { name: 'chevronRight', size: 13 })) : null),
      subBits.length > 0 ? h('div', { className: 'dshpano-stepcard-sub' }, subBits) : h('div', { className: 'dshpano-stepcard-sub' }, tr(t, 'process.noUsage')),
      open && hasDetail ? h('div', { className: 'dshpano-stepcard-detail' }, rows) : null)
  }

  function ToolStepCard(props: { tool: PanoTool; step?: PanoStep; t: PanoT; now: number; open?: boolean; onToggle?: () => void }) {
    var tool = props.tool
    var t = props.t
    var now = props.now
    var open = props.open
    var onToggle = props.onToggle
    var running = toolIsRunning(tool)
    var isError = !!tool.isError
    var td = toolDuration(tool, now)
    var name = String(tool.name || 'tool')
    var summary = String(tool.summary || '')
    var children = arrOf<PanoTool>(tool.children)
    var childErrors = 0
    for (var ci = 0; ci < children.length; ci++) if (children[ci] && children[ci].isError) childErrors++
    var detailRows: PanoNode[] = []
    if (children.length) {
      detailRows.push(h('div', { key: 'kids', className: 'dshpano-toolchildren' },
        h('div', { className: 'dshpano-toolchildren-head' },
          h('span', { className: 'dshpano-detail-key' }, tr(t, 'process.children', { n: children.length })),
          childErrors ? h('span', { className: 'dshpano-toolchild-err' }, tr(t, 'process.childrenErr', { n: childErrors })) : null),
        children.map(function (c: PanoTool, i: number) {
          return h('div', { key: 'kid' + i, className: 'dshpano-toolchild' + (c && c.isError ? ' is-error' : '') },
            h('span', { className: 'dshpano-toolchild-name is-mono' }, String((c && c.name) || 'tool')),
            h('span', { className: 'dshpano-toolchild-sum' }, String((c && c.summary) || '')),
            h('span', { className: 'dshpano-toolchild-dur' }, c && c.durationMs != null ? fmtMs(c.durationMs, t) : (c && c.endedAt != null ? '—' : tr(t, 'process.toolRunning', { time: fmtWatch(0) }))))
        })))
    }
    if (summary) detailRows.push(h('div', { key: 'sum', className: 'dshpano-detail-line' }, h('span', { className: 'dshpano-detail-key' }, tr(t, 'process.fullSummary')), h('span', { className: 'dshpano-detail-val' }, summary)))
    if (tool.callId) detailRows.push(h('div', { key: 'id', className: 'dshpano-detail-line' }, h('span', { className: 'dshpano-detail-key' }, tr(t, 'process.callId')), h('span', { className: 'dshpano-detail-val' }, String(tool.callId))))
    if (tool.startedAt != null) detailRows.push(h('div', { key: 'span', className: 'dshpano-detail-line' }, h('span', { className: 'dshpano-detail-key' }, tr(t, 'process.startEnd')), h('span', { className: 'dshpano-detail-val is-plain' }, fmtClock(tool.startedAt) + ' → ' + (tool.endedAt != null ? fmtClock(tool.endedAt) : (running ? tr(t, 'process.inProgress') : '—')))))
    if (td != null) detailRows.push(h('div', { key: 'dur', className: 'dshpano-detail-line' }, h('span', { className: 'dshpano-detail-key' }, tr(t, 'process.stepDuration')), h('span', { className: 'dshpano-detail-val' }, fmtMs(td, t))))
    return h('div', { className: 'dshpano-stepcard' + (isError ? ' is-error' : '') + (running ? ' is-running' : '') + (open ? ' is-open' : ''), 'data-stepcard': 'tool' },
      h('div', { className: 'dshpano-stepcard-head' },
        h('span', { className: 'dshpano-stepcard-icon is-tool' + (isError ? ' is-error' : ''), 'aria-hidden': 'true' }, h(Glyph, { name: isError ? 'alert' : 'wrench', size: 13 })),
        h('span', { className: 'dshpano-stepcard-role' }, tr(t, 'process.toolRole')),
        h('span', { className: 'dshpano-stepcard-name is-mono' }, name),
        running ? h('span', { className: 'dshpano-stepcard-state' }, h('span', { className: 'dshpano-ribbon-now', 'aria-hidden': 'true' }), tr(t, 'process.toolRunning', { time: fmtWatch(td || 0) }))
          : isError ? h('span', { className: 'dshpano-stepcard-state' }, h('span', { className: 'dshpano-err-dot', 'aria-hidden': 'true' }), tr(t, 'process.toolError'))
            : h('span', { className: 'dshpano-stepcard-state' }, h(Glyph, { name: 'check', size: 12 }), tr(t, 'process.toolDone')),
        h('span', { className: 'dshpano-stepcard-dur' }, td != null ? fmtMs(td, t) : '—'),
        h('button', {
          type: 'button', className: 'dshpano-stepcard-chev',
          onClick: onToggle, 'aria-expanded': open ? 'true' : 'false', 'aria-label': name + ' ' + (open ? '−' : '+'),
        }, h(Glyph, { name: 'chevronRight', size: 13 }))),
      h('div', { className: 'dshpano-stepcard-summary', title: summary }, summary || tr(t, 'process.toolSummaryEmpty')),
      children.length ? h('span', { className: 'dshpano-stepcard-kids' }, tr(t, 'process.childrenShort', { n: children.length })) : null,
      open ? h('div', { className: 'dshpano-stepcard-detail' }, detailRows) : null)
  }

  function StepGroup(props: { step?: PanoStep | null; t: PanoT; now: number; turn: PanoTurn; expanded?: Record<string, boolean>; onToggleStep?: (sub: string) => void; flashKey?: string | null }) {
    var step = props.step
    var t = props.t
    var now = props.now
    var turn = props.turn
    var expanded = props.expanded || {}
    var onToggleStep = props.onToggleStep
    var flashKey = props.flashKey
    if (!step) return null
    var tools = arrOf<PanoTool>(step.tools)
    var running = stepIsRunning(step)
    var anyErr = stepState(step) === 'error'
    for (var i = 0; i < tools.length; i++) if (tools[i] && tools[i].isError) anyErr = true
    var dotCls = 'dshpano-step-dot' + (running ? ' is-running' : anyErr ? ' is-error' : tools.length && !(step.modelMs || usageOf(step.usage).total) ? ' is-tool' : '')
    var kids: PanoNode[] = []
    var u = usageOf(step.usage)
    var showModel = step.modelMs != null || u.known || running || tools.length === 0 || step.endedAt == null
    if (showModel) {
      var mk = 'm'
      kids.push(h(ModelStepCard, {
        key: mk, step: step, t: t, now: now, open: !!expanded[mk],
        onToggle: function () { onToggleStep && onToggleStep(mk) },
      }))
    }
    for (var ti = 0; ti < tools.length; ti++) {
      (function (tool, idx) {
        var k = 't' + idx
        kids.push(h(ToolStepCard, {
          key: k, tool: tool, step: step, t: t, now: now, open: !!expanded[k],
          onToggle: function () { onToggleStep && onToggleStep(k) },
        }))
      })(tools[ti] || {}, ti)
    }
    var isFlash = !!flashKey && flashKey === String(turn && turn.turn) + ':' + String(step.step)
    return h('div', {
      className: 'dshpano-stepgroup' + (isFlash ? ' is-flash' : ''), 'data-step': step.step,
      id: 'dshpano-step-' + String(turn && turn.turn) + '-' + String(step.step),
    },
      h('div', { className: 'dshpano-step-gutter' },
        h('span', { className: 'dshpano-step-num' }, 'S' + (step.step != null ? step.step : '?')),
        h('span', { className: dotCls, 'aria-hidden': 'true' })),
      h('div', { className: 'dshpano-step-cards' }, kids))
  }
