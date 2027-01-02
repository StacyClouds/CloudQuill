// Bumps the version everywhere Obsidian and npm look for it.
// Usage: node scripts/bump.mjs patch|minor|major|x.y.z
import { readFileSync, writeFileSync } from 'node:fs'

const read = f => JSON.parse(readFileSync(f, 'utf8'))
const write = (f, data) => writeFileSync(f, JSON.stringify(data, null, 2) + '\n')

const manifest = read('manifest.json')
const [major, minor, patch] = manifest.version.split('.').map(Number)
const arg = process.argv[2] ?? 'patch'
const next = /^\d+\.\d+\.\d+$/.test(arg) ? arg
  : arg === 'major' ? `${major + 1}.0.0`
  : arg === 'minor' ? `${major}.${minor + 1}.0`
  : arg === 'patch' ? `${major}.${minor}.${patch + 1}`
  : null
if (!next) throw new Error(`Expected patch, minor, major or x.y.z, not "${arg}"`)
const newer = (a, b) => { const [x, y] = [a, b].map(v => v.split('.').map(Number)); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false }
if (!newer(next, manifest.version)) throw new Error(`${next} is not newer than ${manifest.version}`)

manifest.version = next
write('manifest.json', manifest)
const pkg = read('package.json'); pkg.version = next; write('package.json', pkg)
const lock = read('package-lock.json'); lock.version = next; if (lock.packages?.['']) lock.packages[''].version = next; write('package-lock.json', lock)
// Obsidian uses versions.json to offer older releases to older apps.
const versions = read('versions.json'); versions[next] = manifest.minAppVersion; write('versions.json', versions)
console.log(next)
