// Build index.js + host/*.js from the strict TypeScript host (ESM).
// Usage: node scripts/build-host.mjs   (run from the package root)
//        node scripts/build-host.mjs --check   (verify generated host JS is up to date)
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
    include: [path.join(root, 'index.ts'), path.join(root, 'host', '**', '*.ts'), path.join(root, 'shared', '**', '*.ts')]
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
  const config = JSON.parse(fs.readFileSync(path.join(root, '.prettierrc.json'), 'utf8'))
  const outDir = path.join(tmp, 'out')
  const hostSrcDir = path.join(outDir, 'host')
  const hostMods = fs.existsSync(hostSrcDir)
    ? fs
        .readdirSync(hostSrcDir)
        .filter((f) => f.endsWith('.js'))
        .sort()
    : []
  const sharedSrcDir = path.join(outDir, 'shared')
  const sharedMods = fs.existsSync(sharedSrcDir)
    ? fs
        .readdirSync(sharedSrcDir)
        .filter((f) => f.endsWith('.js'))
        .sort()
    : []
  const pairs = [
    [path.join(outDir, 'index.js'), path.join(root, 'index.js')],
    ...hostMods.map((f) => [path.join(hostSrcDir, f), path.join(root, 'host', f)]),
    ...sharedMods.map((f) => [path.join(sharedSrcDir, f), path.join(root, 'shared', f)])
  ]
  let stale = 0
  for (const [src, target] of pairs) {
    const emitted = fs.readFileSync(src, 'utf8')
    const formatted = await prettier.format(emitted, { ...config, parser: 'babel' })
    if (check) {
      const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : ''
      if (current !== formatted) {
        console.error('FAIL ' + path.relative(root, target) + ' differs from its TS source — run `pnpm run build`')
        stale++
      }
    } else {
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.writeFileSync(target, formatted, 'utf8')
      console.log('built ' + path.relative(root, target).replace(/\\/g, '/') + ':', Buffer.byteLength(formatted, 'utf8'), 'bytes')
    }
  }
  if (check) {
    if (stale) process.exit(1)
    console.log('ok   ' + pairs.length + ' host JS files match their TS sources')
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}
