// Syntax + build reproducibility check for the package.
// Usage: node scripts/check-syntax.mjs
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const targets = ['index.js', 'client.js']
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
// client.js must equal the concatenation of src/*.js (two newlines, trailing newline).
const srcDir = path.join(root, 'src')
const parts = fs
  .readdirSync(srcDir)
  .filter((f) => f.endsWith('.js'))
  .sort()
const rebuilt = parts.map((f) => fs.readFileSync(path.join(srcDir, f), 'utf8').replace(/[\r\n]+$/, '')).join('\n\n') + '\n\n'
const current = fs.readFileSync(path.join(root, 'client.js'), 'utf8')
if (rebuilt !== current) {
  failed++
  console.error('FAIL client.js differs from src/*.js — run `pnpm run build`')
} else console.log('ok   client.js matches', parts.length, 'src parts')

if (failed) {
  console.error(failed + ' check(s) failed')
  process.exit(1)
}
console.log('ALL SYNTAX CHECKS PASSED')
