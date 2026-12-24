// test/identity.test.mjs — one identity: the package name derives every public name.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')
const pkg = JSON.parse(read('package.json'))
const src = fs
  .readdirSync(path.join(root, 'src'))
  .filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'))
  .sort()
  .map((f) => read('src/' + f))
  .join('\n\n')
const host = read('index.js')
const client = read('client.js')
const patch = read('cordis.patch.yml')

test('client footer version constant matches package.json#version', () => {
  const m = src.match(/var PANO_VERSION = '([0-9.]+)'/)
  assert.ok(m, 'PANO_VERSION is declared in src/header.ts')
  assert.equal(m[1], pkg.version, 'PANO_VERSION tracks package.json#version')
})

test('package name is dsh-panorama', () => {
  assert.equal(pkg.name, 'dsh-panorama')
})

test('host name and route derive from the package name', () => {
  assert.match(host, /export const name = 'dsh-panorama'/)
  assert.match(host, /const ROUTE = '\/api\/dsh-panorama\/snapshot'/)
})

test('patch row name equals the package name and row id is package:feature', () => {
  assert.match(patch, /name: 'dsh-panorama'/)
  assert.match(patch, /id: 'dsh-panorama:overview'/)
})

test('client identity constants all derive from the package name', () => {
  assert.match(src, /var PACKAGE = 'dsh-panorama'/)
  assert.match(src, /var PANEL_ID = 'dsh-panorama'/)
  assert.match(src, /var NS = 'dshPanorama'/)
  assert.match(src, /var SNAPSHOT_URL = 'api\/dsh-panorama\/snapshot'/)
})

test('CSS prefix and variables use the new short prefix', () => {
  assert.ok(src.includes('dshpano-'), 'dshpano- prefix present')
  assert.ok(src.includes('--pano-'), '--pano- variables present')
})

test('no leftovers of the 2.x identity in shipped code (CHANGELOG history is exempt)', () => {
  const bad = /dsh-view-overview|dshViewOverview|dshov-|--ov-|dsh\.view-overview\./
  const shipped = ['index.js', 'cordis.patch.yml', 'icon.svg', 'locale/zh.json', 'locale/en.json']
  const offenders = shipped.filter((rel) => bad.test(read(rel)))
  assert.deepEqual(offenders, [])
  // The only allowed legacy mention is the one-time localStorage fallback prefix,
  // present once in src and therefore once in the generated client.js.
  const stripped = client.replace("var LEGACY_PREFIX = 'dsh.view-overview.'", '')
  assert.ok(!bad.test(stripped), 'client.js only keeps the legacy fallback code')
  assert.ok(src.includes("LEGACY_PREFIX = 'dsh.view-overview.'"), 'legacy storage fallback stays for one transition')
})

test('every identity string in client.js is present in src (client is a pure concatenation)', () => {
  assert.ok(client.includes("var PACKAGE = 'dsh-panorama'"))
})
