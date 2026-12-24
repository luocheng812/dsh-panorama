// Client-side structural types for the browser half.
//
// The wire contract has ONE source of truth: ../shared/contract.ts (the same
// Snapshot* interfaces the Host implements). The tolerant Pano* views below are
// DERIVED from it — every field is optional (older snapshots), records keep an
// index signature, and client-only legacy fields are listed explicitly in
// ...Extras. Client-only types (derived view, config card, React-like runtime)
// stay defined in this file.
//
// Add a snapshot field to shared/contract.ts only; do not re-list wire fields
// here. Run test/contract-parity.test.mjs after editing either file.

type PanoRec = Record<string, unknown>
type PanoContract = import('../shared/contract')
type PanoActivityContract = import('../host/activity')

// Legitimate client-only additions/overrides (all documented below):
//   legacy reader fields: PanoTurn.userText/preview/running, PanoStep.running/
//     isRunning/error, PanoTool.running/isRunning, PanoSession.modelName,
//     PanoSession.process (also accepts the old Turn[] array), PanoProcess.model;
//   derived-only flags: PanoActivity.hasData/derived, PanoUsage.known,
//     PanoProcessSummary.tools/errors/durationMs/known/hasErrors,
//     PanoStage.label/glyph, PanoPendingQuestion.reason;
//   widened client shapes: PanoToday (local-day roll-up, counts may be null),
//     PanoBucketUsage / PanoBucketCall (client aggregation), PanoBucket.calls;
//   client-only: PanoPendingInfo, PanoBlockedReason, PanoNamedCount.
// Everything else comes from shared/contract.ts verbatim via PanoWire/PanoView.

/** Deeply-optional, nullable view of a Host contract type (tolerant reader). */
type PanoLoose<T> = T extends (infer U)[] ? PanoLoose<U>[] : T extends object ? { [K in keyof T]?: PanoLoose<T[K]> | null } : T

/** A tolerant contract view whose listed client keys replace the contract's. */
type PanoView<T, O> = { [K in Exclude<keyof T, keyof O>]?: T[K] } & O & { [key: string]: unknown }
type PanoWire<T> = PanoLoose<T> & { [key: string]: unknown }

// ── Client-only shapes (not part of the Host wire contract) ───────────────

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

interface PanoPendingInfo {
  approvals: PanoPendingApproval[]
  blockingQ: PanoPendingQuestion[]
  continuedQ: PanoPendingQuestion[]
  queued: string[]
  count: number
  hasAny: boolean
}

interface PanoBlockedReason {
  code?: string
  message?: string
  [key: string]: unknown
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

interface PanoNamedCount {
  name?: string
  provider?: string
  count?: number
  [key: string]: unknown
}

// ── Wire views derived from shared/contract.ts ────────────────────────────

type PanoUsage = PanoWire<PanoContract.SnapshotUsage> & { known?: boolean }
type PanoActivity = PanoWire<PanoContract.SnapshotActivity> & { hasData?: boolean; derived?: boolean }
type PanoBucket = PanoView<PanoActivityContract.ActivityBucket, { calls: PanoBucketCall[]; usage?: PanoBucketUsage | null }>
type PanoStage = PanoWire<PanoContract.SnapshotStage> & { label?: string; glyph?: string }
type PanoPendingApproval = PanoWire<PanoContract.SnapshotPendingApproval>
type PanoPendingQuestion = PanoWire<PanoContract.SnapshotPendingQuestion> & { reason?: string }
type PanoPending = PanoWire<PanoContract.SnapshotPending>
type PanoTodo = PanoWire<PanoContract.SnapshotTodo>
type PanoGoal = PanoWire<PanoContract.SnapshotGoal>
type PanoWorktree = PanoWire<PanoContract.SnapshotWorktree>
type PanoBoundaries = PanoWire<PanoContract.SnapshotBoundaries>
type PanoGovernancePlan = PanoWire<PanoContract.SnapshotGovernancePlan>
type PanoGovernancePermissions = PanoWire<PanoContract.SnapshotGovernancePermissions>
type PanoGovernanceTask = PanoWire<PanoContract.SnapshotGovernanceTask>
type PanoGovernanceTeam = PanoWire<PanoContract.SnapshotGovernanceTeam>
type PanoGovernanceFlow = PanoWire<PanoContract.SnapshotWorkflowView>
type PanoGovernance = PanoWire<PanoContract.SnapshotGovernance>
type PanoSubagents = PanoWire<PanoContract.SnapshotSubagents>
type PanoProcessSummary = PanoWire<PanoContract.SnapshotProcessSummary> & {
  tools?: unknown
  errors?: unknown
  durationMs?: unknown
  known?: boolean
  hasErrors?: boolean
}
type PanoTool = PanoView<PanoContract.SnapshotTool, { running?: boolean; isRunning?: boolean; children?: PanoTool[] }>
type PanoStep = PanoView<PanoContract.SnapshotStep, { running?: boolean; isRunning?: boolean; error?: unknown }>
type PanoTurn = PanoView<PanoContract.SnapshotTurn, { userText?: string; preview?: string; running?: boolean; reason?: PanoRec | null }>
type PanoModel = PanoWire<PanoContract.SnapshotSessionModel> & { name?: string; modelId?: string; display?: string }
type PanoProcess = PanoView<PanoContract.SnapshotProcess, { model?: PanoModel | string | null }>
type PanoJob = PanoWire<PanoContract.SnapshotJob>
type PanoWorkspace = PanoWire<PanoContract.SnapshotWorkspace>

type PanoSession = PanoView<
  PanoContract.SnapshotSession,
  {
    stage?: PanoStage | null
    pending?: PanoPending | null
    lastUser?: { text?: string | null; at?: number | null } | null
    lastAssistant?: { text?: string | null; at?: number | null } | null
    tokens?: PanoUsageInput | null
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
  }
>

type PanoAutomationItem = PanoWire<PanoContract.SnapshotAutomationItem>
type PanoAutomation = PanoWire<PanoContract.SnapshotAutomation>
type PanoPluginDiagnostic = PanoWire<PanoContract.SnapshotPluginDiagnostic>
type PanoPlugins = PanoWire<PanoContract.SnapshotPlugins>
type PanoMcpItem = PanoWire<PanoContract.SnapshotMcpItem>
type PanoMcp = PanoWire<PanoContract.SnapshotMcp>
type PanoSkillItem = PanoWire<PanoContract.SnapshotSkillItem>
type PanoSkills = PanoWire<PanoContract.SnapshotSkills>
type PanoModelItem = PanoWire<PanoContract.SnapshotModelOption>
type PanoModels = PanoWire<PanoContract.SnapshotModels>
type PanoPermissionPreset = PanoWire<PanoContract.SnapshotPermissionPreset>
type PanoPermissions = PanoWire<PanoContract.SnapshotPermissions>
type PanoTeamItem = PanoWire<PanoContract.SnapshotTeamTask>
type PanoTeam = PanoWire<PanoContract.SnapshotTeam>
type PanoWorkflowItem = PanoWire<PanoContract.SnapshotWorkflowItem>
type PanoWorkflows = PanoWire<PanoContract.SnapshotWorkflows>
type PanoTerminalItem = PanoWire<PanoContract.SnapshotTerminalItem>
type PanoTerminals = PanoWire<PanoContract.SnapshotTerminals>
type PanoTelemetry = PanoWire<PanoContract.SnapshotTelemetry>
type PanoCredentialItem = PanoWire<PanoContract.SnapshotCredentialItem>
type PanoCredentials = PanoWire<PanoContract.SnapshotCredentials>
type PanoStats = PanoWire<PanoContract.SnapshotStats>
type PanoSnapshot = PanoWire<PanoContract.Snapshot>

// ── Derived view (data-view.ts) ───────────────────────────────────────────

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

// ── DSH live config card (config.ts) ──────────────────────────────────────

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
