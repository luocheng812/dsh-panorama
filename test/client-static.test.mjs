// build/test/client-static.test.mjs — static regression guards for the browser half.
// Pure static assertions (no browser, no server): the same checks run in CI / npm test.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = path.join(root, 'src')
// src/manifest.json is the single ordered list of client fragments: they share
// one browser global scope, so load order is explicit rather than alphabetical.
const manifest = JSON.parse(fs.readFileSync(path.join(srcDir, 'manifest.json'), 'utf8'))
const parts = manifest.parts
const read = (f) => fs.readFileSync(path.join(srcDir, f), 'utf8')
const src = parts.map(read).join('\n\n')
const client = fs.readFileSync(path.join(root, 'client.js'), 'utf8')
const hostModules = fs
  .readdirSync(path.join(root, 'host'))
  .filter((f) => f.endsWith('.js'))
  .sort()
  .map((f) => fs.readFileSync(path.join(root, 'host', f), 'utf8'))
const hostSource = [fs.readFileSync(path.join(root, 'index.js'), 'utf8'), ...hostModules].join('\n')
const css = read('css.ts')
const i18n = read('i18n.ts')
const charts = read('charts.ts')
const data = read('data-view.ts')
// The three former monoliths are now split by concern; these aggregates keep
// the static assertions readable ("the page slices") without renaming every one.
const page = ['page-overview.ts', 'page-storage.ts', 'page-settings.ts', 'page-runtime.ts', 'page-hooks.ts', 'page.ts'].map(read).join('\n\n')
const processJs = ['process-steps.ts', 'process-turn.ts', 'process-inspectors.ts', 'process-rail.ts', 'process-view.ts'].map(read).join('\n\n')
const sysSrc = ['system-page.ts', 'system-slim.ts', 'system-settings.ts'].map(read).join('\n\n')
const sessionJs = read('session-card.ts')

// ── build reproducibility ────────────────────────────────────────────────
// client.js is generated from src/*.ts by scripts/build-client.mjs (tsc emit →
// IIFE wrap → Prettier). Reproducibility is enforced by `pnpm run build:check`,
// which rebuilds and compares; here we assert the generated artifact shape.
test('client.js is a generated bundle: one IIFE around the manifest-ordered TS source parts', () => {
  assert.ok(client.startsWith('\uFEFF/**\n * 全景 — browser half'), 'client.js starts with the header comment')
  assert.equal((client.match(/window\.__ModuleLoader__\.load\(\{/g) || []).length, 1, 'one ModuleLoader registration')
  assert.ok(client.endsWith('})()\n'), 'client.js closes the IIFE')
  assert.ok(client.includes("'use strict'"), 'strict mode inside the IIFE')
  assert.ok(client.includes("var SNAPSHOT_URL = 'api/dsh-panorama/snapshot'"), 'built artifact keeps the host route constant')
  assert.ok(!/\bimport\s/.test(client), 'browser script has no ESM imports')
  assert.equal(parts.length, 25, '25 TS source fragments')
})

test('src/manifest.json is the single ordered list of client fragments', () => {
  assert.ok(Array.isArray(parts) && parts.length > 0, 'manifest.parts is a non-empty array')
  assert.equal(new Set(parts).size, parts.length, 'no duplicate fragments')
  assert.equal(parts[0], 'header.ts', 'header.ts leads the bundle (license comment first)')
  assert.equal(parts[parts.length - 1], 'config.ts', 'config.ts is last')
  const onDisk = fs.readdirSync(srcDir).filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'))
  assert.deepEqual(onDisk.slice().sort(), parts.slice().sort(), 'manifest lists exactly the src/*.ts fragments')
  // Each fragment carries its own one-line banner; every other fragment has a
  // comment body, and no non-manifest .ts file is silently concatenated.
  for (const f of parts) assert.ok(f.endsWith('.ts'), f + ' is a ts fragment')
  assert.ok(client.indexOf('function OverviewPage(') < client.indexOf('function factory('), 'page before factory in the bundle')
})

test('client.js passes node --check (loaded as a script, not a module)', () => {
  // new Function only parses; it never executes the bundle.
  assert.doesNotThrow(() => new Function(client))
})

// ── P1: ActivityPulse hover closure ──────────────────────────────────────
test('ActivityPulse hover handlers capture the bucket index per column (no var-k closure)', () => {
  assert.match(charts, /function hoverHandlers\([^)]*\)/, 'hover factory exists')
  assert.match(charts, /onMouseEnter: function \(\) \{ setHoverIdx\(idx\) \}/)
  assert.doesNotMatch(charts, /onMouseEnter: function \(\) \{ setHoverIdx\(k\) \}/, 'old closure bug is gone')
  // the hit rect gets its handlers from hoverHandlers(k), not an inline k reference
  assert.match(charts, /\}, hoverHandlers\(k\)\)\)/)
})

test('ActivityPulse has a keyboard path (focusable svg, arrow keys, Home/End, Escape)', () => {
  assert.match(charts, /tabIndex: 0, focusable: 'true'/)
  assert.match(charts, /onKeyDown: onPulseKeyDown/)
  assert.match(charts, /event\.key === 'ArrowLeft'/)
  assert.match(charts, /event\.key === 'ArrowRight'/)
  assert.match(charts, /event\.key === 'Home'/)
  assert.match(charts, /event\.key === 'End'/)
})

// ── P1: KPI reads the 30-minute activity buckets ─────────────────────────
test('KPI steps/tools/errors/tokens come from the activity buckets, not stats.steps', () => {
  assert.match(data, /var kpiSteps = activity\.totalSteps/)
  assert.match(data, /var kpiTools = activity\.totalTools/)
  assert.match(data, /var kpiErrors = activity\.totalErrors/)
  assert.match(data, /var kpiTokens = hasBuckets \? activity\.totalTokens/)
  assert.doesNotMatch(data, /var kpiSteps = stats\.steps !== undefined/)
  assert.doesNotMatch(charts, /label: tr\(t, 'kpi\.steps30'\), icon: 'activity', value: compactNumber\(d\.kpi\.steps\)/)
})

test('normalizeActivity keeps per-bucket usage (30-minute window) and deriveView surfaces a day roll-up', () => {
  assert.match(data, /function addBucketUsage\([^)]*\)/)
  assert.match(data, /addBucketUsage\(slots\[idx2\], bb\.usage\)/)
  assert.match(data, /kpiUsage30\.input \+= num\(u30\.input\)/)
  // Phase 2: the "Today" card reads the local-day roll-up (stats.today) with
  // tokensToday as a legacy fallback that leaves counts unknown (null) rather than zero.
  assert.match(data, /var stToday = stats\.today/)
  assert.match(data, /today = \{ sessions: null, turns: null, steps: null, toolCalls: null, toolErrors: null,/)
  assert.match(read('sidebars.ts'), /function TodayCard\([^)]*\)/)
  assert.match(read('sidebars.ts'), /var today = props\.today/)
})

test('L1 now strip has exactly four cells: needs you / running / done today / errors', () => {
  assert.match(charts, /className: 'dshpano-now dshpano-nowbar'/)
  for (const key of ['kpi.pending', 'now.running', 'now.doneToday', 'now.error']) {
    assert.ok(charts.includes("'" + key + "'"), 'now strip reads ' + key)
  }
  assert.match(charts, /var today = d\.today/)
  assert.match(charts, /now\.doneHint/)
  assert.match(charts, /now\.errorHint/)
  // no fifth tight cell and no token donut on the fold
  assert.doesNotMatch(charts, /tightCell/)
  assert.match(charts, /onFilter\('tight'\)/, 'tight context stays reachable from the errors cell')
})

// ── P1: tab Arrow focus ──────────────────────────────────────────────────
test('v4: four tabs replace the two-view IA; the sessions tab owns the workspace', () => {
  assert.match(read('header.ts'), /var V4_TABS = \['now', 'sessions', 'system', 'settings'\]/)
  assert.match(page, /role: 'tablist'/)
  assert.match(page, /role: 'tab'/)
  assert.match(page, /aria-selected/)
  assert.match(page, /id: 'dshpano-tab-' \+ id/)
  assert.match(page, /'aria-controls': 'dshpano-panel'/)
  assert.match(page, /onKeyDown: onTabKeyDown/)
  assert.match(page, /event\.key !== 'ArrowLeft' && event\.key !== 'ArrowRight'/)
  assert.match(page, /tab === 'sessions'/)
  assert.match(page, /tab === 'system'/)
  assert.match(page, /tab === 'settings'/)
  assert.match(page, /h\(ProcessView, \{/)
  assert.match(page, /h\(SystemPage, \{/)
  assert.match(page, /h\(SettingsTab, \{/)
  assert.match(page, /h\(OverviewBody, \{/)
  assert.doesNotMatch(page, /dshpano-tab-process/)
})

// ── P1: 620 overflow / read order ────────────────────────────────────────
test('620 breakpoint releases turn-user nowrap and keeps it clamped to two lines', () => {
  assert.match(css, /@media \(max-width: 620px\)/)
  const m = css.match(/@media \(max-width: 620px\) \{[\s\S]*?\n\}/)
  assert.ok(m, '620 block exists')
  assert.match(m[0], /\.dshpano-turn-user \{ white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; \}/)
  assert.match(css, /\.dshpano-turn-user \{[^}]*overflow-wrap: anywhere;/)
})

test('process view puts main content before the session list below 900px', () => {
  const m = css.match(/@media \(max-width: 900px\) \{[\s\S]*?\n\}/)
  assert.ok(m, '900 block exists')
  assert.match(m[0], /\.dshpano-proc-center \{ order: 1; \}/)
  assert.match(m[0], /\.dshpano-proc-left \{[^}]*order: 2;/)
  assert.match(m[0], /\.dshpano-proc-right \{[^}]*order: 3;/)
})

// ── P1: process view default window ──────────────────────────────────────
test('long turns default to the latest 8 steps with a working show-earlier control', () => {
  assert.match(read('header.ts'), /var DEFAULT_VISIBLE_STEPS = 8/)
  assert.match(read('header.ts'), /var EARLIER_STEP_PAGE = 8/)
  assert.match(processJs, /var visibleSteps = props\.visibleSteps \|\| DEFAULT_VISIBLE_STEPS/)
  assert.match(processJs, /if \(steps\.length > visibleSteps\)/)
  assert.match(processJs, /className: 'dshpano-btn dshpano-step-earlier'/)
  assert.match(processJs, /onCollapseEarlier/)
  assert.match(processJs, /visibleCounts\[key\] \|\| DEFAULT_VISIBLE_STEPS/)
})

test('step chevron button gets a >= 32px hit area', () => {
  assert.match(css, /\.dshpano-stepcard-chev \{[^}]*width: 32px; height: 32px;/)
  assert.doesNotMatch(processJs, /className: 'dshpano-stepcard-chev', style: \{ border: 0, background: 'transparent', padding: 0/)
})

// ── a11y: aria-live only on refresh, not every tick ──────────────────────
test('aria-live is detached from the per-second updated label and lives in an sr-only status node', () => {
  assert.match(page, /className: 'dshpano-updated' \}, updatedLabel\)/)
  assert.match(page, /className: 'dshpano-sr', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true'/)
  assert.match(page, /tr\(t, 'state\.refreshed', \{ time: fmtClock\(state\.updatedAt\) \}\)/)
  assert.match(css, /\.dshpano-sr \{ position: absolute;/)
})

// ── empty snapshot copy ─────────────────────────────────────────────────
test('empty snapshot process view no longer claims the session was removed', () => {
  assert.match(processJs, /var noSessions = !arrOf\(data && data\.sessions\)\.length/)
  assert.match(processJs, /tr\(t, noSessions \? 'process\.noSessions\.title' : 'process\.missing\.title'\)/)
  assert.match(i18n, /'process\.noSessions\.title': '当前还没有会话'/)
})

// ── v2.3: ribbon retired from overview; process keeps the focused anchor ─
test('overview session card no longer renders the retired Ribbon', () => {
  assert.doesNotMatch(sessionJs, /function Ribbon\([^)]*\)/)
  assert.doesNotMatch(sessionJs, /h\(Ribbon,/)
  assert.match(sessionJs, /className: 'dshpano-linkbtn dshpano-viewproc'/)
  assert.match(processJs, /function focusVisibleFor\([^)]*\)/)
})

test('v4 session tab right column has exactly four inspector cards (no stats/tokens/timeline)', () => {
  const right = processJs.slice(processJs.indexOf("h('aside', { className: 'dshpano-proc-right dshpano-v4-aside' }"))
  assert.doesNotMatch(right, /h\(Timeline,/)
  assert.doesNotMatch(processJs, /var sessionEvents = /)
  for (const gone of ['InspectorStatsCard', 'InspectorTokenCard', 'InspectorContextCard', 'InspectorSubagentsCard', 'InspectorDeliverablesCard']) {
    assert.ok(!processJs.includes('function ' + gone), gone + ' retired')
  }
  assert.match(right, /card: govCard/)
  assert.match(right, /card: todoCard/)
  assert.match(right, /card: goalCard/)
  assert.match(right, /card: boundsCard/)
  for (const key of ['l2.governance.title', 'todo.title', 'goal.title', 'boundaries.title']) {
    assert.ok(right.includes("tr(t, '" + key + "')"), 'slot label ' + key)
  }
})

test('pending nowbar cell turns into a waiting filter button only when pending > 0', () => {
  assert.match(charts, /is-clickable/)
  assert.match(charts, /onFilter\('waiting'\)/)
  assert.match(charts, /kpi\.pendingGo/)
  assert.match(processJs, /function focusVisibleFor\([^)]*\)/)
})

// ── i18n hygiene ────────────────────────────────────────────────────────
test('hardcoded Total / Stream / reasoningEffort / 过程数据生成中 labels are localized', () => {
  assert.doesNotMatch(processJs, /'Total'\)/)
  assert.doesNotMatch(processJs, /'Stream'\)/)
  assert.doesNotMatch(processJs, /'reasoningEffort · '/)
  assert.doesNotMatch(sessionJs, /'过程数据生成中…'/)
  assert.match(i18n, /'process\.reasoningEffort': '推理强度：\{level\}'/)
  assert.match(i18n, /'tokens\.totalValue': '合计'/)
})

test('zh and en dictionaries define the same new keys', () => {
  const zh = i18n.slice(i18n.indexOf('var zh = {'), i18n.indexOf('var en = {'))
  const en = i18n.slice(i18n.indexOf('var en = {'))
  for (const k of [
    'process.showEarlier',
    'process.collapseEarlier',
    'process.noSessions.title',
    'process.noSessions.body',
    'activity.kbHint',
    'kpi.tokensHintTotal',
    'state.refreshed',
    'session.jobsCount',
    'session.processing',
    'band.tooltipStep',
    'band.tooltipStepError',
    'tokens.totalValue',
    'band.toolsN',
    'band.thinkingN',
    'band.waitingN',
    'band.tooltipAgg',
    'band.tooltipAggError'
  ]) {
    assert.ok(zh.includes("'" + k + "'"), 'zh has ' + k)
    assert.ok(en.includes("'" + k + "'"), 'en has ' + k)
  }
})

test('job meta item is readable text, not a bare icon+number', () => {
  assert.match(sessionJs, /tr\(t, 'session\.jobsCount', \{ n: jobs\.length \}\)/)
})

test('no dangerous DOM sinks are introduced by the fixes', () => {
  for (const bad of ['dangerouslySetInnerHTML', 'innerHTML', 'document.write', 'eval(']) {
    assert.ok(!src.includes(bad), 'bundle must not use ' + bad)
  }
})

// ── v2.3 IA leftovers: context warning, tight filter, coverage card ────────
test('context warning appears at >=85% and clicking it filters to tight sessions', () => {
  assert.match(charts, /cctx\.pct >= 85/)
  assert.match(charts, /onFilter\('tight'\)/)
  assert.match(charts, /kpi\.contextTight/)
  assert.match(read('sidebars.ts'), /function isTightSession\([^)]*\)/)
})

test('v4 replaces the coverage card with four system groups that state unavailable honestly', () => {
  const side = read('sidebars.ts')
  assert.ok(!side.includes('function CoverageCard'), 'coverage card retired')
  assert.match(side, /function OutsideCard\([^)]*\)/)
  const sys = sysSrc
  assert.match(sys, /v4\.system\.unavailable/)
  assert.match(sys, /slotsInfo\.available/)
  assert.equal((sys.match(/group\('(?:ext|automation|governance|runtime)'/g) || []).length, 4, 'four groups')
})

test('a second model re-introduces per-card chips and a model-count toolbar hint', () => {
  assert.match(page, /modelCount > 1/)
  assert.match(sessionJs, /\(props\.modelCount \|\| 0\) > 1 && model\.id/)
  assert.match(page, /toolbar\.models/)
  assert.match(data, /kpiSteps/)
})

// ── Phase 2: L1 six-block contract + five footer folds ───────────────────
test('v4 此刻 tab renders six first-screen blocks and no footer folds', () => {
  assert.match(page, /h\(KpiRow, \{ derived: d, t: t, onFilter: setFilter \}\)/)
  assert.match(page, /h\(NeedsYou, \{ rows: needs,/)
  assert.match(page, /h\(Feed, \{/)
  assert.match(page, /h\(ActivityPulse, \{ activity: d\.activity, t: t \}\)/)
  assert.match(page, /h\(TodayCard, \{ today: d\.today, derived: d, t: t \}\)/)
  assert.match(page, /h\(OutsideCard, \{ derived: d, t: t, now: now, data: data \}\)/)
  assert.ok(!page.includes('function Fold('), 'footer folds retired')
  assert.ok(!page.includes('fold.all'), 'no fold i18n key left in page')
  const body = page.slice(page.indexOf('function OverviewBody'), page.indexOf('// ── v4 · storage helpers'))
  assert.doesNotMatch(body, /<details/)
  assert.doesNotMatch(body, /h\(Fold,/)
  for (const retired of ['foldSessions', 'foldJobs', 'scheduleBlock', 'foldGoals', 'foldSystem', 'foldUsage', 'foldTimeline']) {
    assert.ok(!body.includes(retired + ' ='), retired + ' retired')
  }
})

test('NeedsYou is conditional, capped at three rows, and opens the blocked session', () => {
  const side = read('sidebars.ts')
  assert.match(side, /function needsYouItems\([^)]*\)/)
  assert.match(side, /if \(!rows\.length\) return null/, 'no empty placeholder')
  assert.match(side, /var shown = rows\.slice\(0, 3\)/)
  assert.match(side, /onClick: function \(\) \{ onOpen\(row\.sessionId\) \}/)
  assert.match(side, /needs\.waited/)
  assert.match(side, /tr\(t, 'needs\.more', \{ n: rows\.length \}\)/)
})

test('Today card is labelled as a local-day roll-up and never fakes unknown counts', () => {
  const side = read('sidebars.ts')
  assert.match(side, /tr\(t, 'today\.sub'\)/)
  assert.match(side, /hasCounts \?/)
  assert.match(side, /today\.unavailable/)
  assert.match(read('data-view.ts'), /todaySessions/)
})

test('session list is flat (no workspace grouping) and uses the fixed status order', () => {
  const side = read('sidebars.ts')
  const feed = side.slice(side.indexOf('function Feed('))
  assert.doesNotMatch(feed, /dshpano-ws-head/)
  assert.doesNotMatch(feed, /dshpano-ws-title/)
  assert.match(feed, /filtered\.slice\(\)\.sort\(sessionSort\)|ordered = filtered\.slice\(\)\.sort\(sessionSort\)/)
  assert.match(feed, /feed\.sortHint/)
  assert.match(feed, /feed\.titleSessions/)
})

test('theme colours are token-only: no hex fallbacks, no sub-12px font sizes', () => {
  const hex = css.match(/#[0-9a-fA-F]{3,8}\b/g) || []
  assert.equal(hex.length, 0, 'hex colours left: ' + hex.slice(0, 5).join(', '))
  assert.match(css, /var\(--dsw-alias-bg-base\)/, 'tokens still flow through --pano-*')
  assert.equal((css.match(/rgba?\(|hsla?\(/g) || []).length, 0, 'no literal rgb/hsl colours: host tokens and color-mix only')
  const small = [...css.matchAll(/font-size:\s*([0-9.]+)px/g)].filter((m) => parseFloat(m[1]) < 12)
  assert.equal(small.length, 0, 'sub-12px font sizes: ' + small.map((m) => m[0]).join(', '))
  assert.doesNotMatch(css, /--ov-/)
})

test('host snapshot carries schemaVersion and a local-day today roll-up', () => {
  const host = hostSource
  assert.match(host, /const SNAPSHOT_SCHEMA_VERSION = 3/)
  assert.match(host, /schemaVersion: SNAPSHOT_SCHEMA_VERSION,/)
  assert.match(host, /function emptyToday\([^)]*\)/)
  assert.match(host, /function todayFromEvents\([^)]*\)/)
  assert.match(host, /today: statsAcc\.today,/)
})

// ── Phase 3: system page, L2 inspectors, session-panel slim ──────────────
test('v4 system tab groups the twelve domains into four collapsible groups', () => {
  assert.match(page, /tab === 'system'/)
  assert.match(page, /h\(SystemPage, \{/)
  const sys = sysSrc
  assert.match(sys, /function SystemPage\([^)]*\)/)
  for (const domain of ['plugins', 'mcp', 'automation', 'skills', 'models', 'slots', 'permissions', 'team', 'workflows', 'terminals', 'telemetry', 'credentials']) {
    assert.ok(sys.includes("domain: '" + domain + "'"), 'domain ' + domain)
  }
  assert.match(sys, /tr\(t, 'system\.unavailable'\)/)
  assert.match(sys, /h\('details', \{ className: 'dshpano-v4-group'/)
  for (const key of ['ext', 'automation', 'governance', 'runtime']) {
    assert.ok(sys.includes("group('" + key + "'"), 'group ' + key)
  }
  assert.match(sys, /v4\.system\.group\.ext/)
  assert.match(sys, /v4\.system\.group\.runtime/)
  assert.doesNotMatch(sys, /dshpano-sysgrid/)
  assert.match(sys, /extSum/)
  assert.match(sys, /autoSum/)
  assert.match(sys, /govSum/)
  assert.match(sys, /runtimeSum/)
})

test('system page reports unavailable domains instead of faking zero', () => {
  const sys = sysSrc
  assert.match(sys, /var available = props\.available !== false/)
  assert.match(sys, /available \? props\.children : h\('p'/)
  assert.match(sys, /slotsInfo\.available/)
  assert.match(page, /readSlotsInfo/)
  assert.match(page, /slotsSvc\.snapshot\(\)/)
})

test('v4 session tab right column has governance, todo, goal, boundary cards in a fixed order', () => {
  const proc = processJs
  assert.match(proc, /function InspectorGovernanceCard\([^)]*\)/)
  assert.match(proc, /function InspectorTodoCard\([^)]*\)/)
  assert.match(proc, /function InspectorGoalCard\([^)]*\)/)
  assert.match(proc, /function InspectorBoundariesCard\([^)]*\)/)
  const pv = proc.slice(proc.indexOf('function ProcessView('))
  const order = ['h(InspectorGovernanceCard', 'h(InspectorTodoCard', 'h(InspectorGoalCard', 'h(InspectorBoundariesCard'].map((n) => pv.indexOf(n))
  assert.ok(
    order.every((x) => x >= 0),
    'all four inspector cards built'
  )
  assert.deepEqual(
    order,
    order.slice().sort((a, b) => a - b),
    'governance → todo → goal → boundaries'
  )
  const aside = pv.slice(pv.indexOf("h('aside', { className: 'dshpano-proc-right dshpano-v4-aside' }"))
  const slotsOrder = ['card: govCard', 'card: todoCard', 'card: goalCard', 'card: boundsCard'].map((n) => aside.indexOf(n))
  assert.ok(
    slotsOrder.every((x) => x >= 0),
    'all four slots mounted'
  )
  assert.deepEqual(
    slotsOrder,
    slotsOrder.slice().sort((a, b) => a - b),
    'aside order is stable'
  )
  assert.match(proc, /todo\.progress/)
  assert.match(proc, /goal\.phase/)
  assert.match(proc, /boundaries\.compactions/)
})

test('session panel section is a read-only summary registered in the official slot', () => {
  assert.match(page, /conversation\.session\.panel\.section/)
  assert.match(page, /id: PANEL_ID,/)
  assert.match(page, /order: 30,/)
  const sys = sysSrc
  assert.match(sys, /function SessionSlimPanel\([^)]*\)/)
  assert.match(sys, /props\.sessionId/)
  assert.match(sys, /slim\.context/)
  assert.match(sys, /slim\.open/)
  assert.match(sys, /onOpenPanorama/)
  assert.match(page, /openPanoramaSession/)
  assert.match(page, /PENDING_VIEW_KEY/)
  // read-only: no fetch with POST/PUT/DELETE from the slim panel
  assert.doesNotMatch(sys, /method:\s*'(POST|PUT|DELETE|PATCH)'/)
})

test('slim deep link uses an in-memory view request, not desktop read-only localStorage', () => {
  // In the desktop shell plugin JS localStorage.setItem is silently refused, so
  // the deep link must travel through the module-level request plus window event.
  assert.match(page, /function requestPanoramaSession\([^)]*\)/)
  assert.match(page, /function takeViewRequest\([^)]*\)/)
  assert.match(page, /viewRequest = \{ view: 'process', sessionId: sessionId \}/)
  assert.match(page, /dispatchEvent\(new Event\('dsh-panorama:view-request'\)\)/)
  assert.match(page, /window\.addEventListener\('dsh-panorama:view-request', onViewRequest\)/)
  assert.match(page, /if \(viewRequest && viewRequest\.sessionId\) return viewRequest\.sessionId/)
  assert.match(page, /if \(viewRequest && viewRequest\.view === 'process'\) return 'process'/)
  // The slim button calls the runtime directly; the section registration must
  // not rely on an inject face the slot does not pass through to components.
  const slimSrc = sysSrc
  assert.match(slimSrc, /runtimeRef && typeof runtimeRef\.openPanoramaSession === 'function'/)
  const section = page.slice(
    page.indexOf('conversation.session.panel.section'),
    page.indexOf('ctx.effect(function () {\n          return function () {\n            for (var i = 0; i < disposers.length')
  )
  assert.doesNotMatch(section, /inject: function/)
  // openPanoramaSession no longer writes the pending view through localStorage.
  const open = page.slice(page.indexOf('openPanoramaSession: function (sessionId) {'), page.indexOf('openSession: function (sessionId) {'))
  assert.doesNotMatch(open, /localStorage/)
})

test('v4 retires the footer folds but keeps the goal roll-up contract', () => {
  assert.match(data, /goalSummary/)
  assert.match(data, /goals: goalItems, goalSummary: goalSummary/)
  assert.ok(!page.includes('foldSchedule = h(React.Fragment'))
  assert.ok(!page.includes('fold.goals'))
  assert.match(read('sidebars.ts'), /function OutsideCard\([^)]*\)/)
  assert.match(sysSrc, /v4\.system\.gov\.plan/)
  assert.match(sysSrc, /derived\.goalSummary/)
})

test('v3.2.0 knows about the new host domains in the derive fallback', () => {
  assert.match(data, /goalItems/)
  assert.match(read('i18n.ts'), /'system\.slots\.note'/)
})

// ── v3.3: deliverables + settings.section ───────────────────────────────
test('v4 retires the deliverables, stats, token and context inspector cards', () => {
  for (const gone of ['InspectorDeliverablesCard', 'InspectorStatsCard', 'InspectorTokenCard', 'InspectorContextCard', 'InspectorSubagentsCard']) {
    assert.ok(!processJs.includes('function ' + gone), gone + ' is gone')
    assert.ok(!processJs.includes('h(' + gone + ','), gone + ' is unmounted')
  }
  assert.ok(!processJs.includes('TokenDonut'))
  assert.ok(!processJs.includes('TokenCard'))
  assert.ok(!processJs.includes('ContextCard'))
  // the four v4 cards are still derived from real session fields
  assert.match(processJs, /session\.governance/)
  assert.match(processJs, /session\.todos/)
  assert.match(processJs, /session\.goal/)
  assert.match(processJs, /session\.boundaries/)
})

test('settings.section + settings.section.icon are registered read-only', () => {
  assert.match(page, /ctx\.slots\.inject\('settings\.section', function \(\) \{/)
  assert.match(page, /ctx\.slots\.inject\('settings\.section\.icon', function \(\) \{/)
  assert.match(page, /name: 'settings\.section',\n\s+id: PANEL_ID,\n\s+order: 60/)
  assert.match(page, /name: 'settings\.section\.icon',\n\s+id: PANEL_ID/)
  const sys = sysSrc
  assert.match(sys, /function PanoramaSettingsSection\([^)]*\)/)
  assert.match(sys, /readSavedRefresh\(\)/)
  assert.match(sys, /saveRefresh\(value\)/)
  assert.match(sys, /'settings\.title'/)
  assert.match(sys, /'settings\.metricsTitle'/)
  // settings component never writes sessions or calls mutating fetch
  const comp = sys.slice(sys.indexOf('function PanoramaSettingsSection'), sys.indexOf('function PanoramaSettingsSection') + 3000)
  assert.doesNotMatch(comp, /fetch\(|method:\s*'(POST|PUT|DELETE|PATCH)'/)
})

test('deliverables and settings i18n keys exist on both locales', () => {
  for (const key of [
    'deliverables.title',
    'deliverables.presented',
    'deliverables.changes',
    'deliverables.none',
    'settings.nav',
    'settings.title',
    'settings.refresh',
    'settings.metricsTitle',
    'settings.readonlyNote'
  ]) {
    const occurrences = (i18n.match(new RegExp("'" + key.replace(/\./g, '\\.') + "'", 'g')) || []).length
    assert.equal(occurrences, 2, key + ' appears once per locale')
  }
})

// ── v3.4: P2 governance domains (system cards + L2 card) ─────────────────
test('system page renders six governance domain cards', () => {
  const sys = sysSrc
  for (const domain of ['permissions', 'team', 'workflows', 'terminals', 'telemetry', 'credentials']) {
    assert.ok(sys.includes("domain: '" + domain + "'"), 'system card for ' + domain)
  }
  assert.match(sys, /function SystemPage\([^)]*\)/)
  assert.match(sys, /system\.permissions\.title/)
  assert.match(sys, /system\.team\.meta/)
  assert.match(sys, /system\.workflows\.title/)
  assert.match(sys, /system\.terminals\.title/)
  assert.match(sys, /system\.telemetry\.title/)
  assert.match(sys, /system\.credentials\.note/)
  // credentials card shows names + status only, never a value field
  assert.match(sys, /it\.configured === true \? tr\(t, 'system\.credentials\.configured'\)/)
  assert.doesNotMatch(sys, /credDomain\.values|credDomain\.secret|credDomain\.token/)
})

test('L2 governance inspector card reads session.governance and masks missing', () => {
  const proc = processJs
  assert.match(proc, /function InspectorGovernanceCard\([^)]*\)/)
  assert.match(proc, /var g = props\.session && props\.session\.governance/)
  assert.match(proc, /h\(InspectorGovernanceCard, \{ session: (?:session|sess), t: t \}\)/)
  assert.match(proc, /l2\.governance\.plan/)
  assert.match(proc, /l2\.governance\.permission/)
  assert.match(proc, /l2\.governance\.team/)
  assert.match(proc, /l2\.governance\.workflows/)
  assert.match(proc, /l2\.governance\.attachments/)
  // the card never fetches or writes
  const card = proc.slice(proc.indexOf('function InspectorGovernanceCard'), proc.indexOf('function SessionRail'))
  assert.doesNotMatch(card, /fetch\(|localStorage/)
})

test('governance i18n keys exist in both locales', () => {
  const zh = i18n.slice(i18n.indexOf('var zh = {'), i18n.indexOf('var en = {'))
  const en = i18n.slice(i18n.indexOf('var en = {'))
  for (const k of [
    'system.permissions.title',
    'system.team.title',
    'system.workflows.title',
    'system.terminals.title',
    'system.telemetry.title',
    'system.credentials.title',
    'system.credentials.configured',
    'l2.governance.title',
    'l2.governance.plan',
    'l2.governance.permission',
    'l2.governance.team'
  ]) {
    assert.ok(zh.includes("'" + k + "'"), 'zh ' + k)
    assert.ok(en.includes("'" + k + "'"), 'en ' + k)
  }
})

test('host snapshot declares schemaVersion 3 governance domains', () => {
  const host = hostSource
  assert.match(host, /const SNAPSHOT_SCHEMA_VERSION = 3/)
  for (const k of ['permissions', 'team', 'workflows', 'terminals', 'telemetry', 'credentials']) {
    assert.ok(new RegExp('\\b' + k + '\\b').test(host), 'returned domain ' + k)
  }
  assert.match(host, /\.\.\.domains/)
  assert.match(host, /function governanceFor\([^)]*\)/)
  assert.match(host, /governance: governance,/)
  assert.match(host, /for \(const agent of liveAgents\)/)
  assert.match(host, /listRecords\(\)/)
  assert.match(host, /describeRecord\(key\)/)
})

// ═══════════════════════════════════════════════════════════════════════════
// v4.0.0 — one skeleton, two themes, four tabs
// ═══════════════════════════════════════════════════════════════════════════

test('v4 tabs: four names, 此刻 is the default, hash + localStorage + keyboard', () => {
  const header = read('header.ts')
  assert.match(header, /var V4_TABS = \['now', 'sessions', 'system', 'settings'\]/)
  assert.match(page, /function parseHash\([^)]*\)/)
  assert.match(page, /function hashFor\([^)]*\)/)
  assert.match(page, /function writeHash\([^)]*\)/)
  assert.match(page, /window\.history\.replaceState\(null, '', next\)/)
  assert.match(page, /window\.addEventListener\('hashchange', onHashChange\)/)
  assert.match(page, /function readSavedTab\([^)]*\) \{ return readPref\(V4_TAB_KEY, V4_TABS, null\) \}/)
  assert.match(page, /function readSavedDefaultTab\([^)]*\)[^{]*\{ return readPref\(V4_DEFAULT_TAB_KEY, \['now', 'sessions', 'system'\], 'now'\)(?: \|\| 'now')? \}/)
  assert.match(page, /var initial = h0 \? h0\.tab : \(view === 'process' \? 'sessions' : \(saved \|\| readSavedDefaultTab\(\)\)\)/)
  assert.match(read('header.ts'), /var V4_TAB_KEY = 'dsh\.panorama\.tab'/)
  assert.match(page, /aria-selected': tab === id \? 'true' : 'false'/)
  assert.match(page, /tabIndex: tab === id \? 0 : -1/)
  assert.match(page, /document\.getElementById\('dshpano-tab-' \+ V4_TABS\[next\]\)/)
  assert.match(page, /var next = event\.key === 'ArrowRight'/)
  for (const k of ['v4.tab.now', 'v4.tab.sessions', 'v4.tab.system', 'v4.tab.settings']) assert.ok(i18n.includes("'" + k + "'"), k)
  const zh = i18n.slice(i18n.indexOf('var zh = {'), i18n.indexOf('var en = {'))
  const en = i18n.slice(i18n.indexOf('var en = {'))
  assert.match(zh, /'v4\.tab\.now': '此刻'/)
  assert.match(en, /'v4\.tab\.now': 'Now'/)
})

test('theme is host-owned: no theme state, no data-theme attribute, only --dsw-alias-* tokens', () => {
  // DSH owns light/dark, system preference and user theme override layers.
  // The client keeps no palette and no theme preference of its own.
  assert.ok(!/V4_THEME_KEY|readSavedTheme|saveTheme|function ThemeSwitch|sysDark|data-theme/.test(page), 'client source has no theme state')
  assert.doesNotMatch(read('header.ts'), /V4_THEME_KEY|dsh\.panorama\.theme/)
  assert.ok(!/prefers-color-scheme/.test(page), 'no OS-theme listener: the host theme service decides')
  assert.ok(!/data-theme/.test(css), 'no self-managed light/dark token blocks in CSS')
  assert.ok(!/rgba?\(|#[0-9a-fA-F]{3,8}\b/.test(css), 'no literal colours in CSS (tokens or color-mix only)')
  const dws = [...new Set([...css.matchAll(/var\((--dsw-[a-z0-9-]+)/g)].map((m) => m[1]))]
  assert.ok(dws.length >= 15, 'styles consume host theme tokens: ' + dws.length)
  for (const token of [
    '--dsw-alias-bg-base',
    '--dsw-alias-bg-layer-1',
    '--dsw-alias-border-l2',
    '--dsw-alias-label-primary',
    '--dsw-alias-state-business-primary',
    '--dsw-alias-state-warn-primary',
    '--dsw-alias-state-error-primary'
  ]) {
    assert.ok(dws.includes(token), 'host token wired: ' + token)
  }
  assert.ok(css.includes('color-mix(in srgb, var(--pano-accent)'), 'derived alphas use color-mix over tokens')
  assert.ok(!/--pano-[a-z-]+:\s*(?:#|rgb|hsl)/.test(css), '--pano-* layer only aliases tokens')
})

test('v4 settings tab: three preference rows, browser-local only, all option sets match storage', () => {
  assert.match(page, /function SettingsTab\([^)]*\)/)
  const st = page.slice(page.indexOf('function SettingsTab('))
  assert.equal((st.match(/row\('v4\.settings\./g) || []).length, 3, 'three preference rows (theme is host-owned)')
  for (const k of ['v4.settings.refresh', 'v4.settings.defaultTab', 'v4.settings.density']) assert.ok(st.includes("'" + k + "'"), k)
  assert.ok(!st.includes('v4.settings.theme'), 'no theme row: DSH Settings → Appearance owns it')
  assert.doesNotMatch(st, /fetch\(|method:\s*'(POST|PUT|DELETE|PATCH)'/)
  assert.match(page, /function readSavedDensity\([^)]*\)[^{]*\{ return readPref\(V4_DENSITY_KEY, \['comfortable', 'compact'\], 'comfortable'\)(?: \|\| 'comfortable')? \}/)
  assert.match(read('header.ts'), /var V4_DENSITY_KEY = 'dsh\.panorama\.density'/)
  assert.match(read('header.ts'), /var V4_DEFAULT_TAB_KEY = 'dsh\.panorama\.defaultTab'/)
  assert.match(read('header.ts'), /var REFRESH_OPTIONS = \[0, 10000, 30000, 60000\]/)
  assert.match(page, /\[10000, 'v4\.settings\.sec10'\], \[30000, 'v4\.settings\.sec30'\], \[60000, 'v4\.settings\.sec60'\]/)
})

test('settings sub-tabs: six categories, persisted choice, no fetch in SettingsTab, unknown forms never dropped', () => {
  const ps = read('page-settings.ts')
  assert.match(read('header.ts'), /var SETTINGS_SUBTABS = \['prefs', 'models', 'tools', 'ui', 'ext', 'readonly'\]/)
  assert.match(read('header.ts'), /var V4_SETTINGS_SUB_KEY = 'dsh\.panorama\.settingsSub'/)
  assert.match(page, /function readSavedSettingsSub\(\)[^{]*\{ return readPref\(V4_SETTINGS_SUB_KEY, SETTINGS_SUBTABS, 'prefs'\)/)
  assert.match(ps, /role: 'tablist'/)
  assert.match(ps, /'aria-controls': 'dshpano-setpanel'/)
  assert.match(ps, /'aria-selected': sub === id \? 'true' : 'false'/)
  assert.match(ps, /id: 'dshpano-settab-' \+ id/)
  assert.match(ps, /event\.key === 'ArrowRight'/)
  // the six sub-tabs map to i18n keys present in both locales
  for (const id of ['prefs', 'models', 'tools', 'ui', 'ext', 'readonly']) {
    assert.ok(i18n.includes("'v4.settings.subtab." + id + "':"), 'subtab key ' + id)
  }
  // category classifier: explicit map + heuristic fallback + ext bucket; every form gets exactly one bucket
  assert.match(ps, /var DSH_CFG_CATEGORY: Record<string, string> = \{/)
  assert.match(ps, /function dshConfigCategory\(form: PanoConfigForm\): string/)
  assert.match(ps, /return 'ext'/)
  assert.match(ps, /if \(Object\.prototype\.hasOwnProperty\.call\(DSH_CFG_CATEGORY, ns\)\) return DSH_CFG_CATEGORY\[ns\]/)
  assert.match(ps, /function dshConfigCounts\(forms: PanoConfigForm\[\], entries: PanoConfigEntry\[\]\): Record<string, number>/)
  assert.match(ps, /counts: Record<string, number> = \{ models: 0, tools: 0, ui: 0, ext: 0, readonly: entries\.length \}/)
  // readonly digest moved to its own sub-tab; default prefs view does not mount config forms
  assert.match(ps, /sub === 'prefs'/)
  const cfg = read('config.ts')
  assert.match(cfg, /sub === 'readonly'/)
  assert.match(cfg, /dshpano-cfg-readonly/)
  assert.match(cfg, /dshcfg\.emptyCategory/)
  // state stays in DshConfigCard above the per-category filter, so switching sub-tabs keeps drafts
  assert.match(cfg, /function DshConfigCard\(props: \{ t: PanoT; sub: string; onCounts\?:/)
  assert.match(cfg, /var categoryForms = forms\.filter\(function \(form: PanoConfigForm\) \{ return dshConfigCategory\(form\) === sub \}\)/)
  assert.match(cfg, /dshConfigCategory\(form\) === sub/)
  assert.match(cfg, /React\.useState<PanoConfigCardState>/)
  assert.ok(cfg.indexOf('React.useState<PanoConfigCardState>') < cfg.indexOf('forms.filter'), 'config state is declared before category filtering')
  // the local preference rows and sub-tab nav remain fetch-free
  const st = page.slice(page.indexOf('function SettingsTab('))
  assert.doesNotMatch(st, /fetch\(|method:\s*'(POST|PUT|DELETE|PATCH)'/)
})

test('v4 density: data-density attribute, compact overrides, reduced-motion kill switch', () => {
  assert.match(page, /'data-density': density/)
  assert.match(css, /\.dshpano-root\[data-density="compact"\] \.dshpano-v4-sess \{[^}]*padding: 6px 12px 5px;/)
  assert.match(css, /\.dshpano-root\[data-density="compact"\] \.dshpano-ws-body \{ gap: 5px; \}/)
  assert.match(
    css,
    /@media \(prefers-reduced-motion: reduce\) \{\s*\.dshpano-root \*, \.dshpano-root \*::before, \.dshpano-root \*::after \{ animation: none !important; transition: none !important; \}/
  )
  assert.match(css, /@keyframes dshpano-fade \{ from \{ opacity: 0; \} to \{ opacity: 1; \} \}/)
  assert.match(css, /animation: dshpano-fade \.16s ease-out/)
})

test('v4 会话 tab: left rail (search + filter), 2-turn window and earlier control', () => {
  assert.match(read('header.ts'), /var V4_TURN_PAGE = 2/)
  assert.match(processJs, /function SessionRail\([^)]*\)/)
  assert.match(processJs, /type: 'search'/)
  assert.match(processJs, /tr\(t, 'v4\.sessions\.search'\)/)
  assert.match(processJs, /aria-label': tr\(t, 'v4\.sessions\.searchAria'\)/)
  assert.match(processJs, /'aria-current': s\.id === selectedId \? 'true' : 'false'/)
  assert.match(processJs, /var turnWindowState = React\.useState\(V4_TURN_PAGE\)/)
  assert.match(processJs, /var shownStart = Math\.max\(0, allTurns\.length - turnWindow\)/)
  assert.match(processJs, /setTurnWindow\(function \(n(: number)?\) \{ return n \+ V4_TURN_PAGE \}\)/)
  assert.match(processJs, /tr\(t, 'v4\.sessions\.earlier', \{ n: hiddenTurns \}\)/)
  assert.match(processJs, /h\(SessionRail, \{ sessions: railSessions/)
  assert.match(processJs, /dshpano-process dshpano-v4-process/)
  assert.match(processJs, /dshpano-proc-center dshpano-v4-center/)
  assert.match(processJs, /function V4InspectorSlot\([^)]*\)/)
  assert.match(processJs, /h\(V4InspectorSlot, \{ card: govCard/)
  assert.match(processJs, /tr\(t, 'v4\.sessions\.emptyCard'\)/)
})

test('v4 此刻 tab: compact card keeps context/jobs/todos/subagents/model meta and opens in-tab', () => {
  assert.match(sessionJs, /className: 'dshpano-session dshpano-v4-sess'/)
  assert.match(sessionJs, /className: 'dshpano-title-btn dshpano-v4-sess-titlebtn'/)
  assert.match(sessionJs, /className: 'dshpano-linkbtn dshpano-viewproc'/)
  assert.match(sessionJs, /onClick: function \(\) \{ onProcess\(session\.id\) \}/)
  assert.match(sessionJs, /var onOpen = props\.onOpen/)
  assert.match(sessionJs, /var onProcess = props\.onProcess/)
  assert.match(sessionJs, /if \(e && e\.stopPropagation\) e\.stopPropagation\(\); onOpen\(session\.id\)/)
  assert.match(sessionJs, /tr\(t, 'session\.jobsCount', \{ n: jobs\.length \}\)/)
  assert.match(sessionJs, /v4\.sessions\.todosN/)
  assert.match(sessionJs, /v4\.sessions\.subagentsN/)
  assert.match(sessionJs, /\(props\.modelCount \|\| 0\) > 1 && model\.id/)
  assert.match(sessionJs, /isIdle \? tr\(t, 'v4\.sessions\.idleLine'\) : stage\.label/)
  assert.match(sessionJs, /dshpano-v4-ctxbar/)
  // the overview no longer carries fold/details markup
  assert.ok(!page.includes('function Fold'))
  assert.ok(!page.includes('FoldSessionRow'))
})

test('v4 removes retired v3 blocks: no token donut, fleet tree, timeline or five folds', () => {
  for (const gone of ['TokenDonut', 'TokenCard', 'ContextCard', 'FleetCard', 'CoverageCard', 'JobsCard', 'Timeline', 'PendingBlock']) {
    assert.ok(!src.includes('function ' + gone), gone + ' is gone from src')
  }
  // Settings legitimately uses <details> for its read-only digest; the retired
  // five folds were in the overview page, so the guard excludes page-settings.
  assert.ok(!page.replace(read('page-settings.ts'), '').includes("h('details'"))
  assert.ok(!page.includes('h(Timeline'))
  assert.ok(!page.includes('h(CoverageCard'))
  // the 12 domains still live in the system tab, now grouped
  assert.match(sysSrc, /dshpano-v4-groups/)
  assert.match(sysSrc, /function group\([^)]*\)/)
  assert.match(sysSrc, /group\('ext', tr\(t, 'v4\.system\.group\.ext'\), extSum, \[pluginCard, mcpCard, skillsCard, modelsCard\], true\)/)
  assert.match(sysSrc, /group\('runtime', tr\(t, 'v4\.system\.group\.runtime'\), runtimeSum, \[termCard, teleCard, slotsCard\], false\)/)
})

test('v4 i18n: every v4 key exists in both locales and the dictionaries stay balanced', () => {
  const zh = i18n.slice(i18n.indexOf('var zh = {'), i18n.indexOf('var en = {'))
  const en = i18n.slice(i18n.indexOf('var en = {'))
  const zhKeys = [...zh.matchAll(/^\s+'([a-zA-Z0-9_.]+)':/gm)].map((m) => m[1])
  const enKeys = [...en.matchAll(/^\s+'([a-zA-Z0-9_.]+)':/gm)].map((m) => m[1])
  assert.deepEqual(zhKeys.slice().sort(), enKeys.slice().sort(), 'zh and en define the same keys')
  const v4zh = zhKeys.filter((k) => k.startsWith('v4.'))
  const v4en = enKeys.filter((k) => k.startsWith('v4.'))
  assert.ok(v4zh.length >= 60, 'v4 zh keys: ' + v4zh.length)
  assert.deepEqual(v4zh.slice().sort(), v4en.slice().sort())
  assert.equal(new Set(zhKeys).size, zhKeys.length, 'no duplicate zh keys')
  assert.equal(new Set(enKeys).size, enKeys.length, 'no duplicate en keys')
})

test('v4 CSS keeps the visual rules: 12px floor, 12px radii on cards, responsive single column', () => {
  const small = [...css.matchAll(/font-size:\s*([0-9.]+)px/g)].filter((m) => parseFloat(m[1]) < 12)
  assert.equal(small.length, 0, 'sub-12px font sizes: ' + small.map((m) => m[0]).join(', '))
  assert.equal((css.match(/#[0-9a-fA-F]{3,8}\b/g) || []).length, 0, 'no hex colours')
  assert.match(css, /@media \(max-width: 1200px\)/)
  assert.match(css, /@media \(max-width: 900px\)/)
  assert.match(css, /@media \(max-width: 620px\)/)
  assert.match(css, /\.dshpano-v4-nowgrid \{ display: grid; grid-template-columns: minmax\(0, 1fr\) 312px; gap: 18px;/)
  assert.match(css, /\.dshpano-process\.dshpano-v4-process \{ display: grid; grid-template-columns: 250px minmax\(0, 1fr\) 296px; gap: 16px;/)
})

test('tool step card renders nested PTC child calls (children[]) with count and error state', () => {
  assert.match(processJs, /var children = arrOf(?:<PanoTool>)?\(tool\.children\)/)
  assert.match(processJs, /dshpano-toolchildren/)
  assert.match(processJs, /dshpano-toolchild-name/)
  assert.match(processJs, /process\.childrenShort/)
  assert.match(processJs, /process\.childrenErr/)
  assert.match(css, /\.dshpano-toolchildren \{/)
  assert.match(css, /\.dshpano-toolchild-err \{/)
  assert.ok(i18n.includes("'process.children': '嵌套子调用 · {n}'"), 'zh children key')
  assert.ok(i18n.includes("'process.children': 'Nested calls · {n}'"), 'en children key')
})

// ── v5 · DSH live config card (settings tab) ─────────────────────────────
test('v5 settings tab mounts DshConfigCard; local preference rows stay fetch-free', () => {
  assert.match(page, /h\(DshConfigCard, \{ t: t, sub: sub, onCounts: onCounts \}\)/)
  const st = page.slice(page.indexOf('function SettingsTab('), page.indexOf('// ── v4 · the page'))
  assert.doesNotMatch(st, /fetch\(|method:\s*'(POST|PUT|DELETE|PATCH)'/)
  assert.match(read('config.ts'), /function DshConfigCard\([^)]*\)/)
  assert.match(read('config.ts'), /function DshConfigForm\([^)]*\)/)
  assert.match(read('config.ts'), /function DshConfigField\([^)]*\)/)
})

test('v5 config card only uses the dedicated config URL and same-origin credentials', () => {
  const cfg = read('config.ts')
  assert.match(read('header.ts'), /var CONFIG_URL = 'api\/dsh-panorama\/config'/)
  assert.match(cfg, /function dshConfigGet\(\)/)
  assert.match(cfg, /function dshConfigPost\(payload: PanoConfigPostPayload\)/)
  assert.match(cfg, /method: 'POST'/)
  assert.match(cfg, /'content-type': 'application\/json'/)
  assert.match(cfg, /credentials: 'same-origin'/)
  assert.match(cfg, /expectedRevision: form\.revision/)
})

test('v5 config card stages edits, validates inputs, reports conflicts and unsets nothing by accident', () => {
  const cfg = read('config.ts')
  assert.match(cfg, /function dshParseText\(field: PanoConfigField, text: unknown\)/)
  assert.match(cfg, /function dshFieldDraft\(field: PanoConfigField\)/)
  assert.match(cfg, /ops\.push\(\{ op: 'set', path: \[key\], value: parsed \}\)/)
  assert.match(cfg, /if \(bad \|\| ops\.length === 0\)/)
  assert.match(cfg, /err\.code === 'conflict'/)
  assert.match(cfg, /onDiscard: onDiscard/)
  assert.match(cfg, /onDraft: onDraft/)
  assert.match(cfg, /onSave: onSave/)
})

test('v5 config card renders secret fields as configured flags without values', () => {
  const cfg = read('config.ts')
  assert.match(cfg, /field\.type === 'secret'/)
  assert.match(cfg, /secretSet/)
  assert.match(cfg, /field\.type === 'complex'/)
  assert.match(cfg, /dshcfg\.readonly/)
  assert.match(cfg, /dshcfg\.unavailable/)
})

test('v5 dshcfg i18n keys exist in both locales and cover the card states', () => {
  const zh = i18n.slice(i18n.indexOf('var zh = {'), i18n.indexOf('var en = {'))
  const en = i18n.slice(i18n.indexOf('var en = {'))
  for (const k of [
    'title',
    'sub',
    'loading',
    'loadFailed',
    'unavailable',
    'reload',
    'count',
    'profile',
    'intro',
    'readonly',
    'noEditable',
    'save',
    'saving',
    'discard',
    'saved',
    'conflict',
    'saveFailed',
    'emptyCategory',
    'catCount',
    'readonlyTitle',
    'noEntries'
  ]) {
    assert.equal(zh.split("'dshcfg." + k + "':").length - 1, 1, 'zh dshcfg.' + k)
    assert.equal(en.split("'dshcfg." + k + "':").length - 1, 1, 'en dshcfg.' + k)
  }
  assert.ok(!i18n.includes('不改 DSH 配置'), 'stale read-only settings subtitle removed')
  assert.ok(!i18n.includes('never DSH config'), 'stale en read-only settings subtitle removed')
})

test('v5 config card CSS is token-only and honours the 12px floor', () => {
  for (const cls of ['.dshpano-cfg-card', '.dshpano-cfg-field', '.dshpano-cfg-input', '.dshpano-cfg-let']) {
    if (cls === '.dshpano-cfg-let') continue
    assert.ok(css.includes(cls), cls)
  }
  assert.match(css, /\.dshpano-cfg-input \{[^}]*background: var\(--pano-surface\)/)
  assert.match(css, /\.dshpano-cfg-msg\.is-error \{ color: var\(--pano-err\); \}/)
})

// ── P1: client fragment decomposition ────────────────────────────────────
test('the three former monoliths are split by concern; the page uses extracted hooks', () => {
  for (const gone of ['09-process.ts', '09b-system.ts', '10-page.ts', '06-sidecards.ts']) {
    assert.ok(!fs.existsSync(path.join(srcDir, gone)), gone + ' retired')
  }
  // OverviewPage keeps orchestration only: stateful effects live in page-hooks.ts.
  const pv = page.slice(page.indexOf('function OverviewPage('))
  assert.doesNotMatch(pv.slice(0, pv.indexOf('function factory(')), /React\.useState<|React\.useEffect\(function \(\) \{\n {6}mountedRef/)
  assert.match(page, /function useSnapshot\(runtime: PanoRuntime\)/)
  assert.match(page, /function useSlotsInfo\(runtime: PanoRuntime\)/)
  assert.match(page, /function usePageNav\(\)/)
  assert.match(page, /function useAppearance\(\)/)
  assert.match(page, /var snap = useSnapshot\(runtime\)/)
  assert.match(page, /var nav = usePageNav\(\)/)
  // split files exist and are wired through the manifest, not glob discovery
  for (const f of ['process-steps.ts', 'process-turn.ts', 'process-inspectors.ts', 'process-rail.ts', 'process-view.ts']) {
    assert.ok(parts.includes(f), f + ' listed in manifest')
  }
  for (const f of ['system-page.ts', 'system-slim.ts', 'system-settings.ts', 'page-hooks.ts', 'page-runtime.ts']) {
    assert.ok(parts.includes(f), f + ' listed in manifest')
  }
})

test('client fragments declare top-level functions only once (shared global scope guard)', () => {
  const seen = new Map()
  for (const f of parts) {
    const text = read(f)
    for (const m of text.matchAll(/^ {2}function ([A-Za-z_$][\w$]*)\s*\(/gm)) {
      assert.ok(!seen.has(m[1]), m[1] + ' declared in both ' + seen.get(m[1]) + ' and ' + f)
      seen.set(m[1], f)
    }
  }
  assert.ok(seen.size > 100, 'fragments still define the shared component/helper set')
})

test('no client fragment is a god file: the page and process roots stay under 500 lines', () => {
  const sizes = Object.fromEntries(parts.map((f) => [f, read(f).split('\n').length]))
  assert.ok(sizes['page.ts'] < 320, 'page.ts is ' + sizes['page.ts'] + ' lines')
  assert.ok(sizes['process-view.ts'] < 260, 'process-view.ts is ' + sizes['process-view.ts'] + ' lines')
  assert.ok(sizes['system-page.ts'] < 240, 'system-page.ts is ' + sizes['system-page.ts'] + ' lines')
  // largest non-asset fragments remain the two data tables (i18n / css)
  const biggest = parts.filter((f) => f !== 'i18n.ts' && f !== 'css.ts').sort((a, b) => sizes[b] - sizes[a])[0]
  assert.ok(sizes[biggest] < 400, biggest + ' is ' + sizes[biggest] + ' lines')
})
