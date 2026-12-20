// Write dist/release-manifest.json for a packed tarball (not shipped inside the tarball).
// Usage: node scripts/release-manifest.mjs [tarball]   (default: ../dist/<pack filename>)
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.resolve(root, '..', 'dist')
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const expected = 'dsh-local-view-8eed0a62-9da0-4bb8-81db-37cc14b0727d-' + pkg.version + '.tgz'
const tgz = process.argv[2] ? path.resolve(process.argv[2]) : path.join(dist, expected)
if (!fs.existsSync(tgz)) { console.error('tarball not found: ' + tgz); process.exit(1) }

const entries = execFileSync('tar', ['-tzf', tgz], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean)
const files = entries.filter(e => e.startsWith('package/') && !e.endsWith('/')).map(e => e.slice('package/'.length)).sort()

// Extract to a scratch dir to obtain exact per-file sizes (tar -tvzf is locale-dependent on Windows).
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'dshov-manifest-'))
let sizes = {}
try {
  execFileSync('tar', ['-xzf', tgz, '-C', scratch])
  for (const f of files) sizes[f] = fs.statSync(path.join(scratch, 'package', f)).size
} finally {
  fs.rmSync(scratch, { recursive: true, force: true })
}

const bytes = fs.readFileSync(tgz)
const sha = createHash('sha256').update(bytes).digest('hex')
const manifest = {
  package: pkg.name,
  version: pkg.version,
  engines: pkg.engines,
  license: pkg.license,
  tarball: path.basename(tgz),
  tarballBytes: bytes.length,
  tarballSha256: sha,
  entryCount: files.length,
  unpackedBytes: files.reduce((n, f) => n + (sizes[f] || 0), 0),
  generatedAt: new Date().toISOString(),
  files: files.map(f => ({ path: f, bytes: sizes[f] ?? null })),
}
fs.writeFileSync(path.join(dist, 'release-manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8')
console.log('wrote ' + path.join(dist, 'release-manifest.json') + ' (' + files.length + ' files, ' + bytes.length + ' tarball bytes, ' + manifest.unpackedBytes + ' unpacked bytes)')
console.log('tarball sha256 ' + sha)
