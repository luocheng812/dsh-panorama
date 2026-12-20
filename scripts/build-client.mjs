// Assemble build/client.js from build/src/*.js (plain browser JS, no bundler).
// Usage: node scripts/build-client.mjs   (run from the package root)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = path.join(root, 'src')
const files = fs
  .readdirSync(srcDir)
  .filter((f) => f.endsWith('.js'))
  .sort()
const out = files.map((f) => fs.readFileSync(path.join(srcDir, f), 'utf8').replace(/[\r\n]+$/, '')).join('\n\n') + '\n\n'
const target = path.join(root, 'client.js')
fs.writeFileSync(target, out, 'utf8')
console.log('built client.js from', files.length, 'parts:', Buffer.byteLength(out, 'utf8'), 'bytes')
