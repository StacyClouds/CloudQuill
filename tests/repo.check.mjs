// Checks on the repository itself. Reads files only.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse } from 'yaml'

const read = f => readFileSync(f, 'utf8')

// GitHub Pages fills baseurl in, for a project address or a custom domain.
assert.ok(!('baseurl' in parse(read('docs/_config.yml'))), 'docs/_config.yml must not set baseurl')
console.log('ok   docs site: baseurl is left to GitHub Pages')

// Versions below these have security warnings.
const patched = { 'image-size': '2.0.3', katex: '0.18.2' }
const older = (a, b) => a.localeCompare(b, 'en', { numeric: true }) < 0
const locked = Object.entries(JSON.parse(read('package-lock.json')).packages)
for (const [name, least] of Object.entries(patched)) {
  const found = locked.filter(([path]) => path.endsWith(`node_modules/${name}`))
  assert.ok(found.length, `${name} is no longer locked: drop it from this check and from overrides`)
  for (const [path, { version }] of found) assert.ok(!older(version, least), `${path} is ${version}, needs ${least} or later`)
  console.log(`ok   dependencies: ${name} is ${least} or later`)
}

// Earlier majors run on Node versions GitHub is retiring.
for (const file of ['.github/workflows/test.yml', '.github/workflows/release.yml']) {
  const steps = Object.values(parse(read(file)).jobs).flatMap(job => job.steps)
  for (const { uses } of steps.filter(s => /^actions\/(checkout|setup-node|setup-python)@/.test(s.uses ?? ''))) {
    assert.ok(Number(uses.split('@v')[1]) >= 7, `${file} uses ${uses}, needs v7 or later`)
  }
  console.log(`ok   workflows: ${file} uses current actions`)
}
