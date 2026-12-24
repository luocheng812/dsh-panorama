import { ATTACHMENTS_MAX, GOAL_TEXT_MAX, GOVERNANCE_TASK_MAX, TODO_MAX, WORKFLOW_MAX } from './constants.js'
import { arr, isReplacementEvent, num, rec, str } from './util.js'
import type { SnapshotGoal, SnapshotTodo, SnapshotWorktree } from './types.js'

export function todoList(value: unknown): SnapshotTodo[] | null {
  if (value === null || value === undefined) return null
  if (!Array.isArray(value)) return null
  return value
    .map(rec)
    .filter((it): it is Record<string, unknown> => it !== null)
    .slice(0, TODO_MAX)
    .map((it) => ({
      content: str(it.content, 200),
      status: (it.status === 'completed' ? 'completed' : it.status === 'in_progress' ? 'in_progress' : 'pending') as SnapshotTodo['status']
    }))
    .filter((it) => it.content)
}

/** Sanitize the client-visible `goal` projection (GoalProjection | null). */
export function goalView(value: unknown): SnapshotGoal | null {
  const g = rec(value)
  if (!g) return null
  const goal = rec(g.goal)
  if (!goal) return null
  const reason = rec(goal.blockedReason)
  return {
    id: str(goal.id, 120),
    revision: num(goal.revision),
    objective: str(goal.objective, GOAL_TEXT_MAX),
    phase: goal.phase === 'active' || goal.phase === 'paused' || goal.phase === 'blocked' || goal.phase === 'complete' ? goal.phase : 'active',
    blockedReason: reason ? { code: str(reason.code, 60), message: str(reason.message, 200) } : null,
    maxGoalRounds: num(goal.maxGoalRounds),
    roundsStarted: num(g.roundsStarted),
    createdAt: num(g.createdAt),
    updatedAt: num(g.updatedAt)
  }
}

/** Sanitize the client-visible `worktree` projection (WorktreeCreation[]). */
export function worktreeList(value: unknown): SnapshotWorktree[] {
  if (!Array.isArray(value)) return []
  const out = []
  for (const item of value.slice(0, 8)) {
    const it = rec(item)
    if (!it) continue
    const w = rec(it.worktree)
    if (!w) continue
    out.push({ path: str(w.path, 300), branch: str(w.branch, 120), owned: it.owned !== false })
  }
  return out
}

/**
 * Sanitize the read-only "deliverables" facts collected from the last READ_WINDOW
 * events: files announced by `deliverables/presented` and per-turn workspace
 * changes (`workspace/changes` events plus the host's workspaceChanges.summary()).
 */
export interface DeliverablesView {
  available: boolean
  files: { path: string; description: string }[]
  changes: { seq: number; turn: number; total: number; added: number; deleted: number; files: { path: string; added: number; deleted: number }[] }[]
  totalFiles: number
  totalAdded: number
  totalDeleted: number
}

export function deliverablesView(raw: unknown): DeliverablesView {
  const out: DeliverablesView = { available: true, files: [], changes: [], totalFiles: 0, totalAdded: 0, totalDeleted: 0 }
  const rawRec = rec(raw)
  if (!rawRec) return out
  const files: DeliverablesView['files'] = []
  const seen = new Set<string>()
  for (const item of arr(rawRec.files)) {
    const r = rec(item)
    const p = str(r?.path, 320)
    if (!p) continue
    const key = p.replace(/\\/g, '/').toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    files.push({ path: p, description: str(r?.description, 160) })
  }
  out.files = files.slice(0, 20)
  out.totalFiles = files.length
  const changes: DeliverablesView['changes'] = []
  for (const item of arr(rawRec.changes)) {
    const r = rec(item)
    if (!r) continue
    changes.push({
      seq: num(r.seq),
      turn: num(r.turn),
      total: num(r.total),
      added: num(r.added),
      deleted: num(r.deleted),
      files: arr(r.files)
        .slice(0, 20)
        .map(function (f) {
          const x = rec(f)
          return x ? { path: str(x.path, 320), added: num(x.added), deleted: num(x.deleted) } : null
        })
        .filter((x): x is { path: string; added: number; deleted: number } => x !== null)
    })
  }
  out.changes = changes.slice(-8).reverse()
  out.totalAdded = changes.reduce(function (n, c) {
    return n + c.added
  }, 0)
  out.totalDeleted = changes.reduce(function (n, c) {
    return n + c.deleted
  }, 0)
  return out
}

/** Per-session governance facts from the projection snapshot (wire views) + the event window. */
export function governanceFor(values: unknown, events: unknown, hasProjections: unknown) {
  const v = rec(values) || {}
  const missing = { available: false, reason: hasProjections ? 'projection-missing' : 'service-unavailable' }
  const planView = rec(v.plan)
  const plan = planView ? { available: true, active: planView.active === true, entered: planView.entered === true } : { ...missing }
  const perm = rec(v.permissions)
  const sandbox = typeof v.sandboxMode === 'string' ? v.sandboxMode : null
  const ap = rec(v.approvalState)
  const approval = ap && typeof ap.policy === 'string' ? ap.policy : null
  const permissions =
    perm && typeof perm.currentValue === 'string'
      ? { available: true, preset: str(perm.currentValue, 60), sandbox, approval }
      : sandbox || approval
        ? { available: true, preset: 'custom', sandbox, approval }
        : { ...missing }
  const teamView = rec(v.agentTeam)
  const tasks = arr(teamView?.tasks).filter((t): t is Record<string, unknown> => rec(t) !== null)
  const team = teamView
    ? {
        available: true,
        enabled: teamView.enabled === true,
        total: tasks.length,
        pending: tasks.filter((t) => t.status === 'pending').length,
        inProgress: tasks.filter((t) => t.status === 'in_progress').length,
        completed: tasks.filter((t) => t.status === 'completed').length,
        tasks: tasks.slice(0, GOVERNANCE_TASK_MAX).map((t) => ({
          id: str(t.id, 80),
          subject: str(t.subject, 140),
          status: str(t.status, 20),
          owner: str(t.ownerName || t.ownerId, 60),
          blockedBy: arr(t.blockedBy)
            .map((b) => str(b, 60))
            .filter(Boolean)
            .slice(0, 6),
          writeScopes: arr(t.writeScopes)
            .map((b) => str(b, 120))
            .filter(Boolean)
            .slice(0, 4)
        }))
      }
    : { ...missing, enabled: false, total: 0, pending: 0, inProgress: 0, completed: 0, tasks: [] }
  // Workflow and attachment facts have no projection: read the same bounded event window.
  const runs = new Map<string, { id: string; name: string; status: string; members: number; phase: string }>()
  const attachments: { name: string; mediaType: string; bytes: number }[] = []
  for (const raw of arr(events)) {
    const e = rec(raw)
    if (!e || isReplacementEvent(e)) continue
    const d = rec(e.data) || {}
    if (e.type === 'tool-workflow/run-start') {
      const id = str(d.runId, 80)
      if (id) runs.set(id, { id, name: str(d.name, 120), status: 'running', members: 0, phase: '' })
    } else if (e.type === 'tool-workflow/agent-start') {
      const run = runs.get(str(d.runId, 80))
      if (run) run.members += 1
    } else if (e.type === 'tool-workflow/agent-end') {
      const run = runs.get(str(d.runId, 80))
      if (run && d.phase) run.phase = str(d.phase, 80)
    } else if (e.type === 'tool-workflow/run-end') {
      const run = runs.get(str(d.runId, 80))
      if (run) run.status = d.stopReason === 'completed' ? 'completed' : d.stopReason === 'cancelled' ? 'cancelled' : 'error'
    } else if (e.type === 'user/message' || e.type === 'tool/result' || e.type === 'assistant/message') {
      const msg = e.type === 'tool/result' ? rec(d.message) : rec(d)
      for (const rawPart of arr(msg?.content)) {
        const part = rec(rawPart)
        const att = rec(part?.attachment)
        if (!att) continue
        attachments.push({ name: str(att.name, 120), mediaType: str(att.mediaType, 60), bytes: Math.max(0, num(att.bytes)) })
      }
    }
  }
  const wfItems = [...runs.values()].slice(-WORKFLOW_MAX).reverse()
  const workflows = { available: true, total: runs.size, active: wfItems.filter((w) => w.status === 'running').length, items: wfItems }
  const attItems = attachments.slice(-ATTACHMENTS_MAX).reverse()
  const att = { available: true, total: attachments.length, items: attItems }
  return { plan, permissions, team, workflows, attachments: att }
}
