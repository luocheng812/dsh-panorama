
  // ── Phase 3 · System & extensions page (view: 'system') ──────────────────

  function SystemDomainCard(props: { t: PanoT; title: string; meta?: string | null; available?: boolean; domain?: string; glyph?: string; reason?: string | null; children?: PanoNode }) {
    var t = props.t
    var title = props.title
    var meta = props.meta
    var available = props.available !== false
    return h('section', { className: 'dshpano-card dshpano-syscard', 'aria-label': title, 'data-domain': props.domain },
      h('div', { className: 'dshpano-card-head', style: { marginBottom: '8px' } },
        h('div', { className: 'dshpano-card-head-main' },
          h('span', { className: 'dshpano-card-glyph', 'aria-hidden': 'true' }, h(Glyph, { name: props.glyph || 'layers', size: 15 })),
          h('h2', { className: 'dshpano-card-mini-title' }, title)),
        meta ? h('span', { className: 'dshpano-card-sub' }, meta) : null),
      available ? props.children : h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.unavailable') + (props.reason ? ' · ' + props.reason : '')))
  }

  function SystemPage(props: { data: PanoSnapshot | null; t: PanoT; derived: PanoDerived; slotsInfo?: PanoSlotsInfo }) {
    var data: PanoSnapshot = props.data || {}
    var t = props.t
    var derived: PanoDerived = props.derived
    var slotsInfo: PanoSlotsInfo = props.slotsInfo || { available: false, nodes: [], reason: null }
    var plugins: PanoPlugins = isObj(data && data.plugins) ? (data.plugins as PanoPlugins) : { available: false }
    var mcp: PanoMcp = isObj(data && data.mcp) ? (data.mcp as PanoMcp) : { available: false }
    var auto: PanoAutomation = isObj(data && data.automation) ? (data.automation as PanoAutomation) : { available: false }
    var skills: PanoSkills = isObj(data && data.skills) ? (data.skills as PanoSkills) : { available: false }
    var models: PanoModels = isObj(data && data.models) ? (data.models as PanoModels) : { available: false }
    var autoItems = arrOf(auto.items)
    var skillItems = arrOf(skills.items)
    var modelItems = arrOf(models.items)
    var pluginDiag = arrOf(plugins.diagnostics)
    var mcpItems = arrOf(mcp.items)
    var slotNodes = arrOf(slotsInfo.nodes)
    var permDomain: PanoPermissions = isObj(data && data.permissions) ? (data.permissions as PanoPermissions) : { available: false }
    var teamDomain: PanoTeam = isObj(data && data.team) ? (data.team as PanoTeam) : { available: false }
    var wfDomain: PanoWorkflows = isObj(data && data.workflows) ? (data.workflows as PanoWorkflows) : { available: false }
    var termDomain: PanoTerminals = isObj(data && data.terminals) ? (data.terminals as PanoTerminals) : { available: false }
    var teleDomain: PanoTelemetry = isObj(data && data.telemetry) ? (data.telemetry as PanoTelemetry) : { available: false }
    var credDomain: PanoCredentials = isObj(data && data.credentials) ? (data.credentials as PanoCredentials) : { available: false }
    function sysRows<T>(items: T[], render: (item: T, index: number) => PanoNode) {
      return h('ul', { className: 'dshpano-syslist' }, items.map(render))
    }
    var pluginChildren = pluginDiag.length
      ? h('div', null,
        h('div', { className: 'dshpano-ins-section-title' }, tr(t, 'system.plugins.failed')),
        sysRows(pluginDiag, function (d: PanoRec, i: number) {
          return h('li', { key: 'pd' + i, className: 'dshpano-sysrow' },
            h('span', { className: 'dshpano-sysrow-main' }, d.moduleName || d.entryId || ''),
            d.diagnostic ? h('span', { className: 'dshpano-card-sub' }, d.diagnostic) : null)
        }))
      : h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.empty'))
    var mcpChildren = mcpItems.length
      ? sysRows(mcpItems.slice(0, 8), function (it: PanoRec, i: number) {
        return h('li', { key: 'mi' + i, className: 'dshpano-sysrow' },
          h('span', { className: 'dshpano-sysrow-main' }, it.name || ''),
          h('span', { className: 'dshpano-card-sub' }, (it.state || '') + (it.toolCount != null ? ' · ' + it.toolCount : '')))
      })
      : h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.empty'))
    var autoChildren = h(React.Fragment, null,
      autoItems.length
        ? sysRows(autoItems.slice(0, 6), function (it: PanoRec, i: number) {
          return h('li', { key: 'ai' + i, className: 'dshpano-sysrow' },
            h('span', { className: 'dshpano-sysrow-main' }, it.title || it.id || ''),
            h('span', { className: 'dshpano-card-sub' }, (it.status || '') + (it.scheduledAt ? ' · ' + fmtClock(num(it.scheduledAt)) : '')))
        })
        : (auto.available !== false ? h('p', { className: 'dshpano-card-sub' }, tr(t, 'fold.auto.empty')) : null))
    var skillsChildren = skillItems.length
      ? sysRows(skillItems.slice(0, 12), function (it: PanoRec, i: number) {
        return h('li', { key: 'si' + i, className: 'dshpano-sysrow' },
          h('span', { className: 'dshpano-sysrow-main' }, it.name || ''),
          h('span', { className: 'dshpano-card-sub' }, it.provider || ''))
      })
      : h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.empty'))
    var modelsChildren = modelItems.length
      ? sysRows(modelItems.slice(0, 12), function (it: PanoRec, i: number) {
        return h('li', { key: 'moi' + i, className: 'dshpano-sysrow' },
          h('span', { className: 'dshpano-sysrow-main' }, it.name || it.id || ''),
          h('span', { className: 'dshpano-card-sub' }, it.provider || ''))
      })
      : h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.empty'))
    var slotsChildren = h('div', null,
      h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.slots.note')),
      slotNodes.length
        ? sysRows(slotNodes.slice(0, 30), function (n: PanoRec, i: number) {
          return h('li', { key: 'sl' + i, className: 'dshpano-sysrow' },
            h('span', { className: 'dshpano-sysrow-main dshpano-mono' }, n.name || ''),
            h('span', { className: 'dshpano-card-sub' }, (n.kind || '') + ' / ' + (n.scope || '') + ' · ' + arrOf(n.occupants).length))
        })
        : h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.slots.empty')))
    var permOptions = arrOf(permDomain.presets)
    var teamItems = arrOf(teamDomain.items)
    var wfItems = arrOf(wfDomain.items)
    var termItems = arrOf(termDomain.items)
    var credItems = arrOf(credDomain.items)
    var permChildren = permOptions.length
      ? h('div', null,
          h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.permissions.note')),
          sysRows(permOptions.slice(0, 8), function (o: PanoRec, i: number) {
            return h('li', { key: 'po' + i, className: 'dshpano-sysrow' },
              h('span', { className: 'dshpano-sysrow-main' }, o.name || o.value || ''),
              h('span', { className: 'dshpano-card-sub' }, o.description || ''))
          }))
      : h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.empty'))
    var teamChildren = teamItems.length
      ? sysRows(teamItems.slice(0, 8), function (it: PanoRec, i: number) {
          return h('li', { key: 'ti' + i, className: 'dshpano-sysrow' },
            h('span', { className: 'dshpano-sysrow-main' }, it.subject || ''),
            h('span', { className: 'dshpano-card-sub' }, (it.status || '') + (it.owner ? ' · ' + it.owner : '') + (arrOf(it.blockedBy).length ? ' · blocked' : '')))
        })
      : h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.empty'))
    var wfChildren = wfItems.length
      ? sysRows(wfItems.slice(0, 6), function (it: PanoRec, i: number) {
          return h('li', { key: 'wi' + i, className: 'dshpano-sysrow' },
            h('span', { className: 'dshpano-sysrow-main' }, it.name || it.id || ''),
            h('span', { className: 'dshpano-card-sub' }, (it.status || '') + ' · ' + num(it.members) + ' members'))
        })
      : h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.empty'))
    var termChildren = termItems.length
      ? sysRows(termItems.slice(0, 8), function (it: PanoRec, i: number) {
          return h('li', { key: 'te' + i, className: 'dshpano-sysrow' },
            h('span', { className: 'dshpano-sysrow-main' }, it.name || it.sessionId || ''),
            h('span', { className: 'dshpano-card-sub' }, (it.type || '') + ' · ' + (it.status || '') + (it.pid != null ? ' · pid ' + it.pid : '')))
        })
      : h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.empty'))
    var teleChildren = h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.telemetry.note'))
    var credChildren = credItems.length
      ? h('div', null,
          h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.credentials.note')),
          sysRows(credItems.slice(0, 12), function (it: PanoRec, i: number) {
            return h('li', { key: 'ci' + i, className: 'dshpano-sysrow' },
              h('span', { className: 'dshpano-sysrow-main dshpano-mono' }, it.key || ''),
              h('span', { className: 'dshpano-card-sub' }, it.configured === true ? tr(t, 'system.credentials.configured') : it.configured === false ? tr(t, 'system.credentials.unconfigured') : tr(t, 'system.credentials.unknown')))
          }))
      : h('p', { className: 'dshpano-card-sub' }, tr(t, 'system.credentials.note'))

    // v4.0.0: four collapsible groups over the same 12 read-only domains.
    var planOn = 0
    var planSessions = arrOf<PanoSession>(derived && derived.sessions)
    for (var psi = 0; psi < planSessions.length; psi++) {
      var pg = recOf(planSessions[psi] && planSessions[psi].governance)
      var pgPlan = recOf(pg && pg.plan)
      if (pgPlan && pgPlan.available && pgPlan.active) planOn++
    }
    var extSum = [
      plugins.available !== false ? tr(t, 'v4.system.ext.plugins', { total: num(plugins.total), on: num(plugins.enabled), bad: num(plugins.failed) }) : tr(t, 'v4.system.unavailable'),
      mcp.available !== false ? tr(t, 'v4.system.ext.mcp', { on: num(mcp.connected), total: num(mcp.total) }) : tr(t, 'v4.system.unavailable'),
      skills.available !== false ? tr(t, 'v4.system.ext.skills', { n: num(skills.total) }) : tr(t, 'v4.system.unavailable'),
      models.available !== false ? tr(t, 'v4.system.ext.models', { n: num(models.total) }) : tr(t, 'v4.system.unavailable'),
    ].join(' · ')
    var autoSum = [
      auto.available !== false ? tr(t, 'v4.system.auto.schedule', { total: num(auto.total), active: num(auto.active), paused: num(auto.paused) }) : tr(t, 'v4.system.unavailable'),
      wfDomain.available !== false ? tr(t, 'v4.system.auto.workflows', { total: num(wfDomain.total), active: num(wfDomain.active) }) : tr(t, 'v4.system.unavailable'),
    ].join(' · ')
    var govSum = [
      permDomain.available !== false ? tr(t, 'v4.system.gov.permissions', { preset: permDomain.defaultPreset || '—' }) : tr(t, 'v4.system.unavailable'),
      tr(t, 'v4.system.gov.plan', { n: planOn }),
      teamDomain.available !== false ? tr(t, 'v4.system.gov.team', { n: num(teamDomain.total) }) : tr(t, 'v4.system.unavailable'),
      credDomain.available !== false ? tr(t, 'v4.system.gov.cred', { n: num(credDomain.total) }) : tr(t, 'v4.system.unavailable'),
    ].join(' · ')
    var runtimeSum = [
      termDomain.available !== false ? tr(t, 'v4.system.runtime.terminals', { live: num(termDomain.live) }) : tr(t, 'v4.system.unavailable'),
      teleDomain.available !== false ? tr(t, 'v4.system.runtime.telemetry', { mode: tr(t, 'system.telemetry.mode.' + (teleDomain.sharing || 'disabled')) }) : tr(t, 'v4.system.unavailable'),
      slotsInfo.available ? tr(t, 'v4.system.runtime.slots', { n: slotNodes.length }) : tr(t, 'v4.system.unavailable'),
    ].join(' · ')

    function group(key: string, name: string, sum: string, cards: PanoNode, open?: boolean) {
      return h('details', { className: 'dshpano-v4-group', key: key, 'data-group': key, open: open ? true : undefined },
        h('summary', { className: 'dshpano-v4-gsummary' },
          h('span', { className: 'dshpano-v4-gchev', 'aria-hidden': 'true' }, h(Glyph, { name: 'chevronDown', size: 13 })),
          h('span', { className: 'dshpano-v4-gname' }, name),
          h('span', { className: 'dshpano-v4-gsum' }, sum)),
        h('div', { className: 'dshpano-v4-gbody' }, cards))
    }

    var pluginCard = h(SystemDomainCard, { t: t, domain: 'plugins', title: tr(t, 'system.plugins.title'), glyph: 'layers',
      available: plugins.available, reason: plugins.reason,
      meta: plugins.available ? tr(t, 'system.plugins.meta', { n: num(plugins.total), on: num(plugins.enabled), bad: num(plugins.failed) }) : null }, pluginChildren)
    var mcpCard = h(SystemDomainCard, { t: t, domain: 'mcp', title: tr(t, 'system.mcp.title'), glyph: 'wrench',
      available: mcp.available, reason: mcp.reason,
      meta: mcp.available ? tr(t, 'system.mcp.meta', { n: num(mcp.total), on: num(mcp.connected), tools: num(mcp.tools) }) : null }, mcpChildren)
    var autoCard = h(SystemDomainCard, { t: t, domain: 'automation', title: tr(t, 'system.automation.title'), glyph: 'clock',
      available: auto.available !== false, reason: auto.reason,
      meta: tr(t, 'system.automation.meta', { n: num(auto.total), on: num(auto.active), goals: num(derived && derived.goalSummary ? derived.goalSummary.total : 0) }) }, autoChildren)
    var skillsCard = h(SystemDomainCard, { t: t, domain: 'skills', title: tr(t, 'system.skills.title'), glyph: 'flag',
      available: skills.available, reason: skills.reason,
      meta: skills.available ? tr(t, 'system.skills.meta', { n: num(skills.total), providers: arrOf(skills.byProvider).length }) : null }, skillsChildren)
    var modelsCard = h(SystemDomainCard, { t: t, domain: 'models', title: tr(t, 'system.models.title'), glyph: 'bot',
      available: models.available, reason: models.reason,
      meta: models.available ? tr(t, 'system.models.meta', { providers: arrOf(models.providers).length, n: num(models.total) }) : null }, modelsChildren)
    var slotsCard = h(SystemDomainCard, { t: t, domain: 'slots', title: tr(t, 'system.slots.title'), glyph: 'branch',
      available: slotsInfo.available, reason: slotsInfo.reason,
      meta: slotsInfo.available ? tr(t, 'system.slots.meta', { n: slotNodes.length }) : null }, slotsChildren)
    var permCard = h(SystemDomainCard, { t: t, domain: 'permissions', title: tr(t, 'system.permissions.title'), glyph: 'shield',
      available: permDomain.available, reason: permDomain.reason,
      meta: permDomain.available ? tr(t, 'system.permissions.meta', { n: permOptions.length, def: permDomain.defaultPreset || '—' }) : null }, permChildren)
    var teamCard = h(SystemDomainCard, { t: t, domain: 'team', title: tr(t, 'system.team.title'), glyph: 'user',
      available: teamDomain.available, reason: teamDomain.reason,
      meta: teamDomain.available ? tr(t, 'system.team.meta', { sessions: num(teamDomain.enabledSessions), n: num(teamDomain.total), pending: num(teamDomain.pending), prog: num(teamDomain.inProgress), done: num(teamDomain.completed) }) : null }, teamChildren)
    var wfCard = h(SystemDomainCard, { t: t, domain: 'workflows', title: tr(t, 'system.workflows.title'), glyph: 'branch',
      available: wfDomain.available, reason: wfDomain.reason,
      meta: wfDomain.available ? tr(t, 'system.workflows.meta', { n: num(wfDomain.total), active: num(wfDomain.active) }) : null }, wfChildren)
    var termCard = h(SystemDomainCard, { t: t, domain: 'terminals', title: tr(t, 'system.terminals.title'), glyph: 'play',
      available: termDomain.available, reason: termDomain.reason,
      meta: termDomain.available ? tr(t, 'system.terminals.meta', { backends: arrOf(termDomain.backends).length, n: num(termDomain.total), live: num(termDomain.live) }) : null }, termChildren)
    var teleCard = h(SystemDomainCard, { t: t, domain: 'telemetry', title: tr(t, 'system.telemetry.title'), glyph: 'activity',
      available: teleDomain.available, reason: teleDomain.reason,
      meta: teleDomain.available ? tr(t, 'system.telemetry.meta', { mode: tr(t, 'system.telemetry.mode.' + (teleDomain.sharing || 'disabled')) }) : null }, teleChildren)
    var credCard = h(SystemDomainCard, { t: t, domain: 'credentials', title: tr(t, 'system.credentials.title'), glyph: 'shield',
      available: credDomain.available, reason: credDomain.reason,
      meta: credDomain.available ? tr(t, 'system.credentials.meta', { n: num(credDomain.total), scopes: arrOf(credDomain.byScope).length }) : null }, credChildren)

    return h('div', { className: 'dshpano-system dshpano-v4-system' },
      h('div', { className: 'dshpano-v4-systemhead' },
        h('h2', { className: 'dshpano-v4-systemtitle' }, tr(t, 'system.title')),
        h('span', { className: 'dshpano-v4-systemsub' }, tr(t, 'v4.system.head'))),
      h('div', { className: 'dshpano-v4-groups' },
        group('ext', tr(t, 'v4.system.group.ext'), extSum, [pluginCard, mcpCard, skillsCard, modelsCard], true),
        group('automation', tr(t, 'v4.system.group.automation'), autoSum, [autoCard, wfCard], false),
        group('governance', tr(t, 'v4.system.group.governance'), govSum, [permCard, teamCard, credCard], false),
        group('runtime', tr(t, 'v4.system.group.runtime'), runtimeSum, [termCard, teleCard, slotsCard], false)))
  }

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

  // ── Phase 3.5 · Settings section (settings.section) ──────────────────────
  // Read/write only the same browser-local display preferences the header
  // already uses (localStorage dsh-panorama.refreshMs); read-only definitions
  // below; no session, plugin, or profile writes.
  function PanoramaSettingsSection(props: { t?: PanoT }) {
    var t = props.t || function (key: string) { return key }
    var stateTuple = React.useState(function () { return readSavedRefresh() })
    var refreshMs = stateTuple[0]
    var setRefreshMs = stateTuple[1]
    var onChange = function (event: { target: { value: string } }) {
      var value = Number(event.target.value) || 0
      saveRefresh(value)
      setRefreshMs(value)
    }
    var labelOf = function (ms: number) { return ms === 0 ? tr(t, 'settings.off') : tr(t, 'settings.sec', { n: Math.round(ms / 1000) }) }
    return h('section', { className: 'dshpano-settings', 'aria-label': tr(t, 'settings.title') },
      h('h1', { className: 'dshpano-settings-title' }, tr(t, 'settings.title')),
      h('p', { className: 'dshpano-card-sub' }, tr(t, 'settings.sub')),
      h('div', { className: 'dshpano-card', style: { marginTop: '12px' } },
        h('label', { className: 'dshpano-settings-label', htmlFor: 'dshpano-settings-refresh' }, tr(t, 'settings.refresh')),
        h('select', { id: 'dshpano-settings-refresh', className: 'dshpano-select', value: String(refreshMs), onChange: onChange },
          REFRESH_OPTIONS.map(function (ms) { return h('option', { key: ms, value: String(ms) }, labelOf(ms)) })),
        h('p', { className: 'dshpano-card-sub' }, tr(t, 'settings.refreshHint')),
        h('p', { className: 'dshpano-card-sub', role: 'status' }, tr(t, 'settings.refreshSaved', { label: labelOf(refreshMs) }))),
      h('div', { className: 'dshpano-card', style: { marginTop: '12px' } },
        h('h2', { className: 'dshpano-card-mini-title' }, tr(t, 'settings.metricsTitle')),
        h('p', { className: 'dshpano-card-sub' }, tr(t, 'settings.metricsBody')),
        h('h2', { className: 'dshpano-card-mini-title', style: { marginTop: '10px' } }, tr(t, 'settings.scopeTitle')),
        h('p', { className: 'dshpano-card-sub' }, tr(t, 'settings.scopeBody'))),
      h('p', { className: 'dshpano-card-sub', style: { marginTop: '10px' } }, tr(t, 'settings.readonlyNote')))
  }

