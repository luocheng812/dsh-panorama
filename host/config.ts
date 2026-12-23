// Runtime configuration for the Panorama Host. Constants are the defaults;
// the DSH Loader validates and fills this schema from the plugin row's config.
import Schema from '@deepseek-ai/schemastery'

export interface PanoramaConfig {
  /** Events read from the tail of each session's log (process/timeline window). */
  readWindow: number
  /** Turns kept in a session's process view. */
  maxTurns: number
  /** Steps kept in a session's process view. */
  maxSteps: number
  /** Tool calls kept per step. */
  maxToolsPerStep: number
  /** Nested PTC child calls kept per tool. */
  maxToolChildren: number
  /** Max characters in a message preview. */
  previewMax: number
  /** Skill rows kept in the system snapshot (0-200). */
  skillsMax: number
  /** Model rows kept in the system snapshot (0-200). */
  modelsMax: number
  /** Direct subagent children listed per session (0-50). */
  subagentTreeMax: number
}

export const DEFAULT_CONFIG: PanoramaConfig = {
  readWindow: 1600,
  maxTurns: 4,
  maxSteps: 40,
  maxToolsPerStep: 24,
  maxToolChildren: 16,
  previewMax: 160,
  skillsMax: 60,
  modelsMax: 60,
  subagentTreeMax: 20
}

export const Config = Schema.object({
  readWindow: Schema.number().min(50).max(10000).step(1).default(DEFAULT_CONFIG.readWindow).description('Events read from the tail of each session log.'),
  maxTurns: Schema.number().min(1).max(20).step(1).default(DEFAULT_CONFIG.maxTurns).description('Turns kept per session process view.'),
  maxSteps: Schema.number().min(1).max(200).step(1).default(DEFAULT_CONFIG.maxSteps).description('Steps kept per session process view.'),
  maxToolsPerStep: Schema.number().min(1).max(100).step(1).default(DEFAULT_CONFIG.maxToolsPerStep).description('Tool calls kept per step.'),
  maxToolChildren: Schema.number().min(0).max(64).step(1).default(DEFAULT_CONFIG.maxToolChildren).description('Nested PTC calls kept per tool.'),
  previewMax: Schema.number().min(20).max(2000).step(1).default(DEFAULT_CONFIG.previewMax).description('Max characters in a message preview.'),
  skillsMax: Schema.number().min(0).max(200).step(1).default(DEFAULT_CONFIG.skillsMax).description('Skill rows kept in the snapshot.'),
  modelsMax: Schema.number().min(0).max(200).step(1).default(DEFAULT_CONFIG.modelsMax).description('Model rows kept in the snapshot.'),
  subagentTreeMax: Schema.number().min(0).max(50).step(1).default(DEFAULT_CONFIG.subagentTreeMax).description('Direct subagent children listed per session.')
})

/** Normalize a caller-supplied config without requiring the Loader. */
export function resolveConfig(config?: Partial<PanoramaConfig> | null): PanoramaConfig {
  const c = config && typeof config === 'object' ? config : {}
  const clamped = (v: unknown, fallback: number, min: number, max: number, step = 1) => {
    if (typeof v !== 'number' || !Number.isFinite(v)) return fallback
    const n = Math.round((v - min) / step) * step + min
    return Math.min(max, Math.max(min, n))
  }
  return {
    readWindow: clamped(c.readWindow, DEFAULT_CONFIG.readWindow, 50, 10000),
    maxTurns: clamped(c.maxTurns, DEFAULT_CONFIG.maxTurns, 1, 20),
    maxSteps: clamped(c.maxSteps, DEFAULT_CONFIG.maxSteps, 1, 200),
    maxToolsPerStep: clamped(c.maxToolsPerStep, DEFAULT_CONFIG.maxToolsPerStep, 1, 100),
    maxToolChildren: clamped(c.maxToolChildren, DEFAULT_CONFIG.maxToolChildren, 0, 64),
    previewMax: clamped(c.previewMax, DEFAULT_CONFIG.previewMax, 20, 2000),
    skillsMax: clamped(c.skillsMax, DEFAULT_CONFIG.skillsMax, 0, 200),
    modelsMax: clamped(c.modelsMax, DEFAULT_CONFIG.modelsMax, 0, 200),
    subagentTreeMax: clamped(c.subagentTreeMax, DEFAULT_CONFIG.subagentTreeMax, 0, 50)
  }
}
