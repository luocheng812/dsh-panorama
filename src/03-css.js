  var CSS = `
.dshpano-root {
  --pano-bg: var(--dsw-alias-bg-base);
  --pano-surface: var(--dsw-alias-bg-layer-1);
  --pano-surface-2: var(--dsw-alias-bg-layer-2);
  --pano-well: var(--dsw-alias-bg-module-platform, var(--dsw-alias-bg-layer-2));
  --pano-line: var(--dsw-alias-border-l2, rgba(20, 30, 50, .11));
  --pano-line-strong: var(--dsw-alias-border-l3, rgba(20, 30, 50, .2));
  --pano-text: var(--dsw-alias-label-primary);
  --pano-text-2: var(--dsw-alias-label-secondary);
  --pano-text-3: var(--dsw-alias-label-tertiary);
  --pano-accent: var(--dsw-alias-state-business-primary);
  --pano-model: var(--dsw-alias-chart-messages);
  --pano-tools: var(--dsw-alias-chart-tools);
  --pano-other: var(--dsw-alias-chart-system);
  --pano-ok: var(--dsw-alias-state-success-primary);
  --pano-warn: var(--dsw-alias-state-warn-primary);
  --pano-err: var(--dsw-alias-state-error-primary);
  --pano-idle: var(--dsw-alias-state-idle-primary);
  --pano-done: var(--dsw-alias-state-done-primary);
  --pano-mono: var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace);
  --pano-radius: 16px;
  --pano-radius-sm: 10px;
  --pano-accent-weak: rgba(65, 118, 230, .09);
  --pano-accent-weak: color-mix(in srgb, var(--pano-accent) 9%, transparent);
  --pano-warn-weak: rgba(227, 154, 28, .08);
  --pano-warn-weak: color-mix(in srgb, var(--pano-warn) 8%, transparent);
  --pano-err-weak: rgba(224, 71, 71, .07);
  --pano-err-weak: color-mix(in srgb, var(--pano-err) 7%, transparent);
  --pano-hover: var(--dsw-alias-interactive-bg-hover, rgba(38, 49, 72, .055));
  --pano-shadow: 0 2px 8px rgba(0, 0, 0, .1);
  height: 100%;
  overflow-x: hidden;
  overflow-y: auto;
  box-sizing: border-box;
  background: var(--pano-bg);
  color: var(--pano-text);
  font-family: var(--dsw-font-family, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei UI', 'Microsoft YaHei', sans-serif);
  font-size: 13px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}
.dshpano-root *, .dshpano-root *::before, .dshpano-root *::after { box-sizing: border-box; }
.dshpano-root button, .dshpano-root select { font-family: inherit; }
.dshpano-root button { -webkit-tap-highlight-color: transparent; }
.dshpano-root :focus-visible { outline: 2px solid var(--pano-accent); outline-offset: 2px; }
.dshpano-num { font-variant-numeric: tabular-nums; }
.dshpano-sr { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.dshpano-mono { font-family: var(--pano-mono); font-size: 12px; }
.dshpano-shell {
  width: 100%;
  max-width: 1380px;
  margin: 0 auto;
  padding: 24px clamp(16px, 2.4vw, 32px) 40px;
}

/* ── Header ─────────────────────────────────────────────── */
.dshpano-header { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px 28px; margin-bottom: 14px; }
html[data-platform='darwin'] .dshpano-header { padding-top: var(--dsh-frame-top-clearance, 0px); }
.dshpano-heading { min-width: 0; flex: 1 1 360px; }
.dshpano-eyebrow { display: inline-flex; align-items: center; gap: 7px; margin: 0 0 3px; color: var(--pano-text-2); font-size: 12px; font-weight: 600; letter-spacing: .07em; }
.dshpano-live-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--pano-ok); box-shadow: 0 0 0 3px color-mix(in srgb, var(--pano-ok) 18%, transparent); flex: none; }
.dshpano-title { margin: 0 0 4px; font-size: 27px; line-height: 34px; font-weight: 650; letter-spacing: -.02em; color: var(--pano-text); }
.dshpano-subtitle { margin: 0; max-width: 720px; color: var(--pano-text-2); font-size: 13px; line-height: 20px; }
.dshpano-controls { display: flex; flex-direction: column; align-items: flex-end; gap: 5px; flex: 0 1 auto; min-width: 0; }
.dshpano-controls-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; }
.dshpano-select-wrap { display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 4px 0 10px; border: 1px solid var(--pano-line); border-radius: 9px; background: var(--pano-surface); color: var(--pano-text-2); font-size: 12px; white-space: nowrap; }
.dshpano-select { height: 26px; max-width: 112px; padding: 0 2px; border: 0; border-radius: 6px; background: transparent; color: var(--pano-text); font-size: 12px; cursor: pointer; }
.dshpano-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 32px; padding: 0 12px; border: 1px solid var(--pano-line); border-radius: 9px; background: var(--pano-surface); color: var(--pano-text); font-size: 12.5px; font-weight: 500; line-height: 1; white-space: nowrap; cursor: pointer; transition: background-color .12s ease, border-color .12s ease; }
.dshpano-btn:hover { background: var(--pano-hover); border-color: var(--pano-line-strong); }
.dshpano-btn:disabled { cursor: default; opacity: .65; }
.dshpano-btn-ghost { height: 28px; border-color: transparent; background: transparent; color: var(--pano-text-2); font-size: 12px; }
.dshpano-btn-ghost:hover { background: var(--pano-hover); border-color: transparent; color: var(--pano-text); }
.dshpano-updated { min-height: 17px; color: var(--pano-text-2); font-size: 12px; line-height: 17px; font-variant-numeric: tabular-nums; text-align: right; }
.dshpano-spin { animation: dshpano-spin .9s linear infinite; }
@keyframes dshpano-spin { to { transform: rotate(360deg); } }

/* ── Toolbar & tabs ─────────────────────────────────────── */
.dshpano-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 16px; margin: 4px 0 16px; padding-bottom: 12px; border-bottom: 1px solid var(--pano-line); }
.dshpano-tabs { display: inline-flex; align-items: center; gap: 3px; padding: 3px; border-radius: 10px; background: var(--pano-well); border: 1px solid var(--pano-line); }
.dshpano-tab { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 13px; border: 0; border-radius: 7px; background: transparent; color: var(--pano-text-2); font-size: 13px; font-weight: 600; cursor: pointer; white-space: nowrap; }
.dshpano-tab:hover { color: var(--pano-text); }
.dshpano-tab[aria-selected="true"] { background: var(--pano-surface); color: var(--pano-text); box-shadow: 0 1px 2px rgba(0, 0, 0, .1); }
.dshpano-tab-count { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 18px; padding: 0 5px; border-radius: 999px; background: var(--pano-accent-weak); color: var(--pano-text); font-size: 12px; font-weight: 600; }
.dshpano-toolbar-summary { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; color: var(--pano-text-2); font-size: 12px; }
.dshpano-sum-item { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
.dshpano-sum-dot { width: 6px; height: 6px; border-radius: 50%; flex: none; }
.dshpano-sum-dot.is-accent { background: var(--pano-accent); }
.dshpano-sum-dot.is-tools { background: var(--pano-tools); }
.dshpano-sum-dot.is-warn { background: var(--pano-warn); }

/* stale banner */
.dshpano-stale { display: flex; align-items: flex-start; gap: 10px; margin: 0 0 14px; padding: 10px 12px; border-radius: 12px; border: 1px solid color-mix(in srgb, var(--pano-warn) 40%, var(--pano-line)); background: var(--pano-warn-weak); color: var(--pano-text); font-size: 12.5px; }
.dshpano-stale-glyph { flex: none; margin-top: 2px; color: var(--pano-warn); }
.dshpano-stale-text { flex: 1 1 auto; min-width: 0; }
.dshpano-stale-text small { display: block; color: var(--pano-text-2); font-size: 12px; margin-top: 1px; }

/* ── KPI ─────────────────────────────────────────────── */
.dshpano-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-bottom: 14px; }
.dshpano-kpi { position: relative; min-width: 0; min-height: 116px; padding: 12px 16px 12px; border-radius: 14px; background: var(--pano-surface); border: 1px solid var(--pano-line); display: flex; flex-direction: column; gap: 2px; overflow: hidden; }
.dshpano-kpi.is-pending-hot { background: var(--pano-warn-weak); border-color: color-mix(in srgb, var(--pano-warn) 42%, var(--pano-line)); }
.dshpano-kpi-label { display: flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 500; color: var(--pano-text-2); line-height: 18px; }
.dshpano-kpi-icon { display: inline-flex; opacity: .82; }
.dshpano-kpi-value-row { display: flex; align-items: baseline; gap: 6px; }
.dshpano-kpi-value { font-size: 31px; line-height: 38px; font-weight: 650; letter-spacing: -.02em; color: var(--pano-text); font-variant-numeric: tabular-nums; }
.dshpano-kpi-unit { font-size: 12px; color: var(--pano-text-2); }
.dshpano-kpi-hint { font-size: 12px; color: var(--pano-text-2); line-height: 18px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-height: 18px; }
.dshpano-kpi-viz { margin-top: auto; padding-top: 7px; height: 32px; display: flex; align-items: flex-end; }
.dshpano-kpi-split { display: flex; width: 100%; height: 7px; gap: 2px; border-radius: 4px; overflow: hidden; background: color-mix(in srgb, var(--pano-line) 70%, transparent); }
.dshpano-kpi-split-seg { height: 100%; border-radius: 2px; min-width: 2px; }
.dshpano-kpi-split-seg.is-accent { background: var(--pano-accent); }
.dshpano-kpi-split-seg.is-warn { background: var(--pano-warn); }
.dshpano-kpi-split-seg.is-ok { background: var(--pano-ok); }
.dshpano-kpi-split-seg.is-warn-soft { background: color-mix(in srgb, var(--pano-warn) 55%, transparent); }
.dshpano-spark { display: block; width: 100%; height: 26px; overflow: visible; }
.dshpano-spark-bar { fill: var(--pano-model); opacity: .8; }
.dshpano-spark-bar.is-latest { opacity: 1; }
.dshpano-spark-bar.is-tokens { fill: var(--pano-tools); }
.dshpano-kpi-pulse-dot { display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: var(--pano-warn); animation: dshpano-pulse 2s ease-in-out infinite; flex: none; }

/* ── Panels / cards ───────────────────────────────────── */
.dshpano-card { background: var(--pano-surface); border: 1px solid var(--pano-line); border-radius: var(--pano-radius); padding: 15px 17px; min-width: 0; }
.dshpano-card-tight { padding: 12px 14px; }
.dshpano-card-head { display: flex; align-items: center; justify-content: space-between; gap: 8px 12px; margin-bottom: 10px; flex-wrap: wrap; }
.dshpano-card-head-main { display: flex; align-items: center; gap: 8px; min-width: 0; flex-wrap: wrap; }
.dshpano-card-glyph { display: inline-flex; color: var(--pano-text-2); }
.dshpano-card-title { font-size: 14px; font-weight: 600; line-height: 20px; letter-spacing: -.01em; color: var(--pano-text); margin: 0; }
.dshpano-card-sub { font-size: 12px; color: var(--pano-text-2); line-height: 18px; }
.dshpano-card-mini-title { font-size: 13.5px; font-weight: 600; line-height: 20px; margin: 0; color: var(--pano-text); }
.dshpano-divider { border: 0; border-top: 1px solid color-mix(in srgb, var(--pano-line) 70%, transparent); margin: 13px 0 11px; }

/* ── Activity pulse ───────────────────────────────────── */
.dshpano-pulse-card { margin-bottom: 16px; padding: 14px 18px 12px; }
.dshpano-pulse-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px 20px; flex-wrap: wrap; margin-bottom: 6px; }
.dshpano-pulse-title-wrap { min-width: 0; }
.dshpano-pulse-title-line { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.dshpano-pulse-title { font-size: 14px; font-weight: 600; letter-spacing: -.01em; margin: 0; }
.dshpano-pulse-sub { font-size: 12px; color: var(--pano-text-2); }
.dshpano-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 5px 13px; font-size: 12px; color: var(--pano-text-2); }
.dshpano-legend-item { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
.dshpano-swatch { width: 8px; height: 8px; border-radius: 2px; flex: none; display: inline-block; }
.dshpano-swatch.is-model { background: var(--pano-model); }
.dshpano-swatch.is-tools { background: var(--pano-tools); }
.dshpano-swatch.is-err { border-radius: 50%; background: var(--pano-err); }
.dshpano-swatch.is-warn { background: var(--pano-warn); }
.dshpano-swatch.is-ok { background: var(--pano-ok); }
.dshpano-swatch.is-done { background: var(--pano-done); }
.dshpano-swatch.is-other { background: var(--pano-other); }
.dshpano-pulse-body { display: grid; grid-template-columns: 30px minmax(0, 1fr); column-gap: 6px; position: relative; }
.dshpano-pulse-yaxis { position: relative; height: 102px; }
.dshpano-pulse-ytick { position: absolute; right: 0; transform: translateY(50%); font-size: 12px; line-height: 16px; color: var(--pano-text-2); font-variant-numeric: tabular-nums; }
.dshpano-pulse-plot { position: relative; height: 102px; }
.dshpano-pulse-svg { display: block; width: 100%; height: 102px; overflow: visible; }
.dshpano-pgrid { stroke: var(--pano-line); stroke-width: 1; vector-effect: non-scaling-stroke; }
.dshpano-pbar-steps { fill: var(--pano-model); }
.dshpano-pbar-tools { fill: var(--pano-tools); }
.dshpano-pbar-err { fill: var(--pano-err); stroke: var(--pano-surface); stroke-width: 1.5; }
.dshpano-pbar-hover { fill: var(--pano-accent); opacity: .08; }
.dshpano-phit { fill: transparent; cursor: default; }
.dshpano-pulse-xaxis { position: relative; height: 20px; grid-column: 2; }
.dshpano-pulse-xtick { position: absolute; top: 3px; font-size: 12px; line-height: 16px; color: var(--pano-text-2); white-space: nowrap; font-variant-numeric: tabular-nums; }
.dshpano-pulse-empty { position: absolute; inset: 0; display: grid; place-items: center; font-size: 12px; color: var(--pano-text-2); pointer-events: none; }
.dshpano-pulse-tip { position: absolute; z-index: 20; top: -4px; transform: translate(-50%, -100%); background: var(--pano-surface); border: 1px solid var(--pano-line-strong); border-radius: 10px; padding: 8px 10px; box-shadow: 0 4px 16px rgba(0, 0, 0, .16); font-size: 12px; line-height: 18px; white-space: nowrap; pointer-events: none; color: var(--pano-text); }
.dshpano-pulse-tip-row { display: flex; align-items: center; gap: 8px; }
.dshpano-pulse-tip-title { font-weight: 600; font-variant-numeric: tabular-nums; }
.dshpano-pulse-tip-meta { color: var(--pano-text-2); }

/* ── Overview grid ────────────────────────────────────── */
.dshpano-grid { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 16px; align-items: start; }
.dshpano-main { min-width: 0; }
.dshpano-side { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.dshpano-feed-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 14px; margin-bottom: 10px; }
.dshpano-feed-title-line { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.dshpano-feed-title { font-size: 15px; font-weight: 600; margin: 0; letter-spacing: -.01em; }
.dshpano-feed-sub { font-size: 12px; color: var(--pano-text-2); }
.dshpano-filters { display: flex; flex-wrap: wrap; gap: 6px; }
.dshpano-filter { display: inline-flex; align-items: center; gap: 5px; height: 28px; padding: 0 10px; border-radius: 999px; border: 1px solid var(--pano-line); background: var(--pano-surface); color: var(--pano-text-2); font-size: 12px; font-weight: 500; cursor: pointer; white-space: nowrap; }
.dshpano-filter:hover { color: var(--pano-text); border-color: var(--pano-line-strong); }
.dshpano-filter[aria-pressed="true"] { background: var(--pano-accent-weak); border-color: color-mix(in srgb, var(--pano-accent) 42%, var(--pano-line)); color: var(--pano-text); font-weight: 600; }
.dshpano-filter-num { font-variant-numeric: tabular-nums; font-weight: 600; }
.dshpano-ws { margin-bottom: 16px; }
.dshpano-ws-head { display: flex; align-items: center; gap: 7px; padding: 2px 2px 8px; flex-wrap: wrap; }
.dshpano-ws-icon { display: inline-flex; color: var(--pano-text-2); }
.dshpano-ws-title { font-size: 13px; font-weight: 600; color: var(--pano-text); margin: 0; white-space: nowrap; max-width: 280px; overflow: hidden; text-overflow: ellipsis; }
.dshpano-ws-path { font-size: 12px; color: var(--pano-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; flex: 1 1 120px; font-family: var(--pano-mono); }
.dshpano-ws-chips { display: inline-flex; align-items: center; gap: 5px; flex: none; }
.dshpano-chip { display: inline-flex; align-items: center; gap: 4px; height: 21px; padding: 0 7px; border-radius: 6px; background: var(--pano-well); color: var(--pano-text-2); font-size: 12px; font-weight: 500; white-space: nowrap; font-variant-numeric: tabular-nums; }
.dshpano-chip-warn { background: var(--pano-warn-weak); color: var(--pano-text); }
.dshpano-chip-soft { background: var(--pano-accent-weak); color: var(--pano-text); }
.dshpano-chip-err { background: var(--pano-err-weak); color: var(--pano-text); }
.dshpano-ws-body { display: flex; flex-direction: column; gap: 12px; }

/* ── Session card ─────────────────────────────────────── */
.dshpano-session { position: relative; background: var(--pano-surface); border: 1px solid var(--pano-line); border-radius: var(--pano-radius); padding: 13px 16px 11px 19px; min-width: 0; transition: border-color .12s ease; }
.dshpano-session::before { content: ''; position: absolute; left: -1px; top: 13px; bottom: 13px; width: 3px; border-radius: 0 3px 3px 0; background: var(--pano-idle); }
.dshpano-session[data-status="running"]::before { background: var(--pano-accent); }
.dshpano-session[data-status="waiting"]::before { background: var(--pano-warn); }
.dshpano-session[data-status="background"]::before { background: var(--pano-ok); }
.dshpano-session[data-status="waiting"] { border-color: color-mix(in srgb, var(--pano-warn) 45%, var(--pano-line)); background: color-mix(in srgb, var(--pano-warn) 4%, var(--pano-surface)); }
.dshpano-session:hover { border-color: var(--pano-line-strong); }
.dshpano-session[data-status="waiting"]:hover { border-color: color-mix(in srgb, var(--pano-warn) 60%, var(--pano-line)); }
.dshpano-session[data-idle="true"] { opacity: .92; }
.dshpano-session-top { display: flex; align-items: flex-start; gap: 9px; min-width: 0; }
.dshpano-status-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; margin-top: 7px; background: var(--pano-idle); }
.dshpano-status-dot[data-status="running"] { background: var(--pano-accent); animation: dshpano-pulse 1.8s ease-in-out infinite; }
.dshpano-status-dot[data-status="waiting"] { background: var(--pano-warn); animation: dshpano-pulse 1.8s ease-in-out infinite; }
.dshpano-status-dot[data-status="background"] { background: var(--pano-ok); }
.dshpano-status-dot.is-sm { width: 6px; height: 6px; margin-top: 0; }
.dshpano-session-main { flex: 1 1 auto; min-width: 0; }
.dshpano-session-title-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; min-width: 0; }
.dshpano-title-btn { display: block; min-width: 0; flex: 1 1 auto; text-align: left; border: 0; background: transparent; padding: 0; margin: 0; color: var(--pano-text); cursor: pointer; border-radius: 5px; }
.dshpano-session-title { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 14.5px; line-height: 21px; font-weight: 600; letter-spacing: -.01em; word-break: break-word; }
.dshpano-title-btn:hover .dshpano-session-title { text-decoration: underline; text-decoration-color: var(--pano-line-strong); text-underline-offset: 3px; }
.dshpano-session-actions { display: inline-flex; align-items: center; gap: 6px; flex: none; }
.dshpano-model-chip { display: inline-flex; align-items: center; height: 21px; max-width: 190px; padding: 0 7px; border-radius: 6px; background: var(--pano-well); color: var(--pano-text-2); font-family: var(--pano-mono); font-size: 12px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dshpano-open-btn { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 7px; border: 0; background: transparent; color: var(--pano-text-2); cursor: pointer; flex: none; }
.dshpano-open-btn:hover { background: var(--pano-hover); color: var(--pano-text); }
.dshpano-session-sub { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin-top: 1px; font-size: 12px; color: var(--pano-text-2); line-height: 19px; }
.dshpano-sub-status { display: inline-flex; align-items: center; gap: 5px; color: var(--pano-text); font-weight: 500; }
.dshpano-sub-sep { color: var(--pano-text-3); }
.dshpano-stage-row { display: flex; align-items: flex-start; gap: 6px; margin-top: 6px; font-size: 13px; line-height: 19px; color: var(--pano-text); min-width: 0; }
.dshpano-stage-icon { display: inline-flex; flex: none; margin-top: 2px; color: var(--pano-text-2); }
.dshpano-stage-text { font-weight: 500; white-space: nowrap; flex: none; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.dshpano-stage-detail { color: var(--pano-text-2); font-family: var(--pano-mono); font-size: 12px; line-height: 19px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; flex: 1 1 60px; }
.dshpano-stage-timer { color: var(--pano-text-2); font-size: 12px; font-variant-numeric: tabular-nums; white-space: nowrap; flex: none; }

/* ribbon */
.dshpano-ribbon { display: flex; align-items: stretch; gap: 2px; width: 100%; height: 27px; margin: 10px 0 0; padding: 0; border: 0; border-radius: 5px; background: transparent; cursor: pointer; overflow: hidden; }
.dshpano-ribbon:hover { box-shadow: 0 0 0 1px var(--pano-line-strong); }
.dshpano-ribbon:focus-visible { outline-offset: 3px; }
.dshpano-ribbon-seg { position: relative; display: flex; align-items: center; gap: 3px; min-width: 6px; height: 27px; padding: 0 5px; border: 0; border-radius: 4px; overflow: hidden; font-size: 12px; font-weight: 600; color: var(--pano-text); white-space: nowrap; text-align: left; flex-basis: 0; flex-shrink: 1; }
.dshpano-ribbon-seg.is-model { background: color-mix(in srgb, var(--pano-model) 22%, var(--pano-surface)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pano-model) 32%, transparent); }
.dshpano-ribbon-seg.is-tool { background: color-mix(in srgb, var(--pano-tools) 24%, var(--pano-surface)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pano-tools) 34%, transparent); }
.dshpano-ribbon-seg.is-wait { background: color-mix(in srgb, var(--pano-warn) 22%, var(--pano-surface)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pano-warn) 40%, transparent); }
.dshpano-ribbon-seg.is-error { background: color-mix(in srgb, var(--pano-err) 20%, var(--pano-surface)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pano-err) 48%, transparent); }
.dshpano-ribbon-seg.is-older { background: var(--pano-well); color: var(--pano-text-2); flex: 0 0 auto; padding: 0 6px; font-weight: 500; min-width: 0; }
.dshpano-ribbon-seg.is-running { box-shadow: inset 0 0 0 1.5px var(--pano-accent); background: color-mix(in srgb, var(--pano-accent) 13%, var(--pano-surface)); font-weight: 700; }
.dshpano-ribbon-seg.is-running::after { content: ''; position: absolute; inset: 0; border-radius: 3px; background: linear-gradient(100deg, transparent 20%, color-mix(in srgb, var(--pano-accent) 22%, transparent) 50%, transparent 80%); background-size: 220% 100%; animation: dshpano-sweep 2.1s linear infinite; pointer-events: none; }
.dshpano-ribbon-glyph { display: inline-flex; flex: none; opacity: .85; }
.dshpano-ribbon-label { white-space: nowrap; flex: none; }
.dshpano-ribbon-now { display: inline-block; width: 5px; height: 5px; border-radius: 50%; background: var(--pano-accent); flex: none; animation: dshpano-pulse 1.5s ease-in-out infinite; }
@keyframes dshpano-sweep { from { background-position: 120% 0; } to { background-position: -120% 0; } }
.dshpano-ribbon-meta { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 12px; margin-top: 6px; font-size: 12px; line-height: 18px; color: var(--pano-text-2); font-variant-numeric: tabular-nums; }
.dshpano-ribbon-meta-text { min-width: 0; }
.dshpano-linkbtn { display: inline-flex; align-items: center; gap: 3px; border: 0; background: transparent; padding: 2px 4px; margin: -2px -4px; border-radius: 6px; color: var(--pano-text-2); font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap; }
.dshpano-linkbtn:hover { color: var(--pano-text); background: var(--pano-hover); }

/* meta chips */
.dshpano-meta-row { display: flex; flex-wrap: wrap; align-items: center; gap: 5px 13px; margin-top: 8px; padding-top: 8px; border-top: 1px solid color-mix(in srgb, var(--pano-line) 62%, transparent); font-size: 12px; line-height: 18px; color: var(--pano-text-2); font-variant-numeric: tabular-nums; }
.dshpano-meta-item { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.dshpano-meta-icon { display: inline-flex; opacity: .8; }
.dshpano-ctx-mini { display: inline-flex; align-items: center; gap: 5px; }
.dshpano-ctx-track { display: inline-block; width: 42px; height: 5px; border-radius: 3px; background: color-mix(in srgb, var(--pano-line) 75%, transparent); overflow: hidden; }
.dshpano-ctx-fill { display: block; height: 100%; border-radius: 3px; background: var(--pano-accent); }
.dshpano-ctx-fill.is-warn { background: var(--pano-warn); }
.dshpano-ctx-fill.is-err { background: var(--pano-err); }
.dshpano-err-dot { display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: var(--pano-err); flex: none; }

/* pending block */
.dshpano-pending { margin-top: 10px; padding: 9px 11px 8px; border-radius: 12px; background: var(--pano-warn-weak); border: 1px solid color-mix(in srgb, var(--pano-warn) 42%, var(--pano-line)); }
.dshpano-pending-head { display: flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; color: var(--pano-text); margin-bottom: 4px; }
.dshpano-pending-head .dshpano-pending-glyph { color: var(--pano-warn); display: inline-flex; }
.dshpano-pending-head-right { margin-left: auto; font-weight: 500; color: var(--pano-text-2); font-size: 12px; font-variant-numeric: tabular-nums; }
.dshpano-pending-item { display: flex; align-items: center; gap: 7px; width: 100%; min-height: 32px; padding: 5px 7px; border: 0; border-radius: 8px; background: transparent; color: var(--pano-text); font-size: 12.5px; line-height: 18px; text-align: left; cursor: pointer; }
.dshpano-pending-item:hover { background: var(--pano-hover); }
.dshpano-pending-item-glyph { display: inline-flex; flex: none; color: var(--pano-text-2); }
.dshpano-pending-item-text { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpano-pending-item-go { display: inline-flex; align-items: center; gap: 3px; flex: none; font-size: 12px; color: var(--pano-text-2); font-weight: 600; }
.dshpano-pending-sub { display: flex; align-items: center; gap: 6px; padding: 4px 7px; font-size: 12px; color: var(--pano-text-2); }

/* legacy progress */
.dshpano-progress-row { display: flex; align-items: flex-start; gap: 6px; font-size: 12.5px; line-height: 19px; color: var(--pano-text); }
.dshpano-progress-glyph { display: inline-flex; margin-top: 3px; color: var(--pano-text-2); flex: none; }
.dshpano-progress-kind { color: var(--pano-text-2); }
.dshpano-progress-block { margin-top: 9px; display: flex; flex-direction: column; gap: 4px; }
.dshpano-progress-block-label { font-size: 12px; color: var(--pano-text-2); font-weight: 600; display: inline-flex; align-items: center; gap: 5px; margin-bottom: 2px; }

/* child strip inside card */
.dshpano-kids { margin-top: 9px; display: flex; flex-direction: column; gap: 3px; }
.dshpano-kid { display: flex; align-items: center; gap: 6px; padding: 4px 8px 4px 10px; border-left: 1.5px solid var(--pano-line); margin-left: 4px; border-radius: 0 7px 7px 0; min-width: 0; background: transparent; border-top: 0; border-right: 0; border-bottom: 0; width: calc(100% - 4px); text-align: left; color: var(--pano-text); font-size: 12.5px; line-height: 18px; cursor: pointer; }
.dshpano-kid:hover { background: var(--pano-hover); }
.dshpano-kid-title { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
.dshpano-kid-tool { flex: 0 1 auto; min-width: 0; max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--pano-text-2); font-family: var(--pano-mono); font-size: 12px; }
.dshpano-kid-time { flex: none; color: var(--pano-text-2); font-size: 12px; font-variant-numeric: tabular-nums; }

/* ── Token donut / time mix ───────────────────────────── */
.dshpano-token-wrap { display: flex; align-items: center; gap: 14px; }
.dshpano-donut { position: relative; width: 112px; height: 112px; flex: none; }
.dshpano-donut svg { display: block; width: 112px; height: 112px; }
.dshpano-donut-track { stroke: var(--pano-well); }
.dshpano-donut-seg.is-input { stroke: var(--pano-model); }
.dshpano-donut-seg.is-output { stroke: var(--pano-done); }
.dshpano-donut-seg.is-cacheRead { stroke: var(--pano-ok); }
.dshpano-donut-seg.is-cacheWrite { stroke: var(--pano-warn); }
.dshpano-donut-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; pointer-events: none; }
.dshpano-donut-total { font-size: 19px; line-height: 23px; font-weight: 650; letter-spacing: -.02em; color: var(--pano-text); font-variant-numeric: tabular-nums; }
.dshpano-donut-caption { font-size: 12px; line-height: 16px; color: var(--pano-text-2); }
.dshpano-token-legend { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 5px; }
.dshpano-token-row { display: flex; align-items: center; gap: 6px; font-size: 12px; line-height: 18px; white-space: nowrap; }
.dshpano-token-name { color: var(--pano-text-2); flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.dshpano-token-val { color: var(--pano-text); font-weight: 500; font-variant-numeric: tabular-nums; }
.dshpano-token-pct { color: var(--pano-text-2); width: 38px; text-align: right; font-variant-numeric: tabular-nums; }
.dshpano-token-empty { font-size: 12px; color: var(--pano-text-2); line-height: 18px; }
.dshpano-timemix-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 6px; }
.dshpano-timemix-title { font-size: 13px; font-weight: 600; }
.dshpano-timemix-total { font-size: 12px; color: var(--pano-text-2); font-variant-numeric: tabular-nums; }
.dshpano-timemix-bar { display: flex; gap: 2px; height: 8px; border-radius: 4px; overflow: hidden; background: var(--pano-well); }
.dshpano-timemix-seg { height: 100%; min-width: 3px; border-radius: 2px; }
.dshpano-timemix-seg.is-model { background: var(--pano-model); }
.dshpano-timemix-seg.is-tools { background: var(--pano-tools); }
.dshpano-timemix-seg.is-waiting { background: var(--pano-warn); }
.dshpano-timemix-seg.is-all { background: var(--pano-other); }
.dshpano-timemix-seg.is-other { background: var(--pano-other); }
.dshpano-swatch.is-other { background: var(--pano-other); }
.dshpano-timemix-legend { display: flex; flex-wrap: wrap; gap: 3px 12px; margin-top: 7px; font-size: 12px; line-height: 18px; color: var(--pano-text-2); }
.dshpano-timemix-item { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
.dshpano-timemix-val { color: var(--pano-text); font-variant-numeric: tabular-nums; }

/* ── Fleet tree ───────────────────────────────────────── */
.dshpano-fleet { display: flex; flex-direction: column; gap: 7px; }
.dshpano-fleet-tree { border-left: 1.5px solid var(--pano-line); margin-left: 11px; padding-left: 12px; display: flex; flex-direction: column; gap: 1px; }
.dshpano-fleet-root, .dshpano-fleet-child { display: flex; align-items: center; gap: 7px; width: 100%; min-width: 0; border: 0; background: transparent; color: var(--pano-text); text-align: left; cursor: pointer; border-radius: 8px; padding: 5px 6px; }
.dshpano-fleet-root { font-size: 13px; font-weight: 600; height: 34px; }
.dshpano-fleet-child { font-size: 12.5px; height: 30px; position: relative; }
.dshpano-fleet-root:hover, .dshpano-fleet-child:hover { background: var(--pano-hover); }
.dshpano-fleet-child::before { content: ''; position: absolute; left: -12px; top: 50%; width: 9px; border-top: 1.5px solid var(--pano-line); }
.dshpano-fleet-title { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpano-fleet-meta { flex: none; color: var(--pano-text-2); font-size: 12px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.dshpano-fleet-more { font-size: 12px; color: var(--pano-text-2); padding: 2px 6px; }
.dshpano-fleet-empty { font-size: 12px; color: var(--pano-text-2); line-height: 19px; display: flex; gap: 7px; align-items: flex-start; }
.dshpano-fleet-empty-glyph { flex: none; margin-top: 3px; }

/* ── Context ──────────────────────────────────────────── */
.dshpano-ctx-list { display: flex; flex-direction: column; gap: 9px; }
.dshpano-ctx-row { min-width: 0; }
.dshpano-ctx-top { display: flex; align-items: center; gap: 6px; font-size: 12.5px; line-height: 18px; margin-bottom: 3px; }
.dshpano-ctx-name { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpano-ctx-pct { flex: none; font-weight: 600; font-variant-numeric: tabular-nums; }
.dshpano-ctx-track-lg { display: block; height: 5px; border-radius: 3px; background: color-mix(in srgb, var(--pano-line) 75%, transparent); overflow: hidden; }
.dshpano-ctx-tight { display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: var(--pano-err); flex: none; }

/* ── Jobs ─────────────────────────────────────────────── */
.dshpano-jobs { display: flex; flex-direction: column; gap: 8px; }
.dshpano-job { display: flex; flex-direction: column; gap: 2px; padding: 7px 8px; margin: 0 -4px; border-radius: 9px; border: 0; background: transparent; text-align: left; color: var(--pano-text); cursor: pointer; }
.dshpano-job:hover { background: var(--pano-hover); }
.dshpano-job-top { display: flex; align-items: center; gap: 6px; font-size: 12.5px; line-height: 18px; }
.dshpano-job-glyph { display: inline-flex; flex: none; color: var(--pano-text-2); }
.dshpano-job-label { flex: 1 1 auto; min-width: 0; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpano-job-status { display: inline-flex; align-items: center; gap: 4px; flex: none; font-size: 12px; color: var(--pano-text-2); }
.dshpano-job-status-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--pano-idle); flex: none; }
.dshpano-job-status-dot[data-status="running"] { background: var(--pano-ok); }
.dshpano-job-status-dot[data-status="stopping"] { background: var(--pano-warn); }
.dshpano-job-sub { font-size: 12px; color: var(--pano-text-2); line-height: 17px; display: flex; gap: 6px; align-items: center; min-width: 0; }
.dshpano-job-detail { font-family: var(--pano-mono); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; flex: 1 1 auto; }
.dshpano-job-time { flex: none; font-variant-numeric: tabular-nums; }

/* ── Timeline ─────────────────────────────────────────── */
.dshpano-tl-list { display: flex; flex-direction: column; gap: 1px; margin: 0 -6px; }
.dshpano-tl-item { display: flex; gap: 9px; width: 100%; padding: 7px 6px; border: 0; border-radius: 9px; background: transparent; text-align: left; color: var(--pano-text); cursor: pointer; }
.dshpano-tl-item:hover { background: var(--pano-hover); }
.dshpano-tl-icon { width: 26px; height: 26px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center; flex: none; margin-top: 1px; background: var(--pano-well); color: var(--pano-text-2); }
.dshpano-tl-icon.tone-user { background: var(--pano-accent-weak); color: var(--pano-accent); }
.dshpano-tl-icon.tone-tools { background: color-mix(in srgb, var(--pano-tools) 15%, transparent); color: var(--pano-tools); }
.dshpano-tl-icon.tone-err { background: var(--pano-err-weak); color: var(--pano-err); }
.dshpano-tl-icon.tone-warn { background: var(--pano-warn-weak); color: var(--pano-warn); }
.dshpano-tl-icon.tone-ok { background: color-mix(in srgb, var(--pano-ok) 14%, transparent); color: var(--pano-ok); }
.dshpano-tl-body { flex: 1 1 auto; min-width: 0; }
.dshpano-tl-top { display: flex; align-items: baseline; gap: 5px; font-size: 12px; line-height: 18px; }
.dshpano-tl-kind { color: var(--pano-text-2); font-weight: 600; white-space: nowrap; }
.dshpano-tl-name { color: var(--pano-text); font-family: var(--pano-mono); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.dshpano-tl-when { margin-left: auto; flex: none; color: var(--pano-text-2); font-variant-numeric: tabular-nums; white-space: nowrap; }
.dshpano-tl-text { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 12.5px; line-height: 18px; color: var(--pano-text); word-break: break-word; }
.dshpano-tl-session { font-size: 12px; color: var(--pano-text-2); line-height: 17px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpano-tl-empty { font-size: 12px; color: var(--pano-text-2); line-height: 19px; }
.dshpano-tl-more { margin-top: 8px; display: flex; justify-content: center; }

/* ── Process view ─────────────────────────────────────── */
.dshpano-process { display: grid; grid-template-columns: 244px minmax(0, 1fr) 300px; gap: 16px; align-items: start; }
.dshpano-proc-left, .dshpano-proc-right { position: sticky; top: 12px; align-self: start; max-height: calc(100vh - 28px); overflow-y: auto; display: flex; flex-direction: column; gap: 12px; scrollbar-width: thin; }
.dshpano-proc-left { padding: 10px 8px; }
.dshpano-proc-center { min-width: 0; display: flex; flex-direction: column; gap: 12px; }
.dshpano-proc-list-head { display: flex; align-items: center; justify-content: space-between; padding: 2px 8px 6px; }
.dshpano-proc-list-title { font-size: 13.5px; font-weight: 600; }
.dshpano-proc-list-count { font-size: 12px; color: var(--pano-text-2); }
.dshpano-proc-group { margin-top: 6px; }
.dshpano-proc-group-label { font-size: 12px; color: var(--pano-text-2); font-weight: 600; padding: 4px 8px; display: flex; align-items: center; gap: 5px; }
.dshpano-proc-session { display: flex; align-items: flex-start; gap: 7px; width: 100%; padding: 6px 8px; border: 0; border-radius: 8px; background: transparent; text-align: left; color: var(--pano-text); cursor: pointer; min-width: 0; }
.dshpano-proc-session:hover { background: var(--pano-hover); }
.dshpano-proc-session[aria-current="true"] { background: var(--pano-accent-weak); box-shadow: inset 3px 0 0 var(--pano-accent); }
.dshpano-proc-session .dshpano-status-dot { margin-top: 6px; }
.dshpano-proc-session.is-sub { padding-left: 20px; }
.dshpano-proc-session-body { flex: 1 1 auto; min-width: 0; }
.dshpano-proc-session-title { display: block; font-size: 12.5px; font-weight: 500; line-height: 18px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpano-proc-session[aria-current="true"] .dshpano-proc-session-title { font-weight: 600; }
.dshpano-proc-session-sub { display: block; font-size: 12px; line-height: 16px; color: var(--pano-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
.dshpano-proc-head { padding: 15px 17px; }
.dshpano-proc-head-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.dshpano-proc-title { margin: 0; font-size: 20px; line-height: 28px; font-weight: 600; letter-spacing: -.015em; word-break: break-word; }
.dshpano-proc-head-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin-top: 7px; font-size: 12.5px; color: var(--pano-text-2); line-height: 19px; font-variant-numeric: tabular-nums; }
.dshpano-proc-head-actions { display: inline-flex; align-items: center; gap: 6px; flex: none; }
.dshpano-proc-turns { display: flex; flex-direction: column; gap: 10px; }
.dshpano-turn { min-width: 0; }
.dshpano-turn-head { display: flex; align-items: flex-start; gap: 8px; width: 100%; padding: 9px 12px; border: 1px solid var(--pano-line); border-radius: 12px; background: var(--pano-well); color: var(--pano-text); text-align: left; cursor: pointer; }
.dshpano-turn-head:hover { border-color: var(--pano-line-strong); }
.dshpano-turn[data-open="true"] .dshpano-turn-head { border-bottom-left-radius: 6px; border-bottom-right-radius: 6px; }
.dshpano-turn-chev { display: inline-flex; flex: none; margin-top: 2px; color: var(--pano-text-2); transition: transform .12s ease; }
.dshpano-turn[data-open="true"] .dshpano-turn-chev { transform: rotate(90deg); }
.dshpano-turn-head-main { flex: 1 1 auto; min-width: 0; }
.dshpano-turn-head-row { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }
.dshpano-turn-title { font-size: 14px; font-weight: 600; line-height: 20px; white-space: nowrap; }
.dshpano-turn-state { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--pano-text-2); white-space: nowrap; }
.dshpano-turn-stats { margin-left: auto; display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 3px 9px; font-size: 12px; color: var(--pano-text-2); font-variant-numeric: tabular-nums; white-space: nowrap; }
.dshpano-turn-dur { font-size: 13px; font-weight: 600; color: var(--pano-text); }
.dshpano-turn-user { margin-top: 3px; font-size: 12.5px; line-height: 18px; color: var(--pano-text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; overflow-wrap: anywhere; }
.dshpano-turn[data-open="false"] .dshpano-turn-user { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.dshpano-turn-body { margin-top: 8px; padding-left: 5px; }
.dshpano-stepgroup { display: grid; grid-template-columns: 50px minmax(0, 1fr); column-gap: 8px; position: relative; padding-bottom: 8px; }
.dshpano-stepgroup::before { content: ''; position: absolute; left: 43.5px; top: 18px; bottom: -6px; width: 1.5px; background: var(--pano-line); }
.dshpano-stepgroup:last-child::before { bottom: 16px; }
.dshpano-stepgroup.is-flash .dshpano-stepcard { box-shadow: 0 0 0 2px color-mix(in srgb, var(--pano-accent) 55%, transparent); transition: box-shadow 1.4s ease; }
.dshpano-step-gutter { position: relative; display: flex; flex-direction: column; align-items: flex-end; padding-top: 10px; }
.dshpano-step-num { font-size: 12px; font-weight: 600; color: var(--pano-text-2); line-height: 18px; font-variant-numeric: tabular-nums; position: relative; z-index: 1; background: var(--pano-bg); padding: 0 12px 0 0; min-width: 24px; text-align: right; }
.dshpano-step-dot { position: absolute; left: 39px; top: 15px; width: 9px; height: 9px; border-radius: 50%; background: var(--pano-model); z-index: 2; box-shadow: 0 0 0 2px var(--pano-bg); }
.dshpano-step-dot.is-tool { background: var(--pano-tools); }
.dshpano-step-dot.is-error { background: var(--pano-err); }
.dshpano-step-dot.is-running { background: var(--pano-accent); animation: dshpano-pulse 1.4s ease-in-out infinite; }
.dshpano-step-cards { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.dshpano-stepcard { position: relative; background: var(--pano-surface); border: 1px solid var(--pano-line); border-radius: 12px; padding: 9px 12px 9px 13px; min-width: 0; }
button.dshpano-stepcard { display: block; width: 100%; text-align: left; color: var(--pano-text); cursor: pointer; font: inherit; }
button.dshpano-stepcard:hover { border-color: var(--pano-line-strong); }
.dshpano-stepcard.is-running { border-color: color-mix(in srgb, var(--pano-accent) 55%, var(--pano-line)); background: color-mix(in srgb, var(--pano-accent) 5%, var(--pano-surface)); }
.dshpano-stepcard.is-error { border-color: color-mix(in srgb, var(--pano-err) 45%, var(--pano-line)); background: color-mix(in srgb, var(--pano-err) 5%, var(--pano-surface)); }
.dshpano-stepcard-head { display: flex; align-items: center; gap: 7px; min-width: 0; }
.dshpano-stepcard-icon { width: 24px; height: 24px; border-radius: 7px; display: inline-flex; align-items: center; justify-content: center; flex: none; background: color-mix(in srgb, var(--pano-model) 14%, transparent); color: var(--pano-model); }
.dshpano-stepcard-icon.is-tool { background: color-mix(in srgb, var(--pano-tools) 15%, transparent); color: var(--pano-tools); }
.dshpano-stepcard-icon.is-error { background: var(--pano-err-weak); color: var(--pano-err); }
.dshpano-stepcard-role { font-size: 12px; font-weight: 600; color: var(--pano-text-2); white-space: nowrap; flex: none; }
.dshpano-stepcard-name { font-size: 13px; font-weight: 600; color: var(--pano-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.dshpano-stepcard-name.is-mono { font-family: var(--pano-mono); font-size: 12.5px; }
.dshpano-stepcard-state { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; color: var(--pano-text-2); white-space: nowrap; flex: none; }
.dshpano-stepcard-dur { margin-left: auto; flex: none; font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
.dshpano-stepcard-chev { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 32px; height: 32px; margin: -7px -8px -7px 0; padding: 0; border: 0; border-radius: 8px; background: transparent; color: var(--pano-text-2); cursor: pointer; }
.dshpano-stepcard-chev:hover { background: var(--pano-hover); color: var(--pano-text); }
.dshpano-stepcard.is-open .dshpano-stepcard-chev svg { transform: rotate(90deg); }
.dshpano-stepcard-chev svg { transition: transform .12s ease; }
.dshpano-stepcard-sub { margin-top: 5px; font-size: 12px; line-height: 18px; color: var(--pano-text-2); display: flex; flex-wrap: wrap; gap: 2px 10px; font-variant-numeric: tabular-nums; }
.dshpano-stepcard-summary { margin-top: 3px; font-family: var(--pano-mono); font-size: 12px; line-height: 18px; color: var(--pano-text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpano-stepcard-detail { margin-top: 8px; padding: 8px 10px; border-radius: 8px; background: var(--pano-well); font-size: 12px; line-height: 18px; color: var(--pano-text-2); }
.dshpano-detail-line { display: flex; gap: 8px; min-width: 0; }
.dshpano-detail-key { flex: 0 0 74px; color: var(--pano-text-2); }
.dshpano-detail-val { flex: 1 1 auto; min-width: 0; color: var(--pano-text); overflow-wrap: anywhere; white-space: pre-wrap; word-break: break-word; font-family: var(--pano-mono); }
.dshpano-detail-val.is-plain { font-family: inherit; }
.dshpano-turn-end { display: flex; align-items: center; gap: 10px; margin: 2px 0 4px 58px; font-size: 12px; color: var(--pano-text-2); font-variant-numeric: tabular-nums; }
.dshpano-turn-end::before, .dshpano-turn-end::after { content: ''; height: 1px; background: var(--pano-line); flex: 1 1 20px; }
.dshpano-turn-more { margin: 6px 0 0; font-size: 12px; color: var(--pano-text-2); }
.dshpano-waitbar { margin: 8px 0 10px 58px; padding: 9px 11px; border-radius: 12px; border: 1px solid color-mix(in srgb, var(--pano-warn) 42%, var(--pano-line)); background: var(--pano-warn-weak); display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; font-size: 12.5px; }
.dshpano-waitbar-text { flex: 1 1 180px; min-width: 0; }
.dshpano-waitbar-sub { display: block; color: var(--pano-text-2); font-size: 12px; }
.dshpano-proc-empty { padding: 26px 18px; text-align: center; background: var(--pano-well); border: 1px dashed var(--pano-line-strong); border-radius: 14px; }
.dshpano-proc-empty-icon { display: inline-flex; align-items: center; justify-content: center; width: 42px; height: 42px; border-radius: 50%; background: var(--pano-surface); border: 1px solid var(--pano-line); color: var(--pano-text-2); margin-bottom: 8px; }
.dshpano-proc-empty-title { font-size: 14px; font-weight: 600; margin: 0 0 3px; }
.dshpano-proc-empty-body { font-size: 12.5px; color: var(--pano-text-2); margin: 0 auto; max-width: 380px; line-height: 19px; }

/* inspector */
.dshpano-statgrid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px 10px; }
.dshpano-statcell { min-width: 0; }
.dshpano-statvalue { font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: -.01em; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dshpano-statlabel { font-size: 12px; line-height: 17px; color: var(--pano-text-2); white-space: nowrap; }
.dshpano-ins-section-title { font-size: 13px; font-weight: 600; line-height: 20px; margin: 0 0 7px; display: flex; align-items: center; gap: 6px; justify-content: space-between; }
.dshpano-ins-empty { font-size: 12px; color: var(--pano-text-2); line-height: 18px; }
.dshpano-ins-model { font-family: var(--pano-mono); font-size: 12px; color: var(--pano-text); overflow-wrap: anywhere; }
.dshpano-kv { display: flex; justify-content: space-between; gap: 10px; font-size: 12px; line-height: 19px; color: var(--pano-text-2); }
.dshpano-kv b { color: var(--pano-text); font-weight: 500; font-variant-numeric: tabular-nums; }

/* skeleton, state, empty */
.dshpano-skel { background: var(--pano-well); border-radius: 8px; position: relative; overflow: hidden; }
.dshpano-skel::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--pano-surface) 70%, transparent), transparent); animation: dshpano-shimmer 1.5s linear infinite; }
@keyframes dshpano-shimmer { from { transform: translateX(-100%); } to { transform: translateX(100%); } }
.dshpano-skel-kpi { pointer-events: none; }
.dshpano-skel-line { height: 12px; border-radius: 6px; }
.dshpano-skel-block { height: 64px; border-radius: 10px; }
.dshpano-state { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 6px; min-height: 260px; padding: 28px 18px; background: var(--pano-surface); border: 1px solid var(--pano-line); border-radius: var(--pano-radius); }
.dshpano-state-icon { display: inline-flex; align-items: center; justify-content: center; width: 46px; height: 46px; border-radius: 50%; background: var(--pano-well); border: 1px solid var(--pano-line); color: var(--pano-text-2); }
.dshpano-state-title { font-size: 15px; font-weight: 600; margin: 2px 0 0; }
.dshpano-state-body { font-size: 12.5px; color: var(--pano-text-2); margin: 0; max-width: 400px; line-height: 19px; }
.dshpano-state-error .dshpano-state-icon { background: var(--pano-err-weak); color: var(--pano-err); }
.dshpano-state-action { margin-top: 6px; }
.dshpano-btn-primary { background: var(--dsw-alias-button-primary-fill, var(--pano-text)); color: var(--dsw-alias-label-primary-foreground, var(--pano-surface)); border-color: transparent; }
.dshpano-btn-primary:hover { background: var(--dsw-alias-button-primary-fill, var(--pano-text)); opacity: .9; }
.dshpano-fade-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--pano-ok); flex: none; }

/* footer */
.dshpano-footer { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin-top: 22px; padding-top: 12px; border-top: 1px solid color-mix(in srgb, var(--pano-line) 70%, transparent); color: var(--pano-text-2); font-size: 12px; line-height: 18px; }
.dshpano-footer-sep { color: var(--pano-text-3); }

@keyframes dshpano-pulse { 0%, 100% { opacity: 1; } 50% { opacity: .42; } }
@keyframes dshpano-pulse-ring { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--pano-accent) 40%, transparent); } 100% { box-shadow: 0 0 0 6px transparent; } }

/* ── Responsive ───────────────────────────────────────── */
@media (max-width: 1200px) {
  .dshpano-grid { grid-template-columns: minmax(0, 1fr); }
  .dshpano-side { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); align-items: start; }
  .dshpano-process { grid-template-columns: 224px minmax(0, 1fr); }
  .dshpano-proc-right { position: static; max-height: none; grid-column: 1 / -1; display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); align-items: start; overflow: visible; }
}
@media (max-width: 900px) {
  .dshpano-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .dshpano-process { grid-template-columns: minmax(0, 1fr); }
  /* Narrow layouts read the session content first; the session list moves
     below it instead of pushing the main column down. */
  .dshpano-proc-center { order: 1; }
  .dshpano-proc-left { order: 2; position: static; max-height: 240px; }
  .dshpano-proc-right { order: 3; grid-column: auto; }
  .dshpano-title { font-size: 23px; line-height: 30px; }
}
@media (max-width: 620px) {
  .dshpano-shell { padding: 16px 12px 30px; }
  .dshpano-footer { flex-direction: column; align-items: flex-start; }
  .dshpano-card { padding: 12px; }
  .dshpano-session { padding: 11px 11px 10px 14px; }
  .dshpano-ws-path { display: none; }
  .dshpano-session-title { font-size: 14px; }
  .dshpano-side { display: flex; flex-direction: column; }
  .dshpano-proc-right { display: flex; flex-direction: column; }
  .dshpano-pulse-card { padding: 12px; }
  .dshpano-token-wrap { flex-wrap: wrap; }
  .dshpano-stepgroup { grid-template-columns: 44px minmax(0, 1fr); column-gap: 5px; }
  .dshpano-stepgroup::before { left: 37.5px; }
  .dshpano-step-dot { left: 33px; }
  .dshpano-turn-end, .dshpano-waitbar { margin-left: 49px; }
  .dshpano-title-row-extra { display: none; }
  .dshpano-turn-user { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .dshpano-turn-head { padding: 8px 9px; gap: 6px; }
  .dshpano-turn-stats { margin-left: 0; }
  .dshpano-stepcard { padding: 8px 8px 8px 9px; }
  .dshpano-stepcard-role { display: none; }
  .dshpano-stepcard-head { gap: 5px; }
  .dshpano-proc-head { padding: 12px; }
}

/* ── v2.2 IA convergence: one-screen first fold ─────────────────────────── */
/* 1) Header: shorter masthead, controls inline */
.dshpano-shell { padding-top: 16px; padding-bottom: 28px; }
.dshpano-header { margin-bottom: 8px; gap: 8px 18px; }
.dshpano-title { font-size: 22px; line-height: 27px; margin: 0 2px 0 0; display: inline; }
.dshpano-eyebrow { margin: 0 10px 0 0; font-size: 12px; }
.dshpano-subtitle { display: inline; font-size: 12px; line-height: 18px; }
.dshpano-heading { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 2px; flex: 1 1 360px; }
.dshpano-heading .dshpano-eyebrow { flex-basis: 100%; }
.dshpano-controls { gap: 3px; }
.dshpano-toolbar { margin: 2px 0 10px; padding-bottom: 8px; }

/* 2) "Right now" strip: pending-first strip replaces 4 large KPI cards */
.dshpano-now { display: flex; align-items: stretch; gap: 0; margin-bottom: 10px; padding: 0; border: 1px solid var(--pano-line); border-radius: 12px; background: var(--pano-surface); overflow: hidden; }
.dshpano-now-cell { display: flex; flex-direction: column; justify-content: center; gap: 1px; min-width: 0; padding: 8px 14px; flex: 1 1 0; border-right: 1px solid var(--pano-line); }
.dshpano-now-cell:last-child { border-right: 0; }
.dshpano-now-cell.is-pending { flex: 0 0 auto; min-width: 132px; background: var(--pano-well); }
.dshpano-now-cell.is-pending.is-hot { background: var(--pano-warn-weak); }
.dshpano-now-cap { display: flex; align-items: center; gap: 5px; font-size: 12px; line-height: 17px; color: var(--pano-text-2); white-space: nowrap; }
.dshpano-now-val { display: flex; align-items: baseline; gap: 4px; font-size: 20px; line-height: 26px; font-weight: 650; letter-spacing: -.015em; color: var(--pano-text); font-variant-numeric: tabular-nums; white-space: nowrap; }
.dshpano-now-unit { font-size: 12px; font-weight: 500; color: var(--pano-text-2); }
.dshpano-now-hint { font-size: 12px; line-height: 17px; color: var(--pano-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dshpano-now-trend { display: inline-flex; align-items: flex-end; gap: 1px; height: 14px; margin-left: 6px; }
.dshpano-now-trend span { display: block; width: 3px; border-radius: 1px; background: var(--pano-model); opacity: .55; align-self: flex-end; }
.dshpano-now-trend span.is-last { opacity: 1; background: var(--pano-accent); }
.dshpano-now .dshpano-kpi-pulse-dot { margin-right: 2px; }

/* 3) Activity pulse: slimmer, totals de-duplicated from title */
.dshpano-pulse-card { margin-bottom: 12px; padding: 10px 16px 8px; }
.dshpano-pulse-head { margin-bottom: 2px; }
.dshpano-pulse-body { grid-template-columns: 26px minmax(0, 1fr); }
.dshpano-pulse-yaxis, .dshpano-pulse-plot { height: 76px; }
.dshpano-pulse-svg { height: 76px; }

/* 4) Cards: one compact block per session on the overview */
.dshpano-session { padding: 10px 14px 8px 17px; }
.dshpano-session::before { top: 10px; bottom: 10px; }
.dshpano-session-title { font-size: 14px; line-height: 19px; -webkit-line-clamp: 1; }
.dshpano-session-sub { margin-top: 0; }
.dshpano-stage-row { margin-top: 3px; }
.dshpano-meta-row { margin-top: 6px; padding-top: 6px; gap: 4px 12px; }
.dshpano-session .dshpano-ribbon { display: none; }
.dshpano-session .dshpano-ribbon-meta { margin-top: 4px; }
.dshpano-session .dshpano-ribbon-meta-text { display: none; }
.dshpano-session .dshpano-kids { margin-top: 5px; }
.dshpano-ws { margin-bottom: 10px; }
.dshpano-ws-head { margin-bottom: 6px; }
.dshpano-feed-head { margin-bottom: 8px; }
.dshpano-filter { height: 26px; }

/* 5) Secondary detail: collapsed disclosure below the fold */
.dshpano-details { margin-top: 8px; border: 1px solid var(--pano-line); border-radius: 12px; background: var(--pano-surface); padding: 0 14px; }
.dshpano-details > summary { display: flex; align-items: center; gap: 8px; min-height: 38px; cursor: pointer; font-size: 12.5px; font-weight: 600; color: var(--pano-text-2); list-style: none; }
.dshpano-details > summary::-webkit-details-marker { display: none; }
.dshpano-details > summary::before { content: '▸'; font-size: 12px; color: var(--pano-text-3); }
.dshpano-details[open] > summary::before { content: '▾'; }
.dshpano-details-body { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 12px; padding: 0 0 12px; }
.dshpano-details-body > * { min-width: 0; }

.dshpano-side-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; margin-top: 12px; align-items: start; }

@media (max-width: 900px) {
  .dshpano-now { flex-wrap: wrap; }
  .dshpano-now-cell { flex: 1 1 30%; border-bottom: 1px solid var(--pano-line); }
  .dshpano-now-cell.is-pending { flex: 1 1 100%; border-bottom: 1px solid var(--pano-line); }
}


/* v2.2 squeeze: merge status line into stage row on overview; sizes to meet the 1440x900 fold budget */
.dshpano-session .dshpano-session-sub { display: none; }
.dshpano-session .dshpano-stage-row { margin-top: 1px; }
.dshpano-session .dshpano-meta-row { margin-top: 5px; padding-top: 5px; }
.dshpano-session { padding-top: 8px; padding-bottom: 6px; }
.dshpano-title-btn { min-height: 24px; align-items: center; display: inline-flex; }
.dshpano-linkbtn { min-height: 24px; display: inline-flex; align-items: center; }
.dshpano-open-btn { min-width: 24px; min-height: 24px; }
.dshpano-kid { min-height: 24px; }
.dshpano-pulse-yaxis, .dshpano-pulse-plot { height: 64px; }
.dshpano-pulse-svg { height: 64px; }
.dshpano-pulse-card { padding-top: 8px; padding-bottom: 6px; }
.dshpano-header { margin-bottom: 4px; }
.dshpano-toolbar { margin-bottom: 8px; padding-bottom: 6px; }
.dshpano-model-hint { font-size: 12px; color: var(--pano-text-2); white-space: nowrap; }


/* v2.2 spacing pass: trim gaps so the fold budget holds (first card top <=400) */
.dshpano-toolbar { margin: 0 0 4px; padding-bottom: 4px; }
.dshpano-now { margin-bottom: 6px; }
.dshpano-pulse-card { margin-bottom: 8px; }
.dshpano-feed-head { margin-bottom: 4px; }
.dshpano-ws-head { margin-bottom: 4px; }
.dshpano-session .dshpano-kids { margin-top: 2px; gap: 1px; }
.dshpano-session { padding-bottom: 4px; }


/* v2.2 fold budget: last 4px to put first card top <= 400 */
.dshpano-ws-head { margin-bottom: 2px; min-height: 28px; }
.dshpano-feed-head { margin-bottom: 2px; }
.dshpano-now { margin-bottom: 5px; }


/* v2.2 now strip to <=68 and tighter top blocks */
.dshpano-now { margin-bottom: 5px; }
.dshpano-now-cell { padding: 5px 14px; gap: 0; }
.dshpano-now-val { font-size: 18px; line-height: 22px; }
.dshpano-now-cap { line-height: 16px; }
.dshpano-now-hint { line-height: 16px; }
.dshpano-eyebrow { margin-bottom: 0; font-size: 12px; line-height: 16px; }
.dshpano-title { font-size: 21px; line-height: 25px; }
.dshpano-header { margin-bottom: 2px; }
.dshpano-toolbar { margin-bottom: 3px; padding-bottom: 3px; }
.dshpano-pulse-yaxis, .dshpano-pulse-plot { height: 56px; }
.dshpano-pulse-svg { height: 56px; }
.dshpano-pulse-card { padding-top: 6px; padding-bottom: 4px; margin-bottom: 6px; }
.dshpano-kid { min-height: 22px; }
.dshpano-session .dshpano-kids { margin-top: 1px; }


/* v2.2 fold finish: 12px card gap -> 8px (5th card fully visible at 1440x900) and kid rows 22px */
.dshpano-ws-body { gap: 8px; }
.dshpano-kid { min-height: 24px; padding-top: 1px; padding-bottom: 1px; white-space: nowrap; overflow: hidden; }
.dshpano-session .dshpano-kids { gap: 0; }


/* v2.3 coverage boundary card (read-only host domains) */
.dshpano-cov-rows { display: flex; flex-direction: column; gap: 4px; }
.dshpano-cov-row { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; font-size: 12px; line-height: 18px; }
.dshpano-cov-name { color: var(--pano-text-2); white-space: nowrap; }
.dshpano-cov-val { color: var(--pano-text); font-variant-numeric: tabular-nums; text-align: right; }
.dshpano-cov-na { color: var(--pano-text-3); font-size: 12px; }
.dshpano-cov-note { margin-top: 6px; line-height: 16px; }
.dshpano-now-cell.is-clickable { cursor: pointer; font: inherit; text-align: left; color: inherit; }
.dshpano-now-cell.is-clickable:hover { background: var(--pano-warn-weak); }
.dshpano-now-cell.is-clickable:focus-visible { outline: 2px solid var(--pano-accent); outline-offset: -2px; }
.dshpano-now-cell.is-tight { flex: 0 0 auto; min-width: 150px; background: var(--pano-warn-weak); }
.dshpano-now-go { margin-left: 2px; font-size: 12px; color: var(--pano-text-2); }

@media (prefers-reduced-motion: reduce) {
  .dshpano-root *, .dshpano-root *::before, .dshpano-root *::after { animation: none !important; transition: none !important; }
}

/* ── Phase 2 · L1 首屏（六块）+ 五折叠入口 ─────────────────────────────── */
.dshpano-shell { max-width: 1440px; }
.dshpano-grid { grid-template-columns: minmax(0, 1fr) 300px; gap: 14px; }
.dshpano-main { display: flex; flex-direction: column; gap: 12px; }
.dshpano-now { margin-bottom: 12px; }
.dshpano-nowbar { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); }
.dshpano-nowbar .dshpano-now-cell { flex: 1 1 0; min-width: 0; padding: 10px 16px; }
.dshpano-nowbar .dshpano-now-cell.is-pending { flex: 1 1 0; min-width: 0; background: var(--pano-well); }
.dshpano-nowbar .dshpano-now-cell.is-pending.is-hot { background: var(--pano-warn-weak); }
.dshpano-nowbar .dshpano-now-cell.is-error { background: transparent; }
.dshpano-nowbar .dshpano-now-cell.is-error.is-clickable { background: var(--pano-warn-weak); }
.dshpano-nowbar .dshpano-now-val { font-size: 24px; line-height: 30px; }
.dshpano-nowbar .dshpano-now-cap { font-size: 12px; line-height: 18px; }
.dshpano-nowbar .dshpano-now-hint { font-size: 12px; line-height: 18px; }
.dshpano-now-dot { width: 6px; height: 6px; border-radius: 50%; flex: none; background: var(--pano-text-3); }
.dshpano-nowbar > .dshpano-now-cell:nth-child(1) .dshpano-now-dot { background: var(--pano-warn); }
.dshpano-nowbar > .dshpano-now-cell:nth-child(2) .dshpano-now-dot { background: var(--pano-accent); }
.dshpano-nowbar > .dshpano-now-cell:nth-child(3) .dshpano-now-dot { background: var(--pano-ok); }
.dshpano-nowbar > .dshpano-now-cell:nth-child(4) .dshpano-now-dot { background: var(--pano-err); }
.dshpano-nowbar .dshpano-now-go { margin-left: auto; }
.dshpano-nowbar .dshpano-kpi-icon { display: inline-flex; color: var(--pano-text-2); }

/* ② 现在需要你 */
.dshpano-needs { border: 1px solid color-mix(in srgb, var(--pano-warn) 38%, var(--pano-line)); border-radius: var(--pano-radius); background: var(--pano-surface); overflow: hidden; }
.dshpano-needs-head { display: flex; align-items: center; gap: 8px 12px; padding: 9px 16px 8px; border-bottom: 1px solid color-mix(in srgb, var(--pano-warn) 22%, var(--pano-line)); flex-wrap: wrap; }
.dshpano-needs-title { margin: 0; font-size: 13.5px; font-weight: 650; line-height: 20px; color: var(--pano-text); }
.dshpano-needs-sub { font-size: 12px; color: var(--pano-text-2); flex: 1 1 auto; }
.dshpano-needs-all { margin-left: auto; }
.dshpano-needs-list { list-style: none; margin: 0; padding: 0; }
.dshpano-needs-list > li + li { border-top: 1px solid color-mix(in srgb, var(--pano-line) 70%, transparent); }
.dshpano-needs-row { display: flex; align-items: center; gap: 8px 10px; width: 100%; min-height: 40px; padding: 8px 16px; border: 0; background: transparent; color: var(--pano-text); text-align: left; cursor: pointer; font: inherit; font-size: 12.5px; }
.dshpano-needs-row:hover { background: var(--pano-hover); }
.dshpano-needs-kind { display: inline-flex; flex: none; }
.dshpano-needs-kind.is-approval { color: var(--pano-warn); }
.dshpano-needs-kind.is-question { color: var(--pano-accent); }
.dshpano-needs-session { font-weight: 600; max-width: 30%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: none; }
.dshpano-needs-text { min-width: 0; flex: 1 1 auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--pano-text); }
.dshpano-needs-wait { flex: none; color: var(--pano-text-2); font-variant-numeric: tabular-nums; white-space: nowrap; font-size: 12px; }
.dshpano-needs-go { flex: none; color: var(--pano-text-2); }

/* ④ 脉搏（高 122 左右的证据栏卡）/ ⑤ 今天 / ⑥ 主线之外 */
.dshpano-side { gap: 12px; }
.dshpano-pulse-card { margin-bottom: 0; padding: 12px 14px 8px; }
.dshpano-pulse-title { font-size: 13.5px; }
.dshpano-pulse-yaxis, .dshpano-pulse-plot { height: 56px; }
.dshpano-pulse-svg { height: 56px; }
.dshpano-pulse-legend { gap: 4px 10px; font-size: 12px; }
.dshpano-today, .dshpano-outside { padding: 12px 14px 10px; }
.dshpano-today-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 4px; }
.dshpano-today-note { margin: 0 0 4px; font-size: 12px; color: var(--pano-text-2); }
.dshpano-today-rows { margin: 0; display: grid; gap: 0; }
.dshpano-today-row { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; padding: 4px 0; border-top: 1px solid color-mix(in srgb, var(--pano-line) 55%, transparent); font-size: 12px; line-height: 18px; }
.dshpano-today-row:first-child { border-top: 0; }
.dshpano-today-row dt { color: var(--pano-text-2); min-width: 0; }
.dshpano-today-row dd { margin: 0; color: var(--pano-text); font-weight: 600; text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.dshpano-today-row.is-warn dd { color: var(--pano-err); }

/* ⑦ 页尾五折叠入口 */
.dshpano-folds { margin-top: 14px; }
.dshpano-fold { border: 1px solid var(--pano-line); border-radius: 12px; background: var(--pano-surface); margin-bottom: 8px; }
.dshpano-fold-summary { display: flex; align-items: center; gap: 8px; min-height: 40px; padding: 0 14px; cursor: pointer; list-style: none; font-size: 12.5px; font-weight: 600; color: var(--pano-text-2); }
.dshpano-fold-summary::-webkit-details-marker { display: none; }
.dshpano-fold-summary::before { content: '▸'; font-size: 12px; color: var(--pano-text-3); }
.dshpano-fold[open] > .dshpano-fold-summary::before { content: '▾'; }
.dshpano-fold-summary:hover { color: var(--pano-text); }
.dshpano-fold-label { flex: 1 1 auto; }
.dshpano-fold-meta { font-size: 12px; font-weight: 500; color: var(--pano-text-3); }
.dshpano-fold-body { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; padding: 0 14px 12px; }
.dshpano-fold-body > * { min-width: 0; }
.dshpano-fold-body > .dshpano-card { border: 1px solid var(--pano-line); }
.dshpano-fold-list { grid-column: 1 / -1; display: flex; flex-direction: column; gap: 2px; }
.dshpano-fold-session { display: flex; align-items: center; gap: 8px; min-height: 32px; width: 100%; padding: 3px 6px; border: 0; border-radius: 8px; background: transparent; color: var(--pano-text); text-align: left; cursor: pointer; font: inherit; font-size: 12.5px; }
.dshpano-fold-session:hover { background: var(--pano-hover); }
.dshpano-fold-session-title { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpano-fold-session-meta { flex: none; color: var(--pano-text-2); font-size: 12px; white-space: nowrap; }
.dshpano-fold-schedule { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 30px; font-size: 12.5px; }
.dshpano-fold-schedule-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* 之前 chip 筛选条：用一行小字提示当前筛选 + 清除 */
.dshpano-feed-sort { color: var(--pano-text-3); }
.dshpano-filter-on { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--pano-text-2); }
.dshpano-toolbar-l1 { margin: 0 0 8px; padding: 0; border: 0; justify-content: flex-end; }
.dshpano-toolbar-l1 .dshpano-model-hint { font-size: 12px; }
.dshpano-model-hint { font-size: 12px; }

/* L2 会话工作区：去掉左侧会话列表，双栏 = 时间线 + 检查器 */
.dshpano-process { grid-template-columns: minmax(0, 1fr) 300px; }
.dshpano-l2bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 0 0 10px; }
.dshpano-l2back { height: 30px; }
.dshpano-rot180 { transform: rotate(180deg); display: inline-flex; }
.dshpano-l2now { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin-bottom: 0; }
.dshpano-l2now .dshpano-now-cell { padding: 8px 12px; }
.dshpano-l2now .dshpano-now-val { font-size: 15px; line-height: 22px; font-weight: 600; }
.dshpano-l2now .dshpano-now-val:first-letter { text-transform: none; }
.dshpano-l2now .dshpano-now-cell:first-child .dshpano-now-val { font-size: 13px; font-weight: 600; color: var(--pano-warn); }

/* 最小字号 12（a11y）：覆盖旧版压字号 */
.dshpano-eyebrow { font-size: 12px; line-height: 16px; }
.dshpano-details > summary::before { font-size: 12px; }
.dshpano-tl-kind, .dshpano-tl-when, .dshpano-tl-session, .dshpano-chip { font-size: 12px; }

@media (min-width: 1024px) and (max-width: 1279px) {
  .dshpano-grid { grid-template-columns: minmax(0, 1fr) 280px; }
  .dshpano-side { display: flex; flex-direction: column; }
}
@media (max-width: 1023px) {
  .dshpano-grid { grid-template-columns: minmax(0, 1fr); }
  .dshpano-side { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); }
}
@media (max-width: 900px) {
  .dshpano-nowbar { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .dshpano-nowbar .dshpano-now-cell { border-bottom: 1px solid var(--pano-line); }
  .dshpano-nowbar > .dshpano-now-cell:nth-child(2n) { border-right: 0; }
  .dshpano-nowbar .dshpano-now-cell.is-pending { flex: 1 1 0; border-bottom: 1px solid var(--pano-line); }
  .dshpano-needs-session { max-width: 40%; }
  .dshpano-l2now { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .dshpano-process { grid-template-columns: minmax(0, 1fr); }
  .dshpano-proc-right { grid-column: auto; }
}
@media (max-width: 620px) {
  .dshpano-needs-row { flex-wrap: wrap; row-gap: 2px; padding: 8px 12px; }
  .dshpano-needs-session { max-width: 100%; }
  .dshpano-needs-text { flex-basis: 100%; white-space: normal; }
  .dshpano-nowbar { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .dshpano-nowbar .dshpano-now-val { font-size: 20px; line-height: 26px; }
}
/* ── v3.2.0 Phase 3 · system page, L2 inspectors, session-panel slim ── */
.dshpano-sysgrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 12px; }
.dshpano-syscard { min-width: 0; }
.dshpano-syslist { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.dshpano-sysrow { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; min-width: 0; font-size: 12px; line-height: 18px; }
.dshpano-sysrow-main { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--pano-text); }
.dshpano-fold-goal { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px; padding: 7px 12px; border: 1px solid var(--pano-line); border-radius: 8px; }
.dshpano-todo-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 3px; }
.dshpano-todo-row { display: flex; align-items: baseline; gap: 6px; font-size: 12px; line-height: 18px; min-width: 0; }
.dshpano-todo-mark { flex: none; width: 14px; text-align: center; color: var(--pano-text-3); }
.dshpano-todo-row[data-status='completed'] .dshpano-todo-text { color: var(--pano-text-3); text-decoration: line-through; }
.dshpano-todo-row[data-status='in_progress'] .dshpano-todo-mark { color: var(--pano-accent); }
.dshpano-todo-text { min-width: 0; overflow-wrap: anywhere; }
.dshpano-goal-obj { font-size: 12px; line-height: 18px; color: var(--pano-text); overflow-wrap: anywhere; }
.dshpano-boundary-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.dshpano-boundary-cell { min-width: 0; }
.dshpano-boundary-v { font-size: 18px; line-height: 24px; font-weight: 600; color: var(--pano-text); }
.dshpano-boundary-k { font-size: 12px; line-height: 17px; color: var(--pano-text-2); }
.dshpano-slim { display: flex; flex-direction: column; gap: 8px; padding: 4px 0; }
.dshpano-slim-rows { display: flex; flex-direction: column; gap: 4px; }
.dshpano-slim-row { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; font-size: 12px; line-height: 18px; }
.dshpano-slim-k { color: var(--pano-text-2); }
.dshpano-slim-v { color: var(--pano-text); font-variant-numeric: tabular-nums; }
.dshpano-slim-open { align-self: flex-start; }
@media (max-width: 760px) { .dshpano-sysgrid { grid-template-columns: minmax(0, 1fr); } }
.dshpano-settings { max-width: 760px; padding: 4px 2px 24px; }
.dshpano-settings-title { font-size: 18px; font-weight: 600; margin: 0 0 4px; color: var(--pano-text); }
.dshpano-settings-label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px; color: var(--pano-text); }
.dshpano-settings .dshpano-select { border: 1px solid var(--pano-line); border-radius: 8px; height: 30px; padding: 0 8px; background: var(--pano-surface); max-width: none; }
`
