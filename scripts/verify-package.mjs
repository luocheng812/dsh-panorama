// Release manifest / resource verification (no network, no mutation).
// Usage: node scripts/verify-package.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const errors = []
const ok = (cond, msg) => {
  if (cond) console.log('ok  ', msg)
  else errors.push(msg)
}
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const exists = (rel) => fs.existsSync(path.join(root, rel))

ok(pkg.name === 'dsh-panorama', 'package name is dsh-panorama: ' + pkg.name)
ok(pkg.repository && String(pkg.repository.url).includes('github.com/luocheng812/dsh-panorama'), 'repository points at the public GitHub repo')
ok(pkg.homepage && String(pkg.homepage).includes('github.com/luocheng812/dsh-panorama'), 'homepage points at the repo readme')
ok(pkg.bugs && String(pkg.bugs.url).includes('/issues'), 'bugs points at the issue tracker')
ok(typeof pkg.version === 'string' && /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(pkg.version), 'version is valid SemVer: ' + pkg.version)
ok(pkg.private === true, 'prototype: package is private (not published to npm yet)')
ok(pkg.license === 'MIT', 'license is MIT')
ok(Boolean(pkg.description) && pkg.description.includes('全景'), 'description describes the v2 product')
ok(Boolean(pkg.author), 'author is set')
ok(Array.isArray(pkg.keywords) && pkg.keywords.includes('dsh-plugin'), 'keywords include dsh-plugin')
ok(pkg.type === 'module', 'type is module')
ok(pkg.peerDependencies && pkg.peerDependencies['@deepseek-ai/schemastery'], 'peerDependency @deepseek-ai/schemastery declared for Host Config')
ok(pkg.devDependencies && Boolean(pkg.devDependencies['@deepseek-ai/schemastery']), 'devDependency @deepseek-ai/schemastery present for typecheck/tests')
ok(pkg.engines && pkg.engines.dsh === '^0.3.0-rc.4', 'engines.dsh is ^0.3.0-rc.4 (running DSH lower bound, prerelease kept)')
ok(pkg.dsh && pkg.dsh.bundle && pkg.dsh.bundle.patch === './cordis.patch.yml', 'dsh.bundle.patch declared')
ok(Boolean(pkg.dsh && pkg.dsh.client && pkg.dsh.client.platform === 'web'), 'dsh.client.platform=web declared')
// DSH client manifest: `inject` only orders activation and may not name missing rows.
// Every slot this client registers into must have its owner listed, plus the package
// that provides ctx.slots (renderer) and the locale service.
const requiredClientInject = [
  '@deepseek-ai/dsh-client-locale',
  '@deepseek-ai/dsh-client-ui-layout',
  '@deepseek-ai/dsh-client-ui-renderer',
  '@deepseek-ai/dsh-client-ui-sidebar',
  '@deepseek-ai/dsh-client-ui-session-panel',
  '@deepseek-ai/dsh-client-ui-settings-general'
]
const clientInject = (pkg.dsh && pkg.dsh.client && pkg.dsh.client.inject) || []
ok(Array.isArray(clientInject) && clientInject.length === new Set(clientInject).size, 'dsh.client.inject has no duplicates')
for (const dep of requiredClientInject) ok(clientInject.includes(dep), 'dsh.client.inject lists slot/service owner ' + dep)
ok(clientInject.length === requiredClientInject.length, 'dsh.client.inject lists exactly the owners this client uses: ' + clientInject.length)
ok(clientInject.filter((x) => typeof x !== 'string' || !x.startsWith('@deepseek-ai/dsh-client-')).length === 0, 'dsh.client.inject stays within Harness client packages')

// DSH Host plugin export form: one form only — `export function apply(ctx, config)`
// with optional `inject` / `Config`; mixing a default object export is not the
// documented shape (cordis unwraps `.default`, so a stray default silently wins).
const hostEntry = fs.readFileSync(path.join(root, 'index.js'), 'utf8')
ok(/^export function apply\(/m.test(hostEntry), 'index.js exports a top-level apply(ctx, config) function')
ok(/^export const (name|inject|Config)\b/m.test(hostEntry), 'index.js exports the named Host fields (name/inject/Config)')
ok(!/^export default\b/m.test(hostEntry), 'index.js does not mix in a default-export plugin object')
ok(!/from ['"]@deepseek-ai\/(?!schemastery)/.test(hostEntry), 'Host entry imports no Harness package besides the schemastery peer')

// Client bundle: one ModuleLoader factory whose id equals the package name, and no
// imported Harness Client package (only the baseline `react` module is requested).
const clientBundle = fs.readFileSync(path.join(root, 'client.js'), 'utf8')
ok((clientBundle.match(/window\.__ModuleLoader__\.load\(\{/g) || []).length === 1, 'client.js registers exactly one ModuleLoader factory')
ok(
  clientBundle.includes("var PACKAGE = '" + pkg.name + "'") && /window\.__ModuleLoader__\.load\(\{\s*id: PACKAGE,/.test(clientBundle),
  'ModuleLoader module id (PACKAGE) equals the package name'
)
const clientRequires = [...clientBundle.matchAll(/require\(['"]([^'"]+)['"]\)/g)].map((m) => m[1])
ok(
  clientRequires.every((id) => id === 'react'),
  'client.js only requires the baseline react module: ' + [...new Set(clientRequires)].join(', ')
)
ok(!/document\.body\s*\.append|document\.body\.appendChild/.test(clientBundle), 'client.js does not append a second app to document.body')

const requiredFiles = [
  'index.js',
  'client.js',
  'cordis.patch.yml',
  'icon.svg',
  'README.md',
  'README.zh.md',
  'CHANGELOG.md',
  'LICENSE',
  'docs/preview.svg',
  'shared/contract.js',
  'docs/DETAIL.md',
  'docs/INSTALL.md',
  'locale/zh.json',
  'locale/en.json'
]
for (const f of requiredFiles) ok(exists(f), 'file exists: ' + f)
ok(Array.isArray(pkg.files), 'files is an array')
const files = pkg.files || []
for (const f of [
  'index.js',
  'client.js',
  'cordis.patch.yml',
  'locale/*.json',
  'docs',
  'test',
  'scripts',
  'src',
  'host',
  'shared',
  'icon.svg',
  'README.md',
  'README.zh.md',
  'CHANGELOG.md',
  'LICENSE'
]) {
  ok(files.includes(f), 'files includes ' + f)
}
ok(fs.existsSync(path.join(root, 'test')) && fs.readdirSync(path.join(root, 'test')).some((f) => f.endsWith('.mjs')), 'test/ contains tests (shipped in the tarball)')
const manifestParts = JSON.parse(fs.readFileSync(path.join(root, 'src', 'manifest.json'), 'utf8')).parts
const clientParts = fs.existsSync(path.join(root, 'src')) ? fs.readdirSync(path.join(root, 'src')).filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts')) : []
ok(
  Array.isArray(manifestParts) && manifestParts.length === 25 && clientParts.length === manifestParts.length && manifestParts.every((f) => clientParts.includes(f)),
  'src/manifest.json lists the 25 TS client parts in build order (client.js is reproducible)'
)
ok(exists('index.ts'), 'file exists: index.ts (host TypeScript entry)')
ok(exists('tsconfig.json') && exists('tsconfig.tests.json'), 'tsconfig files exist (strict host+client + tests)')
ok(exists('src/globals.d.ts'), 'file exists: src/globals.d.ts (browser global declarations)')
ok(
  exists('host') && fs.readdirSync(path.join(root, 'host')).filter((f) => f.endsWith('.ts')).length === 12,
  'host/ contains 12 TS host modules (config/activity/domains/types/constants/util/views/process/process-finalize/session/overview/dshconfig)'
)

for (const [exp, target] of [
  ['.', './index.js'],
  ['./client', './client.js'],
  ['./icon', './icon.svg'],
  ['./package.json', './package.json']
]) {
  ok(pkg.exports && pkg.exports[exp] === target && exists(target.replace('./', '')), 'export ' + exp + ' -> ' + target + ' exists')
}
for (const locale of ['zh', 'en']) {
  const file = 'locale/' + locale + '.json'
  try {
    const data = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'))
    ok(Boolean(data.meta && data.meta.title && data.meta.description), file + ' has meta.title + meta.description')
    ok(
      !data.meta || data.meta.detail === undefined || (typeof data.meta.detail === 'string' && exists(data.meta.detail)),
      file + ' meta.detail (when present) resolves; omitted -> README fallback'
    )
  } catch (e) {
    errors.push(file + ' is not valid JSON: ' + e.message)
  }
}

const svg = fs.readFileSync(path.join(root, 'icon.svg'), 'utf8')
ok(svg.startsWith('<svg') && svg.includes('viewBox="0 0 36 36"'), 'icon.svg is a 36x36 viewBox SVG')
ok(!/<script|<foreignObject|<style|<image|<text|onload=|onclick=/i.test(svg), 'icon.svg is self-contained (no script/style/image/text handlers)')
ok(fs.statSync(path.join(root, 'icon.svg')).size <= 256 * 1024, 'icon.svg <= 256 KiB')
ok(svg.includes('dshpano-deck-ink'), 'icon.svg uses unique local gradient ids')

const changelog = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8')
ok(changelog.includes('## [' + pkg.version + ']') && changelog.includes('## [Unreleased]'), 'CHANGELOG records the current version (' + pkg.version + ') and an Unreleased section')
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8')
ok(readme.includes('docs/INSTALL.md') && readme.includes('engines.dsh'), 'README points to INSTALL and the DSH compatibility range')
ok(readme.includes(pkg.version), 'README mentions the current version')
ok(fs.readFileSync(path.join(root, 'LICENSE'), 'utf8').startsWith('MIT License'), 'LICENSE is the MIT license text')
ok(exists('AGENTS.md') && fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8').includes('dsh-doc'), 'AGENTS.md records the DSH standards baseline')

// Host runtime imports must resolve: build-host emits shared/*.js so host/types.js's
// `export * from '../shared/contract.js'` is not a dangling import.
try {
  const mod = await import(pathToFileURL(path.join(root, 'index.js')).href)
  ok(
    typeof mod.apply === 'function' && mod.name === 'dsh-panorama' && Array.isArray(mod.inject) && mod.inject.includes('connection'),
    'index.js imports and exposes the documented named exports'
  )
  ok(mod.default === undefined, 'index.js has no default export')
  const hostJs = fs.readdirSync(path.join(root, 'host')).filter((f) => f.endsWith('.js'))
  for (const f of hostJs) await import(pathToFileURL(path.join(root, 'host', f)).href)
  ok(hostJs.length === 12, 'all ' + hostJs.length + ' host/*.js modules import without error')
} catch (e) {
  errors.push('host runtime import failed: ' + e.message)
}

// Theme: styles consume host alias tokens only (no self-managed palette).
const cssSource = fs.readFileSync(path.join(root, 'src', 'css.ts'), 'utf8')
ok(!/data-theme/.test(cssSource), 'src/css.ts has no self-managed light/dark token blocks')
ok(!/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(cssSource), 'src/css.ts has no literal colours (--dsw-alias-* / color-mix only)')
ok(cssSource.includes('--dsw-alias-bg-base') && cssSource.includes('--dsw-alias-label-primary'), 'src/css.ts consumes host --dsw-alias-* tokens')

if (errors.length) {
  console.error('\nFAILED ' + errors.length + ' check(s):')
  for (const e of errors) console.error(' - ' + e)
  process.exit(1)
}
console.log('\nPACKAGE VERIFICATION PASSED')
