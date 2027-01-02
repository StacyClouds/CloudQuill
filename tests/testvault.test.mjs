// Loads the test vault into the plugin, checks every book and exports each one.
import http from 'node:http'
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const root = process.argv[2], out = new URL('./out/', import.meta.url).pathname
mkdirSync(out + 'shots', { recursive: true })
const files = []
const walk = d => { for (const n of readdirSync(d)) { const p = join(d, n); statSync(p).isDirectory() ? walk(p) : files.push([relative(root, p), readFileSync(p).toString('base64'), n.endsWith('.md')]) } }
walk(join(root, 'Cloudquill test'))
const server = http.createServer((q, r) => { try { r.end(readFileSync(out + (q.url === '/' ? 'index.html' : q.url.slice(1)))) } catch { r.statusCode = 404; r.end() } }).listen(5178)
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined })
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage()
const errors = []; page.on('pageerror', e => errors.push(String(e)))
const sleep = ms => new Promise(r => setTimeout(r, ms))
await page.goto('http://localhost:5178/'); await page.evaluate(() => boot(true))
await page.evaluate(async files => {
  for (const [path, b64, text] of files) {
    const dirs = path.split('/').slice(0, -1)
    for (let i = 1; i <= dirs.length; i++) { const d = dirs.slice(0, i).join('/'); if (!app.vault.getAbstractFileByPath(d)) await app.vault.createFolder(d) }
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0))
    text ? await app.vault.create(path, new TextDecoder().decode(bytes)) : await app.vault.createBinary(path, bytes.buffer)
  }
  await plugin.openView()
}, files.map(([p, b, t]) => ['Cloudquill test/' + p.split('/').slice(1).join('/'), b, t]).map(([p, b, t]) => [p.replace('Cloudquill test/Cloudquill test/', 'Cloudquill test/'), b, t]))
await sleep(800)
const view = page.locator('#main .cloudquill'), pick = view.locator('select.cloudquill-pick')
console.log('books:', await pick.locator('option').allTextContents())
for (const label of await pick.locator('option').allTextContents()) {
  await pick.selectOption({ label }); await sleep(400)
  await view.getByRole('tab', { name: 'Overview' }).click(); await sleep(300)
  assert.ok(await view.locator('.cloudquill-cover').count(), 'cover missing for ' + label)
  const stats = (await view.locator('.cloudquill-stats').innerText()).replace(/\n/g, ' ')
  const talk = (await view.getByRole('tab').allTextContents()).includes('Slides')
  await view.getByRole('tab', { name: 'Wiki' }).click(); await sleep(300)
  const wiki = await view.locator('.cloudquill-item .cloudquill-title').evaluateAll(es => es.map(e => e.innerText.replace(/\n/g, ' ')))
  console.log(`\n${label}\n  ${stats}\n  wiki: ${wiki.join(' | ')}`)
  const slug = label.replace(/\W+/g, '-')
  await page.screenshot({ path: `${out}shots/test-${slug}-wiki.png` })
  await view.getByRole('tab', { name: 'Overview' }).click(); await sleep(300)
  for (const [f, button] of talk ? [['PPTX', 'Export PowerPoint'], ['HTML', 'Export HTML slides']] : [['EPUB', 'Export EPUB'], ['PDF', 'Export PDF']]) {
    await view.getByRole('button', { name: button }).click()
    for (let i = 0; i < 100 && (await page.evaluate(() => notices.at(-1))).startsWith('Making'); i++) await sleep(150)
    const n = await page.evaluate(() => notices.at(-1)); assert.match(n, /^Saved /, n)
    writeFileSync(`${out}${slug}.${f.toLowerCase()}`, Buffer.from(await page.evaluate(p => bytes(p), n.slice(6)), 'base64'))
  }
}
await view.getByRole('tab', { name: 'Overview' }).click()
await pick.selectOption({ label: 'Tides of Varra 1: The Lighthouse Keeper' }); await sleep(300); await page.screenshot({ path: `${out}shots/test-overview.png` })
await view.getByRole('tab', { name: 'Wiki' }).click(); await sleep(300)
await view.locator('.cloudquill-item', { hasText: 'Mira Vos' }).getByLabel(/Links for/).click(); await sleep(200)
await page.screenshot({ path: `${out}shots/test-mira.png` })
assert.deepEqual(errors, []); console.log('\nno errors')
await browser.close(); server.close()
