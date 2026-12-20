  var CSS = `
.dshov-root {
  --ov-bg: var(--dsw-alias-bg-base, #f6f7fb);
  --ov-surface: var(--dsw-alias-bg-layer-1, #ffffff);
  --ov-surface-2: var(--dsw-alias-bg-layer-2, #eef1f7);
  --ov-well: var(--dsw-alias-bg-module-platform, var(--dsw-alias-bg-layer-2, #f2f4f8));
  --ov-line: var(--dsw-alias-border-l2, rgba(20, 30, 50, .11));
  --ov-line-strong: var(--dsw-alias-border-l3, rgba(20, 30, 50, .2));
  --ov-text: var(--dsw-alias-label-primary, #151a24);
  --ov-text-2: var(--dsw-alias-label-secondary, #5b6475);
  --ov-text-3: var(--dsw-alias-label-tertiary, #7d8696);
  --ov-accent: var(--dsw-alias-state-business-primary, #4176e6);
  --ov-model: var(--dsw-alias-chart-messages, #4d93f8);
  --ov-tools: var(--dsw-alias-chart-tools, #9b7bf5);
  --ov-other: var(--dsw-alias-chart-system, #a3abb8);
  --ov-ok: var(--dsw-alias-state-success-primary, #22a878);
  --ov-warn: var(--dsw-alias-state-warn-primary, #e39a1c);
  --ov-err: var(--dsw-alias-state-error-primary, #e04747);
  --ov-idle: var(--dsw-alias-state-idle-primary, #c3c9d4);
  --ov-done: var(--dsw-alias-state-done-primary, #7c5ce6);
  --ov-mono: var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace);
  --ov-radius: 16px;
  --ov-radius-sm: 10px;
  --ov-accent-weak: rgba(65, 118, 230, .09);
  --ov-accent-weak: color-mix(in srgb, var(--ov-accent) 9%, transparent);
  --ov-warn-weak: rgba(227, 154, 28, .08);
  --ov-warn-weak: color-mix(in srgb, var(--ov-warn) 8%, transparent);
  --ov-err-weak: rgba(224, 71, 71, .07);
  --ov-err-weak: color-mix(in srgb, var(--ov-err) 7%, transparent);
  --ov-hover: var(--dsw-alias-interactive-bg-hover, rgba(38, 49, 72, .055));
  --ov-shadow: 0 2px 8px rgba(0, 0, 0, .1);
  height: 100%;
  overflow-x: hidden;
  overflow-y: auto;
  box-sizing: border-box;
  background: var(--ov-bg);
  color: var(--ov-text);
  font-family: var(--dsw-font-family, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei UI', 'Microsoft YaHei', sans-serif);
  font-size: 13px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}
.dshov-root *, .dshov-root *::before, .dshov-root *::after { box-sizing: border-box; }
.dshov-root button, .dshov-root select { font-family: inherit; }
.dshov-root button { -webkit-tap-highlight-color: transparent; }
.dshov-root :focus-visible { outline: 2px solid var(--ov-accent); outline-offset: 2px; }
.dshov-num { font-variant-numeric: tabular-nums; }
.dshov-sr { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.dshov-mono { font-family: var(--ov-mono); font-size: 12px; }
.dshov-shell {
  width: 100%;
  max-width: 1380px;
  margin: 0 auto;
  padding: 24px clamp(16px, 2.4vw, 32px) 40px;
}

/* ── Header ─────────────────────────────────────────────── */
.dshov-header { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px 28px; margin-bottom: 14px; }
html[data-platform='darwin'] .dshov-header { padding-top: var(--dsh-frame-top-clearance, 0px); }
.dshov-heading { min-width: 0; flex: 1 1 360px; }
.dshov-eyebrow { display: inline-flex; align-items: center; gap: 7px; margin: 0 0 3px; color: var(--ov-text-2); font-size: 12px; font-weight: 600; letter-spacing: .07em; }
.dshov-live-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--ov-ok); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ov-ok) 18%, transparent); flex: none; }
.dshov-title { margin: 0 0 4px; font-size: 27px; line-height: 34px; font-weight: 650; letter-spacing: -.02em; color: var(--ov-text); }
.dshov-subtitle { margin: 0; max-width: 720px; color: var(--ov-text-2); font-size: 13px; line-height: 20px; }
.dshov-controls { display: flex; flex-direction: column; align-items: flex-end; gap: 5px; flex: 0 1 auto; min-width: 0; }
.dshov-controls-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; }
.dshov-select-wrap { display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 4px 0 10px; border: 1px solid var(--ov-line); border-radius: 9px; background: var(--ov-surface); color: var(--ov-text-2); font-size: 12px; white-space: nowrap; }
.dshov-select { height: 26px; max-width: 112px; padding: 0 2px; border: 0; border-radius: 6px; background: transparent; color: var(--ov-text); font-size: 12px; cursor: pointer; }
.dshov-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 32px; padding: 0 12px; border: 1px solid var(--ov-line); border-radius: 9px; background: var(--ov-surface); color: var(--ov-text); font-size: 12.5px; font-weight: 500; line-height: 1; white-space: nowrap; cursor: pointer; transition: background-color .12s ease, border-color .12s ease; }
.dshov-btn:hover { background: var(--ov-hover); border-color: var(--ov-line-strong); }
.dshov-btn:disabled { cursor: default; opacity: .65; }
.dshov-btn-ghost { height: 28px; border-color: transparent; background: transparent; color: var(--ov-text-2); font-size: 12px; }
.dshov-btn-ghost:hover { background: var(--ov-hover); border-color: transparent; color: var(--ov-text); }
.dshov-updated { min-height: 17px; color: var(--ov-text-2); font-size: 12px; line-height: 17px; font-variant-numeric: tabular-nums; text-align: right; }
.dshov-spin { animation: dshov-spin .9s linear infinite; }
@keyframes dshov-spin { to { transform: rotate(360deg); } }

/* ── Toolbar & tabs ─────────────────────────────────────── */
.dshov-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 16px; margin: 4px 0 16px; padding-bottom: 12px; border-bottom: 1px solid var(--ov-line); }
.dshov-tabs { display: inline-flex; align-items: center; gap: 3px; padding: 3px; border-radius: 10px; background: var(--ov-well); border: 1px solid var(--ov-line); }
.dshov-tab { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 13px; border: 0; border-radius: 7px; background: transparent; color: var(--ov-text-2); font-size: 13px; font-weight: 600; cursor: pointer; white-space: nowrap; }
.dshov-tab:hover { color: var(--ov-text); }
.dshov-tab[aria-selected="true"] { background: var(--ov-surface); color: var(--ov-text); box-shadow: 0 1px 2px rgba(0, 0, 0, .1); }
.dshov-tab-count { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 18px; padding: 0 5px; border-radius: 999px; background: var(--ov-accent-weak); color: var(--ov-text); font-size: 12px; font-weight: 600; }
.dshov-toolbar-summary { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; color: var(--ov-text-2); font-size: 12px; }
.dshov-sum-item { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
.dshov-sum-dot { width: 6px; height: 6px; border-radius: 50%; flex: none; }
.dshov-sum-dot.is-accent { background: var(--ov-accent); }
.dshov-sum-dot.is-tools { background: var(--ov-tools); }
.dshov-sum-dot.is-warn { background: var(--ov-warn); }

/* stale banner */
.dshov-stale { display: flex; align-items: flex-start; gap: 10px; margin: 0 0 14px; padding: 10px 12px; border-radius: 12px; border: 1px solid color-mix(in srgb, var(--ov-warn) 40%, var(--ov-line)); background: var(--ov-warn-weak); color: var(--ov-text); font-size: 12.5px; }
.dshov-stale-glyph { flex: none; margin-top: 2px; color: var(--ov-warn); }
.dshov-stale-text { flex: 1 1 auto; min-width: 0; }
.dshov-stale-text small { display: block; color: var(--ov-text-2); font-size: 12px; margin-top: 1px; }

/* ── KPI ─────────────────────────────────────────────── */
.dshov-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-bottom: 14px; }
.dshov-kpi { position: relative; min-width: 0; min-height: 116px; padding: 12px 16px 12px; border-radius: 14px; background: var(--ov-surface); border: 1px solid var(--ov-line); display: flex; flex-direction: column; gap: 2px; overflow: hidden; }
.dshov-kpi.is-pending-hot { background: var(--ov-warn-weak); border-color: color-mix(in srgb, var(--ov-warn) 42%, var(--ov-line)); }
.dshov-kpi-label { display: flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 500; color: var(--ov-text-2); line-height: 18px; }
.dshov-kpi-icon { display: inline-flex; opacity: .82; }
.dshov-kpi-value-row { display: flex; align-items: baseline; gap: 6px; }
.dshov-kpi-value { font-size: 31px; line-height: 38px; font-weight: 650; letter-spacing: -.02em; color: var(--ov-text); font-variant-numeric: tabular-nums; }
.dshov-kpi-unit { font-size: 12px; color: var(--ov-text-2); }
.dshov-kpi-hint { font-size: 12px; color: var(--ov-text-2); line-height: 18px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-height: 18px; }
.dshov-kpi-viz { margin-top: auto; padding-top: 7px; height: 32px; display: flex; align-items: flex-end; }
.dshov-kpi-split { display: flex; width: 100%; height: 7px; gap: 2px; border-radius: 4px; overflow: hidden; background: color-mix(in srgb, var(--ov-line) 70%, transparent); }
.dshov-kpi-split-seg { height: 100%; border-radius: 2px; min-width: 2px; }
.dshov-kpi-split-seg.is-accent { background: var(--ov-accent); }
.dshov-kpi-split-seg.is-warn { background: var(--ov-warn); }
.dshov-kpi-split-seg.is-ok { background: var(--ov-ok); }
.dshov-kpi-split-seg.is-warn-soft { background: color-mix(in srgb, var(--ov-warn) 55%, transparent); }
.dshov-spark { display: block; width: 100%; height: 26px; overflow: visible; }
.dshov-spark-bar { fill: var(--ov-model); opacity: .8; }
.dshov-spark-bar.is-latest { opacity: 1; }
.dshov-spark-bar.is-tokens { fill: var(--ov-tools); }
.dshov-kpi-pulse-dot { display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: var(--ov-warn); animation: dshov-pulse 2s ease-in-out infinite; flex: none; }

/* ── Panels / cards ───────────────────────────────────── */
.dshov-card { background: var(--ov-surface); border: 1px solid var(--ov-line); border-radius: var(--ov-radius); padding: 15px 17px; min-width: 0; }
.dshov-card-tight { padding: 12px 14px; }
.dshov-card-head { display: flex; align-items: center; justify-content: space-between; gap: 8px 12px; margin-bottom: 10px; flex-wrap: wrap; }
.dshov-card-head-main { display: flex; align-items: center; gap: 8px; min-width: 0; flex-wrap: wrap; }
.dshov-card-glyph { display: inline-flex; color: var(--ov-text-2); }
.dshov-card-title { font-size: 14px; font-weight: 600; line-height: 20px; letter-spacing: -.01em; color: var(--ov-text); margin: 0; }
.dshov-card-sub { font-size: 12px; color: var(--ov-text-2); line-height: 18px; }
.dshov-card-mini-title { font-size: 13.5px; font-weight: 600; line-height: 20px; margin: 0; color: var(--ov-text); }
.dshov-divider { border: 0; border-top: 1px solid color-mix(in srgb, var(--ov-line) 70%, transparent); margin: 13px 0 11px; }

/* ── Activity pulse ───────────────────────────────────── */
.dshov-pulse-card { margin-bottom: 16px; padding: 14px 18px 12px; }
.dshov-pulse-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px 20px; flex-wrap: wrap; margin-bottom: 6px; }
.dshov-pulse-title-wrap { min-width: 0; }
.dshov-pulse-title-line { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.dshov-pulse-title { font-size: 14px; font-weight: 600; letter-spacing: -.01em; margin: 0; }
.dshov-pulse-sub { font-size: 12px; color: var(--ov-text-2); }
.dshov-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 5px 13px; font-size: 12px; color: var(--ov-text-2); }
.dshov-legend-item { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
.dshov-swatch { width: 8px; height: 8px; border-radius: 2px; flex: none; display: inline-block; }
.dshov-swatch.is-model { background: var(--ov-model); }
.dshov-swatch.is-tools { background: var(--ov-tools); }
.dshov-swatch.is-err { border-radius: 50%; background: var(--ov-err); }
.dshov-swatch.is-warn { background: var(--ov-warn); }
.dshov-swatch.is-ok { background: var(--ov-ok); }
.dshov-swatch.is-done { background: var(--ov-done); }
.dshov-swatch.is-other { background: var(--ov-other); }
.dshov-pulse-body { display: grid; grid-template-columns: 30px minmax(0, 1fr); column-gap: 6px; position: relative; }
.dshov-pulse-yaxis { position: relative; height: 102px; }
.dshov-pulse-ytick { position: absolute; right: 0; transform: translateY(50%); font-size: 12px; line-height: 16px; color: var(--ov-text-2); font-variant-numeric: tabular-nums; }
.dshov-pulse-plot { position: relative; height: 102px; }
.dshov-pulse-svg { display: block; width: 100%; height: 102px; overflow: visible; }
.dshov-pgrid { stroke: var(--ov-line); stroke-width: 1; vector-effect: non-scaling-stroke; }
.dshov-pbar-steps { fill: var(--ov-model); }
.dshov-pbar-tools { fill: var(--ov-tools); }
.dshov-pbar-err { fill: var(--ov-err); stroke: var(--ov-surface); stroke-width: 1.5; }
.dshov-pbar-hover { fill: var(--ov-accent); opacity: .08; }
.dshov-phit { fill: transparent; cursor: default; }
.dshov-pulse-xaxis { position: relative; height: 20px; grid-column: 2; }
.dshov-pulse-xtick { position: absolute; top: 3px; font-size: 12px; line-height: 16px; color: var(--ov-text-2); white-space: nowrap; font-variant-numeric: tabular-nums; }
.dshov-pulse-empty { position: absolute; inset: 0; display: grid; place-items: center; font-size: 12px; color: var(--ov-text-2); pointer-events: none; }
.dshov-pulse-tip { position: absolute; z-index: 20; top: -4px; transform: translate(-50%, -100%); background: var(--ov-surface); border: 1px solid var(--ov-line-strong); border-radius: 10px; padding: 8px 10px; box-shadow: 0 4px 16px rgba(0, 0, 0, .16); font-size: 12px; line-height: 18px; white-space: nowrap; pointer-events: none; color: var(--ov-text); }
.dshov-pulse-tip-row { display: flex; align-items: center; gap: 8px; }
.dshov-pulse-tip-title { font-weight: 600; font-variant-numeric: tabular-nums; }
.dshov-pulse-tip-meta { color: var(--ov-text-2); }

/* ── Overview grid ────────────────────────────────────── */
.dshov-grid { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 16px; align-items: start; }
.dshov-main { min-width: 0; }
.dshov-side { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.dshov-feed-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 14px; margin-bottom: 10px; }
.dshov-feed-title-line { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.dshov-feed-title { font-size: 15px; font-weight: 600; margin: 0; letter-spacing: -.01em; }
.dshov-feed-sub { font-size: 12px; color: var(--ov-text-2); }
.dshov-filters { display: flex; flex-wrap: wrap; gap: 6px; }
.dshov-filter { display: inline-flex; align-items: center; gap: 5px; height: 28px; padding: 0 10px; border-radius: 999px; border: 1px solid var(--ov-line); background: var(--ov-surface); color: var(--ov-text-2); font-size: 12px; font-weight: 500; cursor: pointer; white-space: nowrap; }
.dshov-filter:hover { color: var(--ov-text); border-color: var(--ov-line-strong); }
.dshov-filter[aria-pressed="true"] { background: var(--ov-accent-weak); border-color: color-mix(in srgb, var(--ov-accent) 42%, var(--ov-line)); color: var(--ov-text); font-weight: 600; }
.dshov-filter-num { font-variant-numeric: tabular-nums; font-weight: 600; }
.dshov-ws { margin-bottom: 16px; }
.dshov-ws-head { display: flex; align-items: center; gap: 7px; padding: 2px 2px 8px; flex-wrap: wrap; }
.dshov-ws-icon { display: inline-flex; color: var(--ov-text-2); }
.dshov-ws-title { font-size: 13px; font-weight: 600; color: var(--ov-text); margin: 0; white-space: nowrap; max-width: 280px; overflow: hidden; text-overflow: ellipsis; }
.dshov-ws-path { font-size: 12px; color: var(--ov-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; flex: 1 1 120px; font-family: var(--ov-mono); }
.dshov-ws-chips { display: inline-flex; align-items: center; gap: 5px; flex: none; }
.dshov-chip { display: inline-flex; align-items: center; gap: 4px; height: 21px; padding: 0 7px; border-radius: 6px; background: var(--ov-well); color: var(--ov-text-2); font-size: 12px; font-weight: 500; white-space: nowrap; font-variant-numeric: tabular-nums; }
.dshov-chip-warn { background: var(--ov-warn-weak); color: var(--ov-text); }
.dshov-chip-soft { background: var(--ov-accent-weak); color: var(--ov-text); }
.dshov-chip-err { background: var(--ov-err-weak); color: var(--ov-text); }
.dshov-ws-body { display: flex; flex-direction: column; gap: 12px; }

/* ── Session card ─────────────────────────────────────── */
.dshov-session { position: relative; background: var(--ov-surface); border: 1px solid var(--ov-line); border-radius: var(--ov-radius); padding: 13px 16px 11px 19px; min-width: 0; transition: border-color .12s ease; }
.dshov-session::before { content: ''; position: absolute; left: -1px; top: 13px; bottom: 13px; width: 3px; border-radius: 0 3px 3px 0; background: var(--ov-idle); }
.dshov-session[data-status="running"]::before { background: var(--ov-accent); }
.dshov-session[data-status="waiting"]::before { background: var(--ov-warn); }
.dshov-session[data-status="background"]::before { background: var(--ov-ok); }
.dshov-session[data-status="waiting"] { border-color: color-mix(in srgb, var(--ov-warn) 45%, var(--ov-line)); background: color-mix(in srgb, var(--ov-warn) 4%, var(--ov-surface)); }
.dshov-session:hover { border-color: var(--ov-line-strong); }
.dshov-session[data-status="waiting"]:hover { border-color: color-mix(in srgb, var(--ov-warn) 60%, var(--ov-line)); }
.dshov-session[data-idle="true"] { opacity: .92; }
.dshov-session-top { display: flex; align-items: flex-start; gap: 9px; min-width: 0; }
.dshov-status-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; margin-top: 7px; background: var(--ov-idle); }
.dshov-status-dot[data-status="running"] { background: var(--ov-accent); animation: dshov-pulse 1.8s ease-in-out infinite; }
.dshov-status-dot[data-status="waiting"] { background: var(--ov-warn); animation: dshov-pulse 1.8s ease-in-out infinite; }
.dshov-status-dot[data-status="background"] { background: var(--ov-ok); }
.dshov-status-dot.is-sm { width: 6px; height: 6px; margin-top: 0; }
.dshov-session-main { flex: 1 1 auto; min-width: 0; }
.dshov-session-title-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; min-width: 0; }
.dshov-title-btn { display: block; min-width: 0; flex: 1 1 auto; text-align: left; border: 0; background: transparent; padding: 0; margin: 0; color: var(--ov-text); cursor: pointer; border-radius: 5px; }
.dshov-session-title { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 14.5px; line-height: 21px; font-weight: 600; letter-spacing: -.01em; word-break: break-word; }
.dshov-title-btn:hover .dshov-session-title { text-decoration: underline; text-decoration-color: var(--ov-line-strong); text-underline-offset: 3px; }
.dshov-session-actions { display: inline-flex; align-items: center; gap: 6px; flex: none; }
.dshov-model-chip { display: inline-flex; align-items: center; height: 21px; max-width: 190px; padding: 0 7px; border-radius: 6px; background: var(--ov-well); color: var(--ov-text-2); font-family: var(--ov-mono); font-size: 12px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dshov-open-btn { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 7px; border: 0; background: transparent; color: var(--ov-text-2); cursor: pointer; flex: none; }
.dshov-open-btn:hover { background: var(--ov-hover); color: var(--ov-text); }
.dshov-session-sub { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin-top: 1px; font-size: 12px; color: var(--ov-text-2); line-height: 19px; }
.dshov-sub-status { display: inline-flex; align-items: center; gap: 5px; color: var(--ov-text); font-weight: 500; }
.dshov-sub-sep { color: var(--ov-text-3); }
.dshov-stage-row { display: flex; align-items: flex-start; gap: 6px; margin-top: 6px; font-size: 13px; line-height: 19px; color: var(--ov-text); min-width: 0; }
.dshov-stage-icon { display: inline-flex; flex: none; margin-top: 2px; color: var(--ov-text-2); }
.dshov-stage-text { font-weight: 500; white-space: nowrap; flex: none; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.dshov-stage-detail { color: var(--ov-text-2); font-family: var(--ov-mono); font-size: 12px; line-height: 19px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; flex: 1 1 60px; }
.dshov-stage-timer { color: var(--ov-text-2); font-size: 12px; font-variant-numeric: tabular-nums; white-space: nowrap; flex: none; }

/* ribbon */
.dshov-ribbon { display: flex; align-items: stretch; gap: 2px; width: 100%; height: 27px; margin: 10px 0 0; padding: 0; border: 0; border-radius: 5px; background: transparent; cursor: pointer; overflow: hidden; }
.dshov-ribbon:hover { box-shadow: 0 0 0 1px var(--ov-line-strong); }
.dshov-ribbon:focus-visible { outline-offset: 3px; }
.dshov-ribbon-seg { position: relative; display: flex; align-items: center; gap: 3px; min-width: 6px; height: 27px; padding: 0 5px; border: 0; border-radius: 4px; overflow: hidden; font-size: 12px; font-weight: 600; color: var(--ov-text); white-space: nowrap; text-align: left; flex-basis: 0; flex-shrink: 1; }
.dshov-ribbon-seg.is-model { background: color-mix(in srgb, var(--ov-model) 22%, var(--ov-surface)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ov-model) 32%, transparent); }
.dshov-ribbon-seg.is-tool { background: color-mix(in srgb, var(--ov-tools) 24%, var(--ov-surface)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ov-tools) 34%, transparent); }
.dshov-ribbon-seg.is-wait { background: color-mix(in srgb, var(--ov-warn) 22%, var(--ov-surface)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ov-warn) 40%, transparent); }
.dshov-ribbon-seg.is-error { background: color-mix(in srgb, var(--ov-err) 20%, var(--ov-surface)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ov-err) 48%, transparent); }
.dshov-ribbon-seg.is-older { background: var(--ov-well); color: var(--ov-text-2); flex: 0 0 auto; padding: 0 6px; font-weight: 500; min-width: 0; }
.dshov-ribbon-seg.is-running { box-shadow: inset 0 0 0 1.5px var(--ov-accent); background: color-mix(in srgb, var(--ov-accent) 13%, var(--ov-surface)); font-weight: 700; }
.dshov-ribbon-seg.is-running::after { content: ''; position: absolute; inset: 0; border-radius: 3px; background: linear-gradient(100deg, transparent 20%, color-mix(in srgb, var(--ov-accent) 22%, transparent) 50%, transparent 80%); background-size: 220% 100%; animation: dshov-sweep 2.1s linear infinite; pointer-events: none; }
.dshov-ribbon-glyph { display: inline-flex; flex: none; opacity: .85; }
.dshov-ribbon-label { white-space: nowrap; flex: none; }
.dshov-ribbon-now { display: inline-block; width: 5px; height: 5px; border-radius: 50%; background: var(--ov-accent); flex: none; animation: dshov-pulse 1.5s ease-in-out infinite; }
@keyframes dshov-sweep { from { background-position: 120% 0; } to { background-position: -120% 0; } }
.dshov-ribbon-meta { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 12px; margin-top: 6px; font-size: 12px; line-height: 18px; color: var(--ov-text-2); font-variant-numeric: tabular-nums; }
.dshov-ribbon-meta-text { min-width: 0; }
.dshov-linkbtn { display: inline-flex; align-items: center; gap: 3px; border: 0; background: transparent; padding: 2px 4px; margin: -2px -4px; border-radius: 6px; color: var(--ov-text-2); font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap; }
.dshov-linkbtn:hover { color: var(--ov-text); background: var(--ov-hover); }

/* meta chips */
.dshov-meta-row { display: flex; flex-wrap: wrap; align-items: center; gap: 5px 13px; margin-top: 8px; padding-top: 8px; border-top: 1px solid color-mix(in srgb, var(--ov-line) 62%, transparent); font-size: 12px; line-height: 18px; color: var(--ov-text-2); font-variant-numeric: tabular-nums; }
.dshov-meta-item { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.dshov-meta-icon { display: inline-flex; opacity: .8; }
.dshov-ctx-mini { display: inline-flex; align-items: center; gap: 5px; }
.dshov-ctx-track { display: inline-block; width: 42px; height: 5px; border-radius: 3px; background: color-mix(in srgb, var(--ov-line) 75%, transparent); overflow: hidden; }
.dshov-ctx-fill { display: block; height: 100%; border-radius: 3px; background: var(--ov-accent); }
.dshov-ctx-fill.is-warn { background: var(--ov-warn); }
.dshov-ctx-fill.is-err { background: var(--ov-err); }
.dshov-err-dot { display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: var(--ov-err); flex: none; }

/* pending block */
.dshov-pending { margin-top: 10px; padding: 9px 11px 8px; border-radius: 12px; background: var(--ov-warn-weak); border: 1px solid color-mix(in srgb, var(--ov-warn) 42%, var(--ov-line)); }
.dshov-pending-head { display: flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; color: var(--ov-text); margin-bottom: 4px; }
.dshov-pending-head .dshov-pending-glyph { color: var(--ov-warn); display: inline-flex; }
.dshov-pending-head-right { margin-left: auto; font-weight: 500; color: var(--ov-text-2); font-size: 12px; font-variant-numeric: tabular-nums; }
.dshov-pending-item { display: flex; align-items: center; gap: 7px; width: 100%; min-height: 32px; padding: 5px 7px; border: 0; border-radius: 8px; background: transparent; color: var(--ov-text); font-size: 12.5px; line-height: 18px; text-align: left; cursor: pointer; }
.dshov-pending-item:hover { background: var(--ov-hover); }
.dshov-pending-item-glyph { display: inline-flex; flex: none; color: var(--ov-text-2); }
.dshov-pending-item-text { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshov-pending-item-go { display: inline-flex; align-items: center; gap: 3px; flex: none; font-size: 12px; color: var(--ov-text-2); font-weight: 600; }
.dshov-pending-sub { display: flex; align-items: center; gap: 6px; padding: 4px 7px; font-size: 12px; color: var(--ov-text-2); }

/* legacy progress */
.dshov-progress-row { display: flex; align-items: flex-start; gap: 6px; font-size: 12.5px; line-height: 19px; color: var(--ov-text); }
.dshov-progress-glyph { display: inline-flex; margin-top: 3px; color: var(--ov-text-2); flex: none; }
.dshov-progress-kind { color: var(--ov-text-2); }
.dshov-progress-block { margin-top: 9px; display: flex; flex-direction: column; gap: 4px; }
.dshov-progress-block-label { font-size: 12px; color: var(--ov-text-2); font-weight: 600; display: inline-flex; align-items: center; gap: 5px; margin-bottom: 2px; }

/* child strip inside card */
.dshov-kids { margin-top: 9px; display: flex; flex-direction: column; gap: 3px; }
.dshov-kid { display: flex; align-items: center; gap: 6px; padding: 4px 8px 4px 10px; border-left: 1.5px solid var(--ov-line); margin-left: 4px; border-radius: 0 7px 7px 0; min-width: 0; background: transparent; border-top: 0; border-right: 0; border-bottom: 0; width: calc(100% - 4px); text-align: left; color: var(--ov-text); font-size: 12.5px; line-height: 18px; cursor: pointer; }
.dshov-kid:hover { background: var(--ov-hover); }
.dshov-kid-title { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
.dshov-kid-tool { flex: 0 1 auto; min-width: 0; max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ov-text-2); font-family: var(--ov-mono); font-size: 12px; }
.dshov-kid-time { flex: none; color: var(--ov-text-2); font-size: 12px; font-variant-numeric: tabular-nums; }

/* ── Token donut / time mix ───────────────────────────── */
.dshov-token-wrap { display: flex; align-items: center; gap: 14px; }
.dshov-donut { position: relative; width: 112px; height: 112px; flex: none; }
.dshov-donut svg { display: block; width: 112px; height: 112px; }
.dshov-donut-track { stroke: var(--ov-well); }
.dshov-donut-seg.is-input { stroke: var(--ov-model); }
.dshov-donut-seg.is-output { stroke: var(--ov-done); }
.dshov-donut-seg.is-cacheRead { stroke: var(--ov-ok); }
.dshov-donut-seg.is-cacheWrite { stroke: var(--ov-warn); }
.dshov-donut-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; pointer-events: none; }
.dshov-donut-total { font-size: 19px; line-height: 23px; font-weight: 650; letter-spacing: -.02em; color: var(--ov-text); font-variant-numeric: tabular-nums; }
.dshov-donut-caption { font-size: 12px; line-height: 16px; color: var(--ov-text-2); }
.dshov-token-legend { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 5px; }
.dshov-token-row { display: flex; align-items: center; gap: 6px; font-size: 12px; line-height: 18px; white-space: nowrap; }
.dshov-token-name { color: var(--ov-text-2); flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.dshov-token-val { color: var(--ov-text); font-weight: 500; font-variant-numeric: tabular-nums; }
.dshov-token-pct { color: var(--ov-text-2); width: 38px; text-align: right; font-variant-numeric: tabular-nums; }
.dshov-token-empty { font-size: 12px; color: var(--ov-text-2); line-height: 18px; }
.dshov-timemix-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 6px; }
.dshov-timemix-title { font-size: 13px; font-weight: 600; }
.dshov-timemix-total { font-size: 12px; color: var(--ov-text-2); font-variant-numeric: tabular-nums; }
.dshov-timemix-bar { display: flex; gap: 2px; height: 8px; border-radius: 4px; overflow: hidden; background: var(--ov-well); }
.dshov-timemix-seg { height: 100%; min-width: 3px; border-radius: 2px; }
.dshov-timemix-seg.is-model { background: var(--ov-model); }
.dshov-timemix-seg.is-tools { background: var(--ov-tools); }
.dshov-timemix-seg.is-waiting { background: var(--ov-warn); }
.dshov-timemix-seg.is-all { background: var(--ov-other); }
.dshov-timemix-seg.is-other { background: var(--ov-other); }
.dshov-swatch.is-other { background: var(--ov-other); }
.dshov-timemix-legend { display: flex; flex-wrap: wrap; gap: 3px 12px; margin-top: 7px; font-size: 12px; line-height: 18px; color: var(--ov-text-2); }
.dshov-timemix-item { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
.dshov-timemix-val { color: var(--ov-text); font-variant-numeric: tabular-nums; }

/* ── Fleet tree ───────────────────────────────────────── */
.dshov-fleet { display: flex; flex-direction: column; gap: 7px; }
.dshov-fleet-tree { border-left: 1.5px solid var(--ov-line); margin-left: 11px; padding-left: 12px; display: flex; flex-direction: column; gap: 1px; }
.dshov-fleet-root, .dshov-fleet-child { display: flex; align-items: center; gap: 7px; width: 100%; min-width: 0; border: 0; background: transparent; color: var(--ov-text); text-align: left; cursor: pointer; border-radius: 8px; padding: 5px 6px; }
.dshov-fleet-root { font-size: 13px; font-weight: 600; height: 34px; }
.dshov-fleet-child { font-size: 12.5px; height: 30px; position: relative; }
.dshov-fleet-root:hover, .dshov-fleet-child:hover { background: var(--ov-hover); }
.dshov-fleet-child::before { content: ''; position: absolute; left: -12px; top: 50%; width: 9px; border-top: 1.5px solid var(--ov-line); }
.dshov-fleet-title { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshov-fleet-meta { flex: none; color: var(--ov-text-2); font-size: 12px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.dshov-fleet-more { font-size: 12px; color: var(--ov-text-2); padding: 2px 6px; }
.dshov-fleet-empty { font-size: 12px; color: var(--ov-text-2); line-height: 19px; display: flex; gap: 7px; align-items: flex-start; }
.dshov-fleet-empty-glyph { flex: none; margin-top: 3px; }

/* ── Context ──────────────────────────────────────────── */
.dshov-ctx-list { display: flex; flex-direction: column; gap: 9px; }
.dshov-ctx-row { min-width: 0; }
.dshov-ctx-top { display: flex; align-items: center; gap: 6px; font-size: 12.5px; line-height: 18px; margin-bottom: 3px; }
.dshov-ctx-name { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshov-ctx-pct { flex: none; font-weight: 600; font-variant-numeric: tabular-nums; }
.dshov-ctx-track-lg { display: block; height: 5px; border-radius: 3px; background: color-mix(in srgb, var(--ov-line) 75%, transparent); overflow: hidden; }
.dshov-ctx-tight { display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: var(--ov-err); flex: none; }

/* ── Jobs ─────────────────────────────────────────────── */
.dshov-jobs { display: flex; flex-direction: column; gap: 8px; }
.dshov-job { display: flex; flex-direction: column; gap: 2px; padding: 7px 8px; margin: 0 -4px; border-radius: 9px; border: 0; background: transparent; text-align: left; color: var(--ov-text); cursor: pointer; }
.dshov-job:hover { background: var(--ov-hover); }
.dshov-job-top { display: flex; align-items: center; gap: 6px; font-size: 12.5px; line-height: 18px; }
.dshov-job-glyph { display: inline-flex; flex: none; color: var(--ov-text-2); }
.dshov-job-label { flex: 1 1 auto; min-width: 0; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshov-job-status { display: inline-flex; align-items: center; gap: 4px; flex: none; font-size: 12px; color: var(--ov-text-2); }
.dshov-job-status-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--ov-idle); flex: none; }
.dshov-job-status-dot[data-status="running"] { background: var(--ov-ok); }
.dshov-job-status-dot[data-status="stopping"] { background: var(--ov-warn); }
.dshov-job-sub { font-size: 12px; color: var(--ov-text-2); line-height: 17px; display: flex; gap: 6px; align-items: center; min-width: 0; }
.dshov-job-detail { font-family: var(--ov-mono); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; flex: 1 1 auto; }
.dshov-job-time { flex: none; font-variant-numeric: tabular-nums; }

/* ── Timeline ─────────────────────────────────────────── */
.dshov-tl-list { display: flex; flex-direction: column; gap: 1px; margin: 0 -6px; }
.dshov-tl-item { display: flex; gap: 9px; width: 100%; padding: 7px 6px; border: 0; border-radius: 9px; background: transparent; text-align: left; color: var(--ov-text); cursor: pointer; }
.dshov-tl-item:hover { background: var(--ov-hover); }
.dshov-tl-icon { width: 26px; height: 26px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center; flex: none; margin-top: 1px; background: var(--ov-well); color: var(--ov-text-2); }
.dshov-tl-icon.tone-user { background: var(--ov-accent-weak); color: var(--ov-accent); }
.dshov-tl-icon.tone-tools { background: color-mix(in srgb, var(--ov-tools) 15%, transparent); color: var(--ov-tools); }
.dshov-tl-icon.tone-err { background: var(--ov-err-weak); color: var(--ov-err); }
.dshov-tl-icon.tone-warn { background: var(--ov-warn-weak); color: var(--ov-warn); }
.dshov-tl-icon.tone-ok { background: color-mix(in srgb, var(--ov-ok) 14%, transparent); color: var(--ov-ok); }
.dshov-tl-body { flex: 1 1 auto; min-width: 0; }
.dshov-tl-top { display: flex; align-items: baseline; gap: 5px; font-size: 12px; line-height: 18px; }
.dshov-tl-kind { color: var(--ov-text-2); font-weight: 600; white-space: nowrap; }
.dshov-tl-name { color: var(--ov-text); font-family: var(--ov-mono); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.dshov-tl-when { margin-left: auto; flex: none; color: var(--ov-text-2); font-variant-numeric: tabular-nums; white-space: nowrap; }
.dshov-tl-text { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 12.5px; line-height: 18px; color: var(--ov-text); word-break: break-word; }
.dshov-tl-session { font-size: 12px; color: var(--ov-text-2); line-height: 17px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshov-tl-empty { font-size: 12px; color: var(--ov-text-2); line-height: 19px; }
.dshov-tl-more { margin-top: 8px; display: flex; justify-content: center; }

/* ── Process view ─────────────────────────────────────── */
.dshov-process { display: grid; grid-template-columns: 244px minmax(0, 1fr) 300px; gap: 16px; align-items: start; }
.dshov-proc-left, .dshov-proc-right { position: sticky; top: 12px; align-self: start; max-height: calc(100vh - 28px); overflow-y: auto; display: flex; flex-direction: column; gap: 12px; scrollbar-width: thin; }
.dshov-proc-left { padding: 10px 8px; }
.dshov-proc-center { min-width: 0; display: flex; flex-direction: column; gap: 12px; }
.dshov-proc-list-head { display: flex; align-items: center; justify-content: space-between; padding: 2px 8px 6px; }
.dshov-proc-list-title { font-size: 13.5px; font-weight: 600; }
.dshov-proc-list-count { font-size: 12px; color: var(--ov-text-2); }
.dshov-proc-group { margin-top: 6px; }
.dshov-proc-group-label { font-size: 12px; color: var(--ov-text-2); font-weight: 600; padding: 4px 8px; display: flex; align-items: center; gap: 5px; }
.dshov-proc-session { display: flex; align-items: flex-start; gap: 7px; width: 100%; padding: 6px 8px; border: 0; border-radius: 8px; background: transparent; text-align: left; color: var(--ov-text); cursor: pointer; min-width: 0; }
.dshov-proc-session:hover { background: var(--ov-hover); }
.dshov-proc-session[aria-current="true"] { background: var(--ov-accent-weak); box-shadow: inset 3px 0 0 var(--ov-accent); }
.dshov-proc-session .dshov-status-dot { margin-top: 6px; }
.dshov-proc-session.is-sub { padding-left: 20px; }
.dshov-proc-session-body { flex: 1 1 auto; min-width: 0; }
.dshov-proc-session-title { display: block; font-size: 12.5px; font-weight: 500; line-height: 18px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshov-proc-session[aria-current="true"] .dshov-proc-session-title { font-weight: 600; }
.dshov-proc-session-sub { display: block; font-size: 12px; line-height: 16px; color: var(--ov-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
.dshov-proc-head { padding: 15px 17px; }
.dshov-proc-head-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.dshov-proc-title { margin: 0; font-size: 20px; line-height: 28px; font-weight: 600; letter-spacing: -.015em; word-break: break-word; }
.dshov-proc-head-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin-top: 7px; font-size: 12.5px; color: var(--ov-text-2); line-height: 19px; font-variant-numeric: tabular-nums; }
.dshov-proc-head-actions { display: inline-flex; align-items: center; gap: 6px; flex: none; }
.dshov-proc-turns { display: flex; flex-direction: column; gap: 10px; }
.dshov-turn { min-width: 0; }
.dshov-turn-head { display: flex; align-items: flex-start; gap: 8px; width: 100%; padding: 9px 12px; border: 1px solid var(--ov-line); border-radius: 12px; background: var(--ov-well); color: var(--ov-text); text-align: left; cursor: pointer; }
.dshov-turn-head:hover { border-color: var(--ov-line-strong); }
.dshov-turn[data-open="true"] .dshov-turn-head { border-bottom-left-radius: 6px; border-bottom-right-radius: 6px; }
.dshov-turn-chev { display: inline-flex; flex: none; margin-top: 2px; color: var(--ov-text-2); transition: transform .12s ease; }
.dshov-turn[data-open="true"] .dshov-turn-chev { transform: rotate(90deg); }
.dshov-turn-head-main { flex: 1 1 auto; min-width: 0; }
.dshov-turn-head-row { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }
.dshov-turn-title { font-size: 14px; font-weight: 600; line-height: 20px; white-space: nowrap; }
.dshov-turn-state { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--ov-text-2); white-space: nowrap; }
.dshov-turn-stats { margin-left: auto; display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 3px 9px; font-size: 12px; color: var(--ov-text-2); font-variant-numeric: tabular-nums; white-space: nowrap; }
.dshov-turn-dur { font-size: 13px; font-weight: 600; color: var(--ov-text); }
.dshov-turn-user { margin-top: 3px; font-size: 12.5px; line-height: 18px; color: var(--ov-text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; overflow-wrap: anywhere; }
.dshov-turn[data-open="false"] .dshov-turn-user { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.dshov-turn-body { margin-top: 8px; padding-left: 5px; }
.dshov-stepgroup { display: grid; grid-template-columns: 50px minmax(0, 1fr); column-gap: 8px; position: relative; padding-bottom: 8px; }
.dshov-stepgroup::before { content: ''; position: absolute; left: 43.5px; top: 18px; bottom: -6px; width: 1.5px; background: var(--ov-line); }
.dshov-stepgroup:last-child::before { bottom: 16px; }
.dshov-stepgroup.is-flash .dshov-stepcard { box-shadow: 0 0 0 2px color-mix(in srgb, var(--ov-accent) 55%, transparent); transition: box-shadow 1.4s ease; }
.dshov-step-gutter { position: relative; display: flex; flex-direction: column; align-items: flex-end; padding-top: 10px; }
.dshov-step-num { font-size: 12px; font-weight: 600; color: var(--ov-text-2); line-height: 18px; font-variant-numeric: tabular-nums; position: relative; z-index: 1; background: var(--ov-bg); padding: 0 12px 0 0; min-width: 24px; text-align: right; }
.dshov-step-dot { position: absolute; left: 39px; top: 15px; width: 9px; height: 9px; border-radius: 50%; background: var(--ov-model); z-index: 2; box-shadow: 0 0 0 2px var(--ov-bg); }
.dshov-step-dot.is-tool { background: var(--ov-tools); }
.dshov-step-dot.is-error { background: var(--ov-err); }
.dshov-step-dot.is-running { background: var(--ov-accent); animation: dshov-pulse 1.4s ease-in-out infinite; }
.dshov-step-cards { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.dshov-stepcard { position: relative; background: var(--ov-surface); border: 1px solid var(--ov-line); border-radius: 12px; padding: 9px 12px 9px 13px; min-width: 0; }
button.dshov-stepcard { display: block; width: 100%; text-align: left; color: var(--ov-text); cursor: pointer; font: inherit; }
button.dshov-stepcard:hover { border-color: var(--ov-line-strong); }
.dshov-stepcard.is-running { border-color: color-mix(in srgb, var(--ov-accent) 55%, var(--ov-line)); background: color-mix(in srgb, var(--ov-accent) 5%, var(--ov-surface)); }
.dshov-stepcard.is-error { border-color: color-mix(in srgb, var(--ov-err) 45%, var(--ov-line)); background: color-mix(in srgb, var(--ov-err) 5%, var(--ov-surface)); }
.dshov-stepcard-head { display: flex; align-items: center; gap: 7px; min-width: 0; }
.dshov-stepcard-icon { width: 24px; height: 24px; border-radius: 7px; display: inline-flex; align-items: center; justify-content: center; flex: none; background: color-mix(in srgb, var(--ov-model) 14%, transparent); color: var(--ov-model); }
.dshov-stepcard-icon.is-tool { background: color-mix(in srgb, var(--ov-tools) 15%, transparent); color: var(--ov-tools); }
.dshov-stepcard-icon.is-error { background: var(--ov-err-weak); color: var(--ov-err); }
.dshov-stepcard-role { font-size: 12px; font-weight: 600; color: var(--ov-text-2); white-space: nowrap; flex: none; }
.dshov-stepcard-name { font-size: 13px; font-weight: 600; color: var(--ov-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.dshov-stepcard-name.is-mono { font-family: var(--ov-mono); font-size: 12.5px; }
.dshov-stepcard-state { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; color: var(--ov-text-2); white-space: nowrap; flex: none; }
.dshov-stepcard-dur { margin-left: auto; flex: none; font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
.dshov-stepcard-chev { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 32px; height: 32px; margin: -7px -8px -7px 0; padding: 0; border: 0; border-radius: 8px; background: transparent; color: var(--ov-text-2); cursor: pointer; }
.dshov-stepcard-chev:hover { background: var(--ov-hover); color: var(--ov-text); }
.dshov-stepcard.is-open .dshov-stepcard-chev svg { transform: rotate(90deg); }
.dshov-stepcard-chev svg { transition: transform .12s ease; }
.dshov-stepcard-sub { margin-top: 5px; font-size: 12px; line-height: 18px; color: var(--ov-text-2); display: flex; flex-wrap: wrap; gap: 2px 10px; font-variant-numeric: tabular-nums; }
.dshov-stepcard-summary { margin-top: 3px; font-family: var(--ov-mono); font-size: 12px; line-height: 18px; color: var(--ov-text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshov-stepcard-detail { margin-top: 8px; padding: 8px 10px; border-radius: 8px; background: var(--ov-well); font-size: 12px; line-height: 18px; color: var(--ov-text-2); }
.dshov-detail-line { display: flex; gap: 8px; min-width: 0; }
.dshov-detail-key { flex: 0 0 74px; color: var(--ov-text-2); }
.dshov-detail-val { flex: 1 1 auto; min-width: 0; color: var(--ov-text); overflow-wrap: anywhere; white-space: pre-wrap; word-break: break-word; font-family: var(--ov-mono); }
.dshov-detail-val.is-plain { font-family: inherit; }
.dshov-turn-end { display: flex; align-items: center; gap: 10px; margin: 2px 0 4px 58px; font-size: 12px; color: var(--ov-text-2); font-variant-numeric: tabular-nums; }
.dshov-turn-end::before, .dshov-turn-end::after { content: ''; height: 1px; background: var(--ov-line); flex: 1 1 20px; }
.dshov-turn-more { margin: 6px 0 0; font-size: 12px; color: var(--ov-text-2); }
.dshov-waitbar { margin: 8px 0 10px 58px; padding: 9px 11px; border-radius: 12px; border: 1px solid color-mix(in srgb, var(--ov-warn) 42%, var(--ov-line)); background: var(--ov-warn-weak); display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; font-size: 12.5px; }
.dshov-waitbar-text { flex: 1 1 180px; min-width: 0; }
.dshov-waitbar-sub { display: block; color: var(--ov-text-2); font-size: 12px; }
.dshov-proc-empty { padding: 26px 18px; text-align: center; background: var(--ov-well); border: 1px dashed var(--ov-line-strong); border-radius: 14px; }
.dshov-proc-empty-icon { display: inline-flex; align-items: center; justify-content: center; width: 42px; height: 42px; border-radius: 50%; background: var(--ov-surface); border: 1px solid var(--ov-line); color: var(--ov-text-2); margin-bottom: 8px; }
.dshov-proc-empty-title { font-size: 14px; font-weight: 600; margin: 0 0 3px; }
.dshov-proc-empty-body { font-size: 12.5px; color: var(--ov-text-2); margin: 0 auto; max-width: 380px; line-height: 19px; }

/* inspector */
.dshov-statgrid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px 10px; }
.dshov-statcell { min-width: 0; }
.dshov-statvalue { font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: -.01em; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dshov-statlabel { font-size: 12px; line-height: 17px; color: var(--ov-text-2); white-space: nowrap; }
.dshov-ins-section-title { font-size: 13px; font-weight: 600; line-height: 20px; margin: 0 0 7px; display: flex; align-items: center; gap: 6px; justify-content: space-between; }
.dshov-ins-empty { font-size: 12px; color: var(--ov-text-2); line-height: 18px; }
.dshov-ins-model { font-family: var(--ov-mono); font-size: 12px; color: var(--ov-text); overflow-wrap: anywhere; }
.dshov-kv { display: flex; justify-content: space-between; gap: 10px; font-size: 12px; line-height: 19px; color: var(--ov-text-2); }
.dshov-kv b { color: var(--ov-text); font-weight: 500; font-variant-numeric: tabular-nums; }

/* skeleton, state, empty */
.dshov-skel { background: var(--ov-well); border-radius: 8px; position: relative; overflow: hidden; }
.dshov-skel::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--ov-surface) 70%, transparent), transparent); animation: dshov-shimmer 1.5s linear infinite; }
@keyframes dshov-shimmer { from { transform: translateX(-100%); } to { transform: translateX(100%); } }
.dshov-skel-kpi { pointer-events: none; }
.dshov-skel-line { height: 12px; border-radius: 6px; }
.dshov-skel-block { height: 64px; border-radius: 10px; }
.dshov-state { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 6px; min-height: 260px; padding: 28px 18px; background: var(--ov-surface); border: 1px solid var(--ov-line); border-radius: var(--ov-radius); }
.dshov-state-icon { display: inline-flex; align-items: center; justify-content: center; width: 46px; height: 46px; border-radius: 50%; background: var(--ov-well); border: 1px solid var(--ov-line); color: var(--ov-text-2); }
.dshov-state-title { font-size: 15px; font-weight: 600; margin: 2px 0 0; }
.dshov-state-body { font-size: 12.5px; color: var(--ov-text-2); margin: 0; max-width: 400px; line-height: 19px; }
.dshov-state-error .dshov-state-icon { background: var(--ov-err-weak); color: var(--ov-err); }
.dshov-state-action { margin-top: 6px; }
.dshov-btn-primary { background: var(--dsw-alias-button-primary-fill, var(--ov-text)); color: var(--dsw-alias-label-primary-foreground, var(--ov-surface)); border-color: transparent; }
.dshov-btn-primary:hover { background: var(--dsw-alias-button-primary-fill, var(--ov-text)); opacity: .9; }
.dshov-fade-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--ov-ok); flex: none; }

/* footer */
.dshov-footer { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin-top: 22px; padding-top: 12px; border-top: 1px solid color-mix(in srgb, var(--ov-line) 70%, transparent); color: var(--ov-text-2); font-size: 12px; line-height: 18px; }
.dshov-footer-sep { color: var(--ov-text-3); }

@keyframes dshov-pulse { 0%, 100% { opacity: 1; } 50% { opacity: .42; } }
@keyframes dshov-pulse-ring { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--ov-accent) 40%, transparent); } 100% { box-shadow: 0 0 0 6px transparent; } }

/* ── Responsive ───────────────────────────────────────── */
@media (max-width: 1200px) {
  .dshov-grid { grid-template-columns: minmax(0, 1fr); }
  .dshov-side { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); align-items: start; }
  .dshov-process { grid-template-columns: 224px minmax(0, 1fr); }
  .dshov-proc-right { position: static; max-height: none; grid-column: 1 / -1; display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); align-items: start; overflow: visible; }
}
@media (max-width: 900px) {
  .dshov-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .dshov-process { grid-template-columns: minmax(0, 1fr); }
  /* Narrow layouts read the session content first; the session list moves
     below it instead of pushing the main column down. */
  .dshov-proc-center { order: 1; }
  .dshov-proc-left { order: 2; position: static; max-height: 240px; }
  .dshov-proc-right { order: 3; grid-column: auto; }
  .dshov-title { font-size: 23px; line-height: 30px; }
}
@media (max-width: 620px) {
  .dshov-shell { padding: 16px 12px 30px; }
  .dshov-footer { flex-direction: column; align-items: flex-start; }
  .dshov-card { padding: 12px; }
  .dshov-session { padding: 11px 11px 10px 14px; }
  .dshov-ws-path { display: none; }
  .dshov-session-title { font-size: 14px; }
  .dshov-side { display: flex; flex-direction: column; }
  .dshov-proc-right { display: flex; flex-direction: column; }
  .dshov-pulse-card { padding: 12px; }
  .dshov-token-wrap { flex-wrap: wrap; }
  .dshov-stepgroup { grid-template-columns: 44px minmax(0, 1fr); column-gap: 5px; }
  .dshov-stepgroup::before { left: 37.5px; }
  .dshov-step-dot { left: 33px; }
  .dshov-turn-end, .dshov-waitbar { margin-left: 49px; }
  .dshov-title-row-extra { display: none; }
  .dshov-turn-user { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .dshov-turn-head { padding: 8px 9px; gap: 6px; }
  .dshov-turn-stats { margin-left: 0; }
  .dshov-stepcard { padding: 8px 8px 8px 9px; }
  .dshov-stepcard-role { display: none; }
  .dshov-stepcard-head { gap: 5px; }
  .dshov-proc-head { padding: 12px; }
}

/* ── v2.2 IA convergence: one-screen first fold ─────────────────────────── */
/* 1) Header: shorter masthead, controls inline */
.dshov-shell { padding-top: 16px; padding-bottom: 28px; }
.dshov-header { margin-bottom: 8px; gap: 8px 18px; }
.dshov-title { font-size: 22px; line-height: 27px; margin: 0 2px 0 0; display: inline; }
.dshov-eyebrow { margin: 0 10px 0 0; font-size: 11px; }
.dshov-subtitle { display: inline; font-size: 12px; line-height: 18px; }
.dshov-heading { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 2px; flex: 1 1 360px; }
.dshov-heading .dshov-eyebrow { flex-basis: 100%; }
.dshov-controls { gap: 3px; }
.dshov-toolbar { margin: 2px 0 10px; padding-bottom: 8px; }

/* 2) "Right now" strip: pending-first strip replaces 4 large KPI cards */
.dshov-now { display: flex; align-items: stretch; gap: 0; margin-bottom: 10px; padding: 0; border: 1px solid var(--ov-line); border-radius: 12px; background: var(--ov-surface); overflow: hidden; }
.dshov-now-cell { display: flex; flex-direction: column; justify-content: center; gap: 1px; min-width: 0; padding: 8px 14px; flex: 1 1 0; border-right: 1px solid var(--ov-line); }
.dshov-now-cell:last-child { border-right: 0; }
.dshov-now-cell.is-pending { flex: 0 0 auto; min-width: 132px; background: var(--ov-well); }
.dshov-now-cell.is-pending.is-hot { background: var(--ov-warn-weak); }
.dshov-now-cap { display: flex; align-items: center; gap: 5px; font-size: 12px; line-height: 17px; color: var(--ov-text-2); white-space: nowrap; }
.dshov-now-val { display: flex; align-items: baseline; gap: 4px; font-size: 20px; line-height: 26px; font-weight: 650; letter-spacing: -.015em; color: var(--ov-text); font-variant-numeric: tabular-nums; white-space: nowrap; }
.dshov-now-unit { font-size: 12px; font-weight: 500; color: var(--ov-text-2); }
.dshov-now-hint { font-size: 12px; line-height: 17px; color: var(--ov-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dshov-now-trend { display: inline-flex; align-items: flex-end; gap: 1px; height: 14px; margin-left: 6px; }
.dshov-now-trend span { display: block; width: 3px; border-radius: 1px; background: var(--ov-model); opacity: .55; align-self: flex-end; }
.dshov-now-trend span.is-last { opacity: 1; background: var(--ov-accent); }
.dshov-now .dshov-kpi-pulse-dot { margin-right: 2px; }

/* 3) Activity pulse: slimmer, totals de-duplicated from title */
.dshov-pulse-card { margin-bottom: 12px; padding: 10px 16px 8px; }
.dshov-pulse-head { margin-bottom: 2px; }
.dshov-pulse-body { grid-template-columns: 26px minmax(0, 1fr); }
.dshov-pulse-yaxis, .dshov-pulse-plot { height: 76px; }
.dshov-pulse-svg { height: 76px; }

/* 4) Cards: one compact block per session on the overview */
.dshov-session { padding: 10px 14px 8px 17px; }
.dshov-session::before { top: 10px; bottom: 10px; }
.dshov-session-title { font-size: 14px; line-height: 19px; -webkit-line-clamp: 1; }
.dshov-session-sub { margin-top: 0; }
.dshov-stage-row { margin-top: 3px; }
.dshov-meta-row { margin-top: 6px; padding-top: 6px; gap: 4px 12px; }
.dshov-session .dshov-ribbon { display: none; }
.dshov-session .dshov-ribbon-meta { margin-top: 4px; }
.dshov-session .dshov-ribbon-meta-text { display: none; }
.dshov-session .dshov-kids { margin-top: 5px; }
.dshov-ws { margin-bottom: 10px; }
.dshov-ws-head { margin-bottom: 6px; }
.dshov-feed-head { margin-bottom: 8px; }
.dshov-filter { height: 26px; }

/* 5) Secondary detail: collapsed disclosure below the fold */
.dshov-details { margin-top: 8px; border: 1px solid var(--ov-line); border-radius: 12px; background: var(--ov-surface); padding: 0 14px; }
.dshov-details > summary { display: flex; align-items: center; gap: 8px; min-height: 38px; cursor: pointer; font-size: 12.5px; font-weight: 600; color: var(--ov-text-2); list-style: none; }
.dshov-details > summary::-webkit-details-marker { display: none; }
.dshov-details > summary::before { content: '▸'; font-size: 11px; color: var(--ov-text-3); }
.dshov-details[open] > summary::before { content: '▾'; }
.dshov-details-body { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 12px; padding: 0 0 12px; }
.dshov-details-body > * { min-width: 0; }

.dshov-side-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; margin-top: 12px; align-items: start; }

@media (max-width: 900px) {
  .dshov-now { flex-wrap: wrap; }
  .dshov-now-cell { flex: 1 1 30%; border-bottom: 1px solid var(--ov-line); }
  .dshov-now-cell.is-pending { flex: 1 1 100%; border-bottom: 1px solid var(--ov-line); }
}


/* v2.2 squeeze: merge status line into stage row on overview; sizes to meet the 1440x900 fold budget */
.dshov-session .dshov-session-sub { display: none; }
.dshov-session .dshov-stage-row { margin-top: 1px; }
.dshov-session .dshov-meta-row { margin-top: 5px; padding-top: 5px; }
.dshov-session { padding-top: 8px; padding-bottom: 6px; }
.dshov-title-btn { min-height: 24px; align-items: center; display: inline-flex; }
.dshov-linkbtn { min-height: 24px; display: inline-flex; align-items: center; }
.dshov-open-btn { min-width: 24px; min-height: 24px; }
.dshov-kid { min-height: 24px; }
.dshov-pulse-yaxis, .dshov-pulse-plot { height: 64px; }
.dshov-pulse-svg { height: 64px; }
.dshov-pulse-card { padding-top: 8px; padding-bottom: 6px; }
.dshov-header { margin-bottom: 4px; }
.dshov-toolbar { margin-bottom: 8px; padding-bottom: 6px; }
.dshov-model-hint { font-size: 12px; color: var(--ov-text-2); white-space: nowrap; }


/* v2.2 spacing pass: trim gaps so the fold budget holds (first card top <=400) */
.dshov-toolbar { margin: 0 0 4px; padding-bottom: 4px; }
.dshov-now { margin-bottom: 6px; }
.dshov-pulse-card { margin-bottom: 8px; }
.dshov-feed-head { margin-bottom: 4px; }
.dshov-ws-head { margin-bottom: 4px; }
.dshov-session .dshov-kids { margin-top: 2px; gap: 1px; }
.dshov-session { padding-bottom: 4px; }


/* v2.2 fold budget: last 4px to put first card top <= 400 */
.dshov-ws-head { margin-bottom: 2px; min-height: 28px; }
.dshov-feed-head { margin-bottom: 2px; }
.dshov-now { margin-bottom: 5px; }


/* v2.2 now strip to <=68 and tighter top blocks */
.dshov-now { margin-bottom: 5px; }
.dshov-now-cell { padding: 5px 14px; gap: 0; }
.dshov-now-val { font-size: 18px; line-height: 22px; }
.dshov-now-cap { line-height: 16px; }
.dshov-now-hint { line-height: 16px; }
.dshov-eyebrow { margin-bottom: 0; font-size: 10.5px; line-height: 13px; }
.dshov-title { font-size: 21px; line-height: 25px; }
.dshov-header { margin-bottom: 2px; }
.dshov-toolbar { margin-bottom: 3px; padding-bottom: 3px; }
.dshov-pulse-yaxis, .dshov-pulse-plot { height: 56px; }
.dshov-pulse-svg { height: 56px; }
.dshov-pulse-card { padding-top: 6px; padding-bottom: 4px; margin-bottom: 6px; }
.dshov-kid { min-height: 22px; }
.dshov-session .dshov-kids { margin-top: 1px; }


/* v2.2 fold finish: 12px card gap -> 8px (5th card fully visible at 1440x900) and kid rows 22px */
.dshov-ws-body { gap: 8px; }
.dshov-kid { min-height: 24px; padding-top: 1px; padding-bottom: 1px; white-space: nowrap; overflow: hidden; }
.dshov-session .dshov-kids { gap: 0; }


/* v2.3 coverage boundary card (read-only host domains) */
.dshov-cov-rows { display: flex; flex-direction: column; gap: 4px; }
.dshov-cov-row { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; font-size: 12px; line-height: 18px; }
.dshov-cov-name { color: var(--ov-text-2); white-space: nowrap; }
.dshov-cov-val { color: var(--ov-text); font-variant-numeric: tabular-nums; text-align: right; }
.dshov-cov-na { color: var(--ov-text-3); font-size: 12px; }
.dshov-cov-note { margin-top: 6px; line-height: 16px; }
.dshov-now-cell.is-clickable { cursor: pointer; font: inherit; text-align: left; color: inherit; }
.dshov-now-cell.is-clickable:hover { background: var(--ov-warn-weak); }
.dshov-now-cell.is-clickable:focus-visible { outline: 2px solid var(--ov-accent); outline-offset: -2px; }
.dshov-now-cell.is-tight { flex: 0 0 auto; min-width: 150px; background: var(--ov-warn-weak); }
.dshov-now-go { margin-left: 2px; font-size: 12px; color: var(--ov-text-2); }

@media (prefers-reduced-motion: reduce) {
  .dshov-root *, .dshov-root *::before, .dshov-root *::after { animation: none !important; transition: none !important; }
}
`
