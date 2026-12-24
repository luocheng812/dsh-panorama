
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

  // ── Process view: turn block ─────────────────────────────────────────────

  function TurnBlock(props: { turn: PanoTurn; t: PanoT; now: number; open?: boolean; onToggleTurn?: () => void; expandedSteps?: Record<string, Record<string, boolean>>; onToggleStep?: (turnNo: unknown, stepNo: unknown, sub: string) => void; flashKey?: string | null; visibleSteps?: number; minVisibleSteps?: number; onShowEarlier?: (turnNo: unknown, page: number) => void; onCollapseEarlier?: () => void }) {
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
    var steps = arrOf<PanoStep>(turn.steps).slice().sort(function (a, b) {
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
              onToggleStep: function (sub: string) { if (onToggleStep) onToggleStep(turn.turn, step.step, sub) },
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

  // ── v3.2.0 Phase 3: todo / goal / boundary inspectors ────────────────────

  function InspectorTodoCard(props: { session: PanoSession; t: PanoT }) {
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

  function InspectorGoalCard(props: { session: PanoSession; t: PanoT }) {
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

  function InspectorBoundariesCard(props: { session: PanoSession; t: PanoT }) {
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

  function InspectorGovernanceCard(props: { session: PanoSession; t: PanoT }) {
    var g = props.session && props.session.governance
    if (!g || typeof g !== 'object') return null
    var t = props.t
    var plan = isObj(g.plan) ? g.plan : null
    var perm = isObj(g.permissions) ? g.permissions : null
    var team = isObj(g.team) ? g.team : null
    var wfs = isObj(g.workflows) ? g.workflows : null
    var atts = isObj(g.attachments) ? g.attachments : null
    var rows: PanoNode[] = []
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

  // ── Process view root ───────────────────────────────────────────────────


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

  function ProcessView(props: ProcessViewProps) {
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

    var expandedState = React.useState<Record<string, boolean>>({})
    var expanded = expandedState[0]
    var setExpanded = expandedState[1]
    var stepsState = React.useState<Record<string, Record<string, boolean>>>({})
    var expandedSteps = stepsState[0]
    var setExpandedSteps = stepsState[1]
    var visibleState = React.useState<Record<string, number>>({})
    var visibleCounts = visibleState[0]
    var setVisibleCounts = visibleState[1]
    var flashState = React.useState<string | null>(null)
    var flashKey = flashState[0]
    var setFlashKey = flashState[1]
    var centerRef = React.useRef<HTMLElement | null>(null)
    var focusSeenRef = React.useRef<string | null>(null)
    // v4.0.0: default turn window is 2 turns; "load earlier" grows it.
    var turnWindowState = React.useState(V4_TURN_PAGE)
    var turnWindow = turnWindowState[0]
    var setTurnWindow = turnWindowState[1]

    // Reset turn/step expansion when switching sessions.
    React.useEffect(function () {
      setExpanded({})
      setExpandedSteps({})
      setVisibleCounts({})
      setTurnWindow(V4_TURN_PAGE)
      focusSeenRef.current = null
    }, [selectedId])

    // Focus: scroll to the requested step, briefly flash it. The step window
    // (and turn expansion) are derived from flashKey, so the effect also
    // re-runs once flashKey is set and the target node actually exists.
    React.useEffect(function () {
      if (!focus || !centerRef.current) return undefined
      var token = String(focus.turn) + ':' + String(focus.step)
      if (focusSeenRef.current !== token) {
        focusSeenRef.current = token
        if (flashKey === null) { setFlashKey(token); return undefined }
      }
      if (flashKey === null) return undefined
      var root = centerRef.current
      var target: HTMLElement | null = null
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
    var railSessions = arrOf(derived && derived.sessions)

    if (!session) {
      var noSessions = !arrOf(data && data.sessions).length
      return h('div', { className: 'dshpano-process dshpano-v4-process dshpano-v4-nosel' },
        h('div', { className: 'dshpano-state' },
          h('span', { className: 'dshpano-state-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'branch', size: 20 })),
          h('p', { className: 'dshpano-state-title' }, tr(t, noSessions ? 'process.noSessions.title' : 'process.missing.title')),
          h('p', { className: 'dshpano-state-body' }, tr(t, noSessions ? 'process.noSessions.body' : 'process.missing.body')),
          h('div', { className: 'dshpano-state-action' }, h('button', { type: 'button', className: 'dshpano-btn', onClick: onBack }, tr(t, 'process.backOverview')))))
    }

    var sess = session
    var p = processOf(sess)
    var sm = summaryOf(sess, now)
    var title = sessionTitle(sess, t)
    var status = sess.status || 'idle'
    var model = modelInfoOf(sess)
    var ctxInfo = contextOf(sess)
    var allTurns = p ? p.turns : []
    var flashTurn = flashKey ? flashKey.split(':')[0] : null
    var flashStep = flashKey ? flashKey.split(':')[1] : null
    var shownStart = Math.max(0, allTurns.length - turnWindow)
    if (flashTurn !== null) {
      // A ribbon click can anchor a step in an older turn: never hide it.
      for (var fti = 0; fti < allTurns.length; fti++) {
        if (String(allTurns[fti] && allTurns[fti].turn) === flashTurn) { if (fti < shownStart) shownStart = fti; break }
      }
    }
    var shownTurns = allTurns.slice(shownStart)
    var hiddenTurns = shownStart
    var pending = pendingInfo(session)
    var lastTurn = shownTurns.length ? shownTurns[shownTurns.length - 1] : null
    var lastKey = lastTurn ? String(lastTurn.turn) : ''
    var turnUsageTotal = lastTurn && lastTurn.usage ? num(lastTurn.usage.total) : 0

    function isOpen(turn: PanoTurn) {
      var k = String(turn.turn)
      if (expanded[k] !== undefined) return !!expanded[k]
      if (flashTurn !== null && k === flashTurn) return true
      return k === lastKey
    }

    // How many trailing steps the focused turn must expose to include the
    // anchored step (0 when this turn is not the focus target).
    function focusVisibleFor(key: string | number) {
      if (flashTurn === null || String(key) !== String(flashTurn)) return 0
      for (var i = 0; i < shownTurns.length; i++) {
        if (String(shownTurns[i].turn) !== String(key)) continue
        var st = arrOf(shownTurns[i].steps).slice().sort(function (a, b) { return num(a && a.step) - num(b && b.step) })
        for (var j = 0; j < st.length; j++) if (String(st[j].step) === String(flashStep)) return st.length - j
      }
      return 0
    }

    var centerEls = []
    centerEls.push(h('header', { key: 'head', className: 'dshpano-v4-shead' },
      h('div', { className: 'dshpano-v4-shead-top' },
        h('div', { style: { minWidth: 0, flex: '1 1 auto' } },
          h('h2', { className: 'dshpano-proc-title' }, title)),
        h('div', { className: 'dshpano-v4-shead-actions' },
          h('button', { type: 'button', className: 'dshpano-v4-softbtn', onClick: function () { onOpen(sess.id) }, 'aria-label': tr(t, 'session.open', { title: title }) },
            tr(t, 'process.open'), h(Glyph, { name: 'arrowUpRight', size: 13 })))),
      h('div', { className: 'dshpano-v4-smeta' },
        h('span', { className: 'dshpano-sub-status' }, h('span', { className: 'dshpano-status-dot is-sm', 'data-status': status, 'aria-hidden': 'true' }), tr(t, 'status.' + (STATUS_RANK[status] !== undefined ? status : 'idle'))),
        model.id ? h('span', { className: 'dshpano-model-chip', title: model.id + (model.reasoningEffort ? ' · ' + model.reasoningEffort : '') }, (model.display || model.id).length > 30 ? (model.display || model.id).slice(0, 29) + '…' : (model.display || model.id)) : null,
        h('span', null, tr(t, 'v4.sessions.turnsCount', { n: sm.turns || allTurns.length || 0 })),
        h('span', null, tr(t, 'v4.sessions.stepsTotal', { n: sm.steps || 0 })),
        ctxInfo ? h('span', null, tr(t, 'session.context', { pct: ctxInfo.pct })) : null,
        turnUsageTotal > 0 ? h('span', null, String(compactNumber(turnUsageTotal)) + ' tokens') : null),
      sess.origin === 'subagent' && sess.parentSessionId && byId.has(sess.parentSessionId)
        ? h('div', { className: 'dshpano-v4-smeta', style: { marginTop: '2px' } },
          h('span', { className: 'dshpano-card-sub' }, '↳ '),
          h('button', { type: 'button', className: 'dshpano-linkbtn', onClick: function () { onSelect(sess.parentSessionId as string) } }, sessionTitle(byId.get(sess.parentSessionId as string), t)))
        : null))

    if (!p || !allTurns.length) {
      centerEls.push(h('div', { key: 'empty', className: 'dshpano-proc-empty' },
        h('span', { className: 'dshpano-proc-empty-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'activity', size: 19 })),
        h('p', { className: 'dshpano-proc-empty-title' }, tr(t, 'process.empty.title')),
        h('p', { className: 'dshpano-proc-empty-body' }, tr(t, 'process.empty.body')),
        arrOf(sess.progress).length ? h('div', { style: { marginTop: '14px', textAlign: 'left', display: 'inline-block', maxWidth: '460px' } },
          h('div', { className: 'dshpano-progress-block-label' }, tr(t, 'process.empty.legacy')),
          arrOf(sess.progress).slice(-6).reverse().map(function (item, idx) {
            var kind = strOf(item.kind) || 'event'
            var key = 'kind.' + kind
            var label = tr(t, key)
            return h('div', { key: idx, className: 'dshpano-progress-row' },
              h('span', { className: 'dshpano-progress-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: kindGlyph(kind), size: 12 })),
              h('span', null, h('span', { className: 'dshpano-progress-kind' }, (label === key ? tr(t, 'kind.event') : label) + ' · '),
                kind === 'tool-call' || kind === 'tool-error' || kind === 'approval' ? h('span', { className: 'dshpano-mono' }, item.text || '') : (item.text || ''),
                item.detail ? h('span', { className: 'dshpano-progress-kind' }, ' — ' + item.detail) : null))
          })) : null,
        h('div', { className: 'dshpano-state-action' },
          h('button', { type: 'button', className: 'dshpano-btn', onClick: function () { onOpen(sess.id) } }, tr(t, 'process.open'), h(Glyph, { name: 'arrowUpRight', size: 14 })))))
    } else {
      var turnEls = []
      if (hiddenTurns > 0) {
        turnEls.push(h('div', { key: 'older', className: 'dshpano-v4-earlier' },
          h('button', {
            type: 'button', className: 'dshpano-v4-softbtn', 'aria-label': tr(t, 'v4.sessions.earlierAria', { n: hiddenTurns }),
            onClick: function () { setTurnWindow(function (n: number) { return n + V4_TURN_PAGE }) },
          }, tr(t, 'v4.sessions.earlier', { n: hiddenTurns }))))
      }
      for (var ti = 0; ti < shownTurns.length; ti++) {
        (function (turn) {
          var key = String(turn.turn)
          turnEls.push(h(TurnBlock, {
            key: key, turn: turn, t: t, now: now, open: isOpen(turn),
            onToggleTurn: function () { setExpanded(function (prev: Record<string, boolean>) { var next = Object.assign({}, prev); next[key] = !isOpen(turn); return next }) },
            expandedSteps: expandedSteps,
            visibleSteps: visibleCounts[key] || DEFAULT_VISIBLE_STEPS,
            minVisibleSteps: focusVisibleFor(key),
            onShowEarlier: function (turnNo: unknown, page: number) {
              setVisibleCounts(function (prev: Record<string, number>) {
                var next = Object.assign({}, prev)
                next[key] = (prev[key] || DEFAULT_VISIBLE_STEPS) + page
                return next
              })
            },
            onCollapseEarlier: function () {
              setVisibleCounts(function (prev: Record<string, number>) {
                var next = Object.assign({}, prev)
                next[key] = DEFAULT_VISIBLE_STEPS
                return next
              })
            },
            onToggleStep: function (turnNo: unknown, stepNo: unknown, subKey: string) {
              var full = String(turnNo) + ':' + String(stepNo)
              setExpandedSteps(function (prev: Record<string, Record<string, boolean>>) {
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
      if (pending.hasAny) {
        centerEls.push(h('div', { key: 'wait', className: 'dshpano-waitbar' },
          h('span', { className: 'dshpano-pending-glyph', 'aria-hidden': 'true', style: { color: 'var(--pano-warn)' } }, h(Glyph, { name: 'alert', size: 14 })),
          h('span', { className: 'dshpano-waitbar-text' },
            pending.approvals.length ? tr(t, 'pending.approval', { tool: (pending.approvals[0] && pending.approvals[0].toolName) || 'tool' })
              : tr(t, 'pending.question', { title: (pending.blockingQ[0] && pending.blockingQ[0].title) || tr(t, 'pending.questionUntitled') }),
            (pending.blockingQ[0] && pending.blockingQ[0].reason) || (pending.approvals[0] && pending.approvals[0].reason) ? h('span', { className: 'dshpano-waitbar-sub' }, (pending.blockingQ[0] && pending.blockingQ[0].reason) || (pending.approvals[0] && pending.approvals[0].reason)) : null),
          h('button', { type: 'button', className: 'dshpano-btn', onClick: function () { onOpen(sess.id) } }, tr(t, 'state.goHandle'), h(Glyph, { name: 'chevronRight', size: 12 }))))
      }
      if (p.truncated) centerEls.push(h('div', { key: 'trunc', className: 'dshpano-v4-sfoot' },
        tr(t, 'v4.sessions.stepsTotal', { n: p.stepCount || sm.steps || 0 }) + ' · ' + tr(t, 'v4.sessions.eventsRead', { n: num(session.boundaries && session.boundaries.eventsRead) }) + (session.boundaries && session.boundaries.truncated ? ' · ' + tr(t, 'v4.sessions.windowFrom', { n: num(session.boundaries.windowFromSeq) }) : '')))
    }

    var gov = sess.governance && typeof sess.governance === 'object' ? sess.governance : null
    var govCard = gov ? h(InspectorGovernanceCard, { session: sess, t: t }) : null
    var todoCard = Array.isArray(sess.todos) && sess.todos.length ? h(InspectorTodoCard, { session: sess, t: t }) : null
    var goalCard = sess.goal && typeof sess.goal === 'object' ? h(InspectorGoalCard, { session: sess, t: t }) : null
    var boundsCard = sess.boundaries && typeof sess.boundaries === 'object' ? h(InspectorBoundariesCard, { session: sess, t: t }) : null

    return h('div', { className: 'dshpano-process dshpano-v4-process' },
      h(SessionRail, { sessions: railSessions, t: t, selectedId: sess.id, onSelect: onSelect }),
      h('main', { className: 'dshpano-proc-center dshpano-v4-center', ref: centerRef }, centerEls),
      h('aside', { className: 'dshpano-proc-right dshpano-v4-aside' },
        h(V4InspectorSlot, { card: govCard, t: t, label: tr(t, 'l2.governance.title'), glyph: 'shield', tag: tr(t, 'v4.sessions.readonly') }),
        h(V4InspectorSlot, { card: todoCard, t: t, label: tr(t, 'todo.title'), glyph: 'flag' }),
        h(V4InspectorSlot, { card: goalCard, t: t, label: tr(t, 'goal.title'), glyph: 'flag' }),
        h(V4InspectorSlot, { card: boundsCard, t: t, label: tr(t, 'boundaries.title'), glyph: 'layers' })))
  }
