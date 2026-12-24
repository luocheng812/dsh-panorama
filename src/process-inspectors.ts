// Client fragment — 会话 tab 的四张检查器卡片：todo / goal / boundaries / governance。
// Order and boundaries are declared in src/manifest.json.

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
