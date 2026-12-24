// Client fragment — conversation.session.panel.section 的只读窄条摘要 SessionSlimPanel。
// Order and boundaries are declared in src/manifest.json.

  // ── Phase 3 · conversation.session.panel.section slim summary ───────────

  function SessionSlimPanel(props: { t: PanoT; sessionId?: string; onOpenPanorama?: (id?: string) => void; dismissOverlay?: () => void }) {
    var t = props.t
    var sessionId = props.sessionId
    var stateTuple = React.useState<PanoSlimState>(function () { return { loading: true, data: null, error: null } })
    var st = stateTuple[0]
    var setSt = stateTuple[1]
    var mountedRef = React.useRef(true)
    React.useEffect(function () {
      mountedRef.current = true
      var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null
      fetchSnapshot(ctrl ? ctrl.signal : undefined).then(function (json) {
        if (!mountedRef.current) return
        setSt({ loading: false, data: json, error: null })
      }).catch(function (err) {
        if (!mountedRef.current) return
        setSt({ loading: false, data: null, error: err })
      })
      return function () { mountedRef.current = false; try { if (ctrl) ctrl.abort() } catch (err) {} }
    }, [sessionId])
    var s: PanoSession | null = null
    if (st.data) {
      var list = arrOf<PanoSession>(st.data.sessions)
      for (var i = 0; i < list.length; i++) if (list[i].id === sessionId) { s = list[i]; break }
    }
    if (st.loading) return h('p', { className: 'dshpano-card-sub dshpano-slim' }, tr(t, 'slim.loading'))
    if (st.error) return h('p', { className: 'dshpano-card-sub dshpano-slim' }, tr(t, 'slim.error'))
    if (!s) return h('p', { className: 'dshpano-card-sub dshpano-slim' }, tr(t, 'slim.missing'))
    var ctxInfo = contextOf(s)
    var todos = Array.isArray(s.todos) ? s.todos : []
    var done = 0
    for (var ti = 0; ti < todos.length; ti++) if (todos[ti].status === 'completed') done++
    var subs = s.subagents && typeof s.subagents === 'object' ? s.subagents : null
    var goal = s.goal && typeof s.goal === 'object' ? s.goal : null
    var rows: PanoNode[] = []
    rows.push(h('div', { key: 'ctx', className: 'dshpano-slim-row' },
      h('span', { className: 'dshpano-slim-k' }, tr(t, 'slim.context')),
      h('span', { className: 'dshpano-slim-v' }, ctxInfo ? ctxInfo.pct + '%' : tr(t, 'slim.none'))))
    if (todos.length) rows.push(h('div', { key: 'todo', className: 'dshpano-slim-row' },
      h('span', { className: 'dshpano-slim-k' }, tr(t, 'slim.todos')),
      h('span', { className: 'dshpano-slim-v' }, tr(t, 'slim.todoCount', { done: done, total: todos.length }))))
    if (subs && num(subs.total) > 0) rows.push(h('div', { key: 'subs', className: 'dshpano-slim-row' },
      h('span', { className: 'dshpano-slim-k' }, tr(t, 'slim.subagents')),
      h('span', { className: 'dshpano-slim-v' }, tr(t, 'subagents.active', { active: num(subs.active), n: num(subs.total) }))))
    if (goal) rows.push(h('div', { key: 'goal', className: 'dshpano-slim-row' },
      h('span', { className: 'dshpano-slim-k' }, tr(t, 'slim.goal')),
      h('span', { className: 'dshpano-slim-v', title: goal.objective || '' }, tr(t, 'goal.phase.' + (goal.phase || 'active')))))
    return h('div', { className: 'dshpano-slim' },
      h('div', { className: 'dshpano-slim-rows' }, rows),
      h('button', { type: 'button', className: 'dshpano-btn dshpano-slim-open',
        onClick: function () {
          if (runtimeRef && typeof runtimeRef.openPanoramaSession === 'function') runtimeRef.openPanoramaSession(sessionId || '')
          else if (props.onOpenPanorama) props.onOpenPanorama(sessionId)
          if (props.dismissOverlay) props.dismissOverlay()
        } },
        tr(t, 'slim.open')),
      h('p', { className: 'dshpano-card-sub' }, tr(t, 'slim.note')))
  }
