// build/test/client-static.test.mjs — static regression guards for the browser half.
// Pure static assertions (no browser, no server): the same checks run in CI / npm test.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = path.join(root, 'src')
const parts = fs
  .readdirSync(srcDir)
  .filter((f) => f.endsWith('.js'))
  .sort()
const read = (f) => fs.readFileSync(path.join(srcDir, f), 'utf8')
const src = parts.map(read).join('\n\n')
const client = fs.readFileSync(path.join(root, 'client.js'), 'utf8')
const css = read('03-css.js')
const i18n = read('01-i18n.js')
const charts = read('05-charts.js')
const data = read('04c-data.js')
const page = read('10-page.js')
const processJs = read('09-process.js')
const sessionJs = read('07-session.js')

// ── build reproducibility ────────────────────────────────────────────────
test('client.js is the deterministic concatenation of src/*.js', () => {
  const built = parts.map((f) => read(f).replace(/[\r\n]+$/, '')).join('\n\n') + '\n\n'
  assert.equal(client, built)
})

test('client.js passes node --check (loaded as a script, not a module)', () => {
  // new Function only parses; it never executes the bundle.
  assert.doesNotThrow(() => new Function(client))
})

// ── P1: ActivityPulse hover closure ──────────────────────────────────────
test('ActivityPulse hover handlers capture the bucket index per column (no var-k closure)', () => {
  assert.match(charts, /function hoverHandlers\(idx\)/, 'hover factory exists')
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
  assert.match(data, /function addBucketUsage\(slot, u\)/)
  assert.match(data, /addBucketUsage\(slots\[idx2\], bb\.usage\)/)
  assert.match(data, /kpiUsage30\.input \+= num\(u30\.input\)/)
  // Phase 2: the "Today" card reads the local-day roll-up (stats.today) with
  // tokensToday as a legacy fallback that leaves counts unknown (null) rather than zero.
  assert.match(data, /var stToday = stats\.today/)
  assert.match(data, /today = \{ sessions: null, turns: null, steps: null, toolCalls: null, toolErrors: null,/)
  assert.match(read('08-sidebars.js'), /function TodayCard\(props\)/)
  assert.match(read('08-sidebars.js'), /var today = props\.today/)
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
test('the global Process tab is gone: the session workspace is an L2 drill-down with a back button', () => {
  assert.doesNotMatch(page, /dshpano-tab-process/)
  assert.doesNotMatch(page, /role: 'tablist'/)
  assert.match(page, /view === 'process'/)
  assert.match(page, /className: 'dshpano-btn dshpano-l2back'/)
  assert.match(page, /tr\(t, 'l2\.back'\)/)
  assert.match(page, /l2\.aria/)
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
  assert.match(read('00-header.js'), /var DEFAULT_VISIBLE_STEPS = 8/)
  assert.match(read('00-header.js'), /var EARLIER_STEP_PAGE = 8/)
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
  assert.doesNotMatch(sessionJs, /function Ribbon\(props\)/)
  assert.doesNotMatch(sessionJs, /h\(Ribbon,/)
  assert.match(sessionJs, /className: 'dshpano-linkbtn dshpano-viewproc'/)
  assert.match(processJs, /function focusVisibleFor\(key\)/)
})

test('process view no longer repeats recent activity in its right column', () => {
  const right = processJs.slice(processJs.indexOf("h('aside', { className: 'dshpano-proc-right' }"))
  assert.doesNotMatch(right, /h\(Timeline,/)
  assert.doesNotMatch(processJs, /var sessionEvents = /)
  assert.match(right, /InspectorStatsCard/)
})

test('pending nowbar cell turns into a waiting filter button only when pending > 0', () => {
  assert.match(charts, /is-clickable/)
  assert.match(charts, /onFilter\('waiting'\)/)
  assert.match(charts, /kpi\.pendingGo/)
  assert.match(processJs, /function focusVisibleFor\(key\)/)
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
  assert.match(read('08-sidebars.js'), /function isTightSession\(x\)/)
})

test('coverage card reads the three host domains and states available:false honestly', () => {
  const side = read('08-sidebars.js')
  assert.match(side, /function CoverageCard\(props\)/)
  assert.match(side, /data\.automation/)
  assert.match(side, /data\.plugins/)
  assert.match(side, /data\.mcp/)
  assert.match(side, /coverage\.unavailable/)
  assert.match(page, /h\(CoverageCard, \{ key: 'coverage', data: data, t: t \}\)/)
})

test('a second model re-introduces per-card chips and a model-count toolbar hint', () => {
  assert.match(page, /modelCount > 1/)
  assert.match(sessionJs, /props\.modelCount > 1 && model\.id/)
  assert.match(page, /toolbar\.models/)
  assert.match(data, /kpiSteps/)
})

// ── Phase 2: L1 six-block contract + five footer folds ───────────────────
test('L1 renders exactly six first-screen blocks and five footer folds', () => {
  // six blocks: now strip, needs-you (conditional), feed, pulse, today, beyond
  assert.match(page, /h\(KpiRow, \{ derived: d, t: t, onFilter: setFilter \}\)/)
  assert.match(page, /h\(NeedsYou, \{ rows: needs,/)
  assert.match(page, /h\(Feed, \{/)
  assert.match(page, /h\(ActivityPulse, \{ activity: d\.activity, t: t \}\)/)
  assert.match(page, /h\(TodayCard, \{ today: d\.today, derived: d, t: t \}\)/)
  assert.match(page, /h\(OutsideCard, \{ derived: d, t: t, now: now, data: data \}\)/)
  // five folds exist and are closed by default (native <details>, no open attr)
  for (const key of ['fold.all', 'fold.jobs', 'fold.schedule', 'fold.system', 'fold.usage']) {
    assert.ok(page.includes("tr(t, '" + key + "'"), 'fold ' + key)
  }
  assert.equal((page.match(/h\(Fold, \{ foldKey:/g) || []).length, 5, 'exactly five folds')
  assert.doesNotMatch(page, /<details[^>]+open/, 'folds start closed')
  // old always-on detail cards no longer sit at the top level of the overview body
  const body = page.slice(page.indexOf('function OverviewBody'), page.indexOf('// ── Storage helpers'))
  assert.ok(!body.includes("h('details'"), 'legacy single details block is gone')
})

test('NeedsYou is conditional, capped at three rows, and opens the blocked session', () => {
  const side = read('08-sidebars.js')
  assert.match(side, /function needsYouItems\(derived, t, now\)/)
  assert.match(side, /if \(!rows\.length\) return null/, 'no empty placeholder')
  assert.match(side, /var shown = rows\.slice\(0, 3\)/)
  assert.match(side, /onClick: function \(\) \{ onOpen\(row\.sessionId\) \}/)
  assert.match(side, /needs\.waited/)
  assert.match(side, /tr\(t, 'needs\.more', \{ n: rows\.length \}\)/)
})

test('Today card is labelled as a local-day roll-up and never fakes unknown counts', () => {
  const side = read('08-sidebars.js')
  assert.match(side, /tr\(t, 'today\.sub'\)/)
  assert.match(side, /hasCounts \?/)
  assert.match(side, /today\.unavailable/)
  assert.match(read('04c-data.js'), /todaySessions/)
})

test('session list is flat (no workspace grouping) and uses the fixed status order', () => {
  const side = read('08-sidebars.js')
  const feed = side.slice(side.indexOf('function Feed(props)'))
  assert.doesNotMatch(feed, /dshpano-ws-head/)
  assert.doesNotMatch(feed, /dshpano-ws-title/)
  assert.match(feed, /filtered\.slice\(\)\.sort\(sessionSort\)/)
  assert.match(feed, /feed\.sortHint/)
  assert.match(feed, /feed\.titleSessions/)
})

test('theme colours are token-only: no hex fallbacks, no sub-12px font sizes', () => {
  const hex = css.match(/#[0-9a-fA-F]{3,8}\b/g) || []
  assert.equal(hex.length, 0, 'hex colours left: ' + hex.slice(0, 5).join(', '))
  assert.match(css, /var\(--dsw-alias-bg-base\)/, 'tokens still flow through --pano-*')
  const small = [...css.matchAll(/font-size:\s*([0-9.]+)px/g)].filter((m) => parseFloat(m[1]) < 12)
  assert.equal(small.length, 0, 'sub-12px font sizes: ' + small.map((m) => m[0]).join(', '))
  assert.doesNotMatch(css, /--ov-/)
})

test('host snapshot carries schemaVersion and a local-day today roll-up', () => {
  const host = fs.readFileSync(path.join(root, 'index.js'), 'utf8')
  assert.match(host, /const SNAPSHOT_SCHEMA_VERSION = 3/)
  assert.match(host, /schemaVersion: SNAPSHOT_SCHEMA_VERSION,/)
  assert.match(host, /function emptyToday\(\)/)
  assert.match(host, /function todayFromEvents\(events, todayStart\)/)
  assert.match(host, /today: statsAcc\.today,/)
})

// ── Phase 3: system page, L2 inspectors, session-panel slim ──────────────
test('system page is a second in-main view reachable from the system fold', () => {
  assert.match(page, /view === 'system'/)
  assert.match(page, /h\(SystemPage, \{/)
  assert.match(page, /onSystem: function \(\) \{ setView\('system'\); setFocus\(null\) \}/)
  assert.match(page, /tr\(t, 'system\.open'\)/)
  const sys = read('09b-system.js')
  assert.match(sys, /function SystemPage\(props\)/)
  for (const domain of ['plugins', 'mcp', 'automation', 'skills', 'models', 'slots']) {
    assert.ok(sys.includes("domain: '" + domain + "'"), 'domain ' + domain)
  }
  assert.match(sys, /tr\(t, 'system\.unavailable'\)/)
})

test('system page reports unavailable domains instead of faking zero', () => {
  const sys = read('09b-system.js')
  assert.match(sys, /var available = props\.available !== false/)
  assert.match(sys, /available \? props\.children : h\('p'/)
  assert.match(sys, /slotsInfo\.available/)
  assert.match(page, /readSlotsInfo/)
  assert.match(page, /slotsSvc\.snapshot\(\)/)
})

test('L2 inspector has todo, goal, subagent and boundary cards in a fixed order', () => {
  const proc = read('09-process.js')
  assert.match(proc, /function InspectorTodoCard\(props\)/)
  assert.match(proc, /function InspectorGoalCard\(props\)/)
  assert.match(proc, /function InspectorBoundariesCard\(props\)/)
  const aside = proc.slice(proc.indexOf("h('aside', { className: 'dshpano-proc-right' }"))
  const order = ['InspectorTodoCard', 'InspectorGoalCard', 'InspectorSubagentsCard', 'InspectorBoundariesCard'].map((n) => aside.indexOf(n))
  assert.ok(
    order.every((x) => x >= 0),
    'all inspector cards mounted'
  )
  assert.deepEqual(
    order,
    order.slice().sort((a, b) => a - b),
    'inspector order keeps todo/goal before boundaries'
  )
  assert.match(proc, /todo\.progress/)
  assert.match(proc, /goal\.phase/)
  assert.match(proc, /boundaries\.compactions/)
})

test('session panel section is a read-only summary registered in the official slot', () => {
  assert.match(page, /conversation\.session\.panel\.section/)
  assert.match(page, /id: PANEL_ID,/)
  assert.match(page, /order: 30,/)
  const sys = read('09b-system.js')
  assert.match(sys, /function SessionSlimPanel\(props\)/)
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
  assert.match(page, /function requestPanoramaSession\(sessionId\)/)
  assert.match(page, /function takeViewRequest\(\)/)
  assert.match(page, /viewRequest = \{ view: 'process', sessionId: sessionId \}/)
  assert.match(page, /dispatchEvent\(new Event\('dsh-panorama:view-request'\)\)/)
  assert.match(page, /window\.addEventListener\('dsh-panorama:view-request', onViewRequest\)/)
  assert.match(page, /if \(viewRequest && viewRequest\.sessionId\) return viewRequest\.sessionId/)
  assert.match(page, /if \(viewRequest && viewRequest\.view === 'process'\) return 'process'/)
  // The slim button calls the runtime directly; the section registration must
  // not rely on an inject face the slot does not pass through to components.
  const slimSrc = read('09b-system.js')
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

test('goals fold merges into schedules and goal roll-up derives from session projections', () => {
  assert.match(data, /goalSummary/)
  assert.match(data, /goals: goalItems, goalSummary: goalSummary/)
  assert.match(page, /foldSchedule = h\(React\.Fragment, null, scheduleBlock, foldGoals\)/)
  assert.match(page, /fold\.goals/)
  assert.match(read('08-sidebars.js'), /function OutsideCard\(props\)/)
})

test('v3.2.0 knows about the new host domains in the derive fallback', () => {
  assert.match(data, /goalItems/)
  assert.match(read('01-i18n.js'), /'system\.slots\.note'/)
})

// ── v3.3: deliverables + settings.section ───────────────────────────────
test('L2 deliverables card exists and is wired to the session.deliverables field', () => {
  assert.match(processJs, /function InspectorDeliverablesCard\(props\)/)
  assert.match(processJs, /var d = props\.session && props\.session\.deliverables/)
  assert.match(processJs, /h\(InspectorDeliverablesCard, \{ session: session, t: t \}\)/)
  // no fabricated empties: the card hides when both lists are empty
  assert.match(processJs, /if \(!files\.length && !changes\.length\) return null/)
  // read-only: no fetch/state writes inside the card
  const card = processJs.slice(processJs.indexOf('function InspectorDeliverablesCard'), processJs.indexOf('function InspectorStatsCard'))
  assert.doesNotMatch(card, /fetch\(|localStorage/)
})

test('settings.section + settings.section.icon are registered read-only', () => {
  assert.match(page, /ctx\.slots\.inject\('settings\.section', function \(\) \{/)
  assert.match(page, /ctx\.slots\.inject\('settings\.section\.icon', function \(\) \{/)
  assert.match(page, /name: 'settings\.section',\n\s+id: PANEL_ID,\n\s+order: 60/)
  assert.match(page, /name: 'settings\.section\.icon',\n\s+id: PANEL_ID/)
  const sys = read('09b-system.js')
  assert.match(sys, /function PanoramaSettingsSection\(props\)/)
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
  const sys = read('09b-system.js')
  for (const domain of ['permissions', 'team', 'workflows', 'terminals', 'telemetry', 'credentials']) {
    assert.ok(sys.includes("domain: '" + domain + "'"), 'system card for ' + domain)
  }
  assert.match(sys, /function SystemPage\(props\)/)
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
  const proc = read('09-process.js')
  assert.match(proc, /function InspectorGovernanceCard\(props\)/)
  assert.match(proc, /var g = props\.session && props\.session\.governance/)
  assert.match(proc, /h\(InspectorGovernanceCard, \{ session: session, t: t \}\)/)
  assert.match(proc, /l2\.governance\.plan/)
  assert.match(proc, /l2\.governance\.permission/)
  assert.match(proc, /l2\.governance\.team/)
  assert.match(proc, /l2\.governance\.workflows/)
  assert.match(proc, /l2\.governance\.attachments/)
  // the card never fetches or writes
  const card = proc.slice(proc.indexOf('function InspectorGovernanceCard'), proc.indexOf('function InspectorStatsCard'))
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
  const host = fs.readFileSync(path.join(root, 'index.js'), 'utf8')
  assert.match(host, /const SNAPSHOT_SCHEMA_VERSION = 3/)
  for (const k of ['permissions', 'team', 'workflows', 'terminals', 'telemetry', 'credentials']) {
    assert.ok(host.includes('    ' + k + '\n') || host.includes('    ' + k + ','), 'returned domain ' + k)
  }
  assert.match(host, /function governanceFor\(values, events, hasProjections\)/)
  assert.match(host, /governance: governance,/)
  assert.match(host, /for \(const agent of liveAgents\)/)
  assert.match(host, /listRecords\(\)/)
  assert.match(host, /describeRecord\(key\)/)
})
