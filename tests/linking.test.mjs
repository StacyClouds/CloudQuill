// Drives wiki linking in Chrome at phone and desktop sizes, and checks that links export as their text.
// Usage: node tests/linking.test.mjs
import http from 'node:http'
import { readFileSync, mkdirSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import JSZip from 'jszip'

const out = new URL('./out/', import.meta.url).pathname, shots = new URL('./out/shots/', import.meta.url).pathname
mkdirSync(shots, { recursive: true })
const server = http.createServer((q, r) => { try { r.end(readFileSync(out + (q.url === '/' ? 'index.html' : q.url.slice(1)))) } catch { r.statusCode = 404; r.end() } }).listen(5179)
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined })
const step = async (name, fn) => { await fn(); console.log('ok  ', name) }
const sleep = ms => new Promise(r => setTimeout(r, ms))

/** The text of a PDF, read through each font's map from glyph numbers to characters. */
function pdfText(pdf) {
  const objects = new Map([...pdf.toString('latin1').matchAll(/(?:^|\n)(\d+) 0 obj\r?\n([\s\S]*?)endobj/g)].map(m => [m[1], m[2]]))
  const stream = body => { const m = body?.match(/stream\r?\n([\s\S]*?)\r?\nendstream/); if (!m) return ''; try { return inflateSync(Buffer.from(m[1], 'latin1')).toString('latin1') } catch { return m[1] } }
  const fonts = new Map()
  for (const body of objects.values()) for (const [, name, id] of body.matchAll(/\/(F\d+) (\d+) 0 R/g)) {
    const map = new Map(), cmap = stream(objects.get(objects.get(id)?.match(/\/ToUnicode (\d+) 0 R/)?.[1]))
    for (const [, from, , list] of cmap.matchAll(/<([0-9a-f]+)> <([0-9a-f]+)> \[([^\]]*)\]/gi))
      [...list.matchAll(/<([0-9a-f]*)>/gi)].forEach((u, n) => map.set(parseInt(from, 16) + n, String.fromCharCode(...(u[1].match(/.{4}/g) ?? []).map(h => parseInt(h, 16)))))
    fonts.set(name, map)
  }
  let text = '', font
  for (const body of objects.values())
    for (const [, name, array] of stream(body).matchAll(/\/(F\d+) [\d.]+ Tf|\[([^\]]*)\] TJ/g)) {
      if (name) { font = fonts.get(name); continue }
      for (const [, hex] of array.matchAll(/<([0-9a-f]+)>/gi))
        text += font?.size ? hex.match(/.{4}/g).map(h => font.get(parseInt(h, 16)) ?? '').join('') : Buffer.from(hex, 'hex').toString('latin1')
    }
  return text.replace(/\s+/g, ' ')
}

const entry = (type, aliases = '[]') => `---\ntype: ${type}\naliases: ${aliases}\nrelated: []\n---\n\n## Description\n\n`

async function run(mobile) {
  const label = mobile ? 'phone' : 'desktop'
  const page = await (await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: 2, hasTouch: mobile })).newPage()
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  page.on('console', m => m.type() === 'error' && !m.location().url.endsWith('favicon.ico') && errors.push(m.text() + ' ' + m.location().url))
  await page.goto('http://localhost:5179/')
  await page.evaluate(m => window.boot(m), mobile)
  const view = page.locator(`${mobile ? '#main' : '#right'} .cloudquill`)
  const dialog = page.getByRole('dialog'), options = page.getByRole('option'), note = page.getByLabel('Note')
  const tap = locator => mobile ? locator.tap() : locator.click()
  const add = (path, text) => page.evaluate(async ([path, text]) => {
    const parts = path.split('/')
    for (let i = 1; i < parts.length; i++) { const d = parts.slice(0, i).join('/'); if (!app.vault.getAbstractFileByPath(d)) await app.vault.createFolder(d) }
    await app.vault.create(path, text)
  }, [path, text])
  const read = path => page.evaluate(p => app.vault.data.get(p), path)
  const write = (path, text) => page.evaluate(([p, t]) => app.vault.modify(app.vault.getAbstractFileByPath(p), t), [path, text])
  const open = async (path, text) => {
    if (text != null) await write(path, text)
    await page.evaluate(p => app.workspace.openEditor(p), path)
    await note.evaluate(el => { el.focus(); el.setSelectionRange(el.value.length, el.value.length) })
  }
  const type = async text => { await note.pressSequentially(text); await sleep(50) }
  const select = words => note.evaluate((el, w) => { const at = el.value.indexOf(w); el.focus(); el.setSelectionRange(at, at + w.length) }, words)
  const cursorIn = word => note.evaluate((el, w) => { const at = el.value.indexOf(w) + 2; el.focus(); el.setSelectionRange(at, at) }, word)
  const noticed = start => page.waitForFunction(s => notices.some(n => n.startsWith(s)), start)
  const titles = () => options.evaluateAll(es => es.map(e => e.firstElementChild.firstChild.textContent.trim()))
  const closeModal = () => page.evaluate(() => document.querySelector('.modal').remove())

  await add('Tides/Series.md', '---\nkind: series\ntitle: Tides\n---\n')
  await add('Tides/Wiki/Disused train yard.md', entry('place', '[the yard, the sidings]'))
  await add('Tides/Wiki/Varra.md', entry('place', '[the island]'))
  await add('Tides/Keeper/Book.md', '---\nkind: book\ntitle: Keeper\nauthor: A. Writer\n---\n')
  await add('Tides/Keeper/Wiki/Harbour master Pell.md', entry('person'))
  await add('Tides/Keeper/Chapters/One.md', '')
  await add('Alone/Book.md', '---\nkind: book\ntitle: Alone\n---\n')
  await add('Alone/Wiki/Elsie.md', entry('person'))
  await add('Alone/Notes/Ideas.md', '')
  await add('Loose.md', '')
  const one = 'Tides/Keeper/Chapters/One.md'

  await step(`${label}: typing @ suggests the series' and the book's entries, with their types`, async () => {
    await open(one, '')
    await type('They reached @')
    await options.first().waitFor()
    assert.deepEqual((await options.allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim()), ['Disused train yard place', 'Harbour master Pell person', 'Varra place', 'Create new wiki entry'])
    await type('dsyrd')
    assert.deepEqual(await titles(), ['Disused train yard', "Create new wiki entry 'dsyrd'"])
    await page.screenshot({ path: `${shots}/${label}-suggest.png` })
    const box = await options.first().boundingBox()
    assert.ok(box.height >= (mobile ? 44 : 28) && box.x >= 0 && box.x + box.width <= page.viewportSize().width, 'suggestions must be easy to tap and on screen')
    await tap(options.first())
    assert.equal(await note.inputValue(), 'They reached [[Disused train yard]]')
  })

  await step(`${label}: choosing by an alias keeps the alias as the shown text`, async () => {
    await type(' near @the isl')
    await tap(options.filter({ hasText: 'the island' }).first())
    await type('.')
    assert.equal(await note.inputValue(), 'They reached [[Disused train yard]] near [[Varra|the island]].')
  })

  await step(`${label}: the trigger is left alone in email addresses, code, properties and other notes`, async () => {
    for (const [path, before, typed] of [[one, '', 'writer@va'], [one, '```\n', '@va'], [one, '', '@Bob. Then'], ['Loose.md', '', '@va']]) {
      await open(path, before); await type(typed)
      assert.equal(await options.count(), 0, path + ' ' + before + typed)
    }
    await open(one, '---\npov: \n---\n')
    await note.evaluate(el => el.setSelectionRange(9, 9)); await type('@va')
    assert.equal(await options.count(), 0, 'in properties')
  })

  await step(`${label}: only a book's own wiki is suggested outside a series`, async () => {
    await open('Alone/Notes/Ideas.md', '')
    await type('@')
    await options.first().waitFor()
    assert.deepEqual(await titles(), ['Elsie', 'Create new wiki entry'])
  })

  await step(`${label}: a new entry can be made while typing`, async () => {
    await open(one, '')
    await type('Past @Signal box')
    await tap(options.filter({ hasText: "Create new wiki entry 'Signal box'" }))
    assert.equal(await dialog.getByLabel('Name').inputValue(), 'Signal box')
    await dialog.locator('select').first().selectOption('place')
    await tap(dialog.getByRole('button', { name: 'Create' }))
    await dialog.waitFor({ state: 'detached' })
    assert.equal(await note.inputValue(), 'Past [[Signal box]]')
    assert.match(await read('Tides/Wiki/Signal box.md'), /type: "place"[\s\S]*## Significance/)
    await page.evaluate(() => app.vault.trash(app.vault.getAbstractFileByPath('Tides/Wiki/Signal box.md')))
  })

  await step(`${label}: the trigger and the vault's link style are settings`, async () => {
    await page.evaluate(() => { const tab = plugin.settingTab; document.body.append(tab.containerEl); tab.containerEl.id = 'settings'; tab.display() })
    await page.getByLabel('Wiki link trigger').fill(';;')
    await page.evaluate(() => { document.getElementById('settings').remove(); app.vault.config.useMarkdownLinks = true })
    await open(one, '')
    await type('@va')
    assert.equal(await options.count(), 0)
    await type(' ;;the isl')
    await tap(options.first())
    assert.equal(await note.inputValue(), '@va [the island](Tides/Wiki/Varra.md)')
    await page.evaluate(() => { plugin.settings.trigger = '@'; app.vault.config.useMarkdownLinks = false })
  })

  await step(`${label}: a selection is linked from the command, keeping its wording`, async () => {
    await open(one, 'They arrived at the place.')
    await select('the place')
    await page.evaluate(() => run('link-selection'))
    await dialog.getByLabel('Find').fill('train')
    await tap(options.filter({ hasText: 'Disused train yard' }))
    assert.equal(await note.inputValue(), 'They arrived at [[Disused train yard|the place]].')
  })

  await step(`${label}: the editor menu links the word under the cursor`, async () => {
    await open(one, 'Over at varra, later.')
    await cursorIn('varra')
    await note.dispatchEvent('contextmenu')
    await tap(page.getByRole('menuitem', { name: 'Link selection to wiki entry' }))
    await dialog.getByLabel('Find').fill('varra')
    await page.screenshot({ path: `${shots}/${label}-picker.png` })
    await tap(options.first())
    assert.equal(await note.inputValue(), 'Over at [[Varra|varra]], later.')
  })

  await step(`${label}: a selection can make a new entry, and a table row stays whole`, async () => {
    await open(one, '| Where |\n| --- |\n| old crane |')
    await select('old crane')
    await page.evaluate(() => run('link-selection'))
    await tap(options.filter({ hasText: 'Create new wiki entry' }))
    await dialog.getByLabel('Name').fill('Dock crane')
    await tap(dialog.getByRole('button', { name: 'Create' }))
    await dialog.waitFor({ state: 'detached' })
    assert.equal(await note.inputValue(), '| Where |\n| --- |\n| [[Dock crane\\|old crane]] |')
    await page.evaluate(() => app.vault.trash(app.vault.getAbstractFileByPath('Tides/Wiki/Dock crane.md')))
  })

  await step(`${label}: what is already a link is not linked again`, async () => {
    await open(one, 'At [[Varra]] now.')
    await cursorIn('Varra')
    await page.evaluate(() => run('link-selection'))
    await noticed('Select some plain text')
    assert.equal(await dialog.count(), 0)
  })

  const two = 'Tides/Keeper/Chapters/Two.md', notes = 'Tides/Keeper/Notes/Research.md', slide = 'Tides/Keeper/Slides/S.md'
  const chapter = '---\npov: Varra\n---\nVarra was grey. `Varra` [[Varra]] %% Varra %%\n\nHe left the island at dawn.\n'
  const findVarra = () => tap(view.getByRole('button', { name: 'Find unlinked mentions of Varra' }))
  await step(`${label}: unlinked mentions are listed and nothing changes without confirming`, async () => {
    await page.evaluate(() => app.workspace.closeEditor())
    await write(one, 'Nothing here but the Yardarm and Varrasque.')
    await add(two, chapter); await add(notes, 'VARRA and the sidings.'); await add(slide, '# Varra\n')
    await sleep(300)
    await page.evaluate(() => plugin.openView('Tides/Keeper/Book.md'))
    await view.getByRole('tab', { name: 'Wiki' }).click()
    await findVarra()
    await dialog.getByRole('checkbox').first().waitFor()
    assert.equal(await dialog.getByRole('checkbox').count(), 4)
    assert.match(await dialog.innerText(), /He left the island at dawn/)
    assert.ok(await dialog.getByRole('button', { name: 'Link selected' }).isDisabled())
    await page.screenshot({ path: `${shots}/${label}-mentions.png` })
    const box = await dialog.boundingBox()
    assert.ok(box.x >= 0 && box.x + box.width <= page.viewportSize().width)
    await tap(dialog.getByRole('button', { name: 'Link all in this book' }))
    await closeModal()
    assert.equal(await read(two), chapter)
  })

  await step(`${label}: only ticked mentions are linked`, async () => {
    await findVarra()
    await tap(dialog.getByRole('checkbox', { name: /He left/ }))
    await tap(dialog.getByRole('button', { name: 'Link selected' }))
    await noticed('Linked 1 mention')
    assert.equal(await read(two), chapter.replace('the island', '[[Varra|the island]]'))
    await page.waitForFunction(() => document.querySelectorAll('.modal input[type=checkbox]').length === 3)
    await closeModal()
  })

  await step(`${label}: all entries are scanned together, grouped, and linked after confirming`, async () => {
    await page.evaluate(() => run('find-mentions'))
    await dialog.getByRole('checkbox').first().waitFor()
    assert.deepEqual((await dialog.getByRole('heading').allInnerTexts()).map(x => x.toLowerCase()), ['disused train yard (1)', 'varra (3)'])
    await tap(dialog.getByRole('button', { name: 'Link all in this book' }))
    await tap(dialog.getByRole('button', { name: 'Confirm: link all 4' }))
    await dialog.getByText('No unlinked mentions').waitFor()
    assert.equal(await read(notes), '[[Varra|VARRA]] and [[Disused train yard|the sidings]].')
    assert.equal(await read(slide), '# [[Varra]]\n')
    assert.match(await read(two), /^---\npov: Varra\n---\n\[\[Varra\]\] was grey\. `Varra` \[\[Varra\]\] %% Varra %%/)
    await closeModal()
    await sleep(100)
    const links = await page.evaluate(() => Object.keys(app.metadataCache.resolvedLinks).filter(k => app.metadataCache.resolvedLinks[k]['Tides/Wiki/Varra.md']))
    assert.ok([two, notes, slide].every(p => links.includes(p)), 'the graph does not see every mention')
  })

  await step(`${label}: a note changed since it was searched is left alone`, async () => {
    await write(notes, 'Varra.')
    await page.evaluate(() => run('find-mentions'))
    await tap(dialog.getByRole('checkbox').first())
    // The same letters now sit at the same place, but inside a longer word.
    await write(notes, 'Varrasque.')
    await tap(dialog.getByRole('button', { name: 'Link selected' }))
    await noticed('Linked 0 mentions')
    assert.equal(await read(notes), 'Varrasque.')
    await closeModal()
  })

  await step(`${label}: links export as their shown text`, async () => {
    const text = 'They reached [[Disused train yard|the place]]. Then [[Disused train yard]] fell quiet, by [the depot](Tides/Wiki/Disused%20train%20yard.md).\n\n| Where |\n| --- |\n| [[Disused train yard\\|the ramp]] |\n'
    await add('Out/Book.md', '---\nkind: book\ntitle: Out\n---\n'); await add('Out/Chapters/A.md', text)
    await add('Deck/Talk.md', '---\nkind: book\ntype: talk\ntitle: Deck\n---\n'); await add('Deck/Slides/0.md', '# Welcome\n'); await add('Deck/Slides/A.md', '# Yard\n\n' + text + '\n## Notes\n\nSay [[Disused train yard|the spot]] and [[Varra]].\n')
    await sleep(500)
    const made = async (book, button, ext) => {
      await page.evaluate(b => plugin.openView(b), book)
      await view.getByRole('tab', { name: 'Overview' }).click()
      await view.getByRole('button', { name: button }).click()
      const name = book.split('/')[0], path = `${name}/Exports/${name}.${ext}`
      await page.waitForFunction(p => app.vault.data.has(p), path, { timeout: 30000 })
      return Buffer.from(await page.evaluate(p => bytes(p), path), 'base64')
    }
    const zipped = async (data, match) => { const z = await JSZip.loadAsync(data); return (await Promise.all(Object.keys(z.files).filter(n => match.test(n)).map(n => z.file(n).async('string')))).join(' ') }
    const plain = s => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ')
    const pptx = await made('Deck/Talk.md', 'Export PowerPoint', 'pptx')
    const shown = {
      EPUB: plain(await zipped(await made('Out/Book.md', 'Export EPUB', 'epub'), /chapter\d+\.xhtml$/)),
      PDF: pdfText(await made('Out/Book.md', 'Export PDF', 'pdf')),
      PowerPoint: plain(await zipped(pptx, /ppt\/(slides|notesSlides)\/\w+\d+\.xml$/)),
      'HTML slides': plain((await made('Deck/Talk.md', 'Export HTML slides', 'html')).toString().replace(/<(style|script)[\s\S]*?<\/\1>/g, '')),
    }
    for (const [format, s] of Object.entries(shown)) {
      for (const words of ['reached the place.', 'Disused train yard fell quiet', 'the depot', 'the ramp']) assert.ok(s.includes(words), `${format} lacks "${words}": ${s.slice(0, 600)}`)
      for (const mark of ['[[', ']]', '.md']) assert.ok(!s.includes(mark), `${format} shows ${mark}`)
    }
    assert.ok(shown.PowerPoint.includes('the spot and Varra'), 'speaker notes')
  })

  assert.deepEqual(errors, [])
  console.log('ok  ', `${label}: no errors in the console`)
}

try {
  await run(true)
  await run(false)
} finally { await browser.close(); server.close() }
