// Client fragment — 主题切换分段按钮 ThemeSwitch。
// Order and boundaries are declared in src/manifest.json.

  // ── v4 · theme switch / settings tab ────────────────────────────────────

  function ThemeSwitch(props: { t: PanoT; theme: string; onTheme: (value: string) => void }) {
    var t = props.t
    return h('div', { className: 'dshpano-v4-seg', role: 'group', 'aria-label': tr(t, 'v4.theme.aria') },
      ['auto', 'light', 'dark'].map(function (id) {
        return h('button', {
          key: id, type: 'button', className: 'dshpano-v4-segbtn',
          'aria-pressed': props.theme === id ? 'true' : 'false',
          title: tr(t, 'v4.theme.' + id),
          onClick: function () { props.onTheme(id) },
        }, tr(t, 'v4.theme.' + id))
      }))
  }
