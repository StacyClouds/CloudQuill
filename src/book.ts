import { type App, TFile, TFolder, normalizePath } from 'obsidian'

/** Each part of a book is a folder of ordinary notes beside Book.md. */
export const SECTIONS = {
  chapters: 'Chapters', arc: 'Arc', slides: 'Slides', wiki: 'Wiki', notes: 'Notes', artwork: 'Artwork',
} as const
export type Section = keyof typeof SECTIONS
export const EXPORTS = 'Exports'
export const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg']
export const ORDERED: Section[] = ['chapters', 'arc', 'slides']

/** What kind of project a Book.md is. Books made before 0.4 have no type and count as fiction. */
export const PROJECT_TYPES = { fiction: 'Fiction', 'non-fiction': 'Non-fiction', technical: 'Technical', talk: 'Talk' } as const
export type ProjectType = keyof typeof PROJECT_TYPES
const projectType = (v: unknown): ProjectType => (typeof v === 'string' && v in PROJECT_TYPES ? v as ProjectType : 'fiction')

/** The parts each kind of project has, in tab order. */
export const sectionsFor = (type: ProjectType): Section[] =>
  type === 'talk' ? ['slides', 'wiki', 'notes', 'artwork'] : ['chapters', 'arc', 'wiki', 'notes', 'artwork']
export const WIKI_TYPES = ['person', 'place', 'event', 'technology', 'source']

/** A folder holding Series.md, its own Wiki folder, and one folder per book. */
export interface Series { file: TFile; folder: string; title: string }
export interface Book { file: TFile; folder: string; title: string; author: string; language: string; target: number; cover: string; number: number; series?: Series; type: ProjectType; event: string; date: string }

export type Frontmatter = Record<string, unknown>
export const frontmatter = (app: App, file: TFile): Frontmatter => app.metadataCache.getFileCache(file)?.frontmatter ?? {}
const str = (v: unknown) => (typeof v === 'string' ? v : Array.isArray(v) ? v.join(', ') : v == null ? '' : String(v)).trim()

export function findSeries(app: App): Series[] {
  return app.vault.getMarkdownFiles()
    .filter(f => f.basename === 'Series' && frontmatter(app, f).kind === 'series')
    .map(f => ({ file: f, folder: f.parent?.path ?? '', title: str(frontmatter(app, f).title) || f.parent?.name || 'Series' }))
}

/** A project's main note: Talk.md for a talk, else Book.md. Talks made before 0.8 use Book.md. */
const MAIN_NOTES = ['Book', 'Talk']
const mainNote = (type: ProjectType) => (type === 'talk' ? 'Talk' : 'Book')

/** Books sorted by series, then their number in the series, then title. */
export function findBooks(app: App): Book[] {
  const series = findSeries(app)
  return app.vault.getMarkdownFiles()
    .filter(f => MAIN_NOTES.includes(f.basename) && frontmatter(app, f).kind === 'book')
    .map(f => toBook(app, f, series))
    .sort((a, b) => (a.series?.title ?? a.title).localeCompare(b.series?.title ?? b.title) || a.number - b.number || a.title.localeCompare(b.title))
}

export const booksInSeries = (app: App, series: Series) => findBooks(app).filter(b => b.series?.file.path === series.file.path)

function toBook(app: App, file: TFile, series: Series[]): Book {
  const fm = frontmatter(app, file)
  const folder = file.parent?.path ?? ''
  return {
    number: Number(fm.number) || 0,
    type: projectType(fm.type), event: str(fm.event), date: str(fm.date),
    series: series.filter(s => folder.startsWith(s.folder ? s.folder + '/' : '')).sort((a, b) => b.folder.length - a.folder.length)[0],
    file, folder: file.parent?.path ?? '',
    title: str(fm.title) || file.parent?.name || 'Untitled',
    author: str(fm.author), language: str(fm.language) || 'en',
    target: Number(fm.target) || 0, cover: str(fm.cover),
  }
}

export const sectionPath = (book: Book, section: Section) => normalizePath(`${book.folder}/${SECTIONS[section]}`)

export const seriesWikiPath = (series: Series) => normalizePath(`${series.folder}/${SECTIONS.wiki}`)

/** Where a wiki entry lives: shared by the whole series, or this book's own. */
export const wikiScope = (book: Book, file: TFile): 'series' | 'book' =>
  book.series && file.path.startsWith(seriesWikiPath(book.series) + '/') ? 'series' : 'book'

export function items(app: App, book: Book, section: Section): TFile[] {
  const files: TFile[] = []
  const walk = (f: TFolder) => f.children.forEach(c => c instanceof TFolder ? walk(c) : c instanceof TFile && files.push(c))
  const folders = [sectionPath(book, section), ...(section === 'wiki' && book.series ? [seriesWikiPath(book.series)] : [])]
  for (const path of folders) { const f = app.vault.getAbstractFileByPath(path); if (f instanceof TFolder) walk(f) }
  if (section === 'artwork') return files.filter(f => IMAGE_EXTENSIONS.includes(f.extension.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name))
  const order = (f: TFile) => { const n = Number(frontmatter(app, f).order); return Number.isFinite(n) && n > 0 ? n : 1e9 }
  return files.filter(f => f.extension === 'md')
    .sort((a, b) => ORDERED.includes(section) ? order(a) - order(b) || a.basename.localeCompare(b.basename) : a.basename.localeCompare(b.basename))
}

/** A link in frontmatter, such as "[[Mira]]" or "Mira", to the note it names. */
export function linkTarget(app: App, value: unknown, from: string): TFile | null {
  const raw = str(value).replace(/^\[\[|\]\]$/g, '').split('|')[0].split('#')[0].trim()
  return raw ? app.metadataCache.getFirstLinkpathDest(raw, from) : null
}

/** Chapters that link to a note, in reading order. */
/** For a series entry: the chapters it appears in, book by book. */
export function appearsAcross(app: App, book: Book, note: TFile): { book: Book; chapters: number[] }[] {
  const books = book.series && wikiScope(book, note) === 'series' ? booksInSeries(app, book.series) : [book]
  return books.map(b => ({ book: b, chapters: appearsIn(app, b, note) })).filter(x => x.chapters.length)
}

export function appearsIn(app: App, book: Book, note: TFile): number[] {
  return items(app, book, 'chapters').flatMap((c, n) => app.metadataCache.resolvedLinks[c.path]?.[note.path] ? [n + 1] : [])
}

export function countWords(text: string) {
  const body = text.replace(/^---\r?\n[\s\S]*?\r?\n---/, '').replace(/%%[\s\S]*?%%/g, '').replace(/!?\[\[[^\]]*\|([^\]]*)\]\]/g, '$1')
  return body.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0
}

export function safeName(name: string) {
  return name.replace(/[\\/:*?"<>|#^[\]]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)
}

async function ensureFolder(app: App, path: string) {
  if (!app.vault.getAbstractFileByPath(path)) await app.vault.createFolder(path)
}

async function uniquePath(app: App, folder: string, name: string, ext: string) {
  for (let n = 1; ; n++) {
    const path = normalizePath(`${folder}/${name}${n > 1 ? ` ${n}` : ''}.${ext}`)
    if (!app.vault.getAbstractFileByPath(path)) return path
  }
}

async function ensureSeries(app: App, name: string): Promise<string> {
  const existing = findSeries(app).find(s => s.title.toLowerCase() === name.toLowerCase())
  if (existing) return existing.folder
  const folder = normalizePath(safeName(name) || 'My series')
  await ensureFolder(app, folder)
  await ensureFolder(app, `${folder}/${SECTIONS.wiki}`)
  if (!app.vault.getAbstractFileByPath(`${folder}/Series.md`))
    await app.vault.create(`${folder}/Series.md`, `---\nkind: series\ntitle: ${JSON.stringify(name)}\n---\n\n## About the series\n\n`)
  return folder
}

export async function createBook(app: App, title: string, author: string, series = '', type: ProjectType = 'fiction'): Promise<TFile> {
  const parent = series.trim() ? await ensureSeries(app, series.trim()) : ''
  const number = parent ? findBooks(app).filter(b => b.series?.folder === parent).length + 1 : 0
  const folder = normalizePath(`${parent ? parent + '/' : ''}${safeName(title) || 'My book'}`)
  if (MAIN_NOTES.some(n => app.vault.getAbstractFileByPath(`${folder}/${n}.md`))) throw new Error(`There is already a book in “${folder}”.`)
  await ensureFolder(app, folder)
  for (const s of sectionsFor(type)) await ensureFolder(app, `${folder}/${SECTIONS[s]}`)
  const head = `---\nkind: book\ntype: ${type}\ntitle: ${JSON.stringify(title)}\nauthor: ${JSON.stringify(author)}\n${number ? `number: ${number}\n` : ''}language: en\n`
  return app.vault.create(`${folder}/${mainNote(type)}.md`, type === 'talk'
    ? `${head}event: \ndate: \ntarget: 30\ncover: \n---\n\n## Abstract\n\n\n## Audience\n\n\n## Key points\n\n`
    : type === 'fiction'
      ? `${head}target: 80000\ncover: \n---\n\n## Premise\n\n\n## Synopsis\n\n\n## Themes\n\n`
      : `${head}target: 60000\ncover: \n---\n\n## Purpose\n\n\n## Readers\n\n\n## Outline\n\n`)
}

const TEMPLATES: Record<Section, (order: number) => string> = {
  chapters: n => `---\norder: ${n}\nstatus: idea\npart: \npov: \nplaces: []\n---\n\n`,
  slides: n => `---\norder: ${n}\nsection: \nlayout: \nimage: \nminutes: 1\n---\n\n# {{title}}\n\n- \n\n## Notes\n\n`,
  arc: n => `---\norder: ${n}\nact: 1\nchapter: \n---\n\nWhat happens:\n\nWhat changes:\n`,
  wiki: () => '',
  notes: () => '',
  artwork: () => '',
}

/** Headings to start each kind of wiki entry with. Any other type gets a plain page. */
const WIKI_BODY: Record<string, [string, string[]]> = {
  person: ['role: \nborn: \n', ['Appearance', 'Wants', 'Backstory']],
  place: ['', ['Description', 'Significance']],
  event: ['date: \n', ['What happened', 'Consequences']],
  technology: ['', ['How it works', 'Limits and costs']],
  source: ['author: \nyear: \npublisher: \nurl: \n', ['Summary', 'Useful for']],
}

function wikiTemplate(type: string) {
  const [extra, headings] = WIKI_BODY[type] ?? ['', ['Summary']]
  return `---\ntype: ${JSON.stringify(type)}\naliases: []\n${extra}related: []\n---\n\n${headings.map(h => `## ${h}\n\n`).join('\n')}`
}

export const wikiType = (app: App, file: TFile) => String(frontmatter(app, file).type ?? '').trim().toLowerCase() || 'other'

export type Area = Section | 'otherBooks' | 'elsewhere'
export interface CrossRefs { mentionedIn: Map<Area, TFile[]>; linksTo: Map<Area, TFile[]> }

/** Which part of the book a note belongs to. */
export function areaOf(book: Book, file: TFile): Area {
  for (const s of Object.keys(SECTIONS) as Section[]) if (file.path.startsWith(sectionPath(book, s) + '/')) return s
  if (wikiScope(book, file) === 'series') return 'wiki'
  if (book.series && file.path.startsWith(book.series.folder + '/')) return 'otherBooks'
  return 'elsewhere'
}

/** Everything that links to a note, and everything it links to, grouped by part of the book. */
export function crossRefs(app: App, book: Book, file: TFile): CrossRefs {
  const group = (paths: string[]) => {
    const out = new Map<Area, TFile[]>()
    for (const p of paths) {
      const f = app.vault.getAbstractFileByPath(p)
      if (!(f instanceof TFile) || f.path === file.path || f.path === book.file.path) continue
      const a = areaOf(book, f)
      out.set(a, [...(out.get(a) ?? []), f])
    }
    for (const list of out.values()) list.sort((x, y) => x.basename.localeCompare(y.basename))
    return out
  }
  const links = app.metadataCache.resolvedLinks
  return {
    mentionedIn: group(Object.keys(links).filter(src => links[src]?.[file.path])),
    linksTo: group(Object.keys(links[file.path] ?? {})),
  }
}

export async function createItem(app: App, book: Book, section: Section, name: string, type = '', scope: 'series' | 'book' = 'book'): Promise<TFile> {
  const folder = section === 'wiki' && scope === 'series' && book.series ? seriesWikiPath(book.series) : sectionPath(book, section)
  await ensureFolder(app, folder)
  const existing = items(app, book, section)
  const last = Math.max(0, ...existing.map(f => Number(frontmatter(app, f).order) || 0))
  return app.vault.create(await uniquePath(app, folder, safeName(name) || 'Untitled', 'md'), section === 'wiki' ? wikiTemplate(type || 'other') : TEMPLATES[section](Math.max(last, existing.length) + 1).replace('{{title}}', name.trim()))
}

export async function addImage(app: App, book: Book, name: string, data: ArrayBuffer): Promise<TFile> {
  const folder = sectionPath(book, 'artwork')
  await ensureFolder(app, folder)
  const dot = name.lastIndexOf('.')
  return app.vault.createBinary(await uniquePath(app, folder, safeName(name.slice(0, dot)) || 'image', name.slice(dot + 1).toLowerCase()), data)
}

/** Moves a chapter or beat one place and renumbers the rest, so the order stays 1, 2, 3… */
export async function move(app: App, book: Book, section: Section, file: TFile, delta: -1 | 1) {
  const list = items(app, book, section)
  const from = list.indexOf(file), to = from + delta
  if (from < 0 || to < 0 || to >= list.length) return
  list.splice(to, 0, list.splice(from, 1)[0])
  for (const [n, f] of list.entries())
    if (Number(frontmatter(app, f).order) !== n + 1) await app.fileManager.processFrontMatter(f, fm => { fm.order = n + 1 })
}

export async function setCover(app: App, book: Book, image: TFile) {
  await app.fileManager.processFrontMatter(book.file, fm => { fm.cover = `[[${image.path}]]` })
}

/** Changes what kind of project a book is. Its files stay where they are. */
export async function changeType(app: App, book: Book, type: ProjectType) {
  for (const s of sectionsFor(type)) await ensureFolder(app, sectionPath(book, s))
  await app.fileManager.processFrontMatter(book.file, fm => {
    // A talk's target is in minutes, a book's in words.
    if ((fm.type === 'talk') !== (type === 'talk')) fm.target = type === 'talk' ? 30 : type === 'fiction' ? 80000 : 60000
    fm.type = type
  })
  const path = normalizePath(`${book.folder}/${mainNote(type)}.md`)
  if (path !== book.file.path && !app.vault.getAbstractFileByPath(path)) await app.fileManager.renameFile(book.file, path)
}

/** Moves a project's folder to the trash, unless that would take more than the project with it. */
export async function removeBook(app: App, book: Book) {
  const folder = book.file.parent
  if (!folder || folder.isRoot()) throw new Error('Not removed: this project is at the top of the vault. Delete the files by hand.')
  const shared = app.vault.getMarkdownFiles().some(f => f !== book.file && (MAIN_NOTES.includes(f.basename) || f.basename === 'Series') && f.path.startsWith(folder.path + '/'))
  if (shared) throw new Error(`Not removed: “${folder.path}” also holds a series or another book. Delete the files by hand.`)
  await app.vault.trash(folder, true)
}

/** How many files are in a project's folder, exports included. */
export const fileCount = (app: App, book: Book) => app.vault.getFiles().filter(f => !book.folder || f.path.startsWith(book.folder + '/')).length

export async function writeExport(app: App, book: Book, name: string, data: Uint8Array): Promise<string> {
  const folder = normalizePath(`${book.folder}/${EXPORTS}`)
  await ensureFolder(app, folder)
  const path = normalizePath(`${folder}/${name}`)
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer
  const existing = app.vault.getAbstractFileByPath(path)
  if (existing instanceof TFile) await app.vault.modifyBinary(existing, buffer)
  else await app.vault.createBinary(path, buffer)
  return path
}
