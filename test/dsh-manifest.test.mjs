// test/dsh-manifest.test.mjs — DSH bundle/client manifest compliance.
//
// dsh-doc (installed 0.3.0-rc.4) defines the required shape: a bundle patch,
// a Host entry exporting ONE form (top-level `apply` + optional `inject`/`Config`,
// no default-export object mixed in), a `dsh.client` declaration whose `inject`
// only names real owner rows, and a client bundle that registers one
// ModuleLoader factory (id = package name) requiring only the baseline react.
// verify-package.mjs repeats these checks as a release gate; these tests make
// them part of `pnpm test` and explain the intent.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')
const pkg = JSON.parse(read('package.json'))

// The six client packages whose slots/services this client actually uses.
// ui-renderer provides ctx.slots/uiRenderer; ui-session-panel owns the session
// panel section; ui-settings owns settings.section (+ .icon).
const OWNERS = [
  '@deepseek-ai/dsh-client-locale',
  '@deepseek-ai/dsh-client-ui-layout',
  '@deepseek-ai/dsh-client-ui-renderer',
  '@deepseek-ai/dsh-client-ui-sidebar',
  '@deepseek-ai/dsh-client-ui-session-panel',
  '@deepseek-ai/dsh-client-ui-settings-general'
]

test('bundle manifest: dsh.bundle.patch + dsh.client.web are declared, engines.dsh uses the running prerelease as lower bound', () => {
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(pkg.dsh.client.platform, 'web')
  assert.equal(pkg.engines.dsh, '^0.3.0-rc.4')
  assert.equal(pkg.type, 'module')
  // patch must insert exactly the package by name
  const patch = read('cordis.patch.yml')
  assert.match(patch, /insert:/)
  assert.ok(patch.includes(pkg.name), 'patch inserts the package')
})

test('dsh.client.inject names exactly the slot/service owner packages this client uses', () => {
  const inject = pkg.dsh.client.inject
  assert.ok(Array.isArray(inject))
  assert.equal(new Set(inject).size, inject.length, 'no duplicates')
  assert.deepEqual([...inject].sort(), [...OWNERS].sort())
  for (const dep of inject) assert.match(dep, /^@deepseek-ai\/dsh-client-/)
  // the unused connection service is not listed: the client uses same-origin fetch
  assert.ok(!inject.includes('@deepseek-ai/dsh-client-connection'))
  // no non-baseline module request -> external stays absent
  assert.equal(pkg.dsh.client.external, undefined)
})

test('Host entry exports one documented form: top-level apply + named fields, no default export', () => {
  const entry = read('index.js')
  assert.match(entry, /^export function apply\(/m)
  assert.match(entry, /^export const name = 'dsh-panorama'/m)
  assert.match(entry, /^export const inject = \['connection'\]/m)
  assert.match(entry, /^export \{ Config, collectOverview \}/m)
  assert.doesNotMatch(entry, /^export default\b/m, 'cordis unwrapExports prefers .default; mixing both forms breaks the named export identity')
  // Only the schemastery peer is imported from Harness packages.
  const harnessImports = [...entry.matchAll(/from ['"](@deepseek-ai\/[^'"]+)['"]/g)].map((m) => m[1])
  assert.deepEqual(
    harnessImports.filter((x) => x !== '@deepseek-ai/schemastery'),
    []
  )
})

test('client bundle: one ModuleLoader factory whose id is the package name; only baseline react is required', () => {
  const bundle = read('client.js')
  assert.equal((bundle.match(/window\.__ModuleLoader__\.load\(\{/g) || []).length, 1)
  assert.ok(bundle.includes("var PACKAGE = '" + pkg.name + "'"))
  assert.match(bundle, /window\.__ModuleLoader__\.load\(\{\s*id: PACKAGE,/)
  const requires = [...bundle.matchAll(/require\(['"]([^'"]+)['"]\)/g)].map((m) => m[1])
  assert.deepEqual([...new Set(requires)], ['react'], 'no Harness Client package is required as a module')
  assert.doesNotMatch(bundle, /document\.body\.append|document\.body\.appendChild/, 'no second app appended to document.body')
  assert.ok(bundle.includes('ctx.slots.inject('), 'registers through slot inject, not DOM replacement')
  assert.ok(bundle.includes('ctx.locale.register('), 'visible text goes through the locale service')
})

test('display resources stay consistent with the manifest: locale meta both languages, icon export, files whitelist', () => {
  for (const loc of ['zh', 'en']) {
    const j = JSON.parse(read('locale/' + loc + '.json'))
    assert.ok(j.meta && j.meta.title && j.meta.description)
    assert.equal(j.meta.detail, undefined, 'meta.detail omitted -> README fallback (single-image-only rule)')
  }
  assert.equal(pkg.exports['./icon'], './icon.svg')
  assert.equal(pkg.exports['./client'], './client.js')
  assert.equal(pkg.exports['.'], './index.js')
  for (const f of ['index.js', 'client.js', 'cordis.patch.yml', 'locale/*.json', 'docs', 'icon.svg', 'shared', 'host', 'src', 'test', 'scripts']) {
    assert.ok(pkg.files.includes(f), 'files includes ' + f)
  }
  assert.ok(pkg.files.includes('shared'), 'shared contract ships in the tarball')
})
