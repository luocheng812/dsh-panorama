
  // ── Stage / pending / session card ──────────────────────────────────────

  function stageView(session, t) {
    var stage = session.stage || {}
    var code = stage.code || 'idle'
    var approvals = (session.pending && session.pending.approvals) || []
    var questions = (session.pending && session.pending.questions) || []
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
  function activeStartedAt(session) {
    var p = processOf(session)
    if (p && p.turns.length) {
      var last = p.turns[p.turns.length - 1]
      var steps = arrOf(last && last.steps)
      for (var i = steps.length - 1; i >= 0; i--) {
        var st = steps[i]
        if (!st) continue
        var tools = arrOf(st.tools)
        for (var j = tools.length - 1; j >= 0; j--) {
          if (tools[j] && toolIsRunning(tools[j]) && tools[j].startedAt != null) return num(tools[j].startedAt)
        }
        if (stepIsRunning(st) && st.startedAt != null) return num(st.startedAt)
      }
    }
    return session.activeSince ? num(session.activeSince) : 0
  }

  function PendingBlock(props) {
    var session = props.session
    var t = props.t
    var now = props.now
    var onOpen = props.onOpen
    var info = pendingInfo(session)
    if (!info.any) return null
    var items = []
    for (var i = 0; i < info.approvals.length; i++) {
      (function (a, idx) {
        items.push(h('button', {
          key: 'a:' + (a.id || idx), type: 'button', className: 'dshpano-pending-item',
          onClick: function () { onOpen(session.id) }, title: tr(t, 'pending.act'),
        },
          h('span', { className: 'dshpano-pending-item-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'shield', size: 13 })),
          h('span', { className: 'dshpano-pending-item-text' }, tr(t, 'pending.approval', { tool: a.toolName || 'tool' }), a.reason ? ' — ' + a.reason : ''),
          h('span', { className: 'dshpano-pending-item-go' }, tr(t, 'state.goHandle'), h(Glyph, { name: 'chevronRight', size: 12 }))))
      })(info.approvals[i], i)
    }
    for (var j = 0; j < info.blockingQ.length; j++) {
      (function (q, idx) {
        items.push(h('button', {
          key: 'q:' + (q.callId || idx), type: 'button', className: 'dshpano-pending-item',
          onClick: function () { onOpen(session.id) }, title: tr(t, 'pending.act'),
        },
          h('span', { className: 'dshpano-pending-item-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'question', size: 13 })),
          h('span', { className: 'dshpano-pending-item-text' }, tr(t, 'pending.question', { title: q.title || tr(t, 'pending.questionUntitled') })),
          h('span', { className: 'dshpano-pending-item-go' }, tr(t, 'state.goHandle'), h(Glyph, { name: 'chevronRight', size: 12 }))))
      })(info.blockingQ[j], j)
    }
    for (var k = 0; k < info.continuedQ.length; k++) {
      (function (q, idx) {
        items.push(h('button', {
          key: 'cq:' + (q.callId || idx), type: 'button', className: 'dshpano-pending-item',
          onClick: function () { onOpen(session.id) }, title: tr(t, 'pending.act'),
        },
          h('span', { className: 'dshpano-pending-item-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'chat', size: 13 })),
          h('span', { className: 'dshpano-pending-item-text' }, tr(t, 'pending.questionContinued', { title: q.title || tr(t, 'pending.questionUntitled') })),
          h('span', { className: 'dshpano-pending-item-go' }, h(Glyph, { name: 'chevronRight', size: 12 }))))
      })(info.continuedQ[k], k)
    }
    for (var qz = 0; qz < info.queued.length; qz++) {
      items.push(h('div', { key: 'u:' + qz, className: 'dshpano-pending-sub' },
        h('span', { 'aria-hidden': 'true' }, h(Glyph, { name: 'chat', size: 12 })),
        h('span', { style: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, tr(t, 'session.queued', { text: info.queued[qz] }))))
    }
    var waited = 0
    if (info.count > 0 && session.activeSince && session.status === 'waiting') waited = Math.max(0, now - num(session.activeSince))
    return h('div', { className: 'dshpano-pending' },
      h('div', { className: 'dshpano-pending-head' },
        h('span', { className: 'dshpano-pending-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: 'alert', size: 14 })),
        h('span', null, tr(t, 'session.pendingTitle')),
        waited > 0 ? h('span', { className: 'dshpano-pending-head-right' }, tr(t, 'state.waitingSince', { time: fmtWatch(waited) })) : null),
      items)
  }

  function SessionCard(props) {
    var session = props.session
    var t = props.t
    var now = props.now
    var onOpen = props.onOpen
    var onProcess = props.onProcess
    var kids = props.kids || []
    var status = session.status || 'idle'
    var title = sessionTitle(session, t)
    var stage = stageView(session, t)
    var summary = summaryOf(session, now)
    var tk = tokensOf(session)
    var ctx = contextOf(session)
    var model = modelInfoOf(session)
    var rb = ribbonOf(session, now)
    var started = activeStartedAt(session)
    var activeRunning = (status === 'running' || status === 'waiting') && started > 0
    var activeFor = activeRunning ? Math.max(0, now - started) : 0
    var progress = arrOf(session.progress).slice(-2).reverse()
    var jobs = arrOf(session.jobs)
    var activeKids = 0
    for (var ki = 0; ki < kids.length; ki++) if (kids[ki].status !== 'idle') activeKids++
    var modelShort = (model.display || model.id).length > 30 ? (model.display || model.id).slice(0, 29) + '…' : (model.display || model.id)
    var meta = []
    if (ctx) {
      meta.push(h('span', { key: 'ctx', className: 'dshpano-meta-item', title: tr(t, 'session.contextTitle', { pressure: fullNumber(ctx.pressure), window: fullNumber(ctx.window) }) },
        h('span', { className: 'dshpano-ctx-mini' },
          h('span', { className: 'dshpano-meta-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'layers', size: 12 })),
          h('span', null, tr(t, 'session.context', { pct: ctx.pct })),
          h('span', { className: 'dshpano-ctx-track', 'aria-hidden': 'true' }, h('span', { className: 'dshpano-ctx-fill ' + ctxTone(ctx.pct), style: { width: ctx.pct + '%' } }))),
        ctx.pct >= 85 ? h('span', { className: 'dshpano-chip dshpano-chip-err' }, tr(t, 'context.tight')) : null))
    }
    meta.push(h('span', { key: 'tok', className: 'dshpano-meta-item', title: tr(t, 'session.tokensTitle', { input: fullNumber(tk.input), output: fullNumber(tk.output), cacheRead: fullNumber(tk.cacheRead), cacheWrite: fullNumber(tk.cacheWrite) }) },
      h('span', { className: 'dshpano-meta-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'tokens', size: 12 })),
      h('span', null, tr(t, 'session.tokens', { n: compactNumber(tk.total) }))))
    if (summary.toolErrors > 0) {
      meta.push(h('span', { key: 'err', className: 'dshpano-meta-item' },
        h('span', { className: 'dshpano-err-dot', 'aria-hidden': 'true' }), tr(t, 'session.toolErrors', { n: summary.toolErrors })))
    }
    if (kids.length > 0) {
      meta.push(h('button', { key: 'kids', type: 'button', className: 'dshpano-linkbtn', onClick: function () { onProcess(session.id) } },
        h(Glyph, { name: 'branch', size: 12 }), tr(t, 'session.subagentsCount', { total: kids.length, active: activeKids })))
    }
    if (jobs.length > 0) {
      meta.push(h('span', { key: 'job', className: 'dshpano-meta-item', title: tr(t, 'session.jobsCount', { n: jobs.length }) }, h('span', { className: 'dshpano-meta-icon', 'aria-hidden': 'true' }, h(Glyph, { name: 'job', size: 12 })), tr(t, 'session.jobsCount', { n: jobs.length })))
    }
    var openBtn = h('button', {
      type: 'button', className: 'dshpano-open-btn', onClick: function () { onOpen(session.id) },
      'aria-label': tr(t, 'session.open', { title: title }), title: tr(t, 'session.openHint'),
    }, h(Glyph, { name: 'arrowUpRight', size: 15 }))

    return h('article', { className: 'dshpano-session', 'data-status': status, 'data-idle': status === 'idle' ? 'true' : 'false', 'aria-label': title },
      h('div', { className: 'dshpano-session-top' },
        h('span', { className: 'dshpano-status-dot', 'data-status': status, 'aria-hidden': 'true' }),
        h('div', { className: 'dshpano-session-main' },
          h('div', { className: 'dshpano-session-title-row' },
            h('button', {
              type: 'button', className: 'dshpano-title-btn', onClick: function () { onOpen(session.id) },
              'aria-label': tr(t, 'session.open', { title: title }), title: tr(t, 'session.openHint'),
            }, h('span', { className: 'dshpano-session-title' }, title)),
            h('div', { className: 'dshpano-session-actions' },
              props.modelCount > 1 && model.id ? h('span', { className: 'dshpano-model-chip', title: tr(t, 'session.modelLabel', { model: model.id }) }, modelShort) : null,
              openBtn)),
          h('div', { className: 'dshpano-session-sub' },
            h('span', { className: 'dshpano-sub-status' }, tr(t, 'status.' + (STATUS_RANK[status] !== undefined ? status : 'idle'))),
            session.origin === 'subagent' ? h('span', { className: 'dshpano-chip dshpano-chip-soft' }, tr(t, 'session.subagent')) : null,
            session.openTurn != null ? h('span', { className: 'dshpano-num' }, 'T' + session.openTurn + (session.openStep != null ? ' · S' + session.openStep : '')) : null,
            h('span', { title: tr(t, 'session.idTitle', { id: session.id }), style: { fontFamily: 'var(--pano-mono)' } }, shortId(session.id))),
          h('div', { className: 'dshpano-stage-row' },
            h('span', { className: 'dshpano-stage-icon', 'aria-hidden': 'true' }, h(Glyph, { name: stage.glyph, size: 14 })),
            h('span', { className: 'dshpano-stage-text' }, stage.label),
            stage.detail ? h('span', { className: 'dshpano-stage-detail', title: stage.detail }, stage.detail) : null,
            activeRunning && activeFor > 0 ? h('span', { className: 'dshpano-stage-timer' }, '· ' + tr(t, 'session.stageElapsed', { time: fmtWatch(activeFor) })) : null,
            h('button', { type: 'button', className: 'dshpano-linkbtn dshpano-viewproc', onClick: function () { onProcess(session.id) } },
              tr(t, 'session.viewProcess'), h(Glyph, { name: 'chevronRight', size: 12 }))),
          status === 'running' && !rb ? h('div', { className: 'dshpano-ribbon-meta' }, h('span', { className: 'dshpano-card-sub' }, tr(t, 'session.processing'))) : null,
          h(PendingBlock, { session: session, t: t, now: now, onOpen: onOpen }),
          !rb && progress.length > 0 ? h('div', { className: 'dshpano-progress-block' },
            progress.map(function (item, idx) {
              var kind = item.kind || 'event'
              var key = 'kind.' + kind
              var label = tr(t, key)
              return h('div', { key: idx, className: 'dshpano-progress-row' },
                h('span', { className: 'dshpano-progress-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: kindGlyph(kind), size: 12 })),
                h('span', null,
                  h('span', { className: 'dshpano-progress-kind' }, (label === key ? tr(t, 'kind.event') : label) + ' · '),
                  kind === 'tool-call' || kind === 'tool-error' || kind === 'approval' ? h('span', { className: 'dshpano-mono' }, item.text || '') : (item.text || ''),
                  item.detail ? h('span', { className: 'dshpano-progress-kind' }, ' — ' + item.detail) : null))
            })) : null,
          kids.length > 0 ? h('div', { className: 'dshpano-kids' }, kids.slice(0, 3).map(function (kid) {
            var kst = kid.status || 'idle'
            var ktitle = sessionTitle(kid, t)
            var kp = processOf(kid)
            var ks = summaryOf(kid, now)
            var kel = elapsedOf(kid, now, kp)
            var kstage = stageView(kid, t)
            return h('button', { key: kid.id, type: 'button', className: 'dshpano-kid', onClick: function () { onProcess(kid.id) }, title: tr(t, 'session.openProcess', { title: ktitle }) },
              h('span', { className: 'dshpano-status-dot is-sm', 'data-status': kst, 'aria-hidden': 'true' }),
              h('span', { className: 'dshpano-kid-title' }, ktitle),
              kstage.label ? h('span', { className: 'dshpano-kid-tool' }, kstage.detail ? kstage.detail : kstage.label) : null,
              h('span', { className: 'dshpano-kid-time' }, tr(t, 'session.steps', { n: ks.steps || (kp ? arrOf(kp.turns).length : 0) }), kel > 0 ? ' · ' + fmtDuration(kel, t) : ''))
          }), kids.length > 3 ? h('div', { className: 'dshpano-card-sub', style: { paddingLeft: '14px' } }, '+' + (kids.length - 3)) : null) : null),
        ),
      h('div', { className: 'dshpano-meta-row' }, meta))
  }
