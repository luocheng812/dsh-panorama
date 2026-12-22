
  // ── Process view: step cards ─────────────────────────────────────────────

  function ModelStepCard(props) {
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
    var rows = []
    if (u.known) {
      rows.push(h('div', { key: 'in', className: 'dshpano-detail-line' }, h('span', { className: 'dshpano-detail-key' }, tr(t, 'tokens.input')), h('span', { className: 'dshpano-detail-val' }, fullNumber(u.input))))
      rows.push(h('div', { key: 'out', className: 'dshpano-detail-line' }, h('span', { className: 'dshpano-detail-key' }, tr(t, 'tokens.output')), h('span', { className: 'dshpano-detail-val' }, fullNumber(u.output))))
      rows.push(h('div', { key: 'cr', className: 'dshpano-detail-line' }, h('span', { className: 'dshpano-detail-key' }, tr(t, 'tokens.cacheRead')), h('span', { className: 'dshpano-detail-val' }, fullNumber(u.cacheRead) + ' (' + cachePct + '%)')))
      rows.push(h('div', { key: 'cw', className: 'dshpano-detail-line' }, h('span', { className: 'dshpano-detail-key' }, tr(t, 'tokens.cacheWrite')), h('span', { className: 'dshpano-detail-val' }, fullNumber(u.cacheWrite))))
      rows.push(h('div', { key: 'total', className: 'dshpano-detail-line' }, h('span', { className: 'dshpano-detail-key' }, tr(t, 'tokens.totalValue')), h('span', { className: 'dshpano-detail-val' }, fullNumber(u.total))))
    }
    if (step.ttftMs != null) rows.push(h('div', { key: 'ttft', className: 'dshpano-detail-line' }, h('span', { className: 'dshpano-detail-key' }, tr(t, 'process.ttft', { time: '' }).trim()), h('span', { className: 'dshpano-detail-val' }, fmtMs(step.ttftMs, t))))
    if (step.streamStartAt != null || step.streamEndAt != null) {
      rows.push(h('div', { key: 'stream', className: 'dshpano-detail-line' }, h('span', { className: 'dshpano-detail-key' }, tr(t, 'process.streamSpan')), h('span', { className: 'dshpano-detail-val is-plain' }, fmtClock(step.streamStartAt) + ' → ' + fmtClock(step.streamEndAt))))
    }
    if (step.startedAt != null) {
      var spanEnd = step.endedAt != null ? fmtClock(step.endedAt) : tr(t, 'process.inProgress')
      rows.push(h('div', { key: 'span', className: 'dshpano-detail-line' },
        h('span', { className: 'dshpano-detail-key' }, tr(t, 'process.startEnd')),
        h('span', { className: 'dshpano-detail-val is-plain' }, fmtClock(step.startedAt) + ' → ' + spanEnd)))
    }
    if (step.waitingMs) rows.push(h('div', { key: 'wait', className: 'dshpano-detail-line' }, h('span', { className: 'dshpano-detail-key' }, tr(t, 'timeMix.waiting')), h('span', { className: 'dshpano-detail-val' }, fmtMs(step.waitingMs, t))))

    var subBits = []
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

  function ToolStepCard(props) {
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
    var detailRows = []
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
      open ? h('div', { className: 'dshpano-stepcard-detail' }, detailRows) : null)
  }

  function StepGroup(props) {
    var step = props.step
    var t = props.t
    var now = props.now
    var turn = props.turn
    var expanded = props.expanded || {}
    var onToggleStep = props.onToggleStep
    var flashKey = props.flashKey
    if (!step) return null
    var tools = arrOf(step.tools)
    var running = stepIsRunning(step)
    var anyErr = stepState(step) === 'error'
    for (var i = 0; i < tools.length; i++) if (tools[i] && tools[i].isError) anyErr = true
    var dotCls = 'dshpano-step-dot' + (running ? ' is-running' : anyErr ? ' is-error' : tools.length && !(step.modelMs || usageOf(step.usage).total) ? ' is-tool' : '')
    var kids = []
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

  // ── Process view: turn block ─────────────────────────────────────────────

  function TurnBlock(props) {
    var turn = props.turn
    var t = props.t
    var now = props.now
    var open = props.open
    var onToggleTurn = props.onToggleTurn
    var expandedSteps = props.expandedSteps || {}
    var onToggleStep = props.onToggleStep
    var flashKey = props.flashKey
    var state = turnState(turn)
    var isRunning = state === 'running'
    var hasErr = state === 'error' || turnHasError(turn)
    var steps = arrOf(turn.steps).slice().sort(function (a, b) {
      return num(a && a.step) - num(b && b.step) || num(a && a.startedAt) - num(b && b.startedAt)
    })
    var totalSteps = steps.length
    var truncatedSteps = 0
    if (steps.length > MAX_STEPS) { truncatedSteps = steps.length - MAX_STEPS; steps = steps.slice(Math.max(0, steps.length - MAX_STEPS)) }
    // Long turns (40 retained steps) used to open as a 7-screen wall. Default
    // to the latest 8 steps and let the reader grow the window backwards.
    var visibleSteps = props.visibleSteps || DEFAULT_VISIBLE_STEPS
    if (props.minVisibleSteps && props.minVisibleSteps > visibleSteps) visibleSteps = props.minVisibleSteps
    var hiddenStepCount = 0
    var firstShownNo = steps.length ? steps[0].step : null
    if (steps.length > visibleSteps) {
      hiddenStepCount = steps.length - visibleSteps
      steps = steps.slice(hiddenStepCount)
      firstShownNo = steps[0].step
    }
    var lastShownNo = steps.length ? steps[steps.length - 1].step : null
    var dur = turnDuration(turn, now)
    var usage = turnUsage(turn)
    var tools = turnToolCount(turn)
    var title = turn.turn != null ? tr(t, 'process.turnN', { n: turn.turn }) : tr(t, 'process.turnN', { n: '—' })
    var stateLabel = isRunning ? tr(t, 'process.turnRunning') : hasErr ? tr(t, 'process.turnError') : state === 'done' ? tr(t, 'process.turnDone') : tr(t, 'process.turnOpen')
    var userText = turn.userPreview || turn.userText || turn.preview || ''
    var body = null
    if (open) {
      body = h('div', { className: 'dshpano-turn-body' },
        hiddenStepCount > 0 ? h('div', { className: 'dshpano-turn-more', style: { margin: '0 0 8px' } },
          h('button', {
            type: 'button', className: 'dshpano-btn dshpano-step-earlier', onClick: function () { props.onShowEarlier && props.onShowEarlier(turn.turn, EARLIER_STEP_PAGE) },
            'aria-label': tr(t, 'process.showEarlierAria', { from: firstShownNo, to: lastShownNo }),
          }, tr(t, 'process.showEarlier', { n: Math.min(EARLIER_STEP_PAGE, hiddenStepCount), from: firstShownNo, to: lastShownNo }))) : null,
        steps.length === 0
          ? h('div', { className: 'dshpano-proc-empty', style: { padding: '16px 12px' } },
            h('p', { className: 'dshpano-proc-empty-body' }, tr(t, 'process.empty.title')))
          : steps.map(function (step) {
            var key = 's' + String(step.step)
            var expKey = String(turn.turn) + ':' + String(step.step)
            return h(StepGroup, {
              key: key, step: step, turn: turn, t: t, now: now,
              expanded: expandedSteps[expKey] || {},
              onToggleStep: function (sub) { onToggleStep(turn.turn, step.step, sub) },
              flashKey: flashKey,
            })
          }),
        visibleSteps > DEFAULT_VISIBLE_STEPS && steps.length > DEFAULT_VISIBLE_STEPS
          ? h('div', { className: 'dshpano-turn-more', style: { marginTop: '2px' } },
            h('button', { type: 'button', className: 'dshpano-linkbtn', onClick: function () { props.onCollapseEarlier && props.onCollapseEarlier() } },
              tr(t, 'process.collapseEarlier', { n: Math.min(DEFAULT_VISIBLE_STEPS, steps.length) }))) : null,
        truncatedSteps > 0 ? h('div', { className: 'dshpano-turn-more' }, tr(t, 'process.moreSteps', { n: MAX_STEPS, total: totalSteps })) : null,
        isRunning
          ? h('div', { className: 'dshpano-turn-end' }, tr(t, 'process.ongoing'))
          : h('div', { className: 'dshpano-turn-end' }, tr(t, 'process.turnEnd', { time: fmtMs(dur, t), tokens: compactNumber(usage.total) })))
    }
    return h('div', { className: 'dshpano-turn', 'data-open': open ? 'true' : 'false', 'data-turn': turn.turn },
      h('button', { type: 'button', className: 'dshpano-turn-head', onClick: onToggleTurn, 'aria-expanded': open ? 'true' : 'false' },
        h('span', { className: 'dshpano-turn-chev', 'aria-hidden': 'true' }, h(Glyph, { name: 'chevronRight', size: 13 })),
        h('span', { className: 'dshpano-turn-head-main' },
          h('span', { className: 'dshpano-turn-head-row' },
            h('span', { className: 'dshpano-turn-title' }, title),
            h('span', { className: 'dshpano-turn-state' },
              h('span', { className: 'dshpano-status-dot is-sm', 'data-status': isRunning ? 'running' : 'idle', 'aria-hidden': 'true' }),
              stateLabel),
            h('span', { className: 'dshpano-turn-stats' },
              h('span', { className: 'dshpano-turn-dur' }, fmtMs(dur, t)),
              h('span', null, tr(t, 'process.turnMeta', { steps: totalSteps, tools: tools, tokens: compactNumber(usage.total) })))),
          h('span', { className: 'dshpano-turn-user' }, userText ? ('“' + userText + '”') : tr(t, 'process.turnFallbackUser'))),
        h('span', { className: 'dshpano-turn-chev', 'aria-hidden': 'true' })),
      body)
  }

  // ── Process view inspector cards ────────────────────────────────────────

  function InspectorTokenCard(props) {
    var session = props.session
    var t = props.t
    var tk = tokensOf(session)
    return h('section', { className: 'dshpano-card', 'aria-label': tr(t, 'tokens.sessionTotal') },
      h('div', { className: 'dshpano-card-head', style: { marginBottom: '8px' } },
        h('div', { className: 'dshpano-card-head-main' },
          h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'tokens', size: 15 })),
          h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'tokens.sessionTotal'))),
        h('span', { className: 'dshpano-card-sub' }, tr(t, 'tokens.title'))),
      h(TokenDonut, { tokens: tk, t: t, caption: tr(t, 'tokens.totalLabel') }))
  }

  function InspectorContextCard(props) {
    var session = props.session
    var t = props.t
    var ctx = contextOf(session)
    var model = modelInfoOf(session)
    if (!ctx && !model.id) return null
    return h('section', { className: 'dshpano-card', 'aria-label': tr(t, 'context.title') },
      ctx ? h(React.Fragment, null,
        h('div', { className: 'dshpano-card-head', style: { marginBottom: '8px' } },
          h('div', { className: 'dshpano-card-head-main' },
            h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'layers', size: 15 })),
            h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'context.title'))),
          ctx.pct >= 85 ? h('span', { className: 'dshpano-chip dshpano-chip-err' }, tr(t, 'context.tight')) : null),
        h('div', { style: { display: 'flex', alignItems: 'baseline', gap: '8px', marginBottom: '5px' } },
          h('span', { className: 'dshpano-statvalue', style: { fontSize: '20px' } }, ctx.pct + '%'),
          h('span', { className: 'dshpano-card-sub' }, compactNumber(ctx.pressure) + ' / ' + compactNumber(ctx.window))),
        h('span', { className: 'dshpano-ctx-track-lg', style: { height: '8px', display: 'block' }, title: tr(t, 'context.aria', { pressure: fullNumber(ctx.pressure), window: fullNumber(ctx.window), pct: ctx.pct }), role: 'img', 'aria-label': tr(t, 'context.aria', { pressure: fullNumber(ctx.pressure), window: fullNumber(ctx.window), pct: ctx.pct }) },
          h('span', { className: 'dshpano-ctx-fill ' + ctxTone(ctx.pct), style: { width: ctx.pct + '%' } }))) : null,
      ctx && model.id ? h('hr', { className: 'dshpano-divider' }) : null,
      model.id ? h('div', null,
        h('div', { className: 'dshpano-ins-section-title' }, tr(t, 'process.modelLabel')),
        h('div', { className: 'dshpano-ins-model' }, model.display || model.id),
        model.reasoningEffort ? h('div', { className: 'dshpano-card-sub', style: { marginTop: '2px' } }, tr(t, 'process.reasoningEffort', { level: model.reasoningEffort })) : null) : null)
  }

  function InspectorSubagentsCard(props) {
    var kids = props.kids
    if (!kids || !kids.length) return null
    var t = props.t
    var now = props.now
    var onSelect = props.onSelect
    return h('section', { className: 'dshpano-card', 'aria-label': tr(t, 'process.subagents') },
      h('div', { className: 'dshpano-card-head', style: { marginBottom: '6px' } },
        h('div', { className: 'dshpano-card-head-main' },
          h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'branch', size: 15 })),
          h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'process.subagents'))),
        h('span', { className: 'dshpano-card-sub' }, String(kids.length))),
      h('div', { className: 'dshpano-fleet-tree', style: { marginLeft: '4px' } }, kids.map(function (kid) {
        var kp = processOf(kid)
        var ks = summaryOf(kid, now)
        var kel = elapsedOf(kid, now, kp)
        return h('button', { key: kid.id, type: 'button', className: 'dshpano-fleet-child', onClick: function () { onSelect(kid.id) } },
          h('span', { className: 'dshpano-status-dot is-sm', 'data-status': kid.status || 'idle', 'aria-hidden': 'true' }),
          h('span', { className: 'dshpano-fleet-title' }, sessionTitle(kid, t)),
          h('span', { className: 'dshpano-fleet-meta' }, kel > 0 ? fmtDuration(kel, t) : tr(t, 'session.steps', { n: ks.steps || 0 })))
      })))
  }

  // ── v3.2.0 Phase 3: todo / goal / boundary inspectors ────────────────────

  function InspectorTodoCard(props) {
    var todos = props.session && props.session.todos
    if (!Array.isArray(todos) || !todos.length) return null
    var t = props.t
    var done = 0
    for (var i = 0; i < todos.length; i++) if (todos[i].status === 'completed') done++
    return h('section', { className: 'dshpano-card', 'aria-label': tr(t, 'todo.title') },
      h('div', { className: 'dshpano-card-head', style: { marginBottom: '8px' } },
        h('div', { className: 'dshpano-card-head-main' },
          h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'flag', size: 15 })),
          h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'todo.title'))),
        h('span', { className: 'dshpano-card-sub' }, tr(t, 'todo.progress', { done: done, total: todos.length }))),
      h('ul', { className: 'dshpano-todo-list' }, todos.slice(0, 12).map(function (it, idx) {
        var mark = it.status === 'completed' ? '✓' : it.status === 'in_progress' ? '◐' : '○'
        return h('li', { key: 'td' + idx, className: 'dshpano-todo-row', 'data-status': it.status || 'pending' },
          h('span', { className: 'dshpano-todo-mark', 'aria-hidden': 'true' }, mark),
          h('span', { className: 'dshpano-todo-text' }, it.content || ''))
      })))
  }

  function InspectorGoalCard(props) {
    var goal = props.session && props.session.goal
    if (!goal || typeof goal !== 'object') return null
    var t = props.t
    return h('section', { className: 'dshpano-card', 'aria-label': tr(t, 'goal.title') },
      h('div', { className: 'dshpano-card-head', style: { marginBottom: '6px' } },
        h('div', { className: 'dshpano-card-head-main' },
          h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'flag', size: 15 })),
          h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'goal.title'))),
        h('span', { className: 'dshpano-card-sub' }, tr(t, 'goal.phase.' + (goal.phase || 'active')))),
      h('div', { className: 'dshpano-goal-obj' }, goal.objective || '—'),
      h('div', { className: 'dshpano-card-sub', style: { marginTop: '4px' } }, tr(t, 'goal.rounds', { n: goal.roundsStarted || 0, max: goal.maxGoalRounds || 0 })),
      goal.blockedReason ? h('div', { className: 'dshpano-card-sub', style: { marginTop: '4px' } },
        tr(t, 'goal.blocked') + ': ' + (goal.blockedReason.message || goal.blockedReason.code || '')) : null)
  }

  function InspectorBoundariesCard(props) {
    var b = props.session && props.session.boundaries
    if (!b || typeof b !== 'object') return null
    var t = props.t
    var cut = b.truncated ? tr(t, 'boundaries.cut', { n: num(b.windowFromSeq) }) : ''
    var worktrees = arrOf(b.worktrees)
    return h('section', { className: 'dshpano-card', 'aria-label': tr(t, 'boundaries.title') },
      h('div', { className: 'dshpano-card-head', style: { marginBottom: '8px' } },
        h('div', { className: 'dshpano-card-head-main' },
          h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'layers', size: 15 })),
          h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'boundaries.title')))),
      h('div', { className: 'dshpano-boundary-grid' },
        h('div', { className: 'dshpano-boundary-cell' },
          h('div', { className: 'dshpano-boundary-v' }, String(num(b.compactions))),
          h('div', { className: 'dshpano-boundary-k' }, tr(t, 'boundaries.compactions'))),
        h('div', { className: 'dshpano-boundary-cell' },
          h('div', { className: 'dshpano-boundary-v' }, String(num(b.failedSteps))),
          h('div', { className: 'dshpano-boundary-k' }, tr(t, 'boundaries.failedSteps'))),
        h('div', { className: 'dshpano-boundary-cell', style: { gridColumn: '1 / -1' } },
          h('div', { className: 'dshpano-boundary-k' }, tr(t, 'boundaries.events')),
          h('div', { className: 'dshpano-boundary-v', style: { fontSize: '15px' } }, tr(t, 'boundaries.eventsValue', { n: num(b.eventsRead), cut: cut + '' })))),
      h('div', { className: 'dshpano-card-sub', style: { marginTop: '6px' } }, tr(t, 'boundaries.worktrees') + ': ' + (worktrees.length ? worktrees.map(function (w) { return w.branch || w.path }).join(', ') : tr(t, 'boundaries.worktreesNone'))))
  }

  function InspectorDeliverablesCard(props) {
    var d = props.session && props.session.deliverables
    if (!d || typeof d !== 'object') return null
    var t = props.t
    var files = arrOf(d.files)
    var changes = arrOf(d.changes)
    if (!files.length && !changes.length) return null
    var fileEls = files.slice(0, 8).map(function (f, i) {
      return h('li', { key: 'df' + i, className: 'dshpano-sysrow' },
        h('span', { className: 'dshpano-sysrow-main', title: f.path }, f.path ? f.path.split(/[\\/]/).pop() : ''),
        f.description ? h('span', { className: 'dshpano-card-sub' }, f.description) : null)
    })
    var changeEls = changes.slice(0, 6).map(function (c, i) {
      return h('li', { key: 'dc' + i, className: 'dshpano-sysrow' },
        h('span', { className: 'dshpano-sysrow-main' }, tr(t, 'deliverables.changeValue', { turn: c.turn, n: c.total, a: c.added, d: c.deleted })),
        arrOf(c.files).length ? h('span', { className: 'dshpano-card-sub' }, c.files.slice(0, 4).map(function (f) { return f.path ? f.path.split(/[\\/]/).pop() : '' }).join(', ')) : null)
    })
    return h('section', { className: 'dshpano-card', 'aria-label': tr(t, 'deliverables.title') },
      h('div', { className: 'dshpano-card-head', style: { marginBottom: '8px' } },
        h('div', { className: 'dshpano-card-head-main' },
          h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'layers', size: 15 })),
          h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'deliverables.title')),
          h('span', { className: 'dshpano-card-sub' }, tr(t, 'deliverables.filesCount', { n: num(d.totalFiles) })))),
      files.length ? h('div', null,
        h('div', { className: 'dshpano-ins-section-title' }, tr(t, 'deliverables.presented')),
        h('ul', { className: 'dshpano-syslist' }, fileEls)) : null,
      changes.length ? h('div', null,
        h('div', { className: 'dshpano-ins-section-title' }, tr(t, 'deliverables.changes')),
        h('ul', { className: 'dshpano-syslist' }, changeEls)) : null)
  }

  function InspectorGovernanceCard(props) {
    var g = props.session && props.session.governance
    if (!g || typeof g !== 'object') return null
    var t = props.t
    var plan = isObj(g.plan) ? g.plan : null
    var perm = isObj(g.permissions) ? g.permissions : null
    var team = isObj(g.team) ? g.team : null
    var wfs = isObj(g.workflows) ? g.workflows : null
    var atts = isObj(g.attachments) ? g.attachments : null
    var rows = []
    if (plan && plan.available) {
      rows.push(h('div', { key: 'plan', className: 'dshpano-sysrow' },
        h('span', { className: 'dshpano-sysrow-main' }, tr(t, 'l2.governance.plan')),
        h('span', { className: 'dshpano-card-sub' }, tr(t, plan.active ? 'l2.governance.on' : 'l2.governance.off'))))
    }
    if (perm && perm.available) {
      rows.push(h('div', { key: 'perm', className: 'dshpano-sysrow' },
        h('span', { className: 'dshpano-sysrow-main' }, tr(t, 'l2.governance.permission')),
        h('span', { className: 'dshpano-card-sub' }, (perm.preset || 'custom') + (perm.sandbox ? ' · ' + tr(t, 'l2.governance.sandbox') + ' ' + perm.sandbox : '') + (perm.approval ? ' · ' + tr(t, 'l2.governance.approval') + ' ' + perm.approval : ''))))
    }
    if (team && team.available) {
      var tasks = arrOf(team.tasks)
      rows.push(h('div', { key: 'team', className: 'dshpano-sysrow' },
        h('span', { className: 'dshpano-sysrow-main' }, tr(t, 'l2.governance.team')),
        h('span', { className: 'dshpano-card-sub' }, tr(t, 'l2.governance.tasks', { pending: num(team.pending), prog: num(team.inProgress), done: num(team.completed) }))))
      for (var ti = 0; ti < tasks.length && ti < 4; ti++) {
        var task = tasks[ti] || {}
        rows.push(h('div', { key: 'task' + ti, className: 'dshpano-sysrow' },
          h('span', { className: 'dshpano-sysrow-main' }, task.subject || task.id || ''),
          h('span', { className: 'dshpano-card-sub' }, (task.status || '') + (task.owner ? ' · ' + task.owner : '') + (arrOf(task.blockedBy).length ? ' · ' + tr(t, 'l2.governance.taskBlocked') : ''))))
      }
    }
    if (wfs && wfs.available && num(wfs.total) > 0) {
      rows.push(h('div', { key: 'wf', className: 'dshpano-sysrow' },
        h('span', { className: 'dshpano-sysrow-main' }, tr(t, 'l2.governance.workflows')),
        h('span', { className: 'dshpano-card-sub' }, tr(t, 'system.governance.workflow', { n: num(wfs.total), active: num(wfs.active) }))))
    }
    if (atts && atts.available && num(atts.total) > 0) {
      rows.push(h('div', { key: 'att', className: 'dshpano-sysrow' },
        h('span', { className: 'dshpano-sysrow-main' }, tr(t, 'l2.governance.attachments')),
        h('span', { className: 'dshpano-card-sub' }, tr(t, 'system.governance.attach', { n: num(atts.total) }))))
    }
    if (!rows.length) return null
    return h('section', { className: 'dshpano-card', 'aria-label': tr(t, 'l2.governance.title') },
      h('div', { className: 'dshpano-card-head', style: { marginBottom: '8px' } },
        h('div', { className: 'dshpano-card-head-main' },
          h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'shield', size: 15 })),
          h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'l2.governance.title')))),
      h('div', { className: 'dshpano-syslist' }, rows))
  }

  function InspectorStatsCard(props) {
    var sm = props.summary
    var t = props.t
    var cells = [
      { k: 'turns', label: tr(t, 'process.stats.turns'), v: String(sm.turns || 0) },
      { k: 'steps', label: tr(t, 'process.stats.steps'), v: String(sm.steps || 0) },
      { k: 'tools', label: tr(t, 'process.stats.tools'), v: String(sm.toolCalls || 0) },
    ]
    if (sm.toolErrors > 0) cells.push({ k: 'failed', label: tr(t, 'process.stats.failed'), v: String(sm.toolErrors) })
    if (sm.modelMs > 0) cells.push({ k: 'model', label: tr(t, 'process.stats.model'), v: fmtMs(sm.modelMs, t) })
    if (sm.toolMs > 0) cells.push({ k: 'tool', label: tr(t, 'process.stats.tool'), v: fmtMs(sm.toolMs, t) })
    if (sm.waitingMs > 0) cells.push({ k: 'wait', label: tr(t, 'timeMix.waiting'), v: fmtMs(sm.waitingMs, t) })
    return h('section', { className: 'dshpano-card', 'aria-label': tr(t, 'process.stats.title') },
      h('div', { className: 'dshpano-card-head', style: { marginBottom: '8px' } },
        h('div', { className: 'dshpano-card-head-main' },
          h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'activity', size: 15 })),
          h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'process.stats.title')))),
      h('div', { className: 'dshpano-statgrid' }, cells.map(function (c) {
        return h('div', { key: c.k, className: 'dshpano-statcell' },
          h('div', { className: 'dshpano-statvalue' }, c.v),
          h('div', { className: 'dshpano-statlabel' }, c.label))
      })))
  }

  // ── Process view root ───────────────────────────────────────────────────

  function ProcessView(props) {
    var data = props.data
    var derived = props.derived
    var t = props.t
    var now = props.now
    var selectedId = props.selectedId
    var onSelect = props.onSelect
    var onOpen = props.onOpen
    var onBack = props.onBack
    var focus = props.focus
    var byId = props.sessionById

    var expandedState = React.useState({})
    var expanded = expandedState[0]
    var setExpanded = expandedState[1]
    var stepsState = React.useState({})
    var expandedSteps = stepsState[0]
    var setExpandedSteps = stepsState[1]
    var visibleState = React.useState({})
    var visibleCounts = visibleState[0]
    var setVisibleCounts = visibleState[1]
    var flashState = React.useState(null)
    var flashKey = flashState[0]
    var setFlashKey = flashState[1]
    var centerRef = React.useRef(null)
    var focusSeenRef = React.useRef(null)

    // Reset turn/step expansion when switching sessions.
    React.useEffect(function () {
      setExpanded({})
      setExpandedSteps({})
      setVisibleCounts({})
      focusSeenRef.current = null
    }, [selectedId])

    // Focus: scroll to the requested step, briefly flash it. The step window
    // (and turn expansion) are derived from flashKey, so the effect also
    // re-runs once flashKey is set and the target node actually exists.
    React.useEffect(function () {
      if (!focus || !centerRef.current) return undefined
      var token = String(focus.turn) + ':' + String(focus.step)
      // Start the highlight once per requested anchor. Without this guard the
      // effect re-armed itself whenever the 1.6s timer cleared flashKey.
      if (focusSeenRef.current !== token) {
        focusSeenRef.current = token
        if (flashKey === null) { setFlashKey(token); return undefined }
      }
      if (flashKey === null) return undefined
      var root = centerRef.current
      var target = null
      try {
        target = root.querySelector('[data-step="' + String(focus.step) + '"]')
      } catch (err) {}
      if (target && typeof target.scrollIntoView === 'function') {
        try {
          var reduce = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
          target.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
        } catch (err) {}
      }
      var id = setTimeout(function () { setFlashKey(null) }, 1600)
      return function () { clearTimeout(id) }
    }, [focus, selectedId, flashKey])

    var session = selectedId ? byId.get(selectedId) : null

    if (!session) {
      var noSessions = !arrOf(data && data.sessions).length
      return h('div', { className: 'dshpano-process', style: { gridTemplateColumns: 'minmax(0,1fr)' } },
        h('div', { className: 'dshpano-state' },
          h('span', { className: 'dshpano-state-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'branch', size: 20 })),
          h('p', { className: 'dshpano-state-title' }, tr(t, noSessions ? 'process.noSessions.title' : 'process.missing.title')),
          h('p', { className: 'dshpano-state-body' }, tr(t, noSessions ? 'process.noSessions.body' : 'process.missing.body')),
          h('div', { className: 'dshpano-state-action' }, h('button', { type: 'button', className: 'dshpano-btn', onClick: onBack }, tr(t, 'process.backOverview')))))
    }

    var p = processOf(session)
    var sm = summaryOf(session, now)
    var title = sessionTitle(session, t)
    var status = session.status || 'idle'
    var model = modelInfoOf(session)
    var allTurns = p ? p.turns : []
    var flashTurn = flashKey ? flashKey.split(':')[0] : null
    var flashStep = flashKey ? flashKey.split(':')[1] : null
    var shownStart = Math.max(0, allTurns.length - MAX_TURNS)
    if (flashTurn !== null) {
      // A ribbon click can anchor a step in an older turn: never hide it.
      for (var fti = 0; fti < allTurns.length; fti++) {
        if (String(allTurns[fti] && allTurns[fti].turn) === flashTurn) { if (fti < shownStart) shownStart = fti; break }
      }
    }
    var shownTurns = allTurns.slice(shownStart)
    var hiddenTurns = shownStart
    var kids = childrenOf(session.id, derived.sessions)
    var ownedJobs = derived.jobs.filter(function (j) { return j.owner === session.id && (j.status === 'running' || j.status === 'stopping') })
    var pending = pendingInfo(session)
    var lastTurn = shownTurns.length ? shownTurns[shownTurns.length - 1] : null
    var lastKey = lastTurn ? String(lastTurn.turn) : ''

    function isOpen(turn) {
      var k = String(turn.turn)
      if (expanded[k] !== undefined) return !!expanded[k]
      if (flashTurn !== null && k === flashTurn) return true
      return k === lastKey
    }

    // How many trailing steps the focused turn must expose to include the
    // anchored step (0 when this turn is not the focus target).
    function focusVisibleFor(key) {
      if (flashTurn === null || String(key) !== String(flashTurn)) return 0
      for (var i = 0; i < shownTurns.length; i++) {
        if (String(shownTurns[i].turn) !== String(key)) continue
        var st = arrOf(shownTurns[i].steps).slice().sort(function (a, b) { return num(a && a.step) - num(b && b.step) })
        for (var j = 0; j < st.length; j++) if (String(st[j].step) === String(flashStep)) return st.length - j
      }
      return 0
    }

    var centerEls = []
    var waitText = pending.count > 0
      ? (pending.approvals.length ? tr(t, 'now.awaitApproval', { n: pending.approvals.length }) : tr(t, 'now.awaitQuestion', { n: pending.blockingQ.length }))
      : (status === 'running' ? tr(t, 'now.running') : tr(t, 'status.' + (STATUS_RANK[status] !== undefined ? status : 'idle')))
    var ctxInfo = contextOf(session)
    var l2ctx = ctxInfo ? ctxInfo.pct + '%' : '—'
    var turnUsage = lastTurn && lastTurn.usage ? num(lastTurn.usage.total) : 0
    centerEls.push(h('section', { key: 'l2now', className: 'dshpano-now dshpano-l2now', 'aria-label': tr(t, 'l2.aria') },
      h('div', { className: 'dshpano-now-cell' },
        h('div', { className: 'dshpano-now-cap' }, tr(t, 'now.l2Wait')),
        h('div', { className: 'dshpano-now-val' }, waitText)),
      h('div', { className: 'dshpano-now-cell' },
        h('div', { className: 'dshpano-now-cap' }, tr(t, 'now.l2Turn')),
        h('div', { className: 'dshpano-now-val' }, String(sm.turns || 0), h('span', { className: 'dshpano-now-unit' }, ' / ' + String(sm.steps || 0) + ' ' + tr(t, 'now.stepsUnit')))),
      h('div', { className: 'dshpano-now-cell' },
        h('div', { className: 'dshpano-now-cap' }, tr(t, 'now.l2Context')),
        h('div', { className: 'dshpano-now-val' }, l2ctx)),
      h('div', { className: 'dshpano-now-cell' },
        h('div', { className: 'dshpano-now-cap' }, tr(t, 'now.l2Usage')),
        h('div', { className: 'dshpano-now-val' }, turnUsage > 0 ? compactNumber(turnUsage) : '—', h('span', { className: 'dshpano-now-unit' }, turnUsage > 0 ? ' tokens' : '')))))
    centerEls.push(h('header', { key: 'head', className: 'dshpano-card dshpano-proc-head' },
      h('div', { className: 'dshpano-proc-head-top' },
        h('div', { style: { minWidth: 0, flex: '1 1 auto' } },
          h('h2', { className: 'dshpano-proc-title' }, title)),
        h('div', { className: 'dshpano-proc-head-actions' },
          h('button', { type: 'button', className: 'dshpano-btn', onClick: function () { onOpen(session.id) }, 'aria-label': tr(t, 'session.open', { title: title }) },
            tr(t, 'process.open'), h(Glyph, { name: 'arrowUpRight', size: 14 })))),
      h('div', { className: 'dshpano-proc-head-meta' },
        h('span', { className: 'dshpano-sub-status' }, h('span', { className: 'dshpano-status-dot is-sm', 'data-status': status, 'aria-hidden': 'true' }), tr(t, 'status.' + (STATUS_RANK[status] !== undefined ? status : 'idle'))),
        model.id ? h('span', { className: 'dshpano-model-chip', title: model.id + (model.reasoningEffort ? ' · ' + model.reasoningEffort : '') }, (model.display || model.id).length > 30 ? (model.display || model.id).slice(0, 29) + '…' : (model.display || model.id)) : null,
        session.startedAt || session.createdAt ? h('span', null, fmtClock(session.startedAt || session.createdAt) + ' · ') : null,
        h('span', null, tr(t, 'session.turnMeta', {
          time: fmtDuration(elapsedOf(session, now, p), t),
          steps: sm.steps || 0, tools: sm.toolCalls || 0, tokens: compactNumber(tokensOf(session).total),
        }))),
      session.origin === 'subagent' && session.parentSessionId && byId.has(session.parentSessionId)
        ? h('div', { className: 'dshpano-proc-head-meta', style: { marginTop: '4px' } },
          h('span', { className: 'dshpano-card-sub' }, '↳ '),
          h('button', { type: 'button', className: 'dshpano-linkbtn', onClick: function () { onSelect(session.parentSessionId) } }, sessionTitle(byId.get(session.parentSessionId), t)))
        : null))

    if (!p || !allTurns.length) {
      centerEls.push(h('div', { key: 'empty', className: 'dshpano-proc-empty' },
        h('span', { className: 'dshpano-proc-empty-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'activity', size: 19 })),
        h('p', { className: 'dshpano-proc-empty-title' }, tr(t, 'process.empty.title')),
        h('p', { className: 'dshpano-proc-empty-body' }, tr(t, 'process.empty.body')),
        arrOf(session.progress).length ? h('div', { style: { marginTop: '14px', textAlign: 'left', display: 'inline-block', maxWidth: '460px' } },
          h('div', { className: 'dshpano-progress-block-label' }, tr(t, 'process.empty.legacy')),
          arrOf(session.progress).slice(-6).reverse().map(function (item, idx) {
            var kind = item.kind || 'event'
            var key = 'kind.' + kind
            var label = tr(t, key)
            return h('div', { key: idx, className: 'dshpano-progress-row' },
              h('span', { className: 'dshpano-progress-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: kindGlyph(kind), size: 12 })),
              h('span', null, h('span', { className: 'dshpano-progress-kind' }, (label === key ? tr(t, 'kind.event') : label) + ' · '),
                kind === 'tool-call' || kind === 'tool-error' || kind === 'approval' ? h('span', { className: 'dshpano-mono' }, item.text || '') : (item.text || ''),
                item.detail ? h('span', { className: 'dshpano-progress-kind' }, ' — ' + item.detail) : null))
          })) : null,
        h('div', { className: 'dshpano-state-action' },
          h('button', { type: 'button', className: 'dshpano-btn', onClick: function () { onOpen(session.id) } }, tr(t, 'process.open'), h(Glyph, { name: 'arrowUpRight', size: 14 })))))
    } else {
      var turnEls = []
      if (hiddenTurns > 0) turnEls.push(h('div', { key: 'older', className: 'dshpano-turn-more' }, tr(t, 'process.olderOnly', { n: hiddenTurns })))
      for (var ti = 0; ti < shownTurns.length; ti++) {
        (function (turn) {
          var key = String(turn.turn)
          turnEls.push(h(TurnBlock, {
            key: key, turn: turn, t: t, now: now, open: isOpen(turn),
            onToggleTurn: function () { setExpanded(function (prev) { var next = Object.assign({}, prev); next[key] = !isOpen(turn); return next }) },
            expandedSteps: expandedSteps,
            visibleSteps: visibleCounts[key] || DEFAULT_VISIBLE_STEPS,
            minVisibleSteps: focusVisibleFor(key),
            onShowEarlier: function (turnNo, page) {
              setVisibleCounts(function (prev) {
                var next = Object.assign({}, prev)
                next[key] = (prev[key] || DEFAULT_VISIBLE_STEPS) + page
                return next
              })
            },
            onCollapseEarlier: function () {
              setVisibleCounts(function (prev) {
                var next = Object.assign({}, prev)
                next[key] = DEFAULT_VISIBLE_STEPS
                return next
              })
            },
            onToggleStep: function (turnNo, stepNo, subKey) {
              var full = String(turnNo) + ':' + String(stepNo)
              setExpandedSteps(function (prev) {
                var next = Object.assign({}, prev)
                var cur = Object.assign({}, next[full] || {})
                cur[subKey] = !cur[subKey]
                next[full] = cur
                return next
              })
            },
            flashKey: flashKey,
          }))
        })(shownTurns[ti])
      }
      centerEls.push(h('div', { key: 'turns', className: 'dshpano-proc-turns' }, turnEls))
      if (pending.any) {
        centerEls.push(h('div', { key: 'wait', className: 'dshpano-waitbar' },
          h('span', { className: 'dshpano-pending-glyph', 'aria-hidden': 'true', style: { color: 'var(--pano-warn)' } }, h(Glyph, { name: 'alert', size: 14 })),
          h('span', { className: 'dshpano-waitbar-text' },
            pending.approvals.length ? tr(t, 'pending.approval', { tool: (pending.approvals[0] && pending.approvals[0].toolName) || 'tool' })
              : tr(t, 'pending.question', { title: (pending.blockingQ[0] && pending.blockingQ[0].title) || tr(t, 'pending.questionUntitled') }),
            (pending.blockingQ[0] && pending.blockingQ[0].reason) || (pending.approvals[0] && pending.approvals[0].reason) ? h('span', { className: 'dshpano-waitbar-sub' }, (pending.blockingQ[0] && pending.blockingQ[0].reason) || (pending.approvals[0] && pending.approvals[0].reason)) : null),
          h('button', { type: 'button', className: 'dshpano-btn', onClick: function () { onOpen(session.id) } }, tr(t, 'state.goHandle'), h(Glyph, { name: 'chevronRight', size: 12 }))))
      }
      if (p.truncated) centerEls.push(h('div', { key: 'trunc', className: 'dshpano-turn-more' }, tr(t, 'process.truncated', { n: p.stepCount || sm.steps || 0 })))
    }

    return h('div', { className: 'dshpano-process', ref: undefined },
      h('main', { className: 'dshpano-proc-center', ref: centerRef }, centerEls),
      h('aside', { className: 'dshpano-proc-right' },
        h(InspectorStatsCard, { session: session, summary: sm, t: t }),
        h(InspectorTokenCard, { session: session, t: t }),
        h(InspectorContextCard, { session: session, t: t }),
        h(InspectorTodoCard, { session: session, t: t }),
        h(InspectorGoalCard, { session: session, t: t }),
        h(InspectorSubagentsCard, { kids: kids, t: t, now: now, onSelect: onSelect }),
        ownedJobs.length ? h(JobsCard, { jobs: ownedJobs, t: t, now: now, sessionById: byId, onOpen: onOpen }) : null,
        h(InspectorDeliverablesCard, { session: session, t: t }),
        h(InspectorGovernanceCard, { session: session, t: t }),
        h(InspectorBoundariesCard, { session: session, t: t })))
  }
