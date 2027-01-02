import { ItemView, Modal, Notice, Platform, Setting, TFile, debounce, setIcon, type App, type ViewStateResult, type WorkspaceLeaf } from 'obsidian'
import {
  addImage, appearsAcross, countWords, findSeries, wikiScope, createBook, createItem, crossRefs, changeType, removeBook, fileCount, findBooks, frontmatter, items, linkTarget, move, setCover, wikiType,
  ORDERED, WIKI_TYPES, PROJECT_TYPES, sectionsFor, type Area, type Book, type ProjectType, type Section,
} from './book'
import { exportBook, exportTalk } from './exporting'
import { MentionsModal } from './linking'
import type Cloudquill from './main'

export const VIEW_TYPE = 'cloudquill'
type Tab = 'overview' | Section
const TAB: Record<Section, [string, string]> = {
  chapters: ['Chapters', 'file-text'], arc: ['Arc', 'trending-up'], slides: ['Slides', 'presentation'],
  wiki: ['Wiki', 'library'], notes: ['Notes', 'sticky-note'], artwork: ['Artwork', 'image'],
}
/** A story has an arc; other books have an outline. */
const tabsFor = (book: Book): [Tab, string, string][] => [
  ['overview', 'Overview', book.type === 'talk' ? 'mic' : 'book-open'],
  ...sectionsFor(book.type).map((s): [Tab, string, string] => [s, s === 'arc' && book.type !== 'fiction' ? 'Outline' : TAB[s][0], TAB[s][1]]),
]
const SINGULAR: Record<Section, string> = { chapters: 'chapter', arc: 'beat', slides: 'slide', wiki: 'entry', notes: 'note', artwork: 'image' }
const AREAS: Record<Area, [string, string]> = {
  chapters: ['chapter', 'chapters'], arc: ['beat', 'beats'], slides: ['slide', 'slides'], wiki: ['entry', 'entries'], notes: ['note', 'notes'], artwork: ['image', 'images'], otherBooks: ['note in another book', 'notes in other books'], elsewhere: ['other note', 'other notes'],
}
const count = (n: number, [one, many]: [string, string]) => `${n} ${n === 1 ? one : many}`
const STATUSES = ['idea', 'draft', 'revised', 'done', 'cut']

export class BookView extends ItemView {
  private bookPath = ''
  private tab: Tab = 'overview'
  private words = new Map<string, { mtime: number; words: number }>()
  private busy = false
  private expanded = new Set<string>()
  private wikiFilter = 'all'
  private wikiQuery = ''
  private readonly refresh = debounce(() => void this.render(), 400, true)

  constructor(leaf: WorkspaceLeaf, private plugin: Cloudquill) { super(leaf) }
  getViewType() { return VIEW_TYPE }
  getDisplayText() { return this.book()?.title ?? 'Book' }
  getIcon() { return 'book-open' }

  getState() { return { book: this.bookPath, tab: this.tab } }
  async setState(state: { book?: string; tab?: Tab }, result: ViewStateResult) {
    if (state.book) this.bookPath = state.book
    if (state.tab) this.tab = state.tab
    await this.render()
    return super.setState(state, result)
  }

  async onOpen() {
    this.contentEl.addClass('cloudquill')
    this.registerEvent(this.app.metadataCache.on('resolved', this.refresh))
    for (const e of ['create', 'delete', 'rename'] as const) this.registerEvent(this.app.vault.on(e as 'create', this.refresh))
    await this.render()
  }

  private book(): Book | undefined {
    const books = findBooks(this.app)
    return books.find(b => b.file.path === this.bookPath) ?? books[0]
  }

  private async render() {
    const el = this.contentEl
    const scroll = el.scrollTop
    const book = this.book()
    el.empty()
    if (!book) return this.renderWelcome(el)
    // A new book's properties are read a moment after it is made, so keep asking for it until then.
    if (!this.app.vault.getAbstractFileByPath(this.bookPath)) this.bookPath = book.file.path
    this.button(el, 'New book or talk', 'plus', () => this.plugin.newBook()).addClass('cloudquill-new')

    const books = findBooks(this.app)
    if (books.length > 1) {
      const picker = el.createEl('label', { cls: 'cloudquill-picker' })
      picker.createSpan({ cls: 'cloudquill-muted', text: 'Book or talk' })
      const field = picker.createDiv({ cls: 'cloudquill-field' })
      const pick = field.createEl('select', { cls: 'cloudquill-pick' })
      setIcon(field.createSpan({ cls: 'cloudquill-arrow' }), 'chevron-down')
      for (const b of books) pick.createEl('option', { text: b.series ? `${b.series.title}${b.number ? ` ${b.number}` : ''}: ${b.title}` : b.title, value: b.file.path }).selected = b.file.path === book.file.path
      pick.onchange = () => { this.bookPath = pick.value; void this.render() }
    }
    const available = tabsFor(book)
    if (!available.some(t => t[0] === this.tab)) this.tab = 'overview'
    const tabs = el.createDiv({ cls: 'cloudquill-tabs', attr: { role: 'tablist' } })
    for (const [id, label, icon] of available) {
      const b = tabs.createEl('button', { attr: { role: 'tab', 'aria-selected': String(id === this.tab) } })
      setIcon(b.createSpan(), icon); b.createSpan({ text: label })
      b.onclick = () => { this.tab = id; void this.render(); this.app.workspace.requestSaveLayout() }
    }
    const body = el.createDiv({ cls: 'cloudquill-body', attr: { role: 'tabpanel' } })
    if (this.tab === 'overview') await this.renderOverview(body, book)
    else if (this.tab === 'artwork') this.renderArtwork(body, book)
    else await this.renderList(body, book, this.tab)
    el.scrollTop = scroll
  }

  private renderWelcome(el: HTMLElement) {
    el.createEl('h3', { text: 'Start a book or talk' })
    el.createEl('p', { cls: 'cloudquill-muted', text: 'Each project is kept as ordinary notes in this vault: one folder, with a folder each for its chapters or slides, outline, wiki, notes and artwork.' })
    const b = el.createEl('button', { cls: 'mod-cta', text: 'New book or talk' })
    b.onclick = () => this.plugin.newBook()
  }

  private async wordsIn(file: TFile) {
    const known = this.words.get(file.path)
    if (known?.mtime === file.stat.mtime) return known.words
    const words = countWords(await this.app.vault.cachedRead(file))
    this.words.set(file.path, { mtime: file.stat.mtime, words })
    return words
  }

  private head(el: HTMLElement, book: Book) {
    const cover = linkTarget(this.app, book.cover, book.file.path)
    const head = el.createDiv({ cls: 'cloudquill-head' })
    if (cover) head.createEl('img', { cls: 'cloudquill-cover', attr: { src: this.app.vault.getResourcePath(cover), alt: 'Cover' } })
    const titles = head.createDiv()
    titles.createEl('h2', { text: book.title })
    const sub = [book.author, book.type === 'talk' ? [book.event, book.date].filter(Boolean).join(', ') : ''].filter(Boolean).join(' · ')
    if (sub) titles.createDiv({ cls: 'cloudquill-muted', text: sub })
    if (book.series) titles.createDiv({ cls: 'cloudquill-muted', text: `${book.number ? `Book ${book.number} of ` : 'Part of '}${book.series.title}` })
    else if (book.type !== 'fiction') titles.createDiv({ cls: 'cloudquill-muted', text: PROJECT_TYPES[book.type] })
    const stats = el.createDiv({ cls: 'cloudquill-stats' })
    return (value: string, label: string) => { const s = stats.createDiv(); s.createDiv({ cls: 'value', text: value }); s.createDiv({ cls: 'label', text: label }) }
  }

  private progress(el: HTMLElement, done: number, target: number, unit: string, label: string) {
    if (target <= 0) return
    const pct = Math.min(100, Math.round(done / target * 100))
    const bar = el.createDiv({ cls: 'cloudquill-progress' })
    bar.createEl('progress', { attr: { max: '100', value: String(pct), 'aria-label': label } })
    bar.createSpan({ text: `${done.toLocaleString()} of ${target.toLocaleString()} ${unit}` })
  }

  private renderTalkOverview(el: HTMLElement, book: Book) {
    const slides = items(this.app, book, 'slides')
    const minutes = slides.reduce((n, s) => n + (Number(frontmatter(this.app, s).minutes) || 0), 0)
    const sections = new Set(slides.map(s => String(frontmatter(this.app, s).section ?? '')).filter(Boolean))
    const stat = this.head(el, book)
    stat(String(slides.length), slides.length === 1 ? 'slide' : 'slides')
    stat(String(minutes), minutes === 1 ? 'minute' : 'minutes')
    stat(String(sections.size), sections.size === 1 ? 'section' : 'sections')
    this.progress(el, minutes, book.target, 'minutes', 'Planned time against the slot')
    const actions = el.createDiv({ cls: 'cloudquill-actions' })
    this.button(actions, 'Edit abstract', 'pencil', () => this.openNote(book.file))
    this.button(actions, 'Export PowerPoint', 'presentation', () => this.export(book, 'pptx'))
    this.button(actions, 'Export HTML slides', 'globe', () => this.export(book, 'html'))
    this.manage(el, book)
  }

  private async renderOverview(el: HTMLElement, book: Book) {
    if (book.type === 'talk') return this.renderTalkOverview(el, book)
    const chapters = items(this.app, book, 'chapters')
    const counts = await Promise.all(chapters.map(c => this.wordsIn(c)))
    const total = counts.reduce((a, b) => a + b, 0)
    const stat = this.head(el, book)
    stat(total.toLocaleString(), 'words')
    stat(String(chapters.length), chapters.length === 1 ? 'chapter' : 'chapters')
    stat(String(items(this.app, book, 'wiki').length), 'wiki entries')
    this.progress(el, total, book.target, 'words', 'Progress to word target')
    const status = new Map<string, number>()
    for (const c of chapters) { const s = String(frontmatter(this.app, c).status || 'idea'); status.set(s, (status.get(s) ?? 0) + 1) }
    if (status.size) el.createDiv({ cls: 'cloudquill-muted', text: [...status].map(([s, n]) => `${n} ${s}`).join(' · ') })

    const actions = el.createDiv({ cls: 'cloudquill-actions' })
    this.button(actions, book.type === 'fiction' ? 'Edit premise and synopsis' : 'Edit purpose and outline', 'pencil', () => this.openNote(book.file))
    this.button(actions, 'Export EPUB', 'book', () => this.export(book, 'epub'))
    this.button(actions, 'Export PDF', 'file-down', () => this.export(book, 'pdf'))
    this.manage(el, book)
  }

  /** Changes to the project itself, kept apart from the everyday actions. */
  private manage(el: HTMLElement, book: Book) {
    const actions = el.createDiv({ cls: 'cloudquill-actions cloudquill-manage' })
    this.button(actions, 'Change type', 'shapes', () => new TypeModal(this.app, book.type, async type => {
      await changeType(this.app, book, type)
      this.bookPath = book.file.path // the main note may have been renamed
      await this.render()
    }).open())
    this.button(actions, 'Remove', 'trash-2', () => new RemoveModal(this.app, book, fileCount(this.app, book), () => removeBook(this.app, book)).open())
  }

  private async renderList(el: HTMLElement, book: Book, section: Section) {
    if (section === 'wiki') return this.renderWiki(el, book)
    const list = items(this.app, book, section)
    const top = el.createDiv({ cls: 'cloudquill-actions' })
    this.button(top, `New ${SINGULAR[section]}`, 'plus', () => new NameModal(this.app, `New ${SINGULAR[section]}`, async name => {
      const file = await createItem(this.app, book, section, name)
      this.tab = section
      this.openNote(file)
    }).open(), true)
    if (!list.length) { el.createEl('p', { cls: 'cloudquill-muted', text: `No ${section === 'arc' ? 'beats' : section} yet.` }); return }

    const ul = el.createEl('ul', { cls: 'cloudquill-list' })
    // Group chapters only once a book uses parts or front and back matter.
    const grouped = section === 'chapters' && list.some(f => { const x = frontmatter(this.app, f); return x.matter === 'front' || x.matter === 'back' || String(x.part ?? '').trim() })
    let act: string | undefined
    let total = 0
    for (const [n, file] of list.entries()) {
      const fm = frontmatter(this.app, file)
      if (section === 'arc' && String(fm.act ?? '') !== act) {
        act = String(fm.act ?? '')
        ul.createEl('li', { cls: 'cloudquill-group', text: act ? (book.type === 'fiction' ? `Act ${act}` : `Part ${act}`) : book.type === 'fiction' ? 'No act' : 'No part' })
      }
      if (section === 'chapters' && grouped) {
        const group = fm.matter === 'front' ? 'Front matter' : fm.matter === 'back' ? 'Back matter' : String(fm.part ?? '').trim()
        if (group !== act) { act = group; ul.createEl('li', { cls: 'cloudquill-group', text: group || 'No part' }) }
      }
      if (section === 'slides' && String(fm.section ?? '') !== act) {
        act = String(fm.section ?? '')
        ul.createEl('li', { cls: 'cloudquill-group', text: act || 'No section' })
      }
      const li = ul.createEl('li', { cls: 'cloudquill-item' })
      const main = li.createEl('button', { cls: 'cloudquill-open' })
      if (ORDERED.includes(section)) main.createSpan({ cls: 'cloudquill-num', text: String(n + 1) })
      const text = main.createDiv({ cls: 'cloudquill-text' })
      text.createDiv({ cls: 'cloudquill-title', text: file.basename })
      main.onclick = () => this.openNote(file)
      const meta: string[] = []
      if (section === 'chapters') {
        const w = await this.wordsIn(file); total += w
        meta.push(`${w.toLocaleString()} words`)
        const pov = linkTarget(this.app, fm.pov, file.path)
        if (pov) meta.push(`POV ${pov.basename}`)
      } else if (section === 'slides') {
        const image = linkTarget(this.app, fm.image, file.path)
        const minutes = Number(fm.minutes) || 0
        meta.push(...[String(fm.layout || '').trim(), minutes ? `${minutes} min` : '', image ? image.name : ''].filter(Boolean))
        if (fm.hidden === true) meta.push('hidden')
      } else if (section === 'arc') {
        const ch = linkTarget(this.app, fm.chapter, file.path)
        meta.push(ch ? `In ${ch.basename}` : 'No chapter yet')
      }
      if (meta.length) text.createDiv({ cls: 'cloudquill-muted', text: meta.join(' · ') })
      if (section === 'chapters') {
        const s = li.createEl('select', { cls: 'dropdown cloudquill-status', attr: { 'aria-label': `Status of ${file.basename}` } })
        const current = String(fm.status || 'idea')
        for (const v of new Set([...STATUSES, current])) s.createEl('option', { text: v, value: v }).selected = v === current
        s.onchange = () => this.app.fileManager.processFrontMatter(file, f => { f.status = s.value })
      }
      if (ORDERED.includes(section)) {
        const up = this.iconButton(li, 'chevron-up', `Move ${file.basename} up`, () => move(this.app, book, section, file, -1))
        const down = this.iconButton(li, 'chevron-down', `Move ${file.basename} down`, () => move(this.app, book, section, file, 1))
        up.disabled = n === 0; down.disabled = n === list.length - 1
      }
      if (section === 'notes') this.crossRefs(ul, li, book, file)
    }
    if (section === 'chapters') el.createDiv({ cls: 'cloudquill-muted cloudquill-total', text: `${total.toLocaleString()} words in all` })
  }

  /** People, places, events, technology, sources and any other kind of entry, all cross-referenced. */
  private renderWiki(el: HTMLElement, book: Book) {
    const entries = items(this.app, book, 'wiki')
    const types = [...new Set([...WIKI_TYPES, ...this.plugin.extraWikiTypes(), ...entries.map(e => wikiType(this.app, e))])]
    const top = el.createDiv({ cls: 'cloudquill-actions' })
    this.button(top, 'New entry', 'plus', () => new EntryModal(this.app, types, this.wikiFilter === 'all' ? 'person' : this.wikiFilter, book.series?.title, async (name, type, scope) => {
      this.openNote(await createItem(this.app, book, 'wiki', name, type, scope))
    }).open(), true)
    if (entries.length) this.button(top, 'Find unlinked mentions', 'search', () => new MentionsModal(this.app, book).open())
    if (!entries.length) {
      el.createEl('p', { cls: 'cloudquill-muted', text: 'No entries yet. Make one for each person, place, event, technology or source, then link them with [[Name]] from chapters, notes and other entries.' })
      return
    }
    const search = el.createEl('input', { cls: 'cloudquill-search', attr: { type: 'search', placeholder: 'Search the wiki', 'aria-label': 'Search the wiki' } })
    search.value = this.wikiQuery
    const chips = el.createDiv({ cls: 'cloudquill-chips', attr: { role: 'group', 'aria-label': 'Show type' } })
    const counts = new Map<string, number>()
    for (const e of entries) counts.set(wikiType(this.app, e), (counts.get(wikiType(this.app, e)) ?? 0) + 1)
    for (const t of ['all', ...types.filter(t => counts.has(t))]) {
      const c = chips.createEl('button', { text: `${t === 'all' ? 'All' : t[0].toUpperCase() + t.slice(1)} ${t === 'all' ? entries.length : counts.get(t)}`, attr: { 'aria-pressed': String(t === this.wikiFilter) } })
      c.onclick = () => { this.wikiFilter = t; void this.render() }
    }
    const ul = el.createEl('ul', { cls: 'cloudquill-list' })
    const rows: [HTMLElement, string, TFile][] = []
    for (const file of entries) {
      const type = wikiType(this.app, file)
      if (this.wikiFilter !== 'all' && type !== this.wikiFilter) continue
      const fm = frontmatter(this.app, file)
      const li = ul.createEl('li', { cls: 'cloudquill-item' })
      const main = li.createEl('button', { cls: 'cloudquill-open' })
      const text = main.createDiv({ cls: 'cloudquill-text' })
      const title = text.createDiv({ cls: 'cloudquill-title', text: file.basename })
      title.createSpan({ cls: 'cloudquill-type', text: type })
      const scope = wikiScope(book, file)
      if (book.series) title.createSpan({ cls: `cloudquill-type cloudquill-scope-${scope}`, text: scope === 'series' ? 'series' : 'this book' })
      main.onclick = () => this.openNote(file)
      const refs = crossRefs(this.app, book, file).mentionedIn
      const across = appearsAcross(this.app, book, file)
      const where = across.map(a => a.book === book || a.book.file.path === book.file.path
        ? `Chapters ${a.chapters.join(', ')}` : `${a.book.title}: ${a.chapters.join(', ')}`)
      const meta = [fm.role ? String(fm.role) : '', fm.date ? String(fm.date) : '',
        where.length ? where.join(' · ') : 'Not in a chapter yet',
        ...[...refs].filter(([a]) => a !== 'chapters' && a !== 'otherBooks').map(([a, fs]) => count(fs.length, AREAS[a]))].filter(Boolean)
      text.createDiv({ cls: 'cloudquill-muted', text: meta.join(' · ') })
      const aliases = Array.isArray(fm.aliases) ? fm.aliases.join(' ') : String(fm.aliases ?? '')
      rows.push([li, `${file.basename} ${aliases} ${type}`.toLowerCase(), file])
      this.iconButton(li, 'search', `Find unlinked mentions of ${file.basename}`, () => new MentionsModal(this.app, book, file.path).open())
      this.crossRefs(ul, li, book, file)
    }
    const apply = () => {
      const q = this.wikiQuery = search.value.trim().toLowerCase()
      for (const [li, hay, file] of rows) {
        const show = !q || hay.includes(q)
        li.toggleAttribute('hidden', !show)
        li.nextElementSibling?.classList.contains('cloudquill-refs') && li.nextElementSibling.toggleAttribute('hidden', !show || !this.expanded.has(file.path))
      }
    }
    search.oninput = apply
    apply()
  }

  /** A button that shows, under the row, everything linking to this note and everything it links to. */
  private crossRefs(ul: HTMLElement, li: HTMLElement, book: Book, file: TFile) {
    const refs = crossRefs(this.app, book, file)
    const total = [...refs.mentionedIn.values(), ...refs.linksTo.values()].reduce((n, l) => n + l.length, 0)
    const panel = ul.createEl('li', { cls: 'cloudquill-refs' })
    const open = this.expanded.has(file.path)
    panel.toggleAttribute('hidden', !open)
    const toggle = this.iconButton(li, 'link', `Links for ${file.basename} (${total})`, () => {
      const now = !this.expanded.has(file.path)
      if (now) this.expanded.add(file.path); else this.expanded.delete(file.path)
      panel.toggleAttribute('hidden', !now)
      toggle.setAttribute('aria-expanded', String(now))
    })
    toggle.setAttribute('aria-expanded', String(open))
    toggle.createSpan({ cls: 'cloudquill-count', text: String(total) })
    if (!total) { panel.createDiv({ cls: 'cloudquill-muted', text: 'Nothing links here yet, and this links to nothing. Type [[ in any note to link it.' }); return }
    for (const [label, groups] of [['Mentioned in', refs.mentionedIn], ['Links to', refs.linksTo]] as const) {
      if (!groups.size) continue
      panel.createDiv({ cls: 'cloudquill-group', text: label })
      for (const area of ['chapters', 'otherBooks', 'arc', 'wiki', 'notes', 'artwork', 'elsewhere'] as Area[]) {
        const files = groups.get(area)
        if (!files) continue
        const row = panel.createDiv({ cls: 'cloudquill-refrow' })
        row.createSpan({ cls: 'cloudquill-muted', text: `${AREAS[area][1][0].toUpperCase()}${AREAS[area][1].slice(1)}: ` })
        for (const f of files) {
          const other = area === 'otherBooks' ? findBooks(this.app).find(x => f.path.startsWith(x.folder + '/')) : undefined
          const b = row.createEl('button', { cls: 'cloudquill-chip', text: area === 'wiki' ? `${f.basename} (${wikiType(this.app, f)})` : other ? `${other.title}: ${f.basename}` : f.basename })
          b.onclick = () => this.openNote(f)
        }
      }
    }
  }

  private renderArtwork(el: HTMLElement, book: Book) {
    const top = el.createDiv({ cls: 'cloudquill-actions' })
    const input = top.createEl('input', { attr: { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp,image/svg+xml', multiple: '' } })
    input.hide()
    input.onchange = async () => {
      for (const f of Array.from(input.files ?? [])) await addImage(this.app, book, f.name, await f.arrayBuffer())
      input.value = ''
    }
    this.button(top, 'Add images', 'plus', () => input.click(), true)
    const images = items(this.app, book, 'artwork')
    if (!images.length) { el.createEl('p', { cls: 'cloudquill-muted', text: 'No images yet. They are stored in the Artwork folder, and you can put one in a chapter with ![[name.jpg]].' }); return }
    const cover = linkTarget(this.app, book.cover, book.file.path)
    const grid = el.createDiv({ cls: 'cloudquill-grid' })
    for (const img of images) {
      const card = grid.createDiv({ cls: 'cloudquill-card' })
      const open = card.createEl('button', { cls: 'cloudquill-thumb', attr: { 'aria-label': `Open ${img.name}` } })
      open.createEl('img', { attr: { src: this.app.vault.getResourcePath(img), alt: '', loading: 'lazy' } })
      open.onclick = () => this.openNote(img)
      card.createDiv({ cls: 'cloudquill-caption', text: img.basename })
      const isCover = cover?.path === img.path
      const b = card.createEl('button', { text: isCover ? 'Cover' : 'Use as cover', attr: { 'aria-pressed': String(isCover) } })
      b.disabled = isCover
      b.onclick = () => setCover(this.app, book, img)
    }
  }

  private async export(book: Book, format: 'epub' | 'pdf' | 'pptx' | 'html') {
    if (this.busy) return
    this.busy = true
    const working = new Notice(`Making ${format === 'pptx' ? 'PowerPoint' : format.toUpperCase()}…`, 0)
    try {
      const { path, failures } = format === 'pptx' || format === 'html' ? await exportTalk(this.app, book, format)
        : await exportBook(this.app, book, format, this.plugin.settings.pageSize, this.plugin.settings.contents)
      working.hide()
      new Notice(`Saved ${path}`)
      if (failures) new Notice(`${failures} ${failures === 1 ? 'diagram' : 'diagrams'} could not be drawn and ${failures === 1 ? 'was' : 'were'} kept as code. Check the Mermaid in ${failures === 1 ? 'it' : 'them'}.`, 10000)
    } catch (e) {
      working.hide()
      console.error('Cloudquill export failed', e)
      new Notice(`Export failed: ${e instanceof Error ? e.message : String(e)}`, 8000)
    } finally { this.busy = false }
  }

  private openNote(file: TFile) {
    // On a phone this view fills the screen, so open notes in their own tab.
    void this.app.workspace.getLeaf(Platform.isMobile ? 'tab' : false).openFile(file)
  }

  private button(parent: HTMLElement, label: string, icon: string, run: () => unknown, cta = false) {
    const b = parent.createEl('button', { cls: cta ? 'mod-cta' : '' })
    setIcon(b.createSpan(), icon); b.createSpan({ text: label })
    b.onclick = () => void run()
    return b
  }

  private iconButton(parent: HTMLElement, icon: string, label: string, run: () => unknown) {
    const b = parent.createEl('button', { cls: 'clickable-icon cloudquill-icon', attr: { 'aria-label': label } })
    setIcon(b, icon)
    b.onclick = () => void run()
    return b
  }
}

export class NameModal extends Modal {
  constructor(app: App, private heading: string, private done: (name: string, extra: string) => Promise<unknown>, private extraLabel?: string) { super(app) }
  onOpen() {
    this.titleEl.setText(this.heading)
    let name = '', extra = ''
    const submit = async () => {
      if (!name.trim()) return
      try { await this.done(name.trim(), extra.trim()); this.close() }
      catch (e) { new Notice(e instanceof Error ? e.message : String(e)) }
    }
    new Setting(this.contentEl).setName('Name').addText(t => {
      t.onChange(v => { name = v })
      t.inputEl.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); void submit() } })
      window.setTimeout(() => t.inputEl.focus(), 50)
    })
    if (this.extraLabel) new Setting(this.contentEl).setName(this.extraLabel).addText(t => t.onChange(v => { extra = v }))
    new Setting(this.contentEl).addButton(b => b.setButtonText('Create').setCta().onClick(submit))
  }
  onClose() { this.contentEl.empty() }
}

export class EntryModal extends Modal {
  constructor(app: App, private types: string[], private type: string, private series: string | undefined,
    private done: (name: string, type: string, scope: 'series' | 'book') => Promise<unknown>, private start = '') { super(app) }
  onOpen() {
    this.titleEl.setText('New wiki entry')
    let name = this.start, type = this.type, scope: 'series' | 'book' = this.series ? 'series' : 'book'
    const submit = async () => {
      if (!name.trim()) return
      try { await this.done(name.trim(), type, scope); this.close() } catch (e) { new Notice(e instanceof Error ? e.message : String(e)) }
    }
    new Setting(this.contentEl).setName('Name').addText(t => {
      t.onChange(v => { name = v })
      t.inputEl.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); void submit() } })
      t.setValue(name)
      window.setTimeout(() => t.inputEl.focus(), 50)
    })
    new Setting(this.contentEl).setName('Type').addDropdown(d => {
      for (const t of this.types) d.addOption(t, t[0].toUpperCase() + t.slice(1))
      d.setValue(type).onChange(v => { type = v })
    })
    if (this.series) new Setting(this.contentEl).setName('Shared with').addDropdown(d => {
      d.addOption('series', `Every book in ${this.series}`).addOption('book', 'This book only')
      d.setValue(scope).onChange(v => { scope = v as 'series' | 'book' })
    })
    new Setting(this.contentEl).addButton(b => b.setButtonText('Create').setCta().onClick(submit))
  }
  onClose() { this.contentEl.empty() }
}

class TypeModal extends Modal {
  constructor(app: App, private type: ProjectType, private done: (type: ProjectType) => Promise<unknown>) { super(app) }
  onOpen() {
    this.titleEl.setText('Change type')
    let type = this.type
    this.contentEl.createEl('p', { text: 'Your files stay where they are. A talk shows slides instead of chapters and an arc, so those are hidden, not deleted.' })
    new Setting(this.contentEl).setName('Type').addDropdown(d => {
      for (const [k, label] of Object.entries(PROJECT_TYPES)) d.addOption(k, label)
      d.setValue(type).onChange(x => { type = x as ProjectType })
    })
    new Setting(this.contentEl).addButton(b => b.setButtonText('Change').setCta().onClick(async () => {
      try { if (type !== this.type) await this.done(type); this.close() }
      catch (e) { new Notice(e instanceof Error ? e.message : String(e)) }
    }))
  }
  onClose() { this.contentEl.empty() }
}

class RemoveModal extends Modal {
  constructor(app: App, private book: Book, private files: number, private done: () => Promise<unknown>) { super(app) }
  onOpen() {
    this.titleEl.setText(`Remove “${this.book.title}”?`)
    this.contentEl.createEl('p', { text: `The folder “${this.book.folder || '/'}” and everything in it (${count(this.files, ['file', 'files'])}, including exports) goes to the trash.` })
    new Setting(this.contentEl)
      .addButton(b => b.setButtonText('Cancel').onClick(() => this.close()))
      .addButton(b => b.setButtonText('Move to trash').setWarning().onClick(async () => {
        try { await this.done(); this.close() }
        catch (e) { new Notice(e instanceof Error ? e.message : String(e), 8000) }
      }))
  }
  onClose() { this.contentEl.empty() }
}

export class NewBookModal extends Modal {
  constructor(app: App, private opened: (file: TFile) => void) { super(app) }
  onOpen() {
    this.titleEl.setText('New book or talk')
    const v = { title: '', author: '', series: '' }
    let type: ProjectType = 'fiction'
    const submit = async () => {
      if (!v.title.trim()) return
      try { this.opened(await createBook(this.app, v.title.trim(), v.author.trim(), type === 'talk' ? '' : v.series, type)); this.close() }
      catch (e) { new Notice(e instanceof Error ? e.message : String(e)) }
    }
    const field = (label: string, key: keyof typeof v, desc?: string) => {
      const s = new Setting(this.contentEl).setName(label).addText(t => {
        t.onChange(x => { v[key] = x })
        t.inputEl.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); void submit() } })
        if (key === 'series') {
          // Suggest series that already exist, so a new book joins one by picking its name.
          const list = createEl('datalist', { attr: { id: 'cloudquill-series' } })
          for (const s of findSeries(this.app)) list.createEl('option', { value: s.title })
          t.inputEl.setAttribute('list', 'cloudquill-series'); t.inputEl.after(list)
        }
        if (key === 'title') window.setTimeout(() => t.inputEl.focus(), 50)
      })
      if (desc) s.setDesc(desc)
    }
    new Setting(this.contentEl).setName('Type').addDropdown(d => {
      for (const [k, label] of Object.entries(PROJECT_TYPES)) d.addOption(k, label)
      d.setValue(type).onChange(x => { type = x as ProjectType })
    })
    field('Name', 'title'); field('Author', 'author')
    field('Series', 'series', 'Optional. Books in the same series share one wiki.')
    new Setting(this.contentEl).addButton(b => b.setButtonText('Create').setCta().onClick(submit))
  }
  onClose() { this.contentEl.empty() }
}

export const newBookModal = (app: App, opened: (file: TFile) => void) => new NewBookModal(app, opened)
