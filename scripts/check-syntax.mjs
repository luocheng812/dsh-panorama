// Syntax + build reproducibility check for the package.
// Usage: node scripts/check-syntax.mjs
// Verifies the generated artifacts (index.js, host/*.js, client.js) are syntactically
// valid and up to date with their TypeScript sources (index.ts, host/*.ts, src/*.ts).
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const hostJs = fs
  .readdirSync(path.join(root, 'host'))
  .filter((f) => f.endsWith('.js'))
  .sort()
  .map((f) => path.join('host', f))
const targets = ['index.js', 'client.js', ...hostJs]
const extraDirs = ['scripts', 'test']
for (const dir of extraDirs) {
  const full = path.join(root, dir)
  if (!fs.existsSync(full)) continue
  for (const f of fs
    .readdirSync(full)
    .filter((f) => f.endsWith('.mjs'))
    .sort())
    targets.push(path.join(dir, f))
}
let failed = 0
for (const rel of targets) {
  const r = spawnSync(process.execPath, ['--check', path.join(root, rel)], { encoding: 'utf8' })
  if (r.status !== 0) {
    failed++
    console.error('FAIL syntax', rel, (r.stderr || '').trim())
  } else console.log('ok   syntax', rel)
}
// Generated artifacts must be reproducible from the TS sources.
for (const script of ['scripts/build-host.mjs', 'scripts/build-client.mjs']) {
  const r = spawnSync(process.execPath, [path.join(root, script), '--check'], { cwd: root, encoding: 'utf8' })
  if (r.status !== 0) {
    failed++
    console.error('FAIL ' + script + ' --check\n' + (r.stdout || '') + (r.stderr || ''))
  } else console.log('ok   ' + (r.stdout || '').trim())
}
// TS source parts: src/manifest.json is the ordered contract, disk must match.
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'src', 'manifest.json'), 'utf8'))
const parts = Array.isArray(manifest.parts) ? manifest.parts : []
const onDisk = fs.readdirSync(path.join(root, 'src')).filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'))
const missing = parts.filter((f) => !onDisk.includes(f))
const extra = onDisk.filter((f) => !parts.includes(f))
if (parts.length !== 26 || missing.length || extra.length) {
  failed++
  console.error('FAIL src/manifest.json must list 26 src/*.ts parts; missing: ' + missing.join(', ') + '; extra: ' + extra.join(', '))
} else console.log('ok   src has', parts.length, 'TS parts in manifest order + globals.d.ts')
// Host TS modules (entry + 6 modules) stay explicit too.
const hostTs = fs
  .readdirSync(path.join(root, 'host'))
  .filter((f) => f.endsWith('.ts'))
  .sort()
if (hostTs.length !== 12) {
  failed++
  console.error('FAIL expected 12 host/*.ts modules, found ' + hostTs.length)
} else console.log('ok   host has', hostTs.length, 'TS modules + index.ts entry')

if (failed) {
  console.error(failed + ' check(s) failed')
  process.exit(1)
}
console.log('ALL SYNTAX CHECKS PASSED')
