/**
 * 全景 — browser half (v2.2 · Panorama).
 *
 * Adds one sidebar entry and one keyed main page. The page is a read-only
 * view over DSH's own live state; data comes from this package's Host route
 * (GET /api/dsh-panorama/snapshot). Clicking a session navigates through
 * the host's normal session-opening service.
 *
 * v4: four tabs — 此刻 (now) / 会话 (sessions) / 系统 (system) / 设置 (settings) —
 * over one skeleton. Colours are DSH --dsw-alias-* theme tokens only; the host
 * theme service owns light/dark, system preference and user theme layers.
 * Plain browser JavaScript delivered through the DSH client ModuleLoader: no
 * build step and no runtime imports beyond react.
 */

  // Set by the ModuleLoader factory below (require('react') is available
  // there). Rendering only happens after apply(), so these are always ready.
  var React: PanoReactLike = null as unknown as PanoReactLike
  var h: PanoH = null as unknown as PanoH

  var PACKAGE = 'dsh-panorama'
  var PANO_VERSION = '0.2.0'
  var PANEL_ID = 'dsh-panorama'
  var NS = 'dshPanorama'
  var SNAPSHOT_URL = 'api/dsh-panorama/snapshot'
  var CONFIG_URL = 'api/dsh-panorama/config'
  var DEFAULT_REFRESH_MS = 10000
  var REFRESH_OPTIONS = [0, 10000, 30000, 60000]
  var V4_TABS = ['now', 'sessions', 'system', 'settings']
  // Settings sub-tabs: preferences first (short), then DSH config categories,
  // then the read-only entries digest. Order is also the tab order.
  var SETTINGS_SUBTABS = ['prefs', 'models', 'tools', 'ui', 'ext', 'readonly']
  var V4_TURN_PAGE = 2
  var V4_TAB_KEY = 'dsh.panorama.tab'
  var V4_DEFAULT_TAB_KEY = 'dsh.panorama.defaultTab'
  var V4_DENSITY_KEY = 'dsh.panorama.density'
  var V4_SETTINGS_SUB_KEY = 'dsh.panorama.settingsSub'
  var MAX_STEPS = 40
  var DEFAULT_VISIBLE_STEPS = 8
  var EARLIER_STEP_PAGE = 8
