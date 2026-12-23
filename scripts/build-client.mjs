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
const parts = fs
  .readdirSync(srcDir)
  .filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'))
  .sort()
if (parts.length !== 14) {
  console.error('expected 14 src/*.ts fragments, found ' + parts.length)
  process.exit(1)
}
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-panorama-build-'))
const tsconfig = path.join(tmp, 'tsconfig.json')
fs.writeFileSync(
  tsconfig,
  JSON.stringify({
    extends: path.join(root, 'tsconfig.json'),
    compilerOptions: { noEmit: false, outDir: path.join(tmp, 'out'), rootDir: srcDir, types: [], declaration: false },
    include: [path.join(srcDir, '*.ts')]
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
  const outDir = path.join(tmp, 'out')
  const emitted = fs
    .readdirSync(outDir)
    .filter((f) => f.endsWith('.js'))
    .sort()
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
  const bodies = emitted.map((f, i) => (i === 0 ? first.slice(lead[1].length).replace(/^\s+/, '') : readBody(f)))
  const raw = lead[1] + "(function () {\n  'use strict'\n\n" + bodies.join('\n\n') + '\n})()\n'
  const config = JSON.parse(fs.readFileSync(path.join(root, '.prettierrc.json'), 'utf8'))
  const formatted = '\uFEFF' + (await prettier.format(raw, { ...config, parser: 'babel' }))
  const target = path.join(root, 'client.js')
  if (check) {
    const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : ''
    if (current !== formatted) {
      console.error('FAIL client.js differs from src/*.ts — run `pnpm run build`')
      process.exit(1)
    }
    console.log('ok   client.js matches', parts.length, 'src TS parts')
  } else {
    fs.writeFileSync(target, formatted, 'utf8')
    console.log('built client.js from', parts.length, 'TS parts:', Buffer.byteLength(formatted, 'utf8'), 'bytes')
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}
