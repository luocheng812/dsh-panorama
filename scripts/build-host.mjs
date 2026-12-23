// Build index.js from index.ts (strict TypeScript host, ESM).
// Usage: node scripts/build-host.mjs   (run from the package root)
//        node scripts/build-host.mjs --check   (verify index.js is up to date)
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as prettier from 'prettier'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const check = process.argv.includes('--check')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-panorama-host-'))
const tsconfig = path.join(tmp, 'tsconfig.json')
fs.writeFileSync(
  tsconfig,
  JSON.stringify({
    extends: path.join(root, 'tsconfig.json'),
    compilerOptions: { noEmit: false, outDir: path.join(tmp, 'out'), rootDir: root, declaration: false, typeRoots: [path.join(root, 'node_modules', '@types')] },
    include: [path.join(root, 'index.ts')]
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
  const emitted = fs.readFileSync(path.join(tmp, 'out', 'index.js'), 'utf8')
  const config = JSON.parse(fs.readFileSync(path.join(root, '.prettierrc.json'), 'utf8'))
  const formatted = await prettier.format(emitted, { ...config, parser: 'babel' })
  const target = path.join(root, 'index.js')
  if (check) {
    const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : ''
    if (current !== formatted) {
      console.error('FAIL index.js differs from index.ts — run `pnpm run build`')
      process.exit(1)
    }
    console.log('ok   index.js matches index.ts')
  } else {
    fs.writeFileSync(target, formatted, 'utf8')
    console.log('built index.js from index.ts:', Buffer.byteLength(formatted, 'utf8'), 'bytes')
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}
