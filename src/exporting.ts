import { type App, TFile } from 'obsidian'
import { type Book, frontmatter, items, linkTarget, wikiType, IMAGE_EXTENSIONS, writeExport, safeName } from './book'
import { prepare } from './export/markdown'
import { bookId, mimeFor, type ExportImage, type ExportSource } from './export/source'
import { notesText, pickLayout, splitSlide, type TalkSource } from './export/slides'
import { parse } from './export/markdown'
import { renderDiagrams } from './diagrams'

/** Gathers the book from the vault. Only plain vault calls, so it works on phones too. */
export async function gather(app: App, book: Book): Promise<ExportSource> {
  const cache = new Map<string, ExportImage>()
  const load = async (file: TFile) => {
    let img = cache.get(file.path)
    if (!img) cache.set(file.path, img = { name: file.name, mime: mimeFor(file.name), data: new Uint8Array(await app.vault.readBinary(file)) })
    return img
  }
  const settings = frontmatter(app, book.file)
  const src: ExportSource = {
    id: bookId(`${book.folder}\n${book.title}`), title: book.title, author: book.author, language: book.language, chapters: [], images: new Map(),
    figures: typeof settings.figures === 'boolean' ? settings.figures : book.type !== 'fiction',
  }
  const included: TFile[] = []
  const numbering = typeof settings.numbering === 'boolean' ? settings.numbering : book.type === 'technical'
  let chapterNumber = 0, diagramFailures = 0
  for (const [n, file] of items(app, book, 'chapters').entries()) {
    const fm = frontmatter(app, file)
    if (fm.exclude === true || fm.status === 'cut') continue
    const prepared = prepare(await app.vault.cachedRead(file), link => {
      const target = app.metadataCache.getFirstLinkpathDest(link, file.path)
      if (!target) return null
      return IMAGE_EXTENSIONS.includes(target.extension.toLowerCase()) ? { image: target.path } : { name: target.basename }
    })
    const { images, footnotes, maths } = prepared
    const drawn = await renderDiagrams(prepared.markdown)
    diagramFailures += drawn.failed
    const markdown = drawn.markdown
    const index = src.chapters.length
    included.push(file)
    drawn.images.forEach((img, k) => src.images.set(`${index}:g${k}`, img))
    const matter = fm.matter === 'front' || fm.matter === 'back' ? fm.matter : 'main'
    const title = typeof fm.title === 'string' && fm.title.trim() ? fm.title.trim() : file.basename.replace(/^\d+[\s.)_-]+/, '') || `Chapter ${n + 1}`
    const number = numbering && matter === 'main' ? ++chapterNumber : 0
    src.chapters.push({
      title: number ? `${number}. ${title}` : title,
      markdown: number ? numberHeadings(markdown, number) : markdown, footnotes, maths, matter, part: matter === 'main' && typeof fm.part === 'string' ? fm.part.trim() : '',
    })
    for (const [k, path] of images.entries()) {
      const f = app.vault.getAbstractFileByPath(path)
      if (f instanceof TFile) src.images.set(`${index}:${k}`, await load(f))
    }
  }
  const cover = linkTarget(app, book.cover, book.file.path)
  if (cover && IMAGE_EXTENSIONS.includes(cover.extension.toLowerCase())) src.cover = await load(cover)
  // Non-fiction lists the sources its chapters link to. Set "bibliography: all" for every source, or false for none.
  const want = settings.bibliography ?? (book.type === 'fiction' ? false : true)
  if (want !== false) {
    const links = app.metadataCache.resolvedLinks
    const sources = items(app, book, 'wiki').filter(f => wikiType(app, f) === 'source')
      .filter(f => want === 'all' || included.some(c => links[c.path]?.[f.path]))
    src.bibliography = sources.map(f => ({ key: sortKey(app, f), text: citation(app, f) }))
      .sort((a, b) => a.key.localeCompare(b.key)).map(x => x.text)
  }
  src.diagramFailures = diagramFailures
  return src
}

/**
 * Numbers a chapter's headings as 2.1, 2.1.1 and so on, three levels deep. The chapter's highest
 * heading level counts as the first, whether it is written # or ##. Code blocks are left alone.
 */
export function numberHeadings(markdown: string, chapter: number): string {
  const lines = markdown.split('\n')
  let fence = ''
  const levels: number[] = []
  for (const line of lines) {
    const f = line.match(/^\s*(`{3,}|~{3,})/)
    if (f) { fence = fence ? (line.trim().startsWith(fence) ? '' : fence) : f[1]; continue }
    const h = !fence && line.match(/^(#{1,6})\s+\S/)
    if (h) levels.push(h[1].length)
  }
  const top = Math.min(...levels, 7)
  const counts = [0, 0, 0]
  fence = ''
  return lines.map(line => {
    const f = line.match(/^\s*(`{3,}|~{3,})/)
    if (f) { fence = fence ? (line.trim().startsWith(fence) ? '' : fence) : f[1]; return line }
    const h = !fence && line.match(/^(#{1,6})(\s+)(.*)$/)
    if (!h) return line
    const depth = h[1].length - top
    if (depth > 2) return line
    counts[depth]++
    counts.fill(0, depth + 1)
    return `${h[1]}${h[2]}${[chapter, ...counts.slice(0, depth + 1)].join('.')} ${h[3]}`
  }).join('\n')
}

const field = (app: App, f: TFile, k: string) => {
  const v = frontmatter(app, f)[k]
  return (Array.isArray(v) ? v.join(', ') : v == null ? '' : String(v)).trim()
}
const sortKey = (app: App, f: TFile) => `${field(app, f, 'author') || field(app, f, 'title') || f.basename}`.toLowerCase()

/** One bibliography entry, from a source entry's properties: author, year (or date), title, publisher, url. */
export function citation(app: App, f: TFile): string {
  const md = (s: string) => s.replace(/([*_`[\]])/g, '\\$1')
  const author = field(app, f, 'author'), year = field(app, f, 'year') || field(app, f, 'date').slice(0, 4)
  const title = field(app, f, 'title') || f.basename, publisher = field(app, f, 'publisher'), url = field(app, f, 'url')
  const head = author ? `${md(author)}${year ? ` (${md(year)})` : ''}. *${md(title)}*.` : `*${md(title)}*${year ? ` (${md(year)})` : ''}.`
  return [head, publisher && `${md(publisher)}.`, url && `<${url}>`].filter(Boolean).join(' ')
}

/** Gathers a talk's slides: title, text, speaker notes and image for each. */
export async function gatherTalk(app: App, book: Book): Promise<TalkSource> {
  const talk: TalkSource = { title: book.title, author: book.author, event: book.event, date: book.date, language: book.language, slides: [] }
  for (const file of items(app, book, 'slides')) {
    const fm = frontmatter(app, file)
    if (fm.exclude === true || fm.hidden === true) continue
    const prepared = prepare(await app.vault.cachedRead(file), link => {
      const target = app.metadataCache.getFirstLinkpathDest(link, file.path)
      if (!target) return null
      return IMAGE_EXTENSIONS.includes(target.extension.toLowerCase()) ? { image: target.path } : { name: target.basename }
    })
    const { images, maths } = prepared
    const drawn = await renderDiagrams(prepared.markdown)
    const { title, body, notes } = splitSlide(drawn.markdown)
    const blocks = parse(body)
    // The image named in the slide's properties, or else the first picture in its text.
    let image = linkTarget(app, fm.image, file.path)
    let diagram: ExportImage | undefined
    if (!image) {
      const first = blocks.find(b => b.t === 'img')
      const key = first && first.t === 'img' ? first.key : undefined
      if (key?.startsWith('g')) diagram = drawn.images[Number(key.slice(1))]
      const path = key && !key.startsWith('g') ? images[Number(key)] : undefined
      const f = path ? app.vault.getAbstractFileByPath(path) : null
      if (f instanceof TFile) image = f
    }
    const data = diagram ?? (image && IMAGE_EXTENSIONS.includes(image.extension.toLowerCase())
      ? { name: image.name, mime: mimeFor(image.name), data: new Uint8Array(await app.vault.readBinary(image)) } : undefined)
    const text = blocks.filter(b => b.t !== 'img')
    talk.slides.push({
      title: title ?? (typeof fm.title === 'string' ? fm.title : file.basename),
      blocks: text, notes: notesText(notes), image: data, maths,
      layout: pickLayout(fm.layout, talk.slides.length, !!data, text.length > 0),
      section: typeof fm.section === 'string' ? fm.section : '', minutes: Number(fm.minutes) || 0,
    })
  }
  return talk
}

export async function exportTalk(app: App, book: Book, format: 'pptx' | 'html') {
  const talk = await gatherTalk(app, book)
  if (!talk.slides.length) throw new Error('There are no slides to export yet.')
  const name = `${safeName(book.title) || 'Talk'}.${format}`
  if (format === 'pptx') {
    const { buildPptx } = await import('./export/pptx')
    return { path: await writeExport(app, book, name, await buildPptx(talk)), failures: 0 }
  }
  const { buildHtmlDeck } = await import('./export/htmlslides')
  return { path: await writeExport(app, book, name, new TextEncoder().encode(buildHtmlDeck(talk))), failures: 0 }
}

export async function exportBook(app: App, book: Book, format: 'epub' | 'pdf', pageSize: string, contents: boolean) {
  const src = await gather(app, book)
  if (!src.chapters.length) throw new Error('There are no chapters to export yet.')
  const name = `${safeName(book.title) || 'Book'}.${format}`
  const failures = src.diagramFailures ?? 0
  if (format === 'epub') {
    const { buildEpub } = await import('./export/epub')
    return { path: await writeExport(app, book, name, await buildEpub(src)), failures }
  }
  const { buildPdf, PAGE_SIZES } = await import('./export/pdf')
  return { path: await writeExport(app, book, name, await buildPdf(src, (pageSize in PAGE_SIZES ? pageSize : 'A5') as keyof typeof PAGE_SIZES, contents)), failures }
}
