// Client fragment — 设置 tab：子 tab 导航（本机偏好 / DSH 配置分类 / 只读摘要）+ DshConfigCard。
// Order and boundaries are declared in src/manifest.json.

  // Settings sub-tabs: four DSH config categories plus the read-only digest.
  // The explicit namespace map covers the stock DSH plugins and the live
  // third-party plugins on this machine; unknown names fall through to a
  // conservative keyword heuristic and finally to «扩展与其它», so an
  // unknown automation never loses its editable form.
  var DSH_CFG_CATEGORY: Record<string, string> = {
    'agent-default-model': 'models',
    'llm-pi-ai': 'models',
    'agent-preset-registry': 'models',
    'subagent': 'models',
    'system-prompt': 'models',
    'agent-loop': 'models',
    'llm-deepseek': 'models',
    'llm-deepseek-account': 'models',
    'subagent-model-selection-settings': 'models',
    'pwsh-sandbox': 'tools',
    'permission': 'tools',
    'web': 'tools',
    'web-search-deepseek': 'tools',
    'web-deepseek-api': 'tools',
    'mcp-manager': 'tools',
    'ui-cua': 'tools',
    'speech-to-text': 'tools',
    'app-cast': 'tools',
    'openviking-enhance': 'tools',
    'ui-context-menu': 'ui',
    'ui-settings-account': 'ui',
    'ui-account-notifications': 'ui',
    'ui-theme': 'ui',
    'locale': 'ui',
    'shortcuts': 'ui',
    'ui-sidebar-documentpreview': 'ui',
    'ui-settings': 'ui',
    'ui-settings-general': 'ui',
    'ui-settings-models': 'ui',
    'ui-conversation': 'ui',
    'ui-chat': 'ui',
    'action-cards': 'ui',
    'ui-workspace': 'ui',
    'dsh-context': 'ui',
    'better-sidebar': 'ui',
    'session-manager': 'ui',
    'dsh-session-grove': 'ui',
    'session-log-deepseek': 'ext',
    'product-analytics': 'ext',
    'connection': 'ext',
    'plugin-upgrader': 'ext',
    'plugin-market': 'ext',
    'dsh-agent-plugins-market': 'ext',
    'agent-plugins-market': 'ext',
  }
  function dshConfigCategory(form: PanoConfigForm): string {
    var ns = String(form.ns || '').toLowerCase()
    if (Object.prototype.hasOwnProperty.call(DSH_CFG_CATEGORY, ns)) return DSH_CFG_CATEGORY[ns]
    var short = String(form.name || '').toLowerCase().split('/').pop() || ''
    if (Object.prototype.hasOwnProperty.call(DSH_CFG_CATEGORY, short)) return DSH_CFG_CATEGORY[short]
    if (/(llm|model|prompt|subagent|preset|agent)/.test(short)) return 'models'
    if (/(sandbox|permission|mcp|web|search|cua|speech|cast|openviking|tool)/.test(short)) return 'tools'
    if (/(ui-|theme|locale|shortcut|chat|conversation|workspace|sidebar|session|grove|action-card|notification|account|context)/.test(short)) return 'ui'
    return 'ext'
  }
  function dshConfigCounts(forms: PanoConfigForm[], entries: PanoConfigEntry[]): Record<string, number> {
    var counts: Record<string, number> = { models: 0, tools: 0, ui: 0, ext: 0, readonly: entries.length }
    forms.forEach(function (form: PanoConfigForm) {
      var key = dshConfigCategory(form)
      counts[key] = (counts[key] || 0) + 1
    })
    return counts
  }

  function DshConfigReadonlyEntry(props: { entry: PanoConfigEntry; t: PanoT }) {
    var entry = props.entry
    var t = props.t
    var configText = ''
    try { configText = JSON.stringify(entry.config == null ? null : entry.config, null, 2) } catch (err) { configText = '' }
    var configurable = entry.configurable === true
    return h('details', { className: 'dshpano-cfg-entry' },
      h('summary', { className: 'dshpano-cfg-summary' },
        h('span', { className: 'dshpano-cfg-entryid' }, entry.id),
        h('span', { className: 'dshpano-cfg-entryname' }, entry.name),
        h('span', { className: 'dshpano-cfg-entrytag' }, configurable ? tr(t, 'dshcfg.live') : tr(t, 'dshcfg.readonlyTag'))),
      configurable
        ? h('p', { className: 'dshpano-cfg-note' }, tr(t, 'dshcfg.liveHint'))
        : h('pre', { className: 'dshpano-cfg-pre' }, configText || '{}'))
  }

  function SettingsTab(props: SettingsTabProps) {
    var t = props.t
    var subTuple = React.useState<string>(function () { return readSavedSettingsSub() })
    var sub = subTuple[0]
    var setSub = subTuple[1]
    var countsTuple = React.useState<Record<string, number> | null>(null)
    var counts = countsTuple[0]
    var setCounts = countsTuple[1]
    var onCounts = React.useCallback(function (next: Record<string, number>) { setCounts(next) }, [])
    function applySub(id: string) {
      if (SETTINGS_SUBTABS.indexOf(id) < 0) return
      setSub(id)
      saveSettingsSub(id)
    }
    function onSubKeyDown(event: PanoKeyboardEvent) {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight' && event.key !== 'Home' && event.key !== 'End') return
      var target = event.target
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return
      if (event.preventDefault) event.preventDefault()
      var cur = SETTINGS_SUBTABS.indexOf(sub)
      var next = event.key === 'ArrowLeft'
        ? (cur + SETTINGS_SUBTABS.length - 1) % SETTINGS_SUBTABS.length
        : event.key === 'ArrowRight'
          ? (cur + 1) % SETTINGS_SUBTABS.length
          : event.key === 'Home' ? 0 : SETTINGS_SUBTABS.length - 1
      applySub(SETTINGS_SUBTABS[next])
      try {
        var btn = document.getElementById('dshpano-settab-' + SETTINGS_SUBTABS[next])
        if (btn && typeof btn.focus === 'function') btn.focus()
      } catch (err) {}
    }
    function row<T extends string | number>(titleKey: string, descKey: string, options: [T, string][], current: T, onPick: (value: T) => void) {
      return h('div', { className: 'dshpano-v4-setrow' },
        h('div', { className: 'dshpano-v4-setdesc' },
          h('div', { className: 'dshpano-v4-setname' }, tr(t, titleKey)),
          h('div', { className: 'dshpano-v4-sethelp' }, tr(t, descKey))),
        h('div', { className: 'dshpano-v4-opts', role: 'group', 'aria-label': tr(t, titleKey) },
          options.map(function (o: [T, string]) {
            return h('button', {
              key: o[0], type: 'button', className: 'dshpano-v4-opt',
              'aria-pressed': current === o[0] ? 'true' : 'false',
              onClick: function () { onPick(o[0]) },
            }, tr(t, o[1]))
          })))
    }
    return h('div', { className: 'dshpano-v4-settings' },
      h('div', { className: 'dshpano-v4-sethead' },
        h('h2', { className: 'dshpano-v4-systemtitle' }, tr(t, 'v4.settings.title')),
        h('span', { className: 'dshpano-v4-systemsub' }, tr(t, 'v4.settings.sub'))),
      h('div', { className: 'dshpano-v4-subtabs', role: 'tablist', 'aria-label': tr(t, 'v4.settings.subnav'), onKeyDown: onSubKeyDown },
        SETTINGS_SUBTABS.map(function (id) {
          return h('button', {
            key: id, type: 'button', role: 'tab', id: 'dshpano-settab-' + id,
            className: 'dshpano-v4-subtab' + (sub === id ? ' is-active' : ''),
            'aria-selected': sub === id ? 'true' : 'false',
            'aria-controls': 'dshpano-setpanel',
            tabIndex: sub === id ? 0 : -1,
            onClick: function () { applySub(id) },
          }, tr(t, 'v4.settings.subtab.' + id),
            counts && typeof counts[id] === 'number' ? h('span', { className: 'dshpano-v4-subtabcount' }, String(counts[id])) : null)
        })),
      h('div', { id: 'dshpano-setpanel', role: 'tabpanel', 'aria-labelledby': 'dshpano-settab-' + sub, tabIndex: -1 },
        sub === 'prefs'
          ? h('div', { className: 'dshpano-card dshpano-v4-setcard' },
              row('v4.settings.refresh', 'v4.settings.refreshDesc', [[10000, 'v4.settings.sec10'], [30000, 'v4.settings.sec30'], [60000, 'v4.settings.sec60']], props.refreshMs, props.onRefreshPick),
              row('v4.settings.defaultTab', 'v4.settings.defaultTabDesc', [['now', 'v4.tab.now'], ['sessions', 'v4.tab.sessions'], ['system', 'v4.tab.system']], props.defaultTab, props.onDefaultTab),
              row('v4.settings.density', 'v4.settings.densityDesc', [['comfortable', 'v4.settings.densityComfortable'], ['compact', 'v4.settings.densityCompact']], props.density, props.onDensity))
          : null,
        h(DshConfigCard, { t: t, sub: sub, onCounts: onCounts })),
      h('div', { className: 'dshpano-v4-about' },
        h('span', null, PACKAGE + ' ' + PANO_VERSION + ' · ' + tr(t, 'v4.settings.foot')),
        h('span', null, tr(t, 'v4.foot.shortcut'))))
  }
