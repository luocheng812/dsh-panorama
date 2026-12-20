/**
 * 运行台 — browser half (v2.2 · Run desk).
 *
 * Adds one sidebar entry and one keyed main page. The page is a read-only
 * view over DSH's own live state; data comes from this package's Host route
 * (GET /api/dsh-view-overview/snapshot). Clicking a session navigates through
 * the host's normal session-opening service.
 *
 * Two in-page views: 总览 (overview) and 过程 (per-session process timeline).
 * Plain browser JavaScript delivered through the DSH client ModuleLoader: no
 * build step and no runtime imports beyond react.
 */
(function () {
  'use strict'

  // Set by the ModuleLoader factory below (require('react') is available
  // there). Rendering only happens after apply(), so these are always ready.
  var React = null
  var h = null

  var PACKAGE = '@dsh-local/view-8eed0a62-9da0-4bb8-81db-37cc14b0727d'
  var PANEL_ID = 'dsh-view-overview'
  var NS = 'dshViewOverview'
  var SNAPSHOT_URL = 'api/dsh-view-overview/snapshot'
  var DEFAULT_REFRESH_MS = 10000
  var REFRESH_OPTIONS = [0, 5000, 10000, 30000]
  var TIMELINE_PAGE = 8
  var TIMELINE_STEP = 16
  var MAX_TURNS = 8
  var MAX_STEPS = 40
  var RIBBON_MAX = 8
  var DEFAULT_VISIBLE_STEPS = 8
  var EARLIER_STEP_PAGE = 8
