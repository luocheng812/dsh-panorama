import { arr, num, rec, str } from './util.js'
import type { PanoramaConfig } from './config.js'
import type {
  SnapshotAutomation,
  SnapshotCredentials,
  SnapshotMcp,
  SnapshotModels,
  SnapshotPermissions,
  SnapshotPlugins,
  SnapshotSession,
  SnapshotSkills,
  SnapshotTeam,
  SnapshotTelemetry,
  SnapshotTerminals,
  SnapshotWorkflows
} from './types.js'

type Row = Record<string, unknown>

function rowList(value: unknown): Row[] {
  return arr(value)
    .map(rec)
    .filter((r): r is Row => r !== null)
}

/** DSH context surface this collector reads: only ctx.get(name). */
interface DomainsContext {
  get?: (name: string) => unknown
}

/** Automation: scheduled task catalog; missing service -> available:false. */
async function collectAutomation(ctx: DomainsContext): Promise<SnapshotAutomation> {
  let automation: SnapshotAutomation = {
    available: false,
    reason: 'service-unavailable',
    total: 0,
    active: 0,
    paused: 0,
    ended: 0,
    nextRunAt: null,
    nextRunTitle: null,
    executionActive: 0,
    items: []
  }
  try {
    const schedule = rec(ctx.get?.('schedule'))
    if (schedule && typeof schedule.catalog === 'function') {
      const all = rowList(await schedule.catalog())
      const byStatus: { active: Row[]; paused: Row[]; ended: Row[] } = { active: [], paused: [], ended: [] }
      for (const e of all) byStatus[e.status === 'active' ? 'active' : e.status === 'paused' ? 'paused' : 'ended'].push(e)
      const when = (e: Record<string, unknown>) => {
        const t = Date.parse(String(e.scheduledAt || ''))
        return Number.isFinite(t) ? t : null
      }
      const timed = byStatus.active
        .map((e) => ({ e, at: when(e) }))
        .filter((x) => x.at !== null)
        .sort((a, b) => (a.at as number) - (b.at as number))
      automation = {
        available: true,
        reason: null,
        total: all.length,
        active: byStatus.active.length,
        paused: byStatus.paused.length,
        ended: byStatus.ended.length,
        nextRunAt: timed.length ? timed[0].at : null,
        nextRunTitle: timed.length ? str(timed[0].e.title, 80) : null,
        executionActive: all.filter((e) => e.executionActive === true).length,
        items: [...byStatus.active, ...byStatus.paused].slice(0, 12).map((e) => ({
          id: str(e.id, 120),
          title: str(e.title, 80),
          status: str(e.status, 20),
          kind: str(e.kind, 20),
          scheduledAt: when(e),
          lastDeliveredAt: (() => {
            const t = Date.parse(String(rec(e.lastDelivery)?.deliveredAt || ''))
            return Number.isFinite(t) ? t : null
          })()
        }))
      }
    }
  } catch {
    automation = { ...automation, reason: 'error' }
  }
  return automation
}

/** Governance: permission presets catalog (P2), read-only. */
function collectPermissions(ctx: DomainsContext): SnapshotPermissions {
  let permissions: SnapshotPermissions = { available: false, reason: 'service-unavailable', defaultPreset: '', presets: [], defaultOptions: [] }
  try {
    const pp = rec(ctx.get?.('permissionPresets'))
    if (pp && typeof pp.catalog === 'function') {
      const cat = rec(pp.catalog()) || {}
      permissions = {
        available: true,
        reason: null,
        defaultPreset: str(cat.defaultPreset, 60),
        presets: rowList(cat.options).map((o) => ({ value: str(o.value, 60), name: str(o.name, 80), description: str(o.description, 160) })),
        defaultOptions: arr(cat.defaultOptions)
          .map((o) => str(rec(o)?.value, 60))
          .filter(Boolean)
      }
    }
  } catch {
    permissions = { ...permissions, reason: 'error' }
  }
  return permissions
}

/** Governance: aggregate the per-session team projections. */
function collectTeam(sessionsOut: SnapshotSession[]): SnapshotTeam {
  let team: SnapshotTeam = { available: false, reason: 'projection-missing', enabledSessions: 0, total: 0, pending: 0, inProgress: 0, completed: 0, items: [] }
  try {
    const have = []
    for (const g of sessionsOut) {
      const t = rec(g.governance && g.governance.team)
      if (t && t.available === true) have.push({ s: g, t })
    }
    if (have.length) {
      const items: SnapshotTeam['items'] = []
      const acc: SnapshotTeam = { available: true, reason: null, enabledSessions: 0, total: 0, pending: 0, inProgress: 0, completed: 0, items: [] }
      for (const { s, t } of have) {
        acc.enabledSessions += t.enabled === true ? 1 : 0
        acc.total += num(t.total)
        acc.pending += num(t.pending)
        acc.inProgress += num(t.inProgress)
        acc.completed += num(t.completed)
        for (const rawTask of arr(t.tasks)) {
          const task = rec(rawTask)
          if (!task) continue
          items.push({ ...(task as unknown as SnapshotTeam['items'][number]), sessionId: str(s.id, 160) })
        }
      }
      acc.items = items.slice(0, 12)
      team = acc
    }
  } catch {
    team = { ...team, reason: 'error' }
  }
  return team
}

/** Workflows have no list service: aggregate the folded per-session workflow facts. */
function collectWorkflows(sessionsOut: SnapshotSession[]): SnapshotWorkflows {
  let workflows: SnapshotWorkflows = { available: true, total: 0, active: 0, items: [] }
  try {
    const items: SnapshotWorkflows['items'] = []
    for (const g of sessionsOut) {
      const w = rec(g.governance && g.governance.workflows)
      if (!w || w.available !== true) continue
      for (const rawRun of arr(w.items)) {
        const run = rec(rawRun)
        if (!run) continue
        items.push({ ...(run as unknown as SnapshotWorkflows['items'][number]), sessionId: str(g.id, 160) })
      }
    }
    workflows = { available: true, total: items.length, active: items.filter((r) => r.status === 'running').length, items: items.slice(0, 8) }
  } catch {
    workflows = { available: false, total: 0, active: 0, items: [] }
  }
  return workflows
}

/** Terminals: the optional live PTY registry, list(owner) per live agent. */
function collectTerminals(ctx: DomainsContext, liveAgents: unknown[]): SnapshotTerminals {
  let terminals: SnapshotTerminals = { available: false, reason: 'service-unavailable', backends: [], total: 0, live: 0, items: [] }
  try {
    const tm = rec(ctx.get?.('terminals'))
    if (tm && typeof tm.list === 'function') {
      const backends =
        typeof tm.listBackends === 'function'
          ? arr(tm.listBackends())
              .map((b) => str(typeof b === 'string' ? b : rec(b)?.type, 40))
              .filter(Boolean)
          : []
      const all: Row[] = []
      for (const agent of liveAgents) {
        try {
          const a = rec(agent)
          for (const view of arr(tm.list(agent))) {
            const v = rec(view)
            if (v) all.push({ ...v, ownerSessionId: str(a?.id || rec(a?.session)?.id, 160) })
          }
        } catch {}
      }
      terminals = {
        available: true,
        reason: null,
        backends,
        total: all.length,
        live: all.filter((v) => v.status !== 'exited' && v.status !== 'closed').length,
        items: all.slice(0, 10).map((v) => ({
          sessionId: str(v.sessionId, 80),
          name: str(v.name, 80),
          type: str(v.type, 30),
          status: str(v.status, 20),
          pid: v.pid != null ? num(v.pid) : null,
          ownerSessionId: str(v.ownerSessionId, 160)
        }))
      }
    }
  } catch {
    terminals = { ...terminals, reason: 'error' }
  }
  return terminals
}

/** Telemetry: expose only the sharing mode, never endpoints or records. */
function collectTelemetry(ctx: DomainsContext): SnapshotTelemetry {
  let telemetry: SnapshotTelemetry = { available: false, reason: 'service-unavailable', sharing: null }
  try {
    const st = rec(ctx.get?.('sessionTelemetry'))
    if (st && typeof st === 'object' && typeof st.sharing === 'string') {
      telemetry = { available: true, reason: null, sharing: str(st.sharing, 30) }
    } else if (st && typeof st === 'object') {
      telemetry = { available: false, reason: 'mode-unknown', sharing: null }
    }
  } catch {
    telemetry = { ...telemetry, reason: 'error' }
  }
  return telemetry
}

/** Credentials: key names + configured status only. Values are never read. */
async function collectCredentials(ctx: DomainsContext): Promise<SnapshotCredentials> {
  let credentials: SnapshotCredentials = { available: false, reason: 'service-unavailable', total: 0, byScope: [], items: [] }
  try {
    const cr = rec(ctx.get?.('credentials'))
    if (cr && typeof cr.listRecords === 'function') {
      const rows = rowList(await cr.listRecords())
      const scopeCount = new Map()
      const items = []
      for (const row of rows.slice(0, 40)) {
        const key = str(row.key, 120)
        if (!key) continue
        const scope = key.includes('/') ? key.slice(0, key.indexOf('/')) : key
        scopeCount.set(scope, (scopeCount.get(scope) || 0) + 1)
        let configured = null
        try {
          if (typeof cr.describeRecord === 'function') {
            const d = rec(await cr.describeRecord(key))
            configured = d ? d.configured === true : null
          }
        } catch {}
        items.push({ key, kind: str(row.kind, 30), configured })
      }
      credentials = {
        available: true,
        reason: null,
        total: rows.length,
        byScope: [...scopeCount.entries()]
          .map(([scope, count]) => ({ scope, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 12),
        items: items.slice(0, 12)
      }
    }
  } catch {
    credentials = { ...credentials, reason: 'error' }
  }
  return credentials
}

/** Skills: optional read-only catalog; a failing call stays available:false. */
async function collectSkills(ctx: DomainsContext, cfg: PanoramaConfig): Promise<SnapshotSkills> {
  let skills: SnapshotSkills = { available: false, reason: 'service-unavailable', total: 0, byProvider: [], items: [] }
  try {
    const sk = rec(ctx.get?.('skills'))
    if (sk && typeof sk.list === 'function') {
      const list = rowList(await sk.list())
      const byProvider = new Map()
      for (const s of list) {
        const p1 = str(s.provider, 60) || 'unknown'
        byProvider.set(p1, (byProvider.get(p1) || 0) + 1)
      }
      skills = {
        available: true,
        reason: null,
        total: list.length,
        byProvider: [...byProvider.entries()].map(([provider, count]) => ({ provider, count })).sort((a, b) => b.count - a.count),
        items: list.slice(0, cfg.skillsMax).map((s) => ({
          name: str(s.name, 80),
          description: str(s.description, 160),
          provider: str(s.provider, 60),
          source: str(rec(s.source) ? rec(s.source)?.kind || rec(s.source)?.type : s.source, 60)
        }))
      }
    }
  } catch {
    skills = { ...skills, reason: 'error' }
  }
  return skills
}

/** Models: per-provider catalog; listModels is optional. */
async function collectModels(ctx: DomainsContext, cfg: PanoramaConfig): Promise<SnapshotModels> {
  let models: SnapshotModels = { available: false, reason: 'service-unavailable', total: 0, providers: [], items: [] }
  try {
    const llm = rec(ctx.get?.('llm'))
    if (llm && typeof llm.listProviders === 'function') {
      const providers = rowList(llm.listProviders())
      const items = []
      let listed = 0
      if (typeof llm.listModels === 'function') {
        for (const p2 of providers.slice(0, 12)) {
          try {
            const ms = rowList(await llm.listModels(str(p2.id, 80)))
            listed += ms.length
            for (const m of ms.slice(0, 12)) items.push({ provider: str(m.provider || p2.id, 60), id: str(m.id, 120), name: str(m.name || m.id, 120) })
          } catch {}
        }
      }
      models = {
        available: true,
        reason: llm && typeof llm.listModels === 'function' ? null : 'catalog-unavailable',
        total: listed,
        providers: providers.map((p2) => ({ id: str(p2.id, 60), name: str(p2.name || p2.id, 80) })),
        items: items.slice(0, cfg.modelsMax)
      }
    }
  } catch {
    models = { ...models, reason: 'error' }
  }
  return models
}

/** Plugins: inventory list with failed-entry diagnostics. */
async function collectPlugins(ctx: DomainsContext): Promise<SnapshotPlugins> {
  let plugins: SnapshotPlugins = { available: false, reason: 'service-unavailable', total: 0, enabled: 0, disabled: 0, failed: 0, diagnostics: [] }
  try {
    const inv = rec(ctx.get?.('pluginInventory'))
    if (inv && typeof inv.list === 'function') {
      const snap = rec(await inv.list()) || {}
      const entries = rowList(snap.entries)
      const failed = entries.filter((e) => e.fiberPhase === 'failed')
      plugins = {
        available: true,
        reason: null,
        total: entries.length,
        enabled: entries.filter((e) => e.enabled === true).length,
        disabled: entries.filter((e) => e.enabled === false).length,
        failed: failed.length,
        diagnostics: failed.slice(0, 10).map((e) => ({ entryId: str(e.entryId, 80), moduleName: str(e.moduleName, 120), diagnostic: str(e.diagnostic, 200) }))
      }
    }
  } catch {
    plugins = { ...plugins, reason: 'error' }
  }
  return plugins
}

/** MCP: server state counts plus the first ten server views. */
function collectMcp(ctx: DomainsContext): SnapshotMcp {
  let mcp: SnapshotMcp = {
    available: false,
    reason: 'service-unavailable',
    total: 0,
    connected: 0,
    connecting: 0,
    reconnecting: 0,
    waitingCredentials: 0,
    waitingAuthorization: 0,
    failed: 0,
    disabled: 0,
    closed: 0,
    tools: 0,
    items: []
  }
  try {
    const mm = rec(ctx.get?.('mcpManager'))
    if (mm && typeof mm.list === 'function') {
      const views = rowList(mm.list())
      const stateOf = (v: unknown) => {
        const s = rec(rec(v)?.status)
        return s && typeof s.state === 'string' ? s.state : ''
      }
      const count = (state: string) => views.filter((v) => stateOf(v) === state).length
      mcp = {
        available: true,
        reason: null,
        total: views.length,
        connected: count('connected'),
        connecting: count('connecting'),
        reconnecting: count('reconnecting'),
        waitingCredentials: count('waiting-credentials'),
        waitingAuthorization: count('waiting-authorization'),
        failed: count('failed'),
        disabled: count('disabled'),
        closed: count('closed'),
        tools: views.reduce((n, v) => n + (stateOf(v) === 'connected' ? num(rec(v.status)?.toolCount) : 0), 0),
        items: views.slice(0, 10).map((v) => ({ name: str(v.name, 80), state: str(stateOf(v), 24), toolCount: stateOf(v) === 'connected' ? num(rec(v.status)?.toolCount) : null }))
      }
    }
  } catch {
    mcp = { ...mcp, reason: 'error' }
  }
  return mcp
}

/** Collect the append-only read-only system domains for the System page. */
export async function collectDomains(ctx: DomainsContext, sessionsOut: SnapshotSession[], liveAgents: unknown[], cfg: PanoramaConfig) {
  // Each domain is read-only and isolated: a missing service or a throwing
  // call yields available:false (which is NOT the same as an empty list).
  // Read in a fixed order so the snapshot stays deterministic.
  const automation = await collectAutomation(ctx)
  const permissions = collectPermissions(ctx)
  const team = collectTeam(sessionsOut)
  const workflows = collectWorkflows(sessionsOut)
  const terminals = collectTerminals(ctx, liveAgents)
  const telemetry = collectTelemetry(ctx)
  const credentials = await collectCredentials(ctx)
  const skills = await collectSkills(ctx, cfg)
  const models = await collectModels(ctx, cfg)
  const plugins = await collectPlugins(ctx)
  const mcp = collectMcp(ctx)
  return { automation, permissions, team, workflows, terminals, telemetry, credentials, skills, models, plugins, mcp }
}
