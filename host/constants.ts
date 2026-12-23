export const MAX_TEXT = 220
export const READ_WINDOW = 1600
export const PROCESS_MAX_TURNS = 4
export const PROCESS_MAX_STEPS = 40
export const STEP_MAX_TOOLS = 24
export const TOOL_MAX_CHILDREN = 16
export const PREVIEW_MAX = 160
export const ACTIVITY_WINDOW_MS = 30 * 60 * 1000
export const ACTIVITY_BUCKET_MS = 60 * 1000
export const ACTIVITY_BUCKETS = Math.round(ACTIVITY_WINDOW_MS / ACTIVITY_BUCKET_MS)

/** Snapshot schema. v2 (3.2.0) adds per-session todos/goal/subagents/boundaries
 * and the top-level skills/models/slots domains. v3 (3.4.0) adds per-session
 * governance (plan, permission, team, workflow, attachments) and the top-level
 * permissions/team/workflows/terminals/telemetry/credentials domains.
 * Additive: older readers keep working. */
export const SNAPSHOT_SCHEMA_VERSION = 3
export const TODO_MAX = 40
export const GOAL_TEXT_MAX = 240
export const SUBAGENT_TREE_MAX = 20
export const SKILLS_MAX = 60
export const MODELS_MAX = 60
export const GOVERNANCE_TASK_MAX = 6
export const WORKFLOW_MAX = 4
export const ATTACHMENTS_MAX = 8
