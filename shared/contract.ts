// Canonical snapshot wire contract shared by the Host and the client types.
//
// Host collectors import these interfaces from ../shared/contract.js (re-exported
// by host/types.ts for backwards compatibility); the browser half derives its
// tolerant view types from the same declarations in src/types.d.ts. There is
// one field list: change it here, and both sides follow.
import type { ActivityBucket } from '../host/activity.js'
import type { DeliverablesView } from '../host/views.js'

export interface SnapshotUsage {
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  total: number
}

export interface SnapshotStage {
  code: string
  detail?: string
  waiting?: string
  tool?: string
}

export interface SnapshotProgressItem {
  kind: string
  text: string
  detail?: string
  at: number
}

export interface SnapshotPendingApproval {
  id: string
  toolName: string
  reason: string
  at: number
}

export interface SnapshotQuestion {
  question: string
  header: string
  options: string[]
}

export interface SnapshotPendingQuestion {
  callId: string
  state: string
  blocking: boolean
  questions: SnapshotQuestion[]
  title: string
}

export interface SnapshotPending {
  approvals: SnapshotPendingApproval[]
  questions: SnapshotPendingQuestion[]
  queued: string[]
}

export interface SnapshotProcessSummary {
  turns: number
  steps: number
  toolCalls: number
  toolErrors: number
  nestedToolCalls: number
  nestedToolErrors: number
  modelMs: number
  toolMs: number
  waitingMs: number
  otherMs: number
  totalMs: number
  currentTurnMs: number | null
}

export interface SnapshotActivity {
  windowMs: number
  bucketMs: number
  startAt: number
  endAt: number
  buckets: ActivityBucket[]
  totalSteps: number
  totalTools: number
  totalErrors: number
  totalTokens: number
}

export interface SnapshotToolChild {
  callId: string | null
  name: string
  summary: string
  startedAt: number | null
  endedAt: number | null
  durationMs: number | null
  isError: boolean
}

export interface SnapshotTool {
  callId: string | null
  name: string
  summary: string
  startedAt: number | null
  endedAt: number | null
  durationMs: number | null
  isError: boolean
  state: 'error' | 'done' | 'running' | 'open'
  children: SnapshotToolChild[]
  partial: boolean
}

export interface SnapshotStep {
  step: number
  startedAt: number | null
  endedAt: number | null
  durationMs: number | null
  state: 'done' | 'open' | 'running'
  usage: SnapshotUsage
  tools: SnapshotTool[]
  modelMs: number
  toolMs: number
  waitingMs: number
  otherMs: number
  ttftMs: number | null
  streamStartAt: number | null
  streamEndAt: number | null
  assistantPreview: string
  finishReason: string | null
  partial: boolean
}

export interface SnapshotTurnReason {
  kind: string
  detail?: string
  message?: string
}

export interface SnapshotTurn {
  turn: number
  startedAt: number | null
  endedAt: number | null
  durationMs: number | null
  state: 'done' | 'running' | 'open'
  reason: SnapshotTurnReason | null
  userPreview: string
  userAt: number | null
  usage: SnapshotUsage
  modelMs: number
  toolMs: number
  waitingMs: number
  otherMs: number
  totalMs: number
  stepsCount: number
  toolCalls: number
  toolErrors: number
  nestedToolCalls: number
  nestedToolErrors: number
  partial: boolean
  steps: SnapshotStep[]
}

export interface SnapshotProcess {
  turns: SnapshotTurn[]
  stepCount: number
  truncated: boolean
  windowStartSeq: number
  windowEndSeq: number
  maxTurns: number
  maxSteps: number
}

export interface SnapshotToday {
  turns: number
  steps: number
  toolCalls: number
  toolErrors: number
  usage: SnapshotUsage
}

export interface SnapshotTodo {
  content: string
  status: 'completed' | 'in_progress' | 'pending'
}

export interface SnapshotGoal {
  id: string
  revision: number
  objective: string
  phase: 'active' | 'paused' | 'blocked' | 'complete'
  blockedReason: { code: string; message: string } | null
  maxGoalRounds: number
  roundsStarted: number
  createdAt: number
  updatedAt: number
}

export interface SnapshotWorktree {
  path: string
  branch: string
  owned: boolean
}

export interface SnapshotBoundaries {
  compactions: number
  failedSteps: number
  eventsRead: number
  windowFromSeq: number
  truncated: boolean
  worktrees: SnapshotWorktree[]
}

export interface SnapshotSessionModel {
  provider: string | null
  model: string
  id: string
  reasoningEffort: string | null
  contextWindow: number | null
}

export interface SnapshotSubagentChild {
  id: string
  title: string
  status: string
  stage: SnapshotStage | null
  steps: number
  lastEventAt: number
}

export interface SnapshotSubagents {
  total: number
  active: number
  children: SnapshotSubagentChild[]
}

export interface SnapshotGovernancePlan {
  available: boolean
  active?: boolean
  entered?: boolean
  reason?: string
}

export interface SnapshotGovernancePermissions {
  available: boolean
  preset?: string
  sandbox?: string | null
  approval?: string | null
  reason?: string
}

export interface SnapshotGovernanceTask {
  id: string
  subject: string
  status: string
  owner: string
  blockedBy: string[]
  writeScopes: string[]
}

export interface SnapshotGovernanceTeam {
  available: boolean
  enabled?: boolean
  total: number
  pending: number
  inProgress: number
  completed: number
  tasks: SnapshotGovernanceTask[]
  reason?: string
}

export interface SnapshotWorkflowItem {
  id: string
  name: string
  status: string
  members: number
  phase: string
}

export interface SnapshotWorkflowView {
  available: boolean
  total: number
  active: number
  items: SnapshotWorkflowItem[]
}

export interface SnapshotAttachmentItem {
  name: string
  mediaType: string
  bytes: number
}

export interface SnapshotAttachmentView {
  available: boolean
  total: number
  items: SnapshotAttachmentItem[]
}

export interface SnapshotGovernance {
  plan: SnapshotGovernancePlan
  permissions: SnapshotGovernancePermissions
  team: SnapshotGovernanceTeam
  workflows: SnapshotWorkflowView
  attachments: SnapshotAttachmentView
}

export interface SnapshotTimelineItem {
  sessionId: string
  at: number
  seq: number
  turn: number | null
  kind: string
  title: string
  text?: string
  step?: number | null
  durationMs?: number | null
  ttftMs?: number | null
  usage?: SnapshotUsage
  isError?: boolean
  state?: string
}

export interface SnapshotSession {
  id: string
  title: string
  workspaceId: string
  cwd: string
  origin: string
  parentSessionId: string | null
  createdAt: number
  live: boolean
  archived: boolean
  status: string
  stage: SnapshotStage
  openTurn: number | null
  openStep: number | null
  progress: SnapshotProgressItem[]
  pending: SnapshotPending
  lastUser: { text: string; at: number } | null
  lastAssistant: { text: string; at: number } | null
  tokens: SnapshotUsage
  pressureTokens: number | null
  contextWindow: number | null
  activeSince: number | null
  lastEventAt: number
  elapsedTotal: number
  process: SnapshotProcess
  processSummary: SnapshotProcessSummary
  activity: SnapshotActivity
  model: SnapshotSessionModel | null
  tokensToday: SnapshotUsage
  today: SnapshotToday
  todos: SnapshotTodo[] | null
  goal: SnapshotGoal | null
  boundaries: SnapshotBoundaries
  deliverables: DeliverablesView
  governance: SnapshotGovernance
  jobs: SnapshotJob[]
  subagents: SnapshotSubagents
}

export interface SnapshotWorkspace {
  id: string
  title: string
  path: string
}

export interface SnapshotJob {
  id: string
  kind: string
  label: string
  status: string
  progress: string
  detail: string
  owner: string | null
  startedAt: number
  finishedAt: number | null
}

export interface SnapshotAutomationItem {
  id: string
  title: string
  status: string
  kind: string
  scheduledAt: number | null
  lastDeliveredAt: number | null
}

export interface SnapshotAutomation {
  available: boolean
  reason: string | null
  total: number
  active: number
  paused: number
  ended: number
  nextRunAt: number | null
  nextRunTitle: string | null
  executionActive: number
  items: SnapshotAutomationItem[]
}

export interface SnapshotPermissionPreset {
  value: string
  name: string
  description: string
}

export interface SnapshotPermissions {
  available: boolean
  reason: string | null
  defaultPreset: string
  presets: SnapshotPermissionPreset[]
  defaultOptions: string[]
}

export interface SnapshotTeamTask extends SnapshotGovernanceTask {
  sessionId: string
}

export interface SnapshotTeam {
  available: boolean
  reason: string | null
  enabledSessions: number
  total: number
  pending: number
  inProgress: number
  completed: number
  items: SnapshotTeamTask[]
}

export interface SnapshotWorkflowRun extends SnapshotWorkflowItem {
  sessionId: string
}

export interface SnapshotWorkflows {
  available: boolean
  total: number
  active: number
  items: SnapshotWorkflowRun[]
}

export interface SnapshotTerminalItem {
  sessionId: string
  name: string
  type: string
  status: string
  pid: number | null
  ownerSessionId: string
}

export interface SnapshotTerminals {
  available: boolean
  reason: string | null
  backends: string[]
  total: number
  live: number
  items: SnapshotTerminalItem[]
}

export interface SnapshotTelemetry {
  available: boolean
  reason: string | null
  sharing: string | null
}

export interface SnapshotCredentialItem {
  key: string
  kind: string
  configured: boolean | null
}

export interface SnapshotCredentialScope {
  scope: string
  count: number
}

export interface SnapshotCredentials {
  available: boolean
  reason: string | null
  total: number
  byScope: SnapshotCredentialScope[]
  items: SnapshotCredentialItem[]
}

export interface SnapshotSkillProvider {
  provider: string
  count: number
}

export interface SnapshotSkillItem {
  name: string
  description: string
  provider: string
  source: string
}

export interface SnapshotSkills {
  available: boolean
  reason: string | null
  total: number
  byProvider: SnapshotSkillProvider[]
  items: SnapshotSkillItem[]
}

export interface SnapshotModelProvider {
  id: string
  name: string
}

export interface SnapshotModelOption {
  provider: string
  id: string
  name: string
}

export interface SnapshotModels {
  available: boolean
  reason: string | null
  total: number
  providers: SnapshotModelProvider[]
  items: SnapshotModelOption[]
}

export interface SnapshotPluginDiagnostic {
  entryId: string
  moduleName: string
  diagnostic: string
}

export interface SnapshotPlugins {
  available: boolean
  reason: string | null
  total: number
  enabled: number
  disabled: number
  failed: number
  diagnostics: SnapshotPluginDiagnostic[]
}

export interface SnapshotMcpItem {
  name: string
  state: string
  toolCount: number | null
}

export interface SnapshotMcp {
  available: boolean
  reason: string | null
  total: number
  connected: number
  connecting: number
  reconnecting: number
  waitingCredentials: number
  waitingAuthorization: number
  failed: number
  disabled: number
  closed: number
  tools: number
  items: SnapshotMcpItem[]
}

export interface SnapshotStats {
  generatedAt: number
  tokenTotals: SnapshotUsage
  tokensToday: SnapshotUsage
  today: SnapshotToday
  steps30m: number
  toolCalls30m: number
  toolErrors30m: number
  tokens30: number
  tokens30m: SnapshotUsage
  activity: SnapshotActivity
  turns: number
  steps: number
  toolCalls: number
  toolErrors: number
  nestedToolCalls: number
  nestedToolErrors: number
  modelMs: number
  toolMs: number
  waitingMs: number
  otherMs: number
  totalMs: number
  eventCount: number
  activeElapsedMs: number
  oldestActiveSince: number | null
  sessions: number
  liveSessions: number
  activeSessions: number
  runningSessions: number
  waitingSessions: number
  backgroundSessions: number
  idleSessions: number
  subagents: number
  activeSubagents: number
  runningJobs: number
  pendingApprovals: number
  pendingQuestions: number
  pendingTotal: number
  activityStartAt: number
  activityEndAt: number
}

export interface Snapshot {
  schemaVersion: number
  generatedAt: number
  sessions: SnapshotSession[]
  workspaces: SnapshotWorkspace[]
  jobs: SnapshotJob[]
  timeline: SnapshotTimelineItem[]
  stats: SnapshotStats
  activity: SnapshotActivity
  automation: SnapshotAutomation
  permissions: SnapshotPermissions
  team: SnapshotTeam
  workflows: SnapshotWorkflows
  terminals: SnapshotTerminals
  telemetry: SnapshotTelemetry
  credentials: SnapshotCredentials
  skills: SnapshotSkills
  models: SnapshotModels
  plugins: SnapshotPlugins
  mcp: SnapshotMcp
}
