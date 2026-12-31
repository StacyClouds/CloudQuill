import JSZip from 'jszip'
import { parse, startsSection, type Align, type Block, type Inline } from './markdown'
import { highlight } from './highlight'
import { texToMathML } from './math'
import { readingOrder, type ExportImage, type ExportSource } from './source'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg' }

const CSS = `body { font-family: serif; line-height: 1.5; margin: 0 5%; }
h1 { text-align: center; margin: 3em 0 2em; font-weight: normal; page-break-before: always; }
h1.part { margin-top: 35%; font-size: 1.6em; }
h2, h3, h4 { margin: 1.5em 0 0.5em; }
p { margin: 0; text-indent: 1.5em; text-align: justify; }
p.first { text-indent: 0; }
p.break { text-indent: 0; text-align: center; margin: 1em 0; }
blockquote { margin: 1em 2em; font-style: italic; }
div.img, figure { text-align: center; margin: 1em 0; }
div.img img, figure img { max-width: 100%; max-height: 90vh; }
div.math { text-align: center; margin: 1em 0; }
figcaption { font-size: 0.9em; font-style: italic; margin-top: 0.4em; }
pre { white-space: pre-wrap; font-size: 0.85em; font-family: monospace; background: #f6f8fa; padding: 0.6em 0.8em; margin: 1em 0; }
code { font-family: monospace; font-size: 0.9em; }
pre code { font-size: 1em; }
table { border-collapse: collapse; margin: 1em 0; width: 100%; font-size: 0.9em; }
th, td { border: 1px solid #bbb; padding: 0.3em 0.5em; vertical-align: top; }
th { background: #f0f0f0; }
a.noteref { text-decoration: none; }
sup { line-height: 0; }
section.notes { margin-top: 2em; font-size: 0.9em; border-top: 1px solid #999; }
section.notes h2 { font-size: 1em; }
aside.footnote { margin: 0.4em 0; }
aside.footnote p { text-indent: 0; }
ul.bib { list-style: none; padding: 0; }
ul.bib li { margin: 0 0 0.6em 1.5em; text-indent: -1.5em; }
ul.bib p { text-indent: 0; display: inline; }
.title { text-align: center; margin-top: 30%; }
.title h1 { page-break-before: auto; font-size: 2em; }
.title p { text-indent: 0; text-align: center; }
.cover { text-align: center; margin: 0; padding: 0; }
.cover img { max-width: 100%; max-height: 100vh; }`

function page(lang: string, title: string, body: string) {
  return `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${esc(lang)}" lang="${esc(lang)}">
<head><meta charset="utf-8"/><title>${esc(title)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head>
<body>${body}</body>
</html>`
}

interface Ctx { img: (key: string) => string | undefined; ref: (n: number) => string; figure: () => number; figures: boolean; math?: (n: number, display: boolean) => string }

function inl(xs: Inline[], ctx?: Ctx) {
  return xs.map(x => {
    if (x.fn) return ctx ? ctx.ref(x.fn) : ''
    if (x.math !== undefined) return ctx?.math ? ctx.math(x.math, false) : ''
    let h = x.text === '\n' ? '<br/>' : esc(x.text)
    if (x.code) h = `<code>${h}</code>`
    if (x.s) h = `<del>${h}</del>`
    if (x.i) h = `<em>${h}</em>`
    if (x.b) h = `<strong>${h}</strong>`
    return h
  }).join('')
}

function html(bs: Block[], ctx: Ctx): string {
  return bs.map((b, n) => {
    switch (b.t) {
      case 'p': return `<p${startsSection(bs[n - 1]) ? ' class="first"' : ''}>${inl(b.inl, ctx)}</p>`
      case 'h': return `<h${Math.min(6, b.level + 1)}>${inl(b.inl, ctx)}</h${Math.min(6, b.level + 1)}>`
      case 'quote': return `<blockquote>${html(b.blocks, ctx)}</blockquote>`
      case 'list': { const tag = b.ordered ? 'ol' : 'ul'; return `<${tag}>${b.items.map(i => `<li>${html(i, ctx)}</li>`).join('')}</${tag}>` }
      case 'break': return '<p class="break">*&#160;&#160;&#160;*&#160;&#160;&#160;*</p>'
      case 'code': return `<pre><code>${highlight(b.text, b.lang).map(r => {
        const style = [r.color && `color:${r.color}`, r.bold && 'font-weight:bold', r.italic && 'font-style:italic'].filter(Boolean).join(';')
        return style ? `<span style="${style}">${esc(r.text)}</span>` : esc(r.text)
      }).join('')}</code></pre>`
      case 'math': return ctx.math ? `<div class="math">${ctx.math(b.index, true)}</div>` : ''
      case 'table': {
        const cell = (tag: string, c: Inline[], a: Align) => `<${tag}${a ? ` style="text-align:${a}"` : ''}>${inl(c, ctx)}</${tag}>`
        return `<table><thead><tr>${b.head.map((c, i) => cell('th', c, b.align[i])).join('')}</tr></thead><tbody>${b.rows.map(r => `<tr>${r.map((c, i) => cell('td', c, b.align[i])).join('')}</tr>`).join('')}</tbody></table>`
      }
      case 'img': {
        const src = ctx.img(b.key)
        if (!src) return ''
        if (ctx.figures && b.alt.trim()) return `<figure><img src="${src}" alt="${esc(b.alt)}"/><figcaption>Figure ${ctx.figure()}. ${esc(b.alt)}</figcaption></figure>`
        return `<div class="img"><img src="${src}" alt="${esc(b.alt)}"/></div>`
      }
    }
  }).join('\n')
}

export async function buildEpub(src: ExportSource, modified = new Date()): Promise<Uint8Array> {
  const zip = new JSZip()
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' })
  zip.file('META-INF/container.xml', `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
<rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`)
  const lang = src.language || 'en'
  const manifest: string[] = [], spine: string[] = [], files = new Map<ExportImage, string>()
  const addImage = (image: ExportImage, props = '') => {
    let name = files.get(image)
    if (name || !EXT[image.mime]) return name
    name = `images/${files.size + 1}.${EXT[image.mime]}`
    files.set(image, name)
    zip.file(`OEBPS/${name}`, image.data)
    manifest.push(`<item id="img${files.size}" href="${name}" media-type="${image.mime}"${props}/>`)
    return name
  }
  const add = (id: string, title: string, body: string, props = '') => {
    zip.file(`OEBPS/${id}.xhtml`, page(lang, title, body))
    manifest.push(`<item id="${id}" href="${id}.xhtml" media-type="application/xhtml+xml"${props}/>`)
    spine.push(`<itemref idref="${id}"/>`)
  }

  const cover = src.cover && addImage(src.cover, ' properties="cover-image"')
  if (cover) add('cover', 'Cover', `<div class="cover"><img src="${cover}" alt="${esc(src.title)}"/></div>`)
  add('title', src.title, `<div class="title"><h1>${esc(src.title)}</h1>${src.author ? `<p>${esc(src.author)}</p>` : ''}</div>`)

  let figures = 0
  // The contents page nests chapters under their parts.
  const toc: string[] = []
  let open = false
  const close = () => { if (open) toc.push('</ol></li>'); open = false }
  for (const piece of readingOrder(src)) {
    if (piece.kind === 'part') {
      close()
      const id = `part${piece.number}`
      add(id, piece.title, `<section epub:type="part"><h1 class="part">${esc(piece.title)}</h1></section>`)
      toc.push(`<li><a href="${id}.xhtml">${esc(piece.title)}</a><ol>`); open = true
      continue
    }
    if (piece.kind === 'bibliography') {
      close()
      const ctx: Ctx = { img: () => undefined, ref: () => '', figure: () => 0, figures: false }
      const items = src.bibliography!.map(e => `<li>${html(parse(e), ctx)}</li>`).join('\n')
      add('bibliography', 'Bibliography', `<section epub:type="bibliography" role="doc-bibliography"><h1>Bibliography</h1><ul class="bib">${items}</ul></section>`)
      toc.push('<li><a href="bibliography.xhtml">Bibliography</a></li>')
      continue
    }
    const { chapter: c, index: n } = piece
    if (piece.part === undefined) close()
    const id = `chapter${n + 1}`
    const referred = new Set<number>()
    const ctx: Ctx = {
      img: key => { const i = src.images.get(`${n}:${key}`); return i && addImage(i) },
      ref: f => {
        const first = !referred.has(f); referred.add(f)
        return `<a epub:type="noteref" role="doc-noteref" class="noteref" href="#${id}-fn${f}"${first ? ` id="${id}-ref${f}"` : ''}><sup>${f}</sup></a>`
      },
      figure: () => ++figures, figures: !!src.figures,
      math: (k, display) => { const f = c.maths?.[k]; return f ? texToMathML(f.tex, display) : '' },
    }
    const body = html(parse(c.markdown), ctx)
    const notes = (c.footnotes ?? []).map((text, k) => {
      const f = k + 1
      const inner = html(parse(text), { ...ctx, ref: () => '' })
      const back = referred.has(f) ? `<a href="#${id}-ref${f}">${f}.</a> ` : `${f}. `
      return `<aside epub:type="footnote" role="doc-footnote" class="footnote" id="${id}-fn${f}">${inner.replace(/^<p( class="first")?>/, `<p>${back}`)}</aside>`
    }).join('\n')
    const kind = c.matter === 'front' ? 'frontmatter chapter' : c.matter === 'back' ? 'backmatter chapter' : 'chapter'
    const content = `<section epub:type="${kind}"><h1>${esc(c.title)}</h1>\n${body}${notes ? `\n<section class="notes" role="doc-endnotes"><h2>Notes</h2>\n${notes}</section>` : ''}</section>`
    // EPUB readers are told which pages hold MathML.
    add(id, c.title, content, content.includes('<math') ? ' properties="mathml"' : '')
    toc.push(`<li><a href="${id}.xhtml">${esc(c.title)}</a></li>`)
  }
  close()
  zip.file('OEBPS/nav.xhtml', page(lang, 'Contents', `<nav epub:type="toc" id="toc"><h1>Contents</h1><ol>${toc.join('')}</ol></nav>`))
  manifest.push('<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>')
  manifest.push('<item id="css" href="style.css" media-type="text/css"/>')
  zip.file('OEBPS/style.css', CSS)
  zip.file('OEBPS/content.opf', `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="${esc(lang)}">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="bookid">${esc(src.id)}</dc:identifier>
<dc:title>${esc(src.title)}</dc:title>
${src.author ? `<dc:creator>${esc(src.author)}</dc:creator>` : ''}
<dc:language>${esc(lang)}</dc:language>
<meta property="dcterms:modified">${modified.toISOString().replace(/\.\d+Z$/, 'Z')}</meta>
</metadata>
<manifest>
${manifest.join('\n')}
</manifest>
<spine>
${spine.join('\n')}
</spine>
</package>`)
  return zip.generateAsync({ type: 'uint8array', mimeType: 'application/epub+zip', compression: 'DEFLATE' })
}
