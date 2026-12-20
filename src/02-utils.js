
  /** Resolve a localized string, falling back safely if the namespace is missing. */
  function tr(t, key, params) {
    var s
    try {
      s = t(key, params)
    } catch (err) {
      s = undefined
    }
    if (typeof s !== 'string' || s === key) s = zh[key] || en[key] || key
    if (params) {
      for (var name in params) {
        if (Object.prototype.hasOwnProperty.call(params, name)) {
          s = s.split('{' + name + '}').join(String(params[name]))
        }
      }
    }
    return s
  }

  function cx() {
    var parts = []
    for (var i = 0; i < arguments.length; i++) {
      if (arguments[i]) parts.push(arguments[i])
    }
    return parts.join(' ')
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n)
  }

  function num(v, d) {
    var x = typeof v === 'number' ? v : Number(v)
    return isFinite(x) ? x : (d === undefined ? 0 : d)
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v))
  }

  function pctOf(part, whole) {
    if (!(whole > 0)) return 0
    return clamp(Math.round((part / whole) * 1000) / 10, 0, 100)
  }

  /** Safe integer percent (0..100). */
  function pctInt(part, whole) {
    if (!(whole > 0)) return 0
    return clamp(Math.round((part / whole) * 100), 0, 100)
  }

  function fmtClock(ts) {
    if (!ts) return '—'
    var d = new Date(ts)
    if (isNaN(d.getTime())) return '—'
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds())
  }

  function fmtClockShort(ts) {
    if (!ts) return '—'
    var d = new Date(ts)
    if (isNaN(d.getTime())) return '—'
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes())
  }

  function fmtAgo(ts, now, t) {
    if (!ts) return '—'
    var diff = Math.max(0, (now || Date.now()) - ts)
    if (diff < 6000) return tr(t, 'time.justNow')
    if (diff < 60000) return tr(t, 'time.secondsAgo', { n: Math.floor(diff / 1000) })
    if (diff < 3600000) return tr(t, 'time.minutesAgo', { n: Math.floor(diff / 60000) })
    if (diff < 86400000) return tr(t, 'time.hoursAgo', { n: Math.floor(diff / 3600000) })
    return tr(t, 'time.daysAgo', { n: Math.floor(diff / 86400000) })
  }

  function fmtDuration(ms, t) {
    var total = Math.max(0, Math.floor((ms || 0) / 1000))
    var h = Math.floor(total / 3600)
    var m = Math.floor((total % 3600) / 60)
    var s = total % 60
    if (h > 0) return m > 0 ? tr(t, 'duration.hm', { h: h, m: m }) : tr(t, 'duration.h', { h: h })
    if (m > 0) return s > 0 ? tr(t, 'duration.ms', { m: m, s: s }) : tr(t, 'duration.m', { m: m })
    return tr(t, 'duration.s', { s: s })
  }

  /** Compact ms formatting for step / tool durations: 840ms, 3.4s, 1m 12s. */
  function fmtMs(ms, t) {
    if (ms === null || ms === undefined || !isFinite(ms)) return '—'
    var v = Math.max(0, ms)
    if (v < 1000) return Math.max(1, Math.round(v)) + 'ms'
    if (v < 60000) return (v / 1000).toFixed(1) + 's'
    var total = Math.floor(v / 1000)
    var h = Math.floor(total / 3600)
    var m = Math.floor((total % 3600) / 60)
    var s = total % 60
    if (h > 0) return t ? tr(t, 'duration.hm', { h: h, m: m }) : (h + 'h ' + m + 'm')
    return m + 'm ' + pad2(s) + 's'
  }

  /** Stopwatch style mm:ss for in-progress work. */
  function fmtWatch(ms) {
    var total = Math.max(0, Math.floor((ms || 0) / 1000))
    var h = Math.floor(total / 3600)
    var m = Math.floor((total % 3600) / 60)
    var s = total % 60
    if (h > 0) return h + ':' + pad2(m) + ':' + pad2(s)
    return pad2(m) + ':' + pad2(s)
  }

  function updatedText(now, updatedAt, t) {
    if (!updatedAt) return ''
    var diff = Math.max(0, now - updatedAt)
    if (diff < 5000) return tr(t, 'header.justNow')
    if (diff < 60000) return tr(t, 'header.secondsAgo', { n: Math.floor(diff / 1000) })
    if (diff < 3600000) return tr(t, 'header.minutesAgo', { n: Math.floor(diff / 60000) })
    return tr(t, 'header.updatedAt', { time: fmtClock(updatedAt) })
  }

  function compactNumber(n) {
    var value = Number(n) || 0
    var neg = value < 0
    value = Math.abs(value)
    var out
    if (value < 1000) out = String(Math.round(value))
    else if (value < 1e6) out = String(Math.round(value / 100) / 10) + 'k'
    else if (value < 1e9) out = String(Math.round(value / 1e5) / 10) + 'M'
    else out = String(Math.round(value / 1e8) / 10) + 'B'
    return (neg ? '-' : '') + out
  }

  function fullNumber(n) {
    try {
      return (Number(n) || 0).toLocaleString()
    } catch (err) {
      return String(Number(n) || 0)
    }
  }

  function basename(path) {
    var parts = String(path || '').split(/[\\/]+/).filter(Boolean)
    return parts.length ? parts[parts.length - 1] : ''
  }

  function normPath(path) {
    return String(path || '').replace(/[\\/]+$/, '').toLowerCase()
  }

  function errorText(error, t) {
    if (!error) return ''
    if (error.code === 'http') return tr(t, 'error.http', { status: error.status })
    if (error.code === 'invalid') return tr(t, 'error.invalid')
    if (error.code === 'network') return tr(t, 'error.network')
    return tr(t, 'error.unknown')
  }

  /** GET the snapshot from the Host. Errors carry a `code` for the UI. */
  async function fetchSnapshot(signal) {
    var res
    try {
      res = await fetch(SNAPSHOT_URL, {
        method: 'GET',
        headers: { accept: 'application/json' },
        cache: 'no-store',
        credentials: 'same-origin',
        signal: signal,
      })
    } catch (err) {
      if (err && err.name === 'AbortError') throw err
      var networkError = new Error('network')
      networkError.code = 'network'
      throw networkError
    }
    if (!res.ok) {
      var httpError = new Error('HTTP ' + res.status)
      httpError.code = 'http'
      httpError.status = res.status
      throw httpError
    }
    var json
    try {
      json = await res.json()
    } catch (err) {
      var parseError = new Error('invalid')
      parseError.code = 'invalid'
      throw parseError
    }
    if (!json || typeof json !== 'object' || !Array.isArray(json.sessions)) {
      var invalidError = new Error('invalid')
      invalidError.code = 'invalid'
      throw invalidError
    }
    return json
  }

  var GLYPHS = {
    overview: ['M4 4h7v7H4z', 'M13 4h7v7h-7z', 'M4 13h7v7H4z', 'M13 13h7v7h-7z'],
    refresh: ['M20 11a8 8 0 0 0-14.9-3.5', 'M4 4v4h4', 'M4 13a8 8 0 0 0 14.9 3.5', 'M20 20v-4h-4'],
    chat: ['M4 5.5h16v10.5H9.5L4 20z'],
    branch: ['M6 4v11', 'M6 9c0-2.2 1.8-4 4-4h4.5a3.5 3.5 0 0 1 3.5 3.5V14', 'M6 20a2 2 0 1 0 0-4a2 2 0 0 0 0 4z', 'M18 18a2 2 0 1 0 0-4a2 2 0 0 0 0 4z'],
    job: ['M5 8h14v11H5z', 'M9 8V5h6v3', 'M9 12h6'],
    alert: ['M12 3.5l9 16H3z', 'M12 9v5', 'M12 17h.01'],
    folder: ['M3 7.5a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'],
    chevronRight: ['M9.5 6l6 6l-6 6'],
    chevronDown: ['M6 9.5l6 6l6-6'],
    arrowRight: ['M5 12h14', 'M13 6l6 6l-6 6'],
    arrowUpRight: ['M7 17L17 7', 'M9 7h8v8'],
    user: ['M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8z', 'M5 20c0-3.2 3-5.2 7-5.2s7 2 7 5.2'],
    bot: ['M7 8h10a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z', 'M12 4.5V8', 'M9 12.5h.01', 'M15 12.5h.01', 'M9 16.5h6'],
    wrench: ['M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3l5.3-5.3a4 4 0 0 0 5.4-5.4l-2.7 2.7l-2.3-.6l-.6-2.3z'],
    shield: ['M12 3l8 3v6c0 4.5-3.2 7.4-8 9c-4.8-1.6-8-4.5-8-9V6z', 'M8.5 12l2.5 2.5l4.5-4.5'],
    play: ['M8 5l11 7l-11 7z'],
    flag: ['M6 21V4', 'M6 4h11l-2 4l2 4H6'],
    clock: ['M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18z', 'M12 7v5l3 2'],
    question: ['M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18z', 'M9.3 9a2.7 2.7 0 0 1 5.4 0c0 2-2.7 2-2.7 4', 'M12 17h.01'],
    tokens: ['M12 3l8 5l-8 5l-8-5z', 'M4 12l8 5l8-5', 'M4 16l8 5l8-5'],
    layers: ['M12 3l8 5l-8 5l-8-5z', 'M4 12l8 5l8-5', 'M4 16l8 5l8-5'],
    activity: ['M3 12h4l2.5-7l5 14l2.5-7h4'],
    check: ['M5 12.5l4.5 4.5L19 7'],
    x: ['M6 6l12 12', 'M18 6L6 18'],
    search: ['M11 18a7 7 0 1 0 0-14a7 7 0 0 0 0 14z', 'M20 20l-3.8-3.8'],
    list: ['M8 6h12', 'M8 12h12', 'M8 18h12', 'M4 6h.01', 'M4 12h.01', 'M4 18h.01'],
    dot: ['M12 12h.01'],
  }

  var KIND_GLYPH = {
    user: 'user',
    assistant: 'bot',
    'tool-call': 'wrench',
    'tool-error': 'alert',
    approval: 'shield',
    title: 'chat',
    turn: 'flag',
    job: 'play',
    'job-end': 'flag',
    event: 'dot',
  }

  function kindGlyph(kind) {
    return KIND_GLYPH[kind] || 'dot'
  }

  function Glyph(props) {
    var name = props.name || 'dot'
    var size = props.size || 16
    var paths = GLYPHS[name] || GLYPHS.dot
    var children = []
    for (var i = 0; i < paths.length; i++) {
      children.push(h('path', { key: i, d: paths[i] }))
    }
    return h('svg', {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: props.strokeWidth || 1.7,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': 'true',
      focusable: 'false',
      className: props.className || undefined,
    }, children)
  }

  function EntryIcon(props) {
    var raw = typeof props.size === 'number' ? props.size : 18
    var size = Math.max(12, Math.min(30, raw))
    // Knock the pulse out of the filled screen with a mask so the sidebar's own
    // background shows through — works on light and dark themes alike.
    var uid = String(React.useId()).replace(/[^a-zA-Z0-9_-]/g, '')
    var maskId = 'dshov-entry-cut-' + uid
    return h('svg', {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      'aria-hidden': 'true',
      focusable: 'false',
    },
      h('mask', { key: 'mask', id: maskId, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 24, height: 24 },
        h('rect', { x: 0, y: 0, width: 24, height: 24, fill: '#fff' }),
        h('path', { d: 'M5.9 12.9h2.2l1.5-3.5 3.2 6.9 1.6-3.4h2.5', stroke: '#000', strokeWidth: 1.95, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' }),
        h('circle', { cx: 18.1, cy: 7.7, r: 1.15, fill: '#000' })),
      h('rect', { key: 'screen', x: 2.4, y: 4, width: 19.2, height: 16, rx: 5.5, fill: 'currentColor', mask: 'url(#' + maskId + ')' }),
    )
  }

  function truncate(text, max) {
    var s = String(text || '')
    if (s.length <= max) return s
    return s.slice(0, Math.max(1, max - 1)) + '…'
  }