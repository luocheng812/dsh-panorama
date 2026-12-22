// Release manifest / resource verification (no network, no mutation).
// Usage: node scripts/verify-package.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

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
ok(pkg.version === '4.0.0', 'version is 4.0.0: ' + pkg.version)
ok(pkg.license === 'MIT', 'license is MIT')
ok(Boolean(pkg.description) && pkg.description.includes('全景'), 'description describes the v2 product')
ok(Boolean(pkg.author), 'author is set')
ok(Array.isArray(pkg.keywords) && pkg.keywords.includes('dsh-plugin'), 'keywords include dsh-plugin')
ok(pkg.type === 'module', 'type is module')
ok(pkg.engines && pkg.engines.dsh === '^0.3.0-rc.4', 'engines.dsh is ^0.3.0-rc.4 (running DSH lower bound, prerelease kept)')
ok(pkg.dsh && pkg.dsh.bundle && pkg.dsh.bundle.patch === './cordis.patch.yml', 'dsh.bundle.patch declared')
ok(Boolean(pkg.dsh && pkg.dsh.client && pkg.dsh.client.platform === 'web'), 'dsh.client.platform=web declared')
ok(pkg.dsh && pkg.dsh.client && Array.isArray(pkg.dsh.client.inject) && pkg.dsh.client.inject.length >= 4, 'dsh.client.inject lists the 4 client services')

const requiredFiles = [
  'index.js',
  'client.js',
  'cordis.patch.yml',
  'icon.svg',
  'README.md',
  'CHANGELOG.md',
  'LICENSE',
  'docs/DETAIL.md',
  'docs/INSTALL.md',
  'locale/zh.json',
  'locale/en.json'
]
for (const f of requiredFiles) ok(exists(f), 'file exists: ' + f)
ok(Array.isArray(pkg.files), 'files is an array')
const files = pkg.files || []
for (const f of ['index.js', 'client.js', 'cordis.patch.yml', 'locale/*.json', 'docs', 'test', 'scripts', 'src', 'icon.svg', 'README.md', 'CHANGELOG.md', 'LICENSE']) {
  ok(files.includes(f), 'files includes ' + f)
}
ok(fs.existsSync(path.join(root, 'test')) && fs.readdirSync(path.join(root, 'test')).some((f) => f.endsWith('.mjs')), 'test/ contains tests (shipped in the tarball)')
ok(
  fs.existsSync(path.join(root, 'src')) && fs.readdirSync(path.join(root, 'src')).filter((f) => f.endsWith('.js')).length === 14,
  'src/ contains 14 client parts (client.js is reproducible)'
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
      file + ' meta.detail (if any) resolves; omitted -> README fallback'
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
ok(
  changelog.includes('## [4.0.0]') &&
    changelog.includes('## [3.4.0]') &&
    changelog.includes('## [3.3.0]') &&
    changelog.includes('## [3.2.1]') &&
    changelog.includes('## [3.2.0]') &&
    changelog.includes('## [3.1.0]') &&
    changelog.includes('## [3.0.0]') &&
    changelog.includes('## [2.1.0]') &&
    changelog.includes('## [2.0.0]'),
  'CHANGELOG records 4.0.0, 3.4.0, 3.3.0, 3.2.1, 3.2.0, 3.1.0, 3.0.0 and the 2.x history'
)
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8')
ok(readme.includes('docs/INSTALL.md') && readme.includes('engines.dsh'), 'README points to INSTALL and the DSH compatibility range')
ok(readme.includes('4.0.0'), 'README mentions the current version')
ok(fs.readFileSync(path.join(root, 'LICENSE'), 'utf8').startsWith('MIT License'), 'LICENSE is the MIT license text')

if (errors.length) {
  console.error('\nFAILED ' + errors.length + ' check(s):')
  for (const e of errors) console.error(' - ' + e)
  process.exit(1)
}
console.log('\nPACKAGE VERIFICATION PASSED')
