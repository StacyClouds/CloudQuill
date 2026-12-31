import { Notice, Plugin, PluginSettingTab, Setting, Platform, type App, type TFile } from 'obsidian'
import { BookView, VIEW_TYPE, newBookModal } from './view'

interface Settings { pageSize: string; contents: boolean; wikiTypes: string }
const DEFAULTS: Settings = { pageSize: 'A5', contents: true, wikiTypes: '' }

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
    this.addSettingTab(new CloudquillSettings(this.app, this))
  }

  newBook() {
    newBookModal(this.app, (file: TFile) => void this.openView(file.path)).open()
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
    new Setting(this.containerEl).setName('Table of contents in PDF').addToggle(t =>
      t.setValue(this.plugin.settings.contents).onChange(async v => { this.plugin.settings.contents = v; await this.plugin.save() }))
  }
}
