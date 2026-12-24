// test/contract-parity.test.mjs — the snapshot wire contract is ONE source of truth.
//
// shared/contract.ts is the only place Snapshot* fields are declared. host/types.ts
// only re-exports it; src/types.d.ts derives its tolerant Pano* views from it via
// PanoWire/PanoView. These static guards fail if someone re-introduces a hand-
// copied field table or drifts the client view away from the contract.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')
const contract = read('shared/contract.ts')
const hostTypes = read('host/types.ts')
const clientTypes = read('src/types.d.ts')

/** top-level interface field names (ignores index signatures) */
function fieldsOf(source, name) {
  const m = source.match(new RegExp('(?:export )?interface ' + name + '(?=[\\s<{])[^{]*\\{([\\s\\S]*?)\\n\\}'))
  if (!m) return null
  return m[1]
    .split('\n')
    .map((line) => line.match(/^\s{2}([A-Za-z_$][\w$]*)(\?)?:/))
    .filter(Boolean)
    .map((x) => x[1])
}

test('host/types.ts is a pure re-export of shared/contract.ts (no field table left there)', () => {
  assert.match(hostTypes, /export \* from '\.\.\/shared\/contract\.js'/)
  assert.doesNotMatch(hostTypes, /export interface Snapshot/)
  assert.ok(hostTypes.length < 300, 'host/types.ts stays a thin re-export (' + hostTypes.length + ' chars)')
})

test('shared/contract.ts is the single declaration site for Snapshot* interfaces', () => {
  const declared = [...contract.matchAll(/^export interface (Snapshot\w*)/gm)].map((m) => m[1])
  assert.ok(declared.length >= 50, 'contract declares the snapshot interfaces (' + declared.length + ')')
  for (const name of ['Snapshot', 'SnapshotSession', 'SnapshotTurn', 'SnapshotStep', 'SnapshotTool', 'SnapshotProcess', 'SnapshotActivity', 'SnapshotStats']) {
    assert.ok(declared.includes(name), 'shared/contract.ts declares ' + name)
  }
  // No other source file re-declares a Snapshot* interface.
  const hostDir = path.join(root, 'host')
  for (const f of fs.readdirSync(hostDir).filter((x) => x.endsWith('.ts'))) {
    const src = fs.readFileSync(path.join(hostDir, f), 'utf8')
    const dup = [...src.matchAll(/^export interface (Snapshot\w*)/gm)].map((m) => m[1])
    assert.deepEqual(dup, [], f + ' must not redeclare contract interfaces: ' + dup.join(', '))
  }
  assert.doesNotMatch(clientTypes, /^interface Snapshot\w+ \{/m, 'client types do not copy the wire field table')
})

test('client Pano* wire views are derived from the contract, not hand-copied', () => {
  // derive machinery exists and is actually used
  assert.match(clientTypes, /type PanoContract = import\('\.\.\/shared\/contract'\)/)
  assert.match(clientTypes, /type PanoWire<T> = /)
  assert.match(clientTypes, /type PanoView<T, O> = /)
  // every main wire view is a type alias over the contract (a re-typed interface would be a hand copy)
  for (const alias of [
    'PanoSession',
    'PanoTurn',
    'PanoStep',
    'PanoTool',
    'PanoProcess',
    'PanoActivity',
    'PanoStats',
    'PanoSnapshot',
    'PanoPending',
    'PanoGoal',
    'PanoBoundaries',
    'PanoGovernance',
    'PanoSubagents',
    'PanoAutomation',
    'PanoPermissions',
    'PanoTeam',
    'PanoWorkflows',
    'PanoTerminals',
    'PanoTelemetry',
    'PanoCredentials',
    'PanoSkills',
    'PanoModels',
    'PanoPlugins',
    'PanoMcp'
  ]) {
    assert.match(clientTypes, new RegExp('^type ' + alias + ' = Pano(?:Wire|View)<', 'm'), alias + ' derives from the contract')
    assert.doesNotMatch(clientTypes, new RegExp('^interface ' + alias + ' \\{', 'm'), alias + ' must not be a hand-written interface')
  }
  // Both halves point at the same contract module path.
  assert.ok(contract.includes('export interface SnapshotSession {'))
  assert.ok(clientTypes.includes("import('../shared/contract')"))
})

test('contract field lists match the Host view (sample of top-level Snapshot keys)', () => {
  // Snapshot fields are the union every domain hangs off; this catches a rename
  // in shared/contract.ts that forgets to touch the client derivation target.
  const snap = fieldsOf(contract, 'Snapshot')
  for (const k of [
    'sessions',
    'workspaces',
    'jobs',
    'stats',
    'activity',
    'automation',
    'permissions',
    'team',
    'workflows',
    'terminals',
    'telemetry',
    'credentials',
    'skills',
    'models',
    'plugins',
    'mcp'
  ]) {
    assert.ok(snap.includes(k), 'Snapshot.' + k + ' in shared contract')
  }
  // The client's PanoSnapshot is not a field list; it's PanoWire<Snapshot>.
  assert.match(clientTypes, /type PanoSnapshot = PanoWire<PanoContract\.Snapshot>/)
})

test('no any leaks into the contract or client types', () => {
  assert.equal((contract.match(/\bany\b/g) || []).length, 0, 'shared/contract.ts has no any')
  assert.equal((clientTypes.match(/\bany\b/g) || []).length, 0, 'src/types.d.ts has no any')
  assert.equal((hostTypes.match(/\bany\b/g) || []).length, 0, 'host/types.ts has no any')
})

test('client-only types stay explicitly client-owned (not forced into the wire contract)', () => {
  // UI / React-like / config shapes are client-only and should not live in shared.
  for (const name of ['PanoReactLike', 'PanoClientContext', 'PanoConfigField', 'PanoDerived', 'PanoKpi']) {
    assert.match(clientTypes, new RegExp('^interface ' + name + ' \\{', 'm'), name + ' is a client type')
    assert.ok(!contract.includes('interface ' + name), name + ' is not in the wire contract')
  }
  // legacy fields the client tolerates are documented next to the derivation.
  assert.match(clientTypes, /Legitimate client-only additions/)
  for (const legacy of ['userText', 'modelName', 'hasData']) assert.ok(clientTypes.includes(legacy), legacy + ' documented')
})
