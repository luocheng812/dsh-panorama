// Structural types for the read-only snapshot contract (schemaVersion 3).
// These describe the Host's own output; external DSH event/projection payloads
// stay loosely typed at the collection boundary.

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
}

export interface SnapshotProgressItem {
  kind: string
  text: string
  detail?: string
  at: number
}

export interface SnapshotPending {
  approvals: any[]
  questions: any[]
  queued: any[]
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
  buckets: any[]
  totalSteps: number
  totalTools: number
  totalErrors: number
  totalTokens: number
}

export interface SnapshotProcess {
  turns: any[]
  stepCount: number
  truncated: boolean
  windowStartSeq: number
  windowEndSeq: number
  maxTurns: number
  maxSteps: number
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
  openTurn: any
  openStep: any
  progress: SnapshotProgressItem[]
  pending: SnapshotPending
  lastUser: any
  lastAssistant: any
  tokens: SnapshotUsage
  pressureTokens: number | null
  contextWindow: number | null
  activeSince: number | null
  lastEventAt: number
  elapsedTotal: number
  process: SnapshotProcess
  processSummary: SnapshotProcessSummary
  activity: SnapshotActivity
  model: any
  tokensToday: SnapshotUsage
  today: any
  todos: any
  goal: any
  boundaries: any
  deliverables: any
  governance: any
  jobs: any[]
  subagents: any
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

export interface SnapshotStats {
  generatedAt: number
  tokenTotals: SnapshotUsage
  tokensToday: SnapshotUsage
  today: any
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
  timeline: any[]
  stats: SnapshotStats
  activity: SnapshotActivity
  automation: any
  permissions: any
  team: any
  workflows: any
  terminals: any
  telemetry: any
  credentials: any
  skills: any
  models: any
  plugins: any
  mcp: any
}
