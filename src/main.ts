import { Notice, Plugin, PluginSettingTab, Setting, Platform, type App, type TFile } from 'obsidian'
import { LinkSuggest, MentionsModal, linkSelection, scopeFor } from './linking'
import { BookView, VIEW_TYPE, newBookModal } from './view'
import { findBooks } from './book'

interface Settings { pageSize: string; contents: boolean; wikiTypes: string; trigger: string }
const DEFAULTS: Settings = { pageSize: 'A5', contents: true, wikiTypes: '', trigger: '@' }

export default class Cloudquill extends Plugin {
  settings: Settings = { ...DEFAULTS }

  async onload() {
    this.settings = { ...DEFAULTS, ...(await this.loadData()) }
    this.registerView(VIEW_TYPE, leaf => new BookView(leaf, this))
    this.addRibbonIcon('book-open', 'Open Cloudquill', () => this.openView())
    this.addCommand({ id: 'open', name: 'Open', callback: () => this.openView() })
    this.addCommand({ id: 'new-book', name: 'New book or talk', callback: () => this.newBook() })
    this.addCommand({ id: 'check-device', name: 'Check maths and diagrams on this device', callback: async () => {
      const { checkDevice } = await import('./diagrams')
      new Notice((await checkDevice()).join('\n'), 15000)
    } })
    const linkName = 'Link selection to wiki entry'
    this.addCommand({ id: 'link-selection', name: linkName, icon: 'link', editorCallback: (editor, ctx) => { if (ctx.file) linkSelection(this, editor, ctx.file) } })
    // The same on a right click, or a long press on a phone or tablet.
    this.registerEvent(this.app.workspace.on('editor-menu', (menu, editor, info) => {
      const file = info.file
      if (file && scopeFor(this.app, file)) menu.addItem(item => item.setTitle(linkName).setIcon('link').onClick(() => linkSelection(this, editor, file)))
    }))
    this.addCommand({ id: 'find-mentions', name: 'Find unlinked mentions', icon: 'search', callback: () => this.findMentions() })
    this.registerEditorSuggest(new LinkSuggest(this))
    this.addSettingTab(new CloudquillSettings(this.app, this))
  }

  newBook() {
    newBookModal(this.app, (file: TFile) => void this.openView(file.path)).open()
  }

  /** Searches the book being worked on, starting with one entry if that is the note that's open. */
  findMentions() {
    const file = this.app.workspace.getActiveFile()
    const scope = file && scopeFor(this.app, file)
    const books = findBooks(this.app)
    const shown = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0]?.view.getState().book
    const viewed = books.find(b => b.file.path === shown)
    // A series entry is shared, so the book showing in Cloudquill decides which one to search.
    const shared = viewed?.series && file?.path.startsWith(viewed.series.folder + '/') && !books.some(b => b.folder && file.path.startsWith(b.folder + '/'))
    const book = (shared ? viewed : scope?.book) ?? viewed ?? (books.length === 1 ? books[0] : undefined)
    if (!book) { new Notice('Open a note in a book first, so Cloudquill knows which book to search.'); return }
    new MentionsModal(this.app, book, file && scope?.entries.includes(file) ? file.path : '').open()
  }

  async openView(book?: string) {
    let leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0]
    // A sidebar is too narrow on a phone, so there it gets a tab of its own.
    leaf ??= (Platform.isPhone ? this.app.workspace.getLeaf('tab') : this.app.workspace.getRightLeaf(false))!
    await leaf.setViewState({ type: VIEW_TYPE, active: true, state: book ? { book } : {} })
    await this.app.workspace.revealLeaf(leaf)
  }

  extraWikiTypes() {
    return this.settings.wikiTypes.split(',').map(t => t.trim().toLowerCase()).filter(Boolean)
  }

  async save() { await this.saveData(this.settings) }
}

class CloudquillSettings extends PluginSettingTab {
  constructor(app: App, private plugin: Cloudquill) { super(app, plugin) }
  display() {
    this.containerEl.empty()
    new Setting(this.containerEl).setName('PDF page size').addDropdown(d => {
      for (const s of ['A5', '6 × 9 in', 'A4', 'Letter']) d.addOption(s, s)
      d.setValue(this.plugin.settings.pageSize).onChange(async v => { this.plugin.settings.pageSize = v; await this.plugin.save() })
    })
    new Setting(this.containerEl).setName('More wiki types')
      .setDesc('Comma separated, for example: faction, creature, spell. Person, place, event, technology and source are always there.')
      .addText(t => t.setValue(this.plugin.settings.wikiTypes).onChange(async v => { this.plugin.settings.wikiTypes = v; await this.plugin.save() }))
    new Setting(this.containerEl).setName('Wiki link trigger')
      .setDesc('Type this at the start of a word to link a wiki entry. Leave empty to turn it off.')
      .addText(t => t.setValue(this.plugin.settings.trigger).onChange(async v => { this.plugin.settings.trigger = v.trim(); await this.plugin.save() }))
    new Setting(this.containerEl).setName('Table of contents in PDF').addToggle(t =>
      t.setValue(this.plugin.settings.contents).onChange(async v => { this.plugin.settings.contents = v; await this.plugin.save() }))
  }
}
