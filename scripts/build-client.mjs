// Build client.js from src/*.ts (strict TypeScript fragments, one shared browser global scope).
// Usage: node scripts/build-client.mjs   (run from the package root)
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as prettier from 'prettier'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const check = process.argv.includes('--check')
const srcDir = path.join(root, 'src')
// Fragment order is explicit (src/manifest.json), not alphabetical: the parts
// share one browser global scope, so load order is part of the contract.
const manifest = JSON.parse(fs.readFileSync(path.join(srcDir, 'manifest.json'), 'utf8'))
const parts = manifest.parts
if (!Array.isArray(parts) || parts.length === 0) {
  console.error('src/manifest.json must declare a non-empty parts array')
  process.exit(1)
}
const onDisk = fs.readdirSync(srcDir).filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'))
const missing = parts.filter((f) => !onDisk.includes(f))
const extra = onDisk.filter((f) => !parts.includes(f))
if (missing.length || extra.length) {
  console.error('src/manifest.json out of sync with src/*.ts; missing: ' + missing.join(', ') + '; not in manifest: ' + extra.join(', '))
  process.exit(1)
}
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-panorama-build-'))
const tsconfig = path.join(tmp, 'tsconfig.json')
fs.writeFileSync(
  tsconfig,
  JSON.stringify({
    extends: path.join(root, 'tsconfig.json'),
    compilerOptions: { noEmit: false, outDir: path.join(tmp, 'out'), rootDir: root, types: [], declaration: false },
    include: [
      path.join(srcDir, '*.ts'),
      path.join(root, 'shared', '*.ts'),
      path.join(root, 'host', 'activity.ts'),
      path.join(root, 'host', 'views.ts'),
      path.join(root, 'host', 'types.ts')
    ]
  }),
  'utf8'
)
try {
  const tsc = spawnSync(process.execPath, [path.join(root, 'node_modules', 'typescript', 'bin', 'tsc'), '-p', tsconfig], { encoding: 'utf8' })
  if (tsc.status !== 0) {
    console.error(tsc.stdout || '')
    console.error(tsc.stderr || '')
    process.exit(tsc.status || 1)
  }
  const outDir = path.join(tmp, 'out', 'src')
  const emitted = parts.map((f) => f.replace(/\.ts$/, '.js'))
  const readBody = (f) =>
    fs
      .readFileSync(path.join(outDir, f), 'utf8')
      .replace(/^\uFEFF/, '')
      .replace(/^"use strict";\n/, '')
      .replace(/[\r\n]+$/, '')
  const first = readBody(emitted[0])
  const lead = first.match(/^(\/\*\*[\s\S]*?\*\/\s*\n)/)
  if (!lead) {
    console.error('src header must start with a license/overview block comment')
    process.exit(1)
  }
  if (parts[0] !== 'header.ts') {
    console.error('src/manifest.json must list header.ts first (the bundle leads with its license comment)')
    process.exit(1)
  }
  const bodies = emitted.map((f, i) => (i === 0 ? first.slice(lead[1].length).replace(/^\s+/, '') : readBody(f)))
  const raw = lead[1] + "(function () {\n  'use strict'\n\n" + bodies.join('\n\n') + '\n})()\n'
  const config = JSON.parse(fs.readFileSync(path.join(root, '.prettierrc.json'), 'utf8'))
  const formatted = '\uFEFF' + (await prettier.format(raw, { ...config, parser: 'babel' }))
  const target = path.join(root, 'client.js')
  if (check) {
    const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : ''
    if (current !== formatted) {
      console.error('FAIL client.js differs from src/manifest.json — run `pnpm run build`')
      process.exit(1)
    }
    console.log('ok   client.js matches', parts.length, 'src TS parts in manifest order')
  } else {
    fs.writeFileSync(target, formatted, 'utf8')
    console.log('built client.js from', parts.length, 'TS parts:', Buffer.byteLength(formatted, 'utf8'), 'bytes')
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}
