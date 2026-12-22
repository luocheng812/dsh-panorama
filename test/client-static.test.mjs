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

test('normalizeActivity keeps per-bucket usage so the token hint matches the 30-minute window', () => {
  assert.match(data, /function addBucketUsage\(slot, u\)/)
  assert.match(data, /addBucketUsage\(slots\[idx2\], bb\.usage\)/)
  assert.match(data, /kpiUsage30\.input \+= num\(u30\.input\)/)
  // hint is built from usage30 (30-min), never from the all-time session tokens
  assert.match(charts, /var u30 = d\.kpi\.usage30/)
  assert.match(charts, /tokenHint = u30\.known \? usageHint\(u30\)/)
})

test('KPI token label switches to Today / session total only when 30-minute buckets are absent', () => {
  assert.match(charts, /if \(hasStepViz && \(u30\.known \|\| act\.totalTokens > 0\)\)/)
  assert.match(charts, /tokenTitle = tr\(t, 'kpi\.tokens30'\)/)
  assert.match(charts, /else if \(todayU\)/)
  assert.match(charts, /tokenTitle = tr\(t, 'tokens\.sessionTotal'\)/)
})

// ── P1: tab Arrow focus ──────────────────────────────────────────────────
test('tab keyboard handler focuses the target tab by id (not the old aria-selected node)', () => {
  assert.ok(page.includes("document.getElementById('dshpano-tab-' + next)"))
  assert.doesNotMatch(page, /querySelector\('\[aria-selected="true"\]'\)/)
  assert.match(page, /key === 'Home' \? 'overview' : key === 'End' \? 'process'/)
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
  assert.match(read('08-sidebars.js'), /function isTightSession\(s\)/)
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
