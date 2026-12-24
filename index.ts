/**
 * 全景 (Panorama) — Host half.
 *
 * A read-mostly cross-session overview. This module registers two
 * authenticated, exact Fetch routes on the DSH Connection service:
 *  - GET /api/dsh-panorama/snapshot — live read-only overview
 *  - GET/POST /api/dsh-panorama/config — DSH live-config describe + edit
 * The snapshot never appends to a session, mutates a job, or changes
 * configuration. The config route only edits schema-declared volatile fields
 * through DSH's own `settings.mutate()` (revision-fenced, auto-rollback).
 * All effect-scoped registrations unwind on unload.
 */

import { collectOverview, type OverviewServices } from './host/overview.js'
import { Config, resolveConfig, type PanoramaConfig } from './host/config.js'
import { CONFIG_PATH, handleDshConfig } from './host/dshconfig.js'

export const name = 'dsh-panorama'
export const inject = ['connection']

const ROUTE = '/api/dsh-panorama/snapshot'

/** One route descriptor accepted by connection.fetch.register(). */
interface RouteRegistration {
  path: string
  methods: string[]
  requestBody: 'buffered' | string
  fetch: (request: Request) => Promise<Response> | Response
}

/** The slice of DSH's Connection service this plugin registers routes on. */
interface ConnectionService {
  fetch?: { register?: (route: RouteRegistration) => (() => void) | void }
}

/** The plugin context surface apply() reads: ctx.get(name) and ctx.effect(). */
export interface PanoramaApplyContext {
  get?: (name: string) => unknown
  effect?: (fn: () => (() => void) | void, label?: string) => unknown
}

export function apply(ctx: PanoramaApplyContext, rawConfig?: Partial<PanoramaConfig>) {
  const config = resolveConfig(rawConfig)
  const connection = ctx.get?.('connection') as ConnectionService | null | undefined
  if (!connection || typeof connection.fetch?.register !== 'function') return
  // Resolve the six core services once per snapshot (cheap get, no caching
  // across reads: a reloaded service is picked up next poll). Optional domains
  // (schedule, pluginInventory, mcpManager, skills, llm) stay ctx.get inside
  // collectOverview because a deployment may not mount them at all.
  const coreServices = (): OverviewServices => ({
    agents: ctx.get?.('agents') as OverviewServices['agents'],
    sessions: ctx.get?.('sessions') as OverviewServices['sessions'],
    sessionQuery: ctx.get?.('sessionQuery') as OverviewServices['sessionQuery'],
    sessionProjections: ctx.get?.('sessionProjections') as OverviewServices['sessionProjections'],
    jobs: ctx.get?.('jobs') as OverviewServices['jobs'],
    workspaceRegistry: ctx.get?.('workspaceRegistry') as OverviewServices['workspaceRegistry']
  })
  const registerRoute = (route: RouteRegistration) => connection.fetch?.register?.(route)
  ctx.effect?.(
    () =>
      registerRoute({
        path: ROUTE,
        methods: ['GET'],
        requestBody: 'buffered',
        fetch: async () => {
          try {
            const snapshot = await collectOverview(ctx, Date.now(), coreServices(), config)
            return Response.json(snapshot, { headers: { 'cache-control': 'no-store' } })
          } catch (error) {
            return Response.json({ ok: false, error: error instanceof Error ? error.message : String(error) }, { status: 500, headers: { 'cache-control': 'no-store' } })
          }
        }
      }),
    'dsh-panorama: read-only snapshot route'
  )
  ctx.effect?.(
    () =>
      registerRoute({
        path: CONFIG_PATH,
        methods: ['GET', 'POST'],
        requestBody: 'buffered',
        fetch: (request: Request) => handleDshConfig(ctx, request)
      }),
    'dsh-panorama: live DSH config route'
  )
}

export { Config, collectOverview }
export type { Snapshot } from './host/types.js'
export default { name, inject, Config, apply, collectOverview }
