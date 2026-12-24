// Client-side structural types for the browser half.
//
// The browser receives JSON from the Host snapshot route and also tolerates
// older snapshot shapes (legacy fields such as `userText` / `preview` /
// `running`). All fields are optional and every record carries an index
// signature so defensive readers can probe unknown shapes without casts.

type PanoRec = Record<string, unknown>

interface PanoUsage {
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  total: number
  known: boolean
}

interface PanoUsageInput {
  input?: unknown
  output?: unknown
  cacheRead?: unknown
  cacheWrite?: unknown
  total?: unknown
  inputTokens?: unknown
  outputTokens?: unknown
  cacheReadTokens?: unknown
  cacheWriteTokens?: unknown
  totalTokens?: unknown
  [key: string]: unknown
}

interface PanoBucketUsage {
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  total: number
}

interface PanoBucketCall {
  name: string
  count: number
  ms?: number
}

interface PanoBucket {
  t: number
  steps: number
  tools: number
  errors: number
  tokens: number
  calls: PanoBucketCall[]
  usage: PanoBucketUsage | null
  toolErrors?: number
  modelMs?: number
  toolMs?: number
  waitingMs?: number
  model?: number
  tool?: number
  [key: string]: unknown
}

interface PanoActivity {
  buckets: PanoBucket[]
  bucketMs: number
  hasData: boolean
  derived?: boolean
  totalSteps: number
  totalTools: number
  totalErrors: number
  totalTokens: number
  windowMs?: number
  startAt?: number
  endAt?: number
  [key: string]: unknown
}

interface PanoPendingApproval {
  id?: string
  toolName?: string
  reason?: string
  at?: number
  [key: string]: unknown
}

interface PanoPendingQuestion {
  callId?: string
  state?: string
  blocking?: boolean
  title?: string
  reason?: string
  questions?: unknown[]
  [key: string]: unknown
}

interface PanoPending {
  approvals?: PanoPendingApproval[]
  questions?: PanoPendingQuestion[]
  queued?: string[]
}

interface PanoPendingInfo {
  approvals: PanoPendingApproval[]
  blockingQ: PanoPendingQuestion[]
  continuedQ: PanoPendingQuestion[]
  queued: string[]
  count: number
  hasAny: boolean
}

interface PanoStage {
  code?: string
  label?: string
  glyph?: string
  detail?: string
  waiting?: string
  tool?: string
  [key: string]: unknown
}

interface PanoTodo {
  content?: string
  status?: string
  [key: string]: unknown
}

interface PanoBlockedReason {
  code?: string
  message?: string
  [key: string]: unknown
}

interface PanoGoal {
  phase?: string
  objective?: string
  roundsStarted?: number
  maxGoalRounds?: number
  blockedReason?: PanoBlockedReason | null
  [key: string]: unknown
}

interface PanoWorktree {
  path?: string
  branch?: string
  owned?: boolean
  [key: string]: unknown
}

interface PanoBoundaries {
  compactions?: number
  failedSteps?: number
  eventsRead?: number
  windowFromSeq?: number
  truncated?: boolean
  worktrees?: PanoWorktree[]
  [key: string]: unknown
}

interface PanoGovernancePlan {
  available?: boolean
  active?: boolean
  entered?: boolean
  reason?: string
  [key: string]: unknown
}

interface PanoGovernancePermissions {
  available?: boolean
  preset?: string
  sandbox?: string | null
  approval?: string | null
  reason?: string
  [key: string]: unknown
}

interface PanoGovernanceTask {
  id?: string
  subject?: string
  status?: string
  owner?: string
  blockedBy?: unknown[]
  writeScopes?: unknown[]
  [key: string]: unknown
}

interface PanoGovernanceTeam {
  available?: boolean
  enabled?: boolean
  total?: number
  pending?: number
  inProgress?: number
  completed?: number
  tasks?: PanoGovernanceTask[]
  reason?: string
  [key: string]: unknown
}

interface PanoGovernanceFlow {
  available?: boolean
  total?: number
  active?: number
  items?: unknown[]
  [key: string]: unknown
}

interface PanoGovernance {
  plan?: PanoGovernancePlan | null
  permissions?: PanoGovernancePermissions | null
  team?: PanoGovernanceTeam | null
  workflows?: PanoGovernanceFlow | null
  attachments?: PanoGovernanceFlow | null
  [key: string]: unknown
}

interface PanoSubagents {
  total?: number
  active?: number
  children?: unknown[]
  [key: string]: unknown
}

interface PanoProcessSummary {
  turns: number
  steps: number
  toolCalls: number
  toolErrors: number
  tools?: unknown
  errors?: unknown
  durationMs?: unknown
  modelMs: number
  toolMs: number
  waitingMs: number
  otherMs: number
  totalMs: number
  currentTurnMs: number
  known: boolean
  hasErrors: boolean
}

interface PanoTool {
  callId?: string | null
  name?: string
  summary?: string
  startedAt?: number | null
  endedAt?: number | null
  durationMs?: number | null
  isError?: boolean
  state?: string
  children?: PanoTool[]
  running?: boolean
  isRunning?: boolean
  [key: string]: unknown
}

interface PanoStep {
  step?: number
  startedAt?: number | null
  endedAt?: number | null
  durationMs?: number | null
  state?: string
  usage?: PanoUsageInput
  tools?: PanoTool[]
  modelMs?: number | null
  toolMs?: number | null
  waitingMs?: number | null
  ttftMs?: number | null
  streamStartAt?: number | null
  streamEndAt?: number | null
  running?: boolean
  isRunning?: boolean
  error?: unknown
  assistantPreview?: string
  [key: string]: unknown
}

interface PanoTurn {
  turn?: number
  startedAt?: number | null
  endedAt?: number | null
  durationMs?: number | null
  state?: string
  usage?: PanoUsageInput
  steps?: PanoStep[]
  userPreview?: string
  userText?: string
  preview?: string
  running?: boolean
  modelMs?: number | null
  toolMs?: number | null
  waitingMs?: number | null
  toolCalls?: number
  toolErrors?: number
  reason?: PanoRec | null
  [key: string]: unknown
}

interface PanoModel {
  id?: string
  provider?: string | null
  model?: string
  name?: string
  modelId?: string
  display?: string
  reasoningEffort?: string
  [key: string]: unknown
}

interface PanoProcess {
  turns?: PanoTurn[]
  stepCount?: number
  truncated?: boolean
  windowStartSeq?: number
  windowEndSeq?: number
  model?: PanoModel | string | null
  [key: string]: unknown
}

interface PanoModelInfo {
  id: string
  display: string
  reasoningEffort: string
}

interface PanoContextInfo {
  pressure: number
  window: number
  pct: number
}

interface PanoToday {
  sessions?: number | null
  turns?: number | null
  steps?: number | null
  toolCalls?: number | null
  toolErrors?: number | null
  usage?: { input?: unknown; output?: unknown; cacheRead?: unknown; cacheWrite?: unknown; total?: unknown } | null
  [key: string]: unknown
}

interface PanoJob {
  id?: string
  kind?: string
  label?: string
  status?: string
  progress?: string
  detail?: string
  owner?: string | null
  startedAt?: number
  finishedAt?: number | null
  [key: string]: unknown
}

interface PanoWorkspace {
  id?: string
  title?: string
  path?: string
  [key: string]: unknown
}

interface PanoSession {
  id?: string
  title?: string | null
  workspaceId?: string
  cwd?: string
  origin?: string
  parentSessionId?: string | null
  createdAt?: number
  live?: boolean
  archived?: boolean
  status?: string
  stage?: PanoStage | null
  openTurn?: number | null
  openStep?: number | null
  progress?: unknown[]
  pending?: PanoPending | null
  lastUser?: { text?: string; at?: number } | null
  lastAssistant?: { text?: string; at?: number } | null
  tokens?: PanoUsageInput | null
  pressureTokens?: number | null
  contextWindow?: number | null
  activeSince?: number | null
  lastEventAt?: number
  elapsedTotal?: number
  process?: PanoProcess | PanoTurn[] | null
  processSummary?: PanoProcessSummary | null
  activity?: PanoActivity | null
  model?: PanoModel | string | null
  modelName?: string
  tokensToday?: PanoUsageInput | null
  today?: PanoToday | null
  todos?: PanoTodo[] | null
  goal?: PanoGoal | null
  boundaries?: PanoBoundaries | null
  deliverables?: unknown
  governance?: PanoGovernance | null
  jobs?: PanoJob[] | null
  subagents?: PanoSubagents | null
  [key: string]: unknown
}

// ── System domains ─────────────────────────────────────────────────────────

interface PanoNamedCount {
  name?: string
  provider?: string
  count?: number
  [key: string]: unknown
}

interface PanoAutomationItem {
  id?: string
  title?: string
  status?: string
  scheduledAt?: number | null
  [key: string]: unknown
}

interface PanoAutomation {
  available?: boolean
  reason?: string | null
  total?: number
  active?: number
  paused?: number
  ended?: number
  nextRunAt?: number | null
  items?: PanoAutomationItem[]
  [key: string]: unknown
}

interface PanoPluginDiagnostic {
  entryId?: string
  moduleName?: string
  diagnostic?: string
  [key: string]: unknown
}

interface PanoPlugins {
  available?: boolean
  reason?: string | null
  total?: number
  enabled?: number
  failed?: number
  diagnostics?: PanoPluginDiagnostic[]
  [key: string]: unknown
}

interface PanoMcpItem {
  name?: string
  state?: string
  toolCount?: number | null
  [key: string]: unknown
}

interface PanoMcp {
  available?: boolean
  reason?: string | null
  total?: number
  connected?: number
  tools?: number
  items?: PanoMcpItem[]
  [key: string]: unknown
}

interface PanoSkillItem {
  name?: string
  description?: string
  provider?: string
  source?: string
  [key: string]: unknown
}

interface PanoSkills {
  available?: boolean
  reason?: string | null
  total?: number
  byProvider?: PanoNamedCount[]
  items?: PanoSkillItem[]
  [key: string]: unknown
}

interface PanoModelItem {
  id?: string
  name?: string
  provider?: string
  [key: string]: unknown
}

interface PanoModels {
  available?: boolean
  reason?: string | null
  total?: number
  providers?: unknown[]
  items?: PanoModelItem[]
  [key: string]: unknown
}

interface PanoPermissionPreset {
  value?: string
  name?: string
  description?: string
  [key: string]: unknown
}

interface PanoPermissions {
  available?: boolean
  reason?: string | null
  defaultPreset?: string
  presets?: PanoPermissionPreset[]
  defaultOptions?: string[]
  [key: string]: unknown
}

interface PanoTeamItem {
  id?: string
  subject?: string
  status?: string
  owner?: string
  blockedBy?: unknown[]
  [key: string]: unknown
}

interface PanoTeam {
  available?: boolean
  reason?: string | null
  enabledSessions?: number
  total?: number
  pending?: number
  inProgress?: number
  completed?: number
  items?: PanoTeamItem[]
  [key: string]: unknown
}

interface PanoWorkflowItem {
  id?: string
  name?: string
  status?: string
  members?: number
  phase?: string
  [key: string]: unknown
}

interface PanoWorkflows {
  available?: boolean
  reason?: string | null
  total?: number
  active?: number
  items?: PanoWorkflowItem[]
  [key: string]: unknown
}

interface PanoTerminalItem {
  sessionId?: string
  name?: string
  type?: string
  status?: string
  pid?: number | null
  [key: string]: unknown
}

interface PanoTerminals {
  available?: boolean
  reason?: string | null
  backends?: string[]
  total?: number
  live?: number
  items?: PanoTerminalItem[]
  [key: string]: unknown
}

interface PanoTelemetry {
  available?: boolean
  reason?: string | null
  sharing?: string | null
  [key: string]: unknown
}

interface PanoCredentialItem {
  key?: string
  kind?: string
  configured?: boolean | null
  [key: string]: unknown
}

interface PanoCredentials {
  available?: boolean
  reason?: string | null
  total?: number
  byScope?: unknown[]
  items?: PanoCredentialItem[]
  [key: string]: unknown
}

interface PanoStats {
  activity?: PanoActivity | null
  today?: PanoToday | null
  tokensToday?: PanoUsageInput | null
  tokenTotals?: PanoUsageInput | null
  tokens30m?: PanoUsageInput | null
  pendingApprovals?: number
  pendingQuestions?: number
  modelMs?: number
  toolMs?: number
  waitingMs?: number
  otherMs?: number
  totalMs?: number
  activeSessions?: number
  [key: string]: unknown
}

interface PanoSnapshot {
  schemaVersion?: number
  generatedAt?: number
  sessions?: PanoSession[]
  workspaces?: PanoWorkspace[]
  jobs?: PanoJob[]
  timeline?: unknown[]
  stats?: PanoStats | null
  activity?: PanoActivity | null
  automation?: PanoAutomation
  permissions?: PanoPermissions
  team?: PanoTeam
  workflows?: PanoWorkflows
  terminals?: PanoTerminals
  telemetry?: PanoTelemetry
  credentials?: PanoCredentials
  skills?: PanoSkills
  models?: PanoModels
  plugins?: PanoPlugins
  mcp?: PanoMcp
  [key: string]: unknown
}

// ── Derived view (04c-data.ts) ────────────────────────────────────────────

interface PanoCounts {
  running: number
  waiting: number
  background: number
  activeSessions: number
  subagents: number
  activeSubagents: number
  activeJobs: number
  stoppingJobs: number
  pendingApprovals: number
  pendingQuestions: number
  pending: number
}

interface PanoKpi {
  steps: number
  toolCalls: number
  toolErrors: number
  tokens: number
  usage30: PanoUsage
  todayUsage: { input: number; output: number; cacheRead: number; cacheWrite: number } | null
  hasBuckets: boolean
}

interface PanoMix {
  modelMs: number
  toolMs: number
  waitingMs: number
  otherMs: number
  totalMs: number
  sum: number
}

interface PanoGoalRollup {
  sessionId?: string
  title?: string
  objective?: string
  phase?: string
  roundsStarted?: number
  maxGoalRounds?: number
  blockedReason?: PanoBlockedReason | null
  [key: string]: unknown
}

interface PanoGoalSummary {
  total: number
  active: number
  paused: number
  blocked: number
  complete: number
  [key: string]: unknown
}

interface PanoDerived {
  sessions: PanoSession[]
  workspaces: PanoWorkspace[]
  jobs: PanoJob[]
  stats: PanoStats
  goals: PanoGoalRollup[]
  goalSummary: PanoGoalSummary
  top: PanoSession[]
  subs: PanoSession[]
  counts: PanoCounts
  activity: PanoActivity
  kpi: PanoKpi
  tokens: PanoBucketUsage
  tokenScope: string
  mix: PanoMix
  today: PanoToday | null
}

// ── Shared UI helpers ─────────────────────────────────────────────────────

type PanoT = (key: string, params?: Record<string, unknown>) => string
type PanoNode = unknown
type PanoChild = unknown
interface PanoPropsBag {
  [key: string]: unknown
}
type PanoH = (type: unknown, props?: PanoPropsBag | null, ...children: PanoChild[]) => PanoNode

interface PanoStateSetter<T> {
  (value: T | ((prev: T) => T)): void
}

interface PanoReactLike {
  Fragment: unknown
  createElement: PanoH
  useState<T>(initial: () => T): [T, PanoStateSetter<T>]
  useState<T>(initial: T): [T, PanoStateSetter<T>]
  useRef<T>(initial: T | null): { current: T | null }
  useRef<T>(initial: T): { current: T }
  useCallback<A extends unknown[], R>(fn: (...args: A) => R, deps: readonly unknown[]): (...args: A) => R
  useEffect(effect: () => void | (() => void), deps?: readonly unknown[]): void
  useMemo<T>(factory: () => T, deps: readonly unknown[]): T
  useId(): string
}

interface PanoSlotNode {
  name: string
  kind: string
  scope: string
  occupants: unknown[]
}

interface PanoSlotsInfo {
  available: boolean
  nodes: PanoSlotNode[]
  reason: string | null
}

interface PanoRuntime {
  ctx: PanoClientContext | null
  defaultRefreshMs: number
  saveRefreshMs: (value: number) => void
  openPanoramaSession: (sessionId: string) => void
  openSession: (sessionId: string) => void
}

interface PanoSlotService {
  inject: (name: string, cb: () => (() => void) | void) => () => void
  register: (meta: Record<string, unknown>, component: unknown) => () => void
  snapshot: () => unknown
}

interface PanoLayoutService {
  selectPanel: (id: string | null) => void
}

interface PanoLocaleService {
  register: (ns: string, dicts: { zh: Record<string, string>; en: Record<string, string> }) => unknown
  bind: (ns: string) => PanoT
}

interface PanoClientContext {
  slots: PanoSlotService
  layout: PanoLayoutService & { selectPanel: (id: string | null) => void }
  locale: PanoLocaleService
  effect: (fn: () => unknown, label?: string) => unknown
  get: (name: string) => unknown
  [key: string]: unknown
}

// ── DSH live config card (11-config.ts) ───────────────────────────────────

interface PanoConfigOption {
  value?: unknown
  [key: string]: unknown
}

interface PanoConfigField {
  key?: string
  path?: Array<string | number>
  title?: string
  description?: string
  label?: string
  type?: string
  value?: unknown
  default?: unknown
  options?: PanoConfigOption[]
  min?: number
  max?: number
  step?: number
  required?: boolean
  overridden?: boolean
  secret?: boolean
  secretSet?: boolean
  [key: string]: unknown
}

interface PanoConfigForm {
  ns: string
  name?: string
  revision: number
  fields?: PanoConfigField[]
  hiddenFields?: string[]
  [key: string]: unknown
}

interface PanoConfigEntry {
  id: string
  name?: string
  phase?: string
  configurable?: boolean
  config?: unknown
  hiddenFields?: string[]
  [key: string]: unknown
}

interface PanoConfigData {
  available?: boolean
  reason?: string | null
  writable?: boolean
  profile?: string | null
  documentPath?: string | null
  total?: number
  editableCount?: number
  forms?: PanoConfigForm[]
  entries?: PanoConfigEntry[]
  [key: string]: unknown
}

interface PanoConfigError extends Error {
  code?: string
  status?: number
  expected?: unknown
  actual?: unknown
}

interface PanoConfigMessage {
  status: string
  text: string
}

interface PanoConfigCardState {
  loading: boolean
  data: PanoConfigData | null
  error: string
  drafts: Record<string, Record<string, string>>
  messages: Record<string, PanoConfigMessage>
  saving: Record<string, boolean>
  dirty: Record<string, boolean>
}

interface PanoConfigFormState {
  drafts: Record<string, string>
  dirty: boolean
  saving: boolean
  message: string
  status: string
}

interface PanoConfigPostPayload {
  ns: string
  expectedRevision: number
  ops: PanoConfigOp[]
}

interface PanoConfigOp {
  op: 'set' | 'unset'
  path: string[]
  value?: unknown
}

interface PanoKeyboardEvent {
  key: string
  target?: { tagName?: string; isContentEditable?: boolean } | null
  preventDefault?: () => void
}

interface OverviewBodyProps {
  derived: PanoDerived
  data: PanoSnapshot | null
  t: PanoT
  now: number
  filter: string
  setFilter: (value: string) => void
  sessionById: Map<string, PanoSession>
  modelCount?: number
  onOpen: (id: string) => void
  onProcess: (id: string, turnNo?: number | string | null, stepNo?: number | string | null) => void
}

interface SettingsTabProps {
  t: PanoT
  theme: string
  refreshMs: number
  defaultTab: string
  density: string
  onTheme: (value: string) => void
  onRefreshPick: (value: string | number) => void
  onDefaultTab: (value: string) => void
  onDensity: (value: string) => void
}

interface ProcessViewProps {
  data: PanoSnapshot | null
  derived: PanoDerived | null
  t: PanoT
  now: number
  selectedId: string | null
  sessionById: Map<string, PanoSession>
  focus?: PanoFocus | null
  onSelect: (id?: string) => void
  onOpen: (id?: string) => void
  onBack: () => void
}

interface PanoNeedsRow {
  key: string
  sessionId?: string
  title: string
  kind: string
  text: string
  waited: number
  at: number
}

interface PanoSlimState {
  loading: boolean
  data: PanoSnapshot | null
  error: unknown
}

interface PanoPageState {
  data: PanoSnapshot | null
  error: unknown
  loading: boolean
  refreshing: boolean
  updatedAt: number
}

interface PanoFocus {
  turn: number | string | null
  step?: number | string | null
}

interface PanoModule {
  name: string
  inject: string[]
  apply: (ctx: PanoClientContext) => void
}

interface PanoViewRequest {
  view: string
  sessionId?: string
}
interface PanoHash {
  tab: string
  sessionId?: string
}

interface PanoClientError extends Error {
  code?: string
  status?: number
}

interface PanoGlyphProps {
  name?: string
  size?: number
  strokeWidth?: number
  className?: string
}
