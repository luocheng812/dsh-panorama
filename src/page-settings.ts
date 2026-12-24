// Client fragment — 设置 tab：四行本机偏好 + 挂载 DshConfigCard。
// Order and boundaries are declared in src/manifest.json.

  function SettingsTab(props: SettingsTabProps) {
    var t = props.t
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
      h('div', { className: 'dshpano-card dshpano-v4-setcard' },
        row('v4.settings.theme', 'v4.settings.themeDesc', [['auto', 'v4.theme.auto'], ['light', 'v4.theme.light'], ['dark', 'v4.theme.dark']], props.theme, props.onTheme),
        row('v4.settings.refresh', 'v4.settings.refreshDesc', [[10000, 'v4.settings.sec10'], [30000, 'v4.settings.sec30'], [60000, 'v4.settings.sec60']], props.refreshMs, props.onRefreshPick),
        row('v4.settings.defaultTab', 'v4.settings.defaultTabDesc', [['now', 'v4.tab.now'], ['sessions', 'v4.tab.sessions'], ['system', 'v4.tab.system']], props.defaultTab, props.onDefaultTab),
        row('v4.settings.density', 'v4.settings.densityDesc', [['comfortable', 'v4.settings.densityComfortable'], ['compact', 'v4.settings.densityCompact']], props.density, props.onDensity)),
      h(DshConfigCard, { t: t }),
      h('div', { className: 'dshpano-v4-about' },
        h('span', null, 'dsh-panorama 0.1.0 · ' + tr(t, 'v4.settings.foot')),
        h('span', null, tr(t, 'v4.foot.shortcut'))))
  }
