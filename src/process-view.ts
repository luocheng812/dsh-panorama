// Client fragment — 会话 tab 根组件 ProcessView（轨道 + 时间线 + 四张检查器）。
// Order and boundaries are declared in src/manifest.json.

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
