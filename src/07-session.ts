
  // ── Stage / pending / session card ──────────────────────────────────────

  function stageView(session: PanoSession, t: PanoT) {
    var stage: PanoStage = session.stage || {}
    var code = stage.code || 'idle'
    var approvals = arrOf<PanoPendingApproval>(session.pending && session.pending.approvals)
    var questions = arrOf<PanoPendingQuestion>(session.pending && session.pending.questions)
    if (code === 'waiting') {
      if (approvals.length > 0) {
        return { glyph: 'shield', label: tr(t, 'stage.waitingApproval', { tool: approvals[0].toolName || 'tool' }), detail: approvals[0].reason || '' }
      }
      return { glyph: 'question', label: tr(t, 'stage.waitingQuestion'), detail: questions.length ? (questions[0].title || '') : '' }
    }
    if (code === 'tool') return { glyph: 'wrench', label: tr(t, 'stage.tool') + (stage.tool ? ' · ' + stage.tool : ''), detail: stage.detail || '' }
    if (code === 'model' || code === 'thinking') return { glyph: 'tokens', label: tr(t, 'stage.' + code), detail: '' }
    if (code === 'background') return { glyph: 'job', label: tr(t, 'stage.background'), detail: '' }
    if (code === 'queued') return { glyph: 'clock', label: tr(t, 'stage.queued'), detail: '' }
    return { glyph: 'clock', label: tr(t, 'stage.idle'), detail: '' }
  }

  /** Find the active step/tool start time for live "已进行" hints. */
  /** v4 compact session card: one scan line, one "what is it doing" line,
   *  one meta line (context · jobs · todos · subagents · model). */
  function SessionCard(props: { session: PanoSession; t: PanoT; now: number; onOpen: (id?: string) => void; onProcess: (id?: string) => void; kids?: PanoSession[]; modelCount?: number }) {
    var session = props.session
    var t = props.t
    var now = props.now
    var onOpen = props.onOpen
    var onProcess = props.onProcess
    var kids = props.kids || []
    var status = session.status || 'idle'
    var title = sessionTitle(session, t)
    var stage = status === 'idle' ? { label: tr(t, 'v4.sessions.idleLine'), detail: '' } : stageView(session, t)
    var summary = summaryOf(session, now)
    var ctx = contextOf(session)
    var model = modelInfoOf(session)
    var jobs = arrOf(session.jobs)
    var todos = arrOf(session.todos)
    var elapsed = elapsedOf(session, now, processOf(session))
    var activeKidCount = 0
    for (var ki = 0; ki < kids.length; ki++) if (kids[ki].status !== 'idle') activeKidCount++
    var modelName = model.display || model.id || ''
    var modelShort = modelName.length > 30 ? modelName.slice(0, 29) + '…' : modelName
    var isIdle = status === 'idle'

    var meta: PanoNode[] = []
    if (ctx) {
      meta.push(h('span', { key: 'ctx', className: 'dshpano-v4-sess-ctx', title: tr(t, 'session.contextTitle', { pressure: fullNumber(ctx.pressure), window: fullNumber(ctx.window) }) },
        h('span', null, tr(t, 'session.context', { pct: ctx.pct })),
        h('span', { className: 'dshpano-v4-ctxbar', 'aria-hidden': 'true' }, h('span', { className: 'dshpano-v4-ctxbar-fill ' + ctxTone(ctx.pct), style: { width: ctx.pct + '%' } }))))
    }
    if (jobs.length > 0) {
      meta.push(h('span', { key: 'job', className: 'dshpano-v4-sess-mi', title: tr(t, 'session.jobsCount', { n: jobs.length }) }, tr(t, 'session.jobsCount', { n: jobs.length })))
    }
    if (todos.length > 0) meta.push(h('span', { key: 'todo', className: 'dshpano-v4-sess-mi' }, tr(t, 'v4.sessions.todosN', { n: todos.length })))
    if (kids.length > 0) meta.push(h('button', { key: 'kids', type: 'button', className: 'dshpano-v4-sess-mi dshpano-v4-minibtn', onClick: function (e: { stopPropagation?: () => void }) { if (e && e.stopPropagation) e.stopPropagation(); onProcess(session.id) } }, tr(t, 'v4.sessions.subagentsN', { n: kids.length }) + (activeKidCount ? ' · ' + activeKidCount : '')))
    if (summary.toolErrors > 0) meta.push(h('span', { key: 'err', className: 'dshpano-v4-sess-mi is-err' }, tr(t, 'session.toolErrors', { n: summary.toolErrors })))

    return h('article', {
      className: 'dshpano-session dshpano-v4-sess',
      'data-status': status, 'data-idle': status === 'idle' ? 'true' : 'false', 'aria-label': title,
      onClick: function () { onProcess(session.id) },
    },
      h('div', { className: 'dshpano-v4-sess-top' },
        h('span', { className: 'dshpano-status-dot', 'data-status': status, 'aria-hidden': 'true' }),
        h('button', {
          type: 'button', className: 'dshpano-title-btn dshpano-v4-sess-titlebtn',
          onClick: function (e: { stopPropagation?: () => void }) { if (e && e.stopPropagation) e.stopPropagation(); onOpen(session.id) },
          'aria-label': tr(t, 'session.open', { title: title }), title: tr(t, 'session.openHint'),
        }, h('span', { className: 'dshpano-session-title' }, title)),
        elapsed > 0 ? h('span', { className: 'dshpano-v4-sess-elapsed' }, fmtDuration(elapsed, t)) : null),
      h('div', { className: 'dshpano-v4-sess-what' },
        h('span', { className: 'dshpano-v4-sess-stage' },
          isIdle ? tr(t, 'v4.sessions.idleLine') : stage.label,
          stage.detail && !isIdle ? h('span', { className: 'dshpano-v4-sess-detail', title: stage.detail }, stage.detail) : null),
        h('button', { type: 'button', className: 'dshpano-linkbtn dshpano-viewproc', onClick: function (e: { stopPropagation?: () => void }) { if (e && e.stopPropagation) e.stopPropagation(); onProcess(session.id) } }, tr(t, 'session.viewProcess'), h(Glyph, { name: 'chevronRight', size: 12 }))),
      h('div', { className: 'dshpano-v4-sess-meta' },
        meta,
        model.id
          ? ((props.modelCount || 0) > 1 && model.id
            ? h('span', { key: 'model', className: 'dshpano-model-chip dshpano-v4-sess-model', title: tr(t, 'session.modelLabel', { model: model.id }) }, modelShort)
            : h('span', { key: 'model', className: 'dshpano-v4-sess-model' }, modelShort))
          : null))
  }
