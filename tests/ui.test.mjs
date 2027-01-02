// Drives the plugin in Chrome at phone and desktop sizes. Usage: node tests/ui.test.mjs
import http from 'node:http'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import JSZip from 'jszip'

const out = new URL('./out/', import.meta.url).pathname, shots = new URL('./out/shots/', import.meta.url).pathname
mkdirSync(shots, { recursive: true })
const server = http.createServer((q, r) => { try { r.end(readFileSync(out + (q.url === '/' ? 'index.html' : q.url.slice(1)))) } catch { r.statusCode = 404; r.end() } }).listen(5177)
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined })
const step = async (name, fn) => { await fn(); console.log('ok  ', name) }
const sleep = ms => new Promise(r => setTimeout(r, ms))

const CHAPTER_ONE = `---
order: 1
status: draft
pov: "[[Mira]]"
places: ["[[The Lighthouse]]"]
---
Mira climbed the **hundred and twelve** steps of [[The Lighthouse|the old tower]], *counting* each one. %%check the number%%

> [!todo] Make the storm scarier

She found the keeper's log. It said: "Don't trust the tide" & nothing else.

![[lighthouse.jpg]]

***

The next morning, [[Mira]] wrote to her brother:

> Come quickly. Something is wrong with the light.

- a lamp
- a key
`

async function run(mobile) {
  const label = mobile ? 'phone' : 'desktop'
  const page = await (await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: 2 })).newPage()
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  page.on('console', m => m.type() === 'error' && !m.location().url.endsWith('favicon.ico') && errors.push(m.text() + ' ' + m.location().url))
  await page.goto('http://localhost:5177/')
  await page.evaluate(m => window.boot(m), mobile)
  const where = mobile ? '#main' : '#right'
  const view = page.locator(`${where} .cloudquill`)
  const vault = () => page.evaluate(() => Object.fromEntries([...app.vault.data].filter(([, v]) => typeof v === 'string')))
  const tab = name => view.getByRole('tab', { name }).click()
  const create = async (button, name) => {
    await view.getByRole('button', { name: button }).click()
    await page.getByRole('dialog').getByLabel('Name').fill(name)
    await page.getByRole('dialog').getByRole('button', { name: 'Create' }).click()
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    await sleep(500)
  }

  await step(`${label}: start a book from an empty vault`, async () => {
    await page.evaluate(() => plugin.openView())
    await view.getByRole('button', { name: 'New book' }).click()
    await page.getByRole('dialog').getByLabel('Name').fill('The Lighthouse Keeper')
    await page.getByRole('dialog').getByLabel('Author').fill('A. Writer')
    await page.getByRole('dialog').getByRole('button', { name: 'Create' }).click()
    await view.getByRole('heading', { name: 'The Lighthouse Keeper' }).waitFor()
    const v = await vault()
    assert.match(v['The Lighthouse Keeper/Book.md'], /kind: book/)
    assert.equal(await page.evaluate(() => app.vault.getAbstractFileByPath('The Lighthouse Keeper/Chapters')?.constructor.name), 'TFolder')
  })

  await step(`${label}: another project can be started from the view`, async () => {
    const add = await view.getByRole('button', { name: 'New book or talk' }).boundingBox(), tabs = await view.getByRole('tablist').boundingBox()
    assert.ok(tabs.y - (add.y + add.height) >= 6, 'the button runs into what is below it')
    await view.getByRole('button', { name: 'New book or talk' }).click({ timeout: 3000 })
    await page.getByRole('dialog').getByLabel('Series').waitFor()
    await page.evaluate(() => document.querySelector('.modal').remove())
  })

  const dialog = page.getByRole('dialog')
  await step(`${label}: a project made as the wrong type can be changed`, async () => {
    await page.evaluate(() => plugin.newBook())
    await dialog.getByLabel('Name').fill('Oops'); await dialog.getByRole('button', { name: 'Create' }).click()
    await view.getByRole('heading', { name: 'Oops' }).waitFor()
    await page.evaluate(() => app.vault.create('Oops/Chapters/Keep me.md', 'words'))
    await view.getByRole('button', { name: 'Change type' }).click({ timeout: 3000 })
    await dialog.locator('select').selectOption('talk'); await dialog.getByRole('button', { name: 'Change' }).click()
    await view.getByRole('tab', { name: 'Slides' }).waitFor({ timeout: 3000 })
    const v = await vault()
    assert.match(v['Oops/Talk.md'] ?? '', /type: talk/); assert.match(v['Oops/Talk.md'], /target: 30\b/); assert.ok(!v['Oops/Book.md'])
    assert.equal(v['Oops/Chapters/Keep me.md'], 'words')
  })

  await step(`${label}: a project can be removed, after confirming`, async () => {
    const remove = () => view.getByRole('button', { name: 'Remove' }).click({ timeout: 3000 })
    await remove(); await dialog.getByRole('button', { name: 'Cancel' }).click()
    assert.ok((await vault())['Oops/Talk.md'], 'cancel removed the project')
    await remove(); await dialog.getByText('Oops', { exact: false }).first().waitFor()
    await dialog.getByRole('button', { name: 'Move to trash' }).click()
    await view.getByRole('heading', { name: 'The Lighthouse Keeper' }).waitFor({ timeout: 3000 })
    const paths = await page.evaluate(() => [...app.vault.files.keys()])
    assert.deepEqual(paths.filter(p => p.startsWith('Oops')), [])

    // A Book.md at the top of the vault would take everything with it.
    await page.evaluate(() => app.vault.create('Book.md', '---\nkind: book\ntitle: Root\n---\n').then(() => plugin.openView('Book.md')))
    await remove(); await dialog.getByRole('button', { name: 'Move to trash' }).click(); await sleep(300)
    const left = await vault()
    assert.ok(left['Book.md'] && left['The Lighthouse Keeper/Book.md'], 'the vault was removed')
    assert.ok(await page.evaluate(() => notices.some(n => n.startsWith('Not removed'))))
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await page.evaluate(() => app.vault.trash(app.vault.getAbstractFileByPath('Book.md')).then(() => plugin.openView('The Lighthouse Keeper/Book.md')))
    await view.getByRole('heading', { name: 'The Lighthouse Keeper' }).waitFor()
  })

  await step(`${label}: chapters can be added, written, reordered and given a status`, async () => {
    await tab('Chapters')
    for (const name of ['Arrival', 'The Storm', 'Morning']) await create('New chapter', name)
    assert.deepEqual(await view.locator('.cloudquill-title').allTextContents(), ['Arrival', 'The Storm', 'Morning'])
    const opened = await page.evaluate(() => app.workspace.opened.map(o => o.where))
    assert.ok(opened.every(w => w === (mobile ? 'main' : 'editor')), 'notes opened in the wrong place: ' + opened)
    await page.evaluate(async t => {
      const f = app.vault.getAbstractFileByPath('The Lighthouse Keeper/Chapters/Arrival.md'); await app.vault.modify(f, t)
      await app.vault.modify(app.vault.getAbstractFileByPath('The Lighthouse Keeper/Chapters/The Storm.md'), '---\norder: 2\nstatus: idea\n---\nThunder. Rain _everywhere_.\n')
      await app.vault.modify(app.vault.getAbstractFileByPath('The Lighthouse Keeper/Chapters/Morning.md'), '---\norder: 3\nstatus: idea\n---\nThe sea was calm, as if nothing had happened.\n')
    }, CHAPTER_ONE)
    await view.getByLabel('Move Morning up').click(); await sleep(600)
    assert.deepEqual(await view.locator('.cloudquill-title').allTextContents(), ['Arrival', 'Morning', 'The Storm'])
    const v = await vault()
    assert.match(v['The Lighthouse Keeper/Chapters/Morning.md'], /order: 2/); assert.match(v['The Lighthouse Keeper/Chapters/The Storm.md'], /order: 3/)
    assert.ok(await view.getByLabel('Move Arrival up').isDisabled())
    await view.getByLabel('Status of The Storm').selectOption('revised'); await sleep(600)
    assert.match((await vault())['The Lighthouse Keeper/Chapters/The Storm.md'], /status: revised/)
    await view.getByText('POV Mira').waitFor({ state: 'detached' }) // no Mira note yet
  })

  await step(`${label}: wiki entries of any type, cross-referenced with chapters, notes and each other`, async () => {
    await tab('Wiki')
    for (const [name, type] of [['Mira', 'person'], ['The Lighthouse', 'place'], ['The Great Storm', 'event'], ['Tide tables 1890', 'source']]) {
      await view.getByRole('button', { name: 'New entry' }).click()
      await page.getByRole('dialog').getByLabel('Name').fill(name)
      await page.getByRole('dialog').locator('select').selectOption(type)
      await page.getByRole('dialog').getByRole('button', { name: 'Create' }).click()
      await page.getByRole('dialog').waitFor({ state: 'detached' }); await sleep(400)
    }
    const v = await vault()
    assert.match(v['The Lighthouse Keeper/Wiki/Mira.md'], /type: "person"[\s\S]*## Backstory/)
    assert.match(v['The Lighthouse Keeper/Wiki/The Great Storm.md'], /type: "event"[\s\S]*date:/)
    await page.evaluate(async () => {
      const f = app.vault.getAbstractFileByPath('The Lighthouse Keeper/Wiki/The Great Storm.md')
      await app.vault.modify(f, (await app.vault.read(f)) + 'Mira was caught in it, see [[Mira]]. Dates from [[Tide tables 1890]].\n')
    })
    await sleep(600)
    const mira = view.locator('.cloudquill-item', { hasText: 'Mira' })
    await mira.getByText('Chapters 1 · 1 entry').waitFor()
    await mira.getByLabel(/Links for Mira/).click()
    const panel = view.locator('.cloudquill-refs:not([hidden])')
    await panel.getByRole('button', { name: 'The Great Storm (event)' }).waitFor()
    await panel.getByRole('button', { name: 'Arrival' }).click()
    assert.equal(await page.evaluate(() => app.workspace.opened.at(-1).path), 'The Lighthouse Keeper/Chapters/Arrival.md')
    const storm = view.locator('.cloudquill-item', { hasText: 'The Great Storm' })
    await storm.getByLabel(/Links for The Great Storm/).click()
    await view.locator('.cloudquill-refs:not([hidden])').getByRole('button', { name: 'Tide tables 1890 (source)' }).waitFor()
    const visible = () => view.locator('.cloudquill-item:not([hidden]) .cloudquill-title').evaluateAll(es => es.map(e => e.firstChild.textContent))
    await view.getByRole('button', { name: 'Place 1' }).click(); await sleep(100)
    assert.deepEqual(await visible(), ['The Lighthouse'])
    await view.getByRole('button', { name: 'All 4' }).click(); await sleep(100)
    await view.getByLabel('Search the wiki').fill('tide')
    assert.deepEqual(await visible(), ['Tide tables 1890'])
    await view.getByLabel('Search the wiki').fill('')
    await page.screenshot({ path: `${shots}/${label}-wiki.png` })
    await tab('Chapters'); await view.getByText('POV Mira').waitFor()
  })

  await step(`${label}: arc beats are grouped by act and linked to chapters`, async () => {
    await tab('Arc'); await create('New beat', 'Inciting incident'); await create('New beat', 'Midpoint')
    await page.evaluate(() => app.fileManager.processFrontMatter(app.vault.getAbstractFileByPath('The Lighthouse Keeper/Arc/Midpoint.md'), f => { f.act = 2; f.chapter = '[[The Storm]]' }))
    await sleep(600)
    assert.deepEqual(await view.locator('.cloudquill-group').allTextContents(), ['Act 1', 'Act 2'])
    await view.getByText('In The Storm').waitFor()
  })

  await step(`${label}: notes link into the wiki too`, async () => {
    await tab('Notes'); await create('New note', 'Research: tides')
    await page.evaluate(() => app.vault.modify(app.vault.getAbstractFileByPath('The Lighthouse Keeper/Notes/Research tides.md'), 'Check [[The Great Storm]] against [[Tide tables 1890]].'))
    await sleep(600)
    await view.getByLabel('Links for Research tides (2)').click()
    await view.locator('.cloudquill-refs:not([hidden])').getByRole('button', { name: 'Tide tables 1890 (source)' }).waitFor()
    await tab('Wiki'); await view.locator('.cloudquill-item', { hasText: 'Tide tables' }).getByText('1 entry · 1 note').waitFor()
  })

  await step(`${label}: images can be added and one chosen as the cover`, async () => {
    await tab('Artwork')
    await view.locator('input[type=file]').setInputFiles([new URL('./fixtures/lighthouse.jpg', import.meta.url).pathname, new URL('./fixtures/map.png', import.meta.url).pathname]); await sleep(700)
    assert.equal(await view.locator('.cloudquill-card').count(), 2)
    await view.locator('.cloudquill-card', { hasText: 'lighthouse' }).getByRole('button', { name: 'Use as cover' }).click(); await sleep(600)
    assert.match((await vault())['The Lighthouse Keeper/Book.md'], /cover: "?\[\[The Lighthouse Keeper\/Artwork\/lighthouse.jpg\]\]"?/)
    await view.getByRole('button', { name: 'Cover', exact: true }).waitFor()
    await page.screenshot({ path: `${shots}/${label}-artwork.png` })
  })

  await step(`${label}: overview adds it all up`, async () => {
    await tab('Overview')
    await view.locator('.cloudquill-stats').getByText('3', { exact: true }).waitFor()
    await view.getByText('1 draft · 1 idea · 1 revised').waitFor()
    await view.locator('.cloudquill-cover').waitFor()
    await page.screenshot({ path: `${shots}/${label}-overview.png` })
    await tab('Chapters'); await page.screenshot({ path: `${shots}/${label}-chapters.png` }); await tab('Overview')
  })

  for (const format of ['epub', 'pdf']) await step(`${label}: export ${format.toUpperCase()}`, async () => {
    await view.getByRole('button', { name: `Export ${format.toUpperCase()}` }).click()
    const path = `The Lighthouse Keeper/Exports/The Lighthouse Keeper.${format}`
    for (let i = 0; i < 100 && !(await page.evaluate(p => app.vault.data.has(p), path)); i++) await sleep(200)
    assert.ok(await page.evaluate(p => notices.includes(`Saved ${p}`), path), await page.evaluate(() => notices.join(' | ')))
    writeFileSync(`${out}book-${label}.${format}`, Buffer.from(await page.evaluate(p => bytes(p), path), 'base64'))
  })

  await step(`${label}: exporting again replaces the file`, async () => {
    await view.getByRole('button', { name: 'Export EPUB' }).click(); await sleep(1500)
    assert.equal(await page.evaluate(() => notices.filter(n => n.startsWith('Saved') && n.endsWith('.epub')).length), 2)
  })
  await step(`${label}: a series of books shares one wiki, beside a standalone book`, async () => {
    const newBook = async (name, series) => {
      await page.evaluate(() => plugin.newBook())
      const d = page.getByRole('dialog')
      await d.getByLabel('Name').fill(name); await d.getByLabel('Author').fill('A. Writer'); await d.getByLabel('Series').fill(series)
      await d.getByRole('button', { name: 'Create' }).click(); await d.waitFor({ state: 'detached' }); await sleep(500)
    }
    await newBook('Book One', 'Tides'); await newBook('Book Two', 'tides')
    const v = await vault()
    assert.match(v['Tides/Series.md'], /kind: series/)
    assert.match(v['Tides/Book One/Book.md'], /number: 1/); assert.match(v['Tides/Book Two/Book.md'], /number: 2/)
    const pick = view.locator('select.cloudquill-pick')
    // Obsidian reads a new file's properties a moment after it is created.
    await page.evaluate(() => {
      const path = 'Tides/Book One/Book.md', cache = app.metadataCache.caches.get(path)
      app.metadataCache.caches.delete(path)
      return plugin.openView(path).then(() => { app.metadataCache.caches.set(path, cache); app.metadataCache.trigger('resolved') })
    })
    await view.getByText('Book 1 of Tides').waitFor({ timeout: 3000 })
    await pick.selectOption({ label: 'Tides 2: Book Two' })
    assert.deepEqual(await pick.locator('option').allTextContents(), ['The Lighthouse Keeper', 'Tides 1: Book One', 'Tides 2: Book Two'])
    await view.getByText('Book 2 of Tides').waitFor()
    const outside = await view.evaluate(el => {
      el.style.width = '240px'
      const row = el.querySelector('[role=tablist]').getBoundingClientRect()
      const out = [...el.querySelectorAll('[role=tab]')].filter(b => b.getBoundingClientRect().right > row.right + 1).map(b => b.textContent)
      el.style.width = ''
      return out
    })
    assert.deepEqual(outside, [], 'tabs out of sight in a narrow side bar')
    await view.getByText('Book or talk', { exact: true }).waitFor({ timeout: 3000 })
    assert.equal(await view.locator('.cloudquill-picker [data-icon="chevron-down"]').count(), 1, 'the picker has no arrow')
    await pick.selectOption({ label: 'Tides 1: Book One' }); await view.getByText('Book 1 of Tides').waitFor()
    await tab('Wiki')
    for (const [name, scope] of [['Mira Vos', 'series'], ['Harbour master', 'book']]) {
      await view.getByRole('button', { name: 'New entry' }).click()
      const d = page.getByRole('dialog')
      await d.getByLabel('Name').fill(name); await d.locator('select').nth(1).selectOption(scope)
      await d.getByRole('button', { name: 'Create' }).click(); await d.waitFor({ state: 'detached' }); await sleep(400)
    }
    assert.ok((await vault())['Tides/Wiki/Mira Vos.md']); assert.ok((await vault())['Tides/Book One/Wiki/Harbour master.md'])
    await page.evaluate(async () => {
      for (const b of ['Book One', 'Book Two']) {
        const f = await app.vault.create(`Tides/${b}/Chapters/Opening.md`, '---\norder: 1\n---\n[[Mira Vos]] arrives.\n')
      }
    })
    await sleep(600)
    const mira = view.locator('.cloudquill-item', { hasText: 'Mira Vos' })
    await mira.getByText('Chapters 1 · Book Two: 1').waitFor()
    await mira.getByLabel(/Links for Mira Vos/).click()
    await view.locator('.cloudquill-refs:not([hidden])').getByRole('button', { name: 'Book Two: Opening' }).waitFor()
    await pick.selectOption({ label: 'Tides 2: Book Two' }); await sleep(300)
    const titles = await view.locator('.cloudquill-item .cloudquill-title').evaluateAll(es => es.map(e => e.firstChild.textContent))
    assert.deepEqual(titles, ['Mira Vos'], 'Book Two sees the shared entry but not Book One\'s own')
    await view.locator('.cloudquill-item', { hasText: 'Mira Vos' }).getByText('series', { exact: true }).waitFor()
    await page.screenshot({ path: `${shots}/${label}-series-wiki.png` })
    await pick.selectOption({ label: 'The Lighthouse Keeper' }); await sleep(300)
    assert.equal(await view.locator('.cloudquill-item', { hasText: 'Mira Vos' }).count(), 0, 'a standalone book does not see series entries')
  })
  await step(`${label}: a talk has slides, sections and timings, and exports to PowerPoint and HTML`, async () => {
    await page.evaluate(() => plugin.newBook())
    const d = page.getByRole('dialog')
    await d.locator('select').first().selectOption('talk')
    await d.getByLabel('Name').fill('Lighthouse talk'); await d.getByLabel('Author').fill('Stacy Cashmore')
    await d.getByRole('button', { name: 'Create' }).click(); await d.waitFor({ state: 'detached' }); await sleep(500)
    assert.match((await vault())['Lighthouse talk/Talk.md'], /type: talk/)
    assert.deepEqual(await view.getByRole('tab').allTextContents(), ['Overview', 'Slides', 'Wiki', 'Notes', 'Artwork'])
    await tab('Slides')
    for (const name of ['Welcome', 'How a light works', 'When it fails']) await create('New slide', name)
    assert.match((await vault())['Lighthouse talk/Slides/How a light works.md'], /# How a light works[\s\S]*## Notes/)
    await tab('Artwork')
    await view.locator('input[type=file]').setInputFiles([new URL('./fixtures/lighthouse.jpg', import.meta.url).pathname, new URL('./fixtures/map.png', import.meta.url).pathname]); await sleep(700)
    await page.evaluate(async () => {
      const set = (p, t) => app.vault.modify(app.vault.getAbstractFileByPath(p), t)
      await set('Lighthouse talk/Talk.md', '---\nkind: book\ntype: talk\ntitle: "Lighthouse talk"\nauthor: "Stacy Cashmore"\nevent: "Writers Day"\ndate: 2027-03-01\ntarget: 10\n---\n')
      await set('Lighthouse talk/Slides/Welcome.md', '---\norder: 1\nsection: Opening\nimage: "[[lighthouse.jpg]]"\nminutes: 2\n---\n# Keeping the light\n\nStacy Cashmore · Writers Day\n\n## Notes\nSay hello. %%private reminder%%\n')
      await set('Lighthouse talk/Slides/How a light works.md', '---\norder: 2\nsection: The engine\nlayout: image-left\nimage: "[[map.png]]"\nminutes: 3\n---\n# How a light works\n\n- A **clockwork** drive\n- Wound every *four* hours\n  - by hand\n- Lens turns every 8 seconds\n\n## Notes\nPoint at the map. Mention the 1879 storm.\n')
      await set('Lighthouse talk/Slides/When it fails.md', '---\norder: 3\nsection: The engine\nminutes: 4\n---\n# When it fails\n\n1. The spring snaps\n2. The light stands still\n\n> Ships cannot tell it from a house lamp.\n\n## Speaker notes\nPause here.\n')
    })
    await sleep(700)
    await tab('Slides')
    assert.deepEqual(await view.locator('.cloudquill-group').allTextContents(), ['Opening', 'The engine'])
    await view.getByText('image-left · 3 min · map.png').waitFor()
    await tab('Overview')
    await view.getByText('9 of 10 minutes').waitFor()
    await view.getByText('Writers Day, 2027-03-01').waitFor()
    for (const [button, ext] of [['Export PowerPoint', 'pptx'], ['Export HTML slides', 'html']]) {
      await view.getByRole('button', { name: button }).click()
      const path = `Lighthouse talk/Exports/Lighthouse talk.${ext}`
      for (let i = 0; i < 100 && !(await page.evaluate(p => app.vault.data.has(p), path)); i++) await sleep(150)
      assert.ok(await page.evaluate(p => notices.includes(`Saved ${p}`), path), await page.evaluate(() => notices.slice(-3).join(' | ')))
      writeFileSync(`${out}talk-${label}.${ext}`, Buffer.from(await page.evaluate(p => bytes(p), path), 'base64'))
    }
    // Each paragraph must have one set of paragraph settings, or bullets break and PowerPoint may repair the file.
    const zip = await JSZip.loadAsync(readFileSync(`${out}talk-${label}.pptx`))
    for (const name of Object.keys(zip.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)))
      for (const [, para] of (await zip.file(name).async('string')).matchAll(/<a:p>([\s\S]*?)<\/a:p>/g))
        assert.ok((para.match(/<a:pPr\b/g) ?? []).length <= 1, `${name} has a paragraph with several pPr`)
    await page.screenshot({ path: `${shots}/${label}-talk.png` })
    // The book tabs come back for a book.
    await view.locator('select.cloudquill-pick').selectOption({ label: 'The Lighthouse Keeper' }); await sleep(300)
    assert.ok((await view.getByRole('tab').allTextContents()).includes('Chapters'))
  })

  await step(`${label}: the HTML slides work on their own`, async () => {
    const deck = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage()
    const deckErrors = []; deck.on('pageerror', e => deckErrors.push(String(e)))
    await deck.goto('file://' + `${out}talk-${label}.html`)
    assert.equal(await deck.locator('.slide').count(), 3)
    assert.equal(await deck.locator('.slide.active h1').textContent(), 'Keeping the light')
    await deck.keyboard.press('ArrowRight')
    assert.equal(await deck.locator('.slide.active h2').textContent(), 'How a light works')
    assert.equal(await deck.locator('.slide.active img').count(), 1)
    assert.equal(await deck.locator('.slide:visible').count(), 1, 'only the current slide may show')
    const box = await deck.locator('#stage').boundingBox()
    assert.ok(Math.abs(box.x + box.width / 2 - 640) < 2 && Math.abs(box.y + box.height / 2 - 360) < 2, 'slides are centred')
    await deck.keyboard.press('n')
    assert.match(await deck.locator('#notes').textContent(), /Point at the map/)
    await deck.screenshot({ path: `${shots}/${label}-deck.png` })
    await deck.keyboard.press('End'); assert.equal(await deck.locator('.slide.active h2').textContent(), 'When it fails')
    assert.equal(deck.url().split('#')[1], '3')
    assert.doesNotMatch(await deck.content(), /private reminder/)
    assert.deepEqual(deckErrors, [])
    await deck.close()
  })

  assert.deepEqual(errors, [])
  console.log('ok  ', `${label}: no errors in the console`)
}

try {
  await run(true)
  await run(false)
} finally { await browser.close(); server.close() }
