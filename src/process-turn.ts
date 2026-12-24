// Client fragment — 过程页的轮次块（TurnBlock）。
// Order and boundaries are declared in src/manifest.json.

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
