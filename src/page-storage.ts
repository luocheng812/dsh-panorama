// Client fragment — 浏览器本地视图状态（localStorage 偏好 / 会话选择 / hash / 内存深链）。
// Order and boundaries are declared in src/manifest.json.

  // ── v4 · storage helpers for view state ─────────────────────────────────

  var STORAGE_KEY = 'dsh-panorama.refreshMs'
  var SEL_KEY = 'dsh-panorama.session'
  // One-time fallback for the 2.x key prefix (users keep their saved view state).
  var LEGACY_PREFIX = 'dsh.view-overview.'

  function readStored(key: string, suffix: string) {
    if (!window.localStorage) return null
    var value = window.localStorage.getItem(key)
    if (value === null || value === undefined) value = window.localStorage.getItem(LEGACY_PREFIX + suffix)
    return value === undefined ? null : value
  }

  function readSavedRefresh() {
    try {
      var raw = readStored(STORAGE_KEY, 'refreshMs')
      if (raw === null || raw === '' ) return DEFAULT_REFRESH_MS
      var value = Number(raw)
      if (REFRESH_OPTIONS.indexOf(value) >= 0) return value
    } catch (err) {}
    return DEFAULT_REFRESH_MS
  }

  function saveRefresh(value: number) {
    try {
      if (window.localStorage) window.localStorage.setItem(STORAGE_KEY, String(value))
    } catch (err) {}
  }

  // v4.0.0 preferences: all browser-local, all optional (read failures fall
  // back to the documented default), all written inside try/catch because the
  // desktop shell may refuse localStorage writes.
  function readPref(key: string, allowed: string[], fallback: string | null) {
    try {
      if (!window.localStorage) return fallback
      var value = window.localStorage.getItem(key)
      if (value !== null && allowed.indexOf(value) >= 0) return value
    } catch (err) {}
    return fallback
  }
  function writePref(key: string, value: string) {
    try { if (window.localStorage) window.localStorage.setItem(key, String(value)) } catch (err) {}
  }
  function readSavedDensity(): string { return readPref(V4_DENSITY_KEY, ['comfortable', 'compact'], 'comfortable') || 'comfortable' }
  function saveDensity(value: string) { writePref(V4_DENSITY_KEY, value) }
  function readSavedSettingsSub(): string { return readPref(V4_SETTINGS_SUB_KEY, SETTINGS_SUBTABS, 'prefs') || 'prefs' }
  function saveSettingsSub(value: string) { writePref(V4_SETTINGS_SUB_KEY, value) }
  function readSavedDefaultTab(): string { return readPref(V4_DEFAULT_TAB_KEY, ['now', 'sessions', 'system'], 'now') || 'now' }
  function saveDefaultTab(value: string) { writePref(V4_DEFAULT_TAB_KEY, value) }
  function readSavedTab() { return readPref(V4_TAB_KEY, V4_TABS, null) }
  function saveTab(value: string) { writePref(V4_TAB_KEY, value) }

  var PENDING_VIEW_KEY = 'dsh-panorama.pendingView'
  // In-memory deep-link request shared by the slim section and the page in the
  // same browser realm. localStorage in the desktop shell is read-only from
  // plugin JS (setItem is silently refused), so the view request cannot ride on
  // it; a module variable + window event works in every host with a shared realm.
  var viewRequest: PanoViewRequest | null = null
  function requestPanoramaSession(sessionId: string) {
    viewRequest = { view: 'process', sessionId: sessionId }
    try {
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') window.dispatchEvent(new Event('dsh-panorama:view-request'))
    } catch (err) {}
  }
  function takeViewRequest() {
    var r = viewRequest
    viewRequest = null
    return r
  }

  function readSavedView() {
    // v4.0.0: a session's workspace is the 会话 tab; the slim panel's pending
    // request opens the 会话 tab with that session selected.
    try {
      if (window.localStorage && window.localStorage.getItem(PENDING_VIEW_KEY) === 'process') {
        window.localStorage.removeItem(PENDING_VIEW_KEY)
        return 'process'
      }
    } catch (err) {}
    if (viewRequest && viewRequest.view === 'process') return 'process'
    return 'overview'
  }

  function readSavedSession() {
    if (viewRequest && viewRequest.sessionId) return viewRequest.sessionId
    try {
      if (window.localStorage) return readStored(SEL_KEY, 'session') || null
    } catch (err) {}
    return null
  }

  function saveSession(id: string | null | undefined) {
    try { if (window.localStorage) { if (id) window.localStorage.setItem(SEL_KEY, id); else window.localStorage.removeItem(SEL_KEY) } } catch (err) {}
  }

  /** Pick a default session to inspect: waiting → running → background → idle. */
  function pickDefaultSession(data: PanoSnapshot | null | undefined) {
    var sessions = arrOf(data && data.sessions)
    if (!sessions.length) return null
    var ordered = sessions.slice().sort(sessionSort)
    for (var i = 0; i < ordered.length; i++) if (ordered[i].origin !== 'subagent') return ordered[i].id
    return ordered[0].id
  }

  /** URL hash: #now | #sessions | #system | #settings, and #sessions/<id>. */
  function parseHash() {
    var raw = ''
    try { raw = String(window.location.hash || '').replace(/^#/, '') } catch (err) {}
    if (!raw) return null
    var parts = raw.split('/')
    var tab = parts[0]
    if (V4_TABS.indexOf(tab) < 0) return null
    return { tab: tab, sessionId: parts.length > 1 ? decodeURIComponent(parts.slice(1).join('/')) : '' }
  }
  function hashFor(tab: string, sessionId?: string | null) {
    if (tab === 'sessions' && sessionId) return '#sessions/' + encodeURIComponent(sessionId)
    return '#' + tab
  }
  function writeHash(tab: string, sessionId?: string | null) {
    var next = hashFor(tab, sessionId)
    try {
      if (window.history && typeof window.history.replaceState === 'function') window.history.replaceState(null, '', next)
      else if (window.location) window.location.hash = next
    } catch (err) {}
  }
