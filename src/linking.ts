import { EditorSuggest, Modal, Notice, Setting, SuggestModal, TFile, prepareFuzzySearch, type App, type Editor, type EditorPosition, type EditorSuggestContext, type EditorSuggestTriggerInfo } from 'obsidian'
import { createItem, findBooks, findSeries, frontmatter, items, wikiScope, wikiType, WIKI_TYPES, type Book } from './book'
import { applyLinks, canLink, findMentions, findTrigger, forLine, inCodeOrFrontmatter, sentenceLike, snippet, wordAt, type Mention } from './mentions'
import { EntryModal } from './view'
import type Cloudquill from './main'

const inside = (path: string, folder: string) => !folder || folder === '/' || path.startsWith(folder + '/')

/**
 * The book a note belongs to and the wiki entries it may link to. A note in a series folder but in no
 * book gets the series' own entries. Notes anywhere else have none.
 */
export function scopeFor(app: App, file: TFile): { book: Book; entries: TFile[] } | null {
  const books = findBooks(app)
  const own = books.filter(b => inside(file.path, b.folder)).sort((a, b) => b.folder.length - a.folder.length)[0]
  if (own) return { book: own, entries: items(app, own, 'wiki') }
  const series = findSeries(app).find(s => inside(file.path, s.folder))
  const book = series && books.find(b => b.series?.file.path === series.file.path)
  return book ? { book, entries: items(app, book, 'wiki').filter(f => wikiScope(book, f) === 'series') } : null
}

/** An entry's file name, then its aliases. */
export function namesOf(app: App, entry: TFile): string[] {
  const { aliases } = frontmatter(app, entry)
  return [entry.basename, ...(Array.isArray(aliases) ? aliases : [aliases]).map(a => String(a ?? '').trim()).filter(Boolean)]
}

/** A link written the way the vault's settings ask for, showing other words than the entry's name if given. */
export const linkTo = (app: App, entry: TFile, from: string, shown?: string) =>
  app.fileManager.generateMarkdownLink(entry, from, '', shown && shown !== entry.basename ? shown : undefined)

/** An entry offered under the name that matched, or the offer to make a new one. */
export type Choice = { entry: TFile; name: string } | { entry: null; name: string }

/** Entries matching what was typed, best first, each once. The entry's own name wins a tie with an alias. */
export function choices(app: App, entries: TFile[], query: string): Choice[] {
  const search = query.trim() ? prepareFuzzySearch(query.trim()) : null
  const ranked = entries.flatMap(entry => {
    if (!search) return [{ entry, name: entry.basename, score: 0 }]
    let best: { entry: TFile; name: string; score: number } | undefined
    for (const name of namesOf(app, entry)) {
      const score = search(name)?.score
      if (score !== undefined && (!best || score > best.score)) best = { entry, name, score }
    }
    return best ? [best] : []
  })
  return ranked.sort((a, b) => b.score - a.score || a.entry.basename.localeCompare(b.entry.basename))
}

export function renderChoice(app: App, choice: Choice, el: HTMLElement) {
  el.addClass('cloudquill-choice')
  if (!choice.entry) { el.createDiv({ text: choice.name ? `Create new wiki entry '${choice.name}'` : 'Create new wiki entry' }); return }
  const title = el.createDiv({ text: `${choice.name} ` })
  title.createSpan({ cls: 'cloudquill-type', text: wikiType(app, choice.entry) })
  if (choice.name !== choice.entry.basename) el.createDiv({ cls: 'cloudquill-muted', text: `Alias of ${choice.entry.basename}` })
}

/** Asks for the new entry's type, and in a series who it is shared with, then makes it. */
export function newEntry(plugin: Cloudquill, book: Book, name: string, done: (entry: TFile) => void) {
  const { app } = plugin
  const types = [...new Set([...WIKI_TYPES, ...plugin.extraWikiTypes(), ...items(app, book, 'wiki').map(e => wikiType(app, e))])]
  new EntryModal(app, types, 'person', book.series?.title, async (title, type, scope) => done(await createItem(app, book, 'wiki', title, type, scope)), name).open()
}

/** Puts a link where some words were, unless they have changed in the meantime. */
export function replaceWords(editor: Editor, from: EditorPosition, to: EditorPosition, words: string, link: string) {
  if (editor.getRange(from, to) !== words) return
  const text = forLine(link, editor.getLine(from.line))
  editor.replaceRange(text, from, to)
  editor.setCursor({ line: from.line, ch: from.ch + text.length })
}

/** Suggests wiki entries after the trigger, while writing. */
export class LinkSuggest extends EditorSuggest<Choice> {
  constructor(private plugin: Cloudquill) { super(plugin.app) }

  onTrigger(cursor: EditorPosition, editor: Editor, file: TFile | null): EditorSuggestTriggerInfo | null {
    const found = file && findTrigger(editor.getLine(cursor.line), cursor.ch, this.plugin.settings.trigger)
    if (!found || !scopeFor(this.app, file)) return null
    const start = { line: cursor.line, ch: found.start }
    if (inCodeOrFrontmatter(editor.getValue(), editor.posToOffset(start))) return null
    return { start, end: cursor, query: found.query }
  }

  getSuggestions({ query, file }: EditorSuggestContext): Choice[] {
    const found = choices(this.app, (scopeFor(this.app, file)?.entries ?? []).filter(e => e !== file), query)
    if (!found.length && sentenceLike(query)) return []
    return [...found, { entry: null, name: query.trim() }]
  }

  renderSuggestion(choice: Choice, el: HTMLElement) { renderChoice(this.app, choice, el) }

  selectSuggestion(choice: Choice) {
    if (!this.context) return
    const { editor, file, start, end } = this.context
    const words = editor.getRange(start, end)
    const write = (entry: TFile, shown?: string) => replaceWords(editor, start, end, words, linkTo(this.app, entry, file.path, shown))
    if (choice.entry) write(choice.entry, choice.name)
    else {
      const scope = scopeFor(this.app, file)
      if (scope) newEntry(this.plugin, scope.book, choice.name, entry => write(entry))
    }
  }
}

/** Picks the entry for some words already written, or makes a new one. */
class LinkPicker extends SuggestModal<Choice> {
  constructor(plugin: Cloudquill, private entries: TFile[], private words: string, private done: (choice: Choice) => void) {
    super(plugin.app)
    this.setPlaceholder(`Link “${words}” to…`)
  }
  getSuggestions(query: string): Choice[] {
    return [...choices(this.app, this.entries, query), { entry: null, name: query.trim() || this.words }]
  }
  renderSuggestion(choice: Choice, el: HTMLElement) { renderChoice(this.app, choice, el) }
  onChooseSuggestion(choice: Choice) { this.done(choice) }
}

/** Links the selected words, or else the word under the cursor, keeping them as they are written. */
export function linkSelection(plugin: Cloudquill, editor: Editor, file: TFile) {
  const { app } = plugin
  const scope = scopeFor(app, file)
  if (!scope) { new Notice('This note isn’t part of a Cloudquill book.'); return }
  const text = editor.getValue()
  let start = editor.posToOffset(editor.getCursor('from')), end = editor.posToOffset(editor.getCursor('to'))
  if (start === end) {
    const cursor = editor.getCursor()
    const word = wordAt(editor.getLine(cursor.line), cursor.ch)
    if (word) { start = editor.posToOffset({ line: cursor.line, ch: word[0] }); end = start + word[1] - word[0] }
  }
  start += text.slice(start, end).length - text.slice(start, end).trimStart().length
  end -= text.slice(start, end).length - text.slice(start, end).trimEnd().length
  if (!canLink(text, start, end)) { new Notice('Select some plain text on one line that isn’t a link already.'); return }
  const from = editor.offsetToPos(start), to = editor.offsetToPos(end), words = text.slice(start, end)
  const write = (entry: TFile) => replaceWords(editor, from, to, words, linkTo(app, entry, file.path, words))
  new LinkPicker(plugin, scope.entries.filter(e => e !== file), words, choice => {
    if (choice.entry) write(choice.entry)
    else newEntry(plugin, scope.book, choice.name, write)
  }).open()
}

interface Found { file: TFile; md: string; mention: Mention }

/** Mentions in the book's chapters, notes and slides that aren't links yet. */
async function unlinked(app: App, book: Book): Promise<Found[]> {
  const entries = items(app, book, 'wiki').map(f => ({ id: f.path, names: namesOf(app, f) }))
  const found: Found[] = []
  for (const section of ['chapters', 'notes', 'slides'] as const)
    for (const file of items(app, book, section)) {
      const md = await app.vault.cachedRead(file)
      for (const mention of findMentions(md, entries)) found.push({ file, md, mention })
    }
  return found
}

/** Lists unlinked mentions and links the ones the writer asks for. Nothing changes until then. */
export class MentionsModal extends Modal {
  constructor(app: App, private book: Book, private only = '') { super(app) }

  onOpen() {
    this.titleEl.setText('Unlinked mentions')
    this.modalEl.addClass('cloudquill-mentions')
    void this.render()
  }

  onClose() { this.contentEl.empty() }

  private async render() {
    const entries = items(this.app, this.book, 'wiki')
    const all = await unlinked(this.app, this.book)
    const found = this.only ? all.filter(f => f.mention.id === this.only) : all
    const el = this.contentEl
    el.empty()
    el.createDiv({ cls: 'cloudquill-muted', text: `In the chapters, notes and slides of ${this.book.title}` })
    new Setting(el).setName('Entry').addDropdown(d => {
      d.addOption('', 'All entries')
      for (const e of entries) d.addOption(e.path, e.basename)
      d.setValue(this.only).onChange(v => { this.only = v; void this.render() })
    })
    if (!found.length) { el.createEl('p', { text: 'No unlinked mentions.' }); return }

    const ticked = new Set<Found>()
    let some: HTMLButtonElement, every: HTMLButtonElement
    const list = el.createDiv({ cls: 'cloudquill-found' })
    for (const entry of entries) {
      const mine = found.filter(f => f.mention.id === entry.path)
      if (!mine.length) continue
      list.createEl('h4', { cls: 'cloudquill-group', text: `${entry.basename} (${mine.length})` })
      for (const f of mine) {
        const row = list.createEl('label', { cls: 'cloudquill-mention' })
        const box = row.createEl('input', { attr: { type: 'checkbox' } })
        box.onchange = () => { if (box.checked) ticked.add(f); else ticked.delete(f); some.disabled = !ticked.size }
        const text = row.createDiv()
        const { before, text: words, after } = snippet(f.md, f.mention.start, f.mention.end)
        const line = text.createDiv()
        line.createSpan({ text: before }); line.createEl('mark', { text: words }); line.createSpan({ text: after })
        text.createDiv({ cls: 'cloudquill-muted', text: f.file.basename })
      }
    }
    let sure = false
    new Setting(el)
      .addButton(b => {
        some = b.buttonEl
        b.setButtonText('Link selected').setCta().onClick(() => this.link([...ticked]))
        some.disabled = true
      })
      .addButton(b => {
        every = b.buttonEl
        // Many notes can change at once, so this one asks twice.
        b.setButtonText('Link all in this book').onClick(() => {
          if (sure) void this.link(found)
          else { sure = true; every.textContent = `Confirm: link all ${found.length}` }
        })
      })
  }

  private async link(picks: Found[]) {
    let done = 0, notes = 0
    for (const file of new Set(picks.map(p => p.file))) {
      let here = 0
      const searched = picks.find(p => p.file === file)!.md
      await this.app.vault.process(file, md => {
        // Positions only hold for the text that was searched. A changed note is searched again below.
        if (md !== searched) return md
        const result = applyLinks(md, picks.filter(p => p.file === file).map(p => p.mention), mention => {
          const entry = this.app.vault.getAbstractFileByPath(mention.id)
          return entry instanceof TFile ? linkTo(this.app, entry, file.path, mention.text) : mention.text
        })
        here = result.done
        return result.text
      })
      done += here
      if (here) notes++
    }
    new Notice(`Linked ${done} ${done === 1 ? 'mention' : 'mentions'} in ${notes} ${notes === 1 ? 'note' : 'notes'}.`)
    await this.render()
  }
}
