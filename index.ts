/**
 * 全景 (Panorama) — Host half.
 *
 * Read-only cross-session overview. This module registers one authenticated,
 * exact Fetch route on the DSH Connection service. It reads live DSH state on
 * demand; it never appends to a session, mutates a job, or changes profile or
 * plugin configuration. All effect-scoped registrations unwind on unload.
 */

import { collectOverview } from './host/overview.js'
import { Config, resolveConfig } from './host/config.js'

export const name = 'dsh-panorama'
export const inject = ['connection']

const ROUTE = '/api/dsh-panorama/snapshot'

export function apply(ctx: any, rawConfig?: any) {
  const config = resolveConfig(rawConfig)
  const connection = ctx.get('connection')
  if (!connection || typeof connection.fetch?.register !== 'function') return
  // Resolve the six core services once per snapshot (cheap get, no caching
  // across reads: a reloaded service is picked up next poll). Optional domains
  // (schedule, pluginInventory, mcpManager, skills, llm) stay ctx.get inside
  // collectOverview because a deployment may not mount them at all.
  const coreServices = () => ({
    agents: ctx.get('agents'),
    sessions: ctx.get('sessions'),
    sessionQuery: ctx.get('sessionQuery'),
    sessionProjections: ctx.get('sessionProjections'),
    jobs: ctx.get('jobs'),
    workspaceRegistry: ctx.get('workspaceRegistry')
  })
  ctx.effect(
    () =>
      connection.fetch.register({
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
}

export { Config, collectOverview }
export type { Snapshot } from './host/types.js'
export default { name, inject, Config, apply, collectOverview }
