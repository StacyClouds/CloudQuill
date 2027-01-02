// A small stand-in for Obsidian's API, enough to drive the plugin in a browser.
// The real API's types are checked separately with tsc against the obsidian package.
import YAML from 'yaml'

// Obsidian's DOM helpers
const P = HTMLElement.prototype
P.createEl = function (tag, o = {}) {
  const el = document.createElement(tag)
  if (typeof o === 'string') o = { cls: o }
  if (o.cls) el.className = Array.isArray(o.cls) ? o.cls.join(' ') : o.cls
  if (o.text != null) el.textContent = o.text
  if (o.value != null) el.value = o.value
  for (const [k, v] of Object.entries(o.attr ?? {})) el.setAttribute(k, v)
  this.appendChild(el); return el
}
P.createDiv = function (o) { return this.createEl('div', o) }
P.createSpan = function (o) { return this.createEl('span', o) }
P.empty = function () { this.replaceChildren() }
P.addClass = function (...c) { this.classList.add(...c) }
P.setText = function (t) { this.textContent = t }
P.hide = function () { this.style.display = 'none' }

export const Platform = { isMobile: false, isPhone: false, isDesktop: true }
export const normalizePath = p => p.replace(/\\/g, '/').replace(/\/+/g, '/').replace(/^\/|\/$/g, '')
export const setIcon = (el, name) => { el.dataset.icon = name }
export const debounce = (fn, ms) => { let t; const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms) }; d.cancel = () => clearTimeout(t); return d }
export const notices = []
export class Notice { constructor(m) { this.m = m; notices.push(m) } hide() {} setMessage(m) { this.m = m } }

/** Letters in order, not necessarily together; closer together scores higher. */
export const prepareFuzzySearch = query => text => {
  const q = query.toLowerCase().replace(/\s+/g, ''), t = text.toLowerCase()
  let at = -1, score = 0
  for (const c of q) { const n = t.indexOf(c, at + 1); if (n < 0) return null; score -= at < 0 ? n * 0.1 : n - at - 1; at = n }
  return { score, matches: [] }
}

export class TAbstractFile { constructor(path, parent) { this.path = path; this.name = path.split('/').pop(); this.parent = parent } }
export class TFolder extends TAbstractFile { children = []; isRoot() { return this.path === '' } }
export class TFile extends TAbstractFile {
  constructor(path, parent) {
    super(path, parent)
    const dot = this.name.lastIndexOf('.')
    this.basename = dot > 0 ? this.name.slice(0, dot) : this.name
    this.extension = dot > 0 ? this.name.slice(dot + 1) : ''
    this.stat = { mtime: Date.now(), ctime: Date.now(), size: 0 }
  }
}

class Events {
  handlers = {}
  on(name, fn) { (this.handlers[name] ??= []).push(fn); return { name, fn } }
  offref(r) { this.handlers[r.name] = (this.handlers[r.name] ?? []).filter(f => f !== r.fn) }
  trigger(name, ...a) { for (const f of this.handlers[name] ?? []) f(...a) }
}

class Vault extends Events {
  config = {}; root = new TFolder('', null); files = new Map([['', this.root]]); data = new Map()
  constructor(app) { super(); this.app = app }
  getAbstractFileByPath(p) { return this.files.get(normalizePath(p)) ?? null }
  getRoot() { return this.root }
  getFiles() { return [...this.files.values()].filter(f => f instanceof TFile) }
  getMarkdownFiles() { return this.getFiles().filter(f => f.extension === 'md') }
  parentOf(path) { const dir = path.split('/').slice(0, -1).join('/'); const p = this.files.get(dir); if (!(p instanceof TFolder)) throw new Error('No folder ' + dir); return p }
  async createFolder(path) { path = normalizePath(path); if (this.files.has(path)) throw new Error('Folder already exists.'); const f = new TFolder(path, this.parentOf(path)); f.parent.children.push(f); this.files.set(path, f); this.trigger('create', f); return f }
  put(path, value) {
    path = normalizePath(path); if (this.files.has(path)) throw new Error('File already exists.')
    const f = new TFile(path, this.parentOf(path)); f.parent.children.push(f); this.files.set(path, f); this.data.set(path, value)
    f.stat.size = value.length ?? value.byteLength; this.trigger('create', f); this.app.metadataCache.update(f); return f
  }
  async create(path, text) { return this.put(path, text) }
  async createBinary(path, data) { return this.put(path, new Uint8Array(data).slice()) }
  async read(f) { return this.data.get(f.path) }
  async cachedRead(f) { return this.data.get(f.path) }
  async readBinary(f) { const d = this.data.get(f.path); return (typeof d === 'string' ? new TextEncoder().encode(d) : d).slice().buffer }
  set(f, value) { this.data.set(f.path, value); f.stat = { ...f.stat, mtime: f.stat.mtime + 1, size: value.length ?? value.byteLength }; this.trigger('modify', f); this.app.metadataCache.update(f) }
  async modify(f, text) { this.set(f, text) }
  async process(f, fn) { const text = fn(this.data.get(f.path)); this.set(f, text); return text }
  async modifyBinary(f, data) { this.set(f, new Uint8Array(data).slice()) }
  async trash(f) {
    for (const c of [...(f.children ?? [])]) await this.trash(c)
    f.parent.children.splice(f.parent.children.indexOf(f), 1); this.files.delete(f.path); this.data.delete(f.path); this.app.metadataCache.caches.delete(f.path); this.trigger("delete", f)
  }
  getResourcePath(f) {
    const d = this.data.get(f.path); const mime = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' }[f.extension] ?? 'application/octet-stream'
    return URL.createObjectURL(new Blob([d], { type: mime }))
  }
}

const FM = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/
class MetadataCache extends Events {
  caches = new Map(); resolvedLinks = {}
  constructor(app) { super(); this.app = app }
  getFileCache(f) { return this.caches.get(f.path) ?? null }
  getFirstLinkpathDest(link, from) {
    const l = link.toLowerCase(), files = this.app.vault.getFiles()
    return files.find(f => f.path.toLowerCase() === l || f.path.toLowerCase() === l + '.md')
      ?? files.find(f => (f.extension === 'md' ? f.basename : f.name).toLowerCase() === l.split('/').pop()) ?? null
  }
  update(f) {
    if (f.extension !== 'md') return
    const text = this.app.vault.data.get(f.path), m = FM.exec(text)
    // Properties being typed may not parse yet. Obsidian shows none until they do.
    let frontmatter
    try { frontmatter = m ? YAML.parse(m[1]) ?? {} : undefined } catch {}
    this.caches.set(f.path, { frontmatter })
    clearTimeout(this.t); this.t = setTimeout(() => this.resolveAll(), 30)
  }
  resolveAll() {
    this.resolvedLinks = {}
    for (const f of this.app.vault.getMarkdownFiles()) {
      const links = (this.resolvedLinks[f.path] = {})
      const text = this.app.vault.data.get(f.path)
      const targets = [...text.matchAll(/\[\[([^\]|#\\]+)/g)].map(x => x[1]).concat([...text.matchAll(/\]\(([^)\s]+\.md)\)/g)].map(x => decodeURI(x[1])))
      for (const target of targets) {
        const t = this.getFirstLinkpathDest(target.trim(), f.path); if (t) links[t.path] = (links[t.path] ?? 0) + 1
      }
    }
    this.trigger('resolved')
  }
}

class FileManager {
  constructor(app) { this.app = app }
  /** Follows the vault's link settings, as Obsidian does: wikilinks with the shortest path, or Markdown links. */
  generateMarkdownLink(file, sourcePath, subpath = '', alias = '') {
    const md = file.extension === 'md'
    if (this.app.vault.config.useMarkdownLinks) return `[${alias || file.basename}](${encodeURI(file.path)}${subpath})`
    const unique = this.app.vault.getFiles().filter(f => f.name === file.name).length === 1
    const name = (unique ? (md ? file.basename : file.name) : md ? file.path.slice(0, -3) : file.path) + subpath
    return `[[${name}${alias && alias !== name ? '|' + alias : ''}]]`
  }
  async renameFile(f, path) {
    const { vault, metadataCache } = this.app, old = f.path, data = vault.data.get(old), cache = metadataCache.caches.get(old)
    vault.files.delete(old); vault.data.delete(old); metadataCache.caches.delete(old)
    Object.assign(f, { path, name: path.split('/').pop(), basename: path.split('/').pop().replace(/\.[^.]+$/, '') })
    vault.files.set(path, f); vault.data.set(path, data); metadataCache.caches.set(path, cache); vault.trigger('rename', f, old)
  }
  async processFrontMatter(f, fn) {
    const text = this.app.vault.data.get(f.path), m = FM.exec(text)
    const fm = m ? YAML.parse(m[1]) ?? {} : {}
    fn(fm)
    await this.app.vault.modify(f, `---\n${YAML.stringify(fm)}---\n${m ? text.slice(m[0].length) : text}`)
  }
}

export class WorkspaceLeaf {
  view = null
  constructor(ws, where) { this.ws = ws; this.where = where }
  async setViewState({ type, state }) {
    const host = document.getElementById(this.where)
    this.view?.onClose?.()
    host.replaceChildren()
    this.view = this.ws.app.views[type](this)
    await this.view.open(host)
    await this.view.setState(state ?? {}, {})
  }
  async openFile(f) { this.ws.opened.push({ path: f.path, where: this.where }) }
}

class Workspace extends Events {
  opened = []; leaves = []; editorSuggests = []; activeFile = null
  constructor(app) { super(); this.app = app }
  getActiveFile() { return this.activeFile }
  /** Opens a note for writing, over the top of everything, as a phone does. */
  openEditor(path) { this.closeEditor(); this.activeFile = this.app.vault.getAbstractFileByPath(path); this.pane = new EditorPane(this.app, this.activeFile); return this.pane }
  closeEditor() { this.pane?.close(); this.pane = null }
  getLeavesOfType(t) { return this.leaves.filter(l => l.view?.getViewType() === t) }
  getRightLeaf() { const l = new WorkspaceLeaf(this, 'right'); this.leaves.push(l); return l }
  getLeaf(kind) { if (kind === 'tab') { const l = new WorkspaceLeaf(this, 'main'); this.leaves.push(l); return l } return new WorkspaceLeaf(this, 'editor') }
  async revealLeaf() {}
  requestSaveLayout() {}
}

/** The parts of Obsidian's Editor the plugin uses, over a textarea. */
export class Editor {
  constructor(el, changed) { this.el = el; this.changed = changed }
  getValue() { return this.el.value }
  getLine(n) { return this.el.value.split('\n')[n] }
  offsetToPos(o) { const lines = this.el.value.slice(0, o).split('\n'); return { line: lines.length - 1, ch: lines.at(-1).length } }
  posToOffset({ line, ch }) { return this.el.value.split('\n').slice(0, line).reduce((n, l) => n + l.length + 1, 0) + ch }
  getCursor(which = 'head') { return this.offsetToPos(which === 'from' || which === 'anchor' ? this.el.selectionStart : this.el.selectionEnd) }
  setCursor(pos) { const o = this.posToOffset(pos); this.el.setSelectionRange(o, o) }
  setSelection(a, b) { this.el.setSelectionRange(this.posToOffset(a), this.posToOffset(b)) }
  getRange(from, to) { return this.el.value.slice(this.posToOffset(from), this.posToOffset(to)) }
  getSelection() { return this.el.value.slice(this.el.selectionStart, this.el.selectionEnd) }
  replaceRange(text, from, to = from) { this.el.setRangeText(text, this.posToOffset(from), this.posToOffset(to), 'end'); this.changed() }
  focus() { this.el.focus() }
}

class EditorPane {
  constructor(app, file) {
    this.app = app; this.file = file
    this.host = document.body.createDiv({ cls: 'editor-pane' })
    const el = this.host.createEl('textarea', { attr: { 'aria-label': 'Note' } })
    el.value = app.vault.data.get(file.path)
    this.editor = new Editor(el, () => app.vault.set(file, el.value))
    el.addEventListener('input', () => { this.editor.changed(); void this.suggest() })
    el.addEventListener('keydown', e => e.key === 'Escape' && this.popup?.remove())
    el.addEventListener('contextmenu', e => { e.preventDefault(); this.menu() })
  }
  async suggest() {
    this.popup?.remove()
    for (const s of this.app.workspace.editorSuggests) {
      const info = s.onTrigger(this.editor.getCursor(), this.editor, this.file)
      if (!info) continue
      s.context = { ...info, editor: this.editor, file: this.file }
      const values = await s.getSuggestions(s.context)
      if (!values.length) continue
      const popup = this.popup = this.host.createDiv({ cls: 'suggestion-container', attr: { role: 'listbox' } })
      for (const v of values) {
        const item = popup.createDiv({ cls: 'suggestion-item', attr: { role: 'option' } })
        s.renderSuggestion(v, item)
        item.onclick = e => { popup.remove(); s.selectSuggestion(v, e) }
      }
      return
    }
  }
  menu() {
    const menu = this.host.createDiv({ cls: 'menu', attr: { role: 'menu' } })
    this.app.workspace.trigger('editor-menu', {
      addItem(fn) {
        const el = menu.createEl('button', { attr: { role: 'menuitem' } })
        const item = { setTitle(t) { el.textContent = t; return item }, setIcon(i) { el.dataset.icon = i; return item }, onClick(f) { el.onclick = e => { menu.remove(); f(e) }; return item } }
        fn(item); return this
      },
    }, this.editor, { file: this.file })
  }
  close() { this.host.remove() }
}

export class EditorSuggest { context = null; constructor(app) { this.app = app } }

export class App {
  views = {}
  constructor() { this.vault = new Vault(this); this.metadataCache = new MetadataCache(this); this.fileManager = new FileManager(this); this.workspace = new Workspace(this) }
}

class Component {
  registered = []
  registerEvent(r) { this.registered.push(r) }
  register(fn) { this.registered.push(fn) }
}

export class Plugin extends Component {
  constructor(app, manifest) { super(); this.app = app; this.manifest = manifest; this.commands = {} }
  addCommand(c) { this.commands[c.id] = c; return c }
  registerView(type, make) { this.app.views[type] = make }
  addRibbonIcon(icon, title, fn) { const b = document.getElementById('ribbon').createEl('button', { text: title }); b.onclick = fn; return b }
  registerEditorSuggest(s) { this.app.workspace.editorSuggests.push(s) }
  addSettingTab(t) { this.settingTab = t }
  async loadData() { return this.saved }
  async saveData(d) { this.saved = d }
}

export class ItemView extends Component {
  constructor(leaf) {
    super(); this.leaf = leaf; this.app = leaf.ws.app
    this.containerEl = document.createElement('div'); this.containerEl.className = 'workspace-leaf-content'
    this.containerEl.createDiv({ cls: 'view-header' })
    this.contentEl = this.containerEl.createDiv({ cls: 'view-content' })
  }
  async setState() {}
  // Obsidian puts a view on screen with this. It is not in the published types.
  async open(parent) { parent.append(this.containerEl); await this.onOpen() }
}

export class Modal {
  constructor(app) {
    this.app = app; this.modalEl = document.createElement('div'); this.modalEl.className = 'modal'
    this.modalEl.setAttribute('role', 'dialog')
    this.titleEl = this.modalEl.createDiv({ cls: 'modal-title' }); this.contentEl = this.modalEl.createDiv({ cls: 'modal-content' })
  }
  open() { document.body.append(this.modalEl); this.onOpen?.() }
  close() { this.onClose?.(); this.modalEl.remove() }
}

export class SuggestModal extends Modal {
  constructor(app) { super(app); this.inputEl = this.contentEl.createEl('input', { attr: { type: 'text', 'aria-label': 'Find' } }); this.resultContainerEl = this.contentEl.createDiv({ cls: 'prompt-results' }) }
  setPlaceholder(p) { this.inputEl.placeholder = p }
  open() { super.open(); this.inputEl.oninput = () => void this.fill(); this.inputEl.focus(); void this.fill() }
  async fill() {
    const values = await this.getSuggestions(this.inputEl.value)
    this.resultContainerEl.replaceChildren()
    for (const v of values) {
      const item = this.resultContainerEl.createDiv({ cls: 'suggestion-item', attr: { role: 'option' } })
      this.renderSuggestion(v, item)
      item.onclick = e => { this.close(); this.onChooseSuggestion(v, e) }
    }
  }
}

export class PluginSettingTab { constructor(app, plugin) { this.app = app; this.plugin = plugin; this.containerEl = document.createElement('div') } }

export class Setting {
  constructor(el) { this.settingEl = el.createDiv({ cls: 'setting-item' }); this.nameEl = this.settingEl.createDiv(); this.controlEl = this.settingEl.createDiv() }
  setName(n) { this.nameEl.textContent = n; return this }
  setDesc(d) { this.descEl = d; return this }
  addText(fn) {
    const label = this.nameEl.textContent, inputEl = this.controlEl.createEl('input', { attr: { type: 'text', 'aria-label': label } })
    const t = { inputEl, onChange(f) { inputEl.oninput = () => f(inputEl.value); return t }, setValue(v) { inputEl.value = v; return t } }
    fn(t); return this
  }
  addButton(fn) {
    const el = this.controlEl.createEl('button'), b = { buttonEl: el, setButtonText(x) { el.textContent = x; return b }, setCta() { el.classList.add('mod-cta'); return b }, setWarning() { el.classList.add("mod-warning"); return b }, onClick(f) { el.onclick = f; return b } }
    fn(b); return this
  }
  addDropdown(fn) {
    const el = this.controlEl.createEl('select'), d = { addOption(v, t) { el.createEl('option', { value: v, text: t }); return d }, setValue(v) { el.value = v; return d }, onChange(f) { el.onchange = () => f(el.value); return d } }
    fn(d); return this
  }
  addToggle(fn) {
    const el = this.controlEl.createEl('input', { attr: { type: 'checkbox' } }), t = { setValue(v) { el.checked = v; return t }, onChange(f) { el.onchange = () => f(el.checked); return t } }
    fn(t); return this
  }
}
// Obsidian's global helper for a detached element
window.createEl = (tag, o) => { const holder = document.createElement('div'); const el = holder.createEl(tag, o); el.remove(); return el }

// Obsidian hands plugins its own Mermaid. Here it's the npm package, set to a dark theme as Obsidian
// would be in dark mode, to check that exports still come out light.
let mermaidReady
export async function loadMermaid() {
  const m = (await import('mermaid')).default
  if (!mermaidReady) { m.initialize({ startOnLoad: false, theme: 'dark' }); mermaidReady = true }
  return m
}
export async function loadMathJax() {}
