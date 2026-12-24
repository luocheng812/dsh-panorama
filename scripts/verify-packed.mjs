// Verify the ACTUAL packed tarball: run `pnpm pack` into a temp directory,
// inspect the file list, and assert the packed manifest + runtime entry points
// match the checkout. `verify-package.mjs` checks the source tree; this checks
// what a user would actually install (host-plugin.md: verify the packed file list).
// Usage: node scripts/verify-packed.mjs
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dshpano-pack-'))
const errors = []
const ok = (cond, msg) => {
  if (!cond) errors.push(msg)
}

try {
  execFileSync('pnpm', ['pack', '--pack-destination', tmp], { cwd: root, stdio: 'pipe' })
  const tgz = fs.readdirSync(tmp).find((f) => f.endsWith('.tgz'))
  ok(Boolean(tgz), 'pnpm pack produced a tarball')
  if (!tgz) throw new Error('no tarball')
  const out = path.join(tmp, 'out')
  fs.mkdirSync(out)
  execFileSync('tar', ['-xzf', path.join(tmp, tgz), '-C', out], { stdio: 'pipe' })
  const pkgDir = path.join(out, 'package')
  const listed = []
  const walk = (dir, rel = '') => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const r = rel ? rel + '/' + e.name : e.name
      if (e.isDirectory()) walk(path.join(dir, e.name), r)
      else listed.push(r)
    }
  }
  walk(pkgDir)
  const set = new Set(listed)

  // Every runtime / metadata file a bundle needs must be inside the tarball.
  const required = [
    'package.json',
    'index.js',
    'client.js',
    'cordis.patch.yml',
    'icon.svg',
    'locale/zh.json',
    'locale/en.json',
    'README.md',
    'CHANGELOG.md',
    'LICENSE',
    'docs/DETAIL.md',
    'docs/INSTALL.md',
    'host/activity.js',
    'host/types.js',
    'host/dshconfig.js',
    'shared/contract.js'
  ]
  for (const f of required) ok(set.has(f), 'tarball contains ' + f)

  const packed = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8'))
  ok(packed.version === pkg.version, 'packed version matches checkout (' + packed.version + ')')
  ok(JSON.stringify(packed.dsh) === JSON.stringify(pkg.dsh), 'packed dsh manifest matches checkout')
  ok(JSON.stringify(packed.exports) === JSON.stringify(pkg.exports), 'packed exports match checkout')
  const idx = fs.readFileSync(path.join(pkgDir, 'index.js'), 'utf8')
  ok(/^export function apply\(/m.test(idx), 'packed index.js exports top-level apply')
  ok(!/^export default\b/m.test(idx), 'packed index.js has no mixed default export')
  const cj = fs.readFileSync(path.join(pkgDir, 'client.js'), 'utf8')
  ok(cj.includes("var PACKAGE = 'dsh-panorama'"), 'packed client.js carries the package id')

  // No dev / local-only artefacts leak into the tarball.
  for (const bad of ['node_modules/', 'dist/', '.git/', 'coverage/', '.tmp', '.ptc-']) {
    ok(!listed.some((f) => f === bad.replace(/\/$/, '') || f.startsWith(bad)), 'tarball excludes ' + bad)
  }
  // `files` must account for every packed top-level entry (no silent extra).
  const declared = new Set(pkg.files.map((f) => f.replace(/\/\.\*$/, '')))
  const top = new Set(listed.map((f) => f.split('/')[0]))
  for (const t of top) {
    if (t === 'package.json') continue // npm always includes the manifest
    let covered = false
    for (const d of declared) {
      if (d === t || d.startsWith(t + '/') || t.startsWith(d + '/')) {
        covered = true
        break
      }
    }
    ok(covered, 'packed entry declared in files: ' + t)
  }

  const bytes = fs.statSync(path.join(tmp, tgz)).size
  console.log('packed entries: ' + listed.length + ', tarball bytes: ' + bytes)
  if (errors.length) {
    console.error('\nFAILED ' + errors.length + ' packed check(s):')
    for (const e of errors) console.error(' - ' + e)
    process.exitCode = 1
  } else {
    console.log('PACKED TARBALL VERIFICATION PASSED')
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}
