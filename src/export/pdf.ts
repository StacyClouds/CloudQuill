import pdfMake from 'pdfmake/build/pdfmake'
import vfs from 'pdfmake/build/vfs_fonts'
import courier from 'pdfmake/build/standard-fonts/Courier'
import { highlightLines } from './highlight'
import { texToSvg } from './math'
import { texToUnicode } from './unimath'
import type { Content, ContentText, TDocumentDefinitions } from 'pdfmake/interfaces'
import { parse, startsSection, type Block, type Inline } from './markdown'
import { readingOrder, type ExportImage, type ExportSource } from './source'

export const PAGE_SIZES = {
  A5: { width: 419.53, height: 595.28 },
  '6 × 9 in': { width: 432, height: 648 },
  A4: { width: 595.28, height: 841.89 },
  Letter: { width: 612, height: 792 },
} as const
export type PageSize = keyof typeof PAGE_SIZES

let ready = false
function setup() {
  if (ready) return
  pdfMake.addVirtualFileSystem(vfs)
  // Courier is one of the PDF standard fonts, so it adds almost nothing to the plugin. It covers Western European characters.
  ;(pdfMake as unknown as { addFontContainer(c: unknown): void }).addFontContainer(courier)
  // Everything the PDF needs is passed in; it must never fetch anything.
  ;(pdfMake as unknown as { setUrlAccessPolicy(f: (u: string) => boolean): void }).setUrlAccessPolicy(() => false)
  ready = true
}

function dataUrl(img: ExportImage) {
  if (img.mime !== 'image/png' && img.mime !== 'image/jpeg') return undefined
  let s = ''
  for (let i = 0; i < img.data.length; i += 0x8000) s += String.fromCharCode(...img.data.subarray(i, i + 0x8000))
  return `data:${img.mime};base64,${btoa(s)}`
}

function inl(xs: Inline[], maths?: { tex: string }[]): ContentText[] {
  // A line of PDF text can't hold a picture, so formulas inside a sentence are written out in plain characters.
  return xs.map(x => x.math !== undefined
    ? { text: texToUnicode(maths?.[x.math]?.tex ?? ''), italics: true } as ContentText
    : x.fn
    ? { text: x.text, sup: true, fontSize: 7 } as ContentText
    : { text: x.text, bold: x.b, italics: x.i, decoration: x.s ? 'lineThrough' : undefined, font: x.code ? 'Courier' : undefined })
}

export async function buildPdf(src: ExportSource, size: PageSize, contents = true): Promise<Uint8Array> {
  setup()
  const page = PAGE_SIZES[size]
  const margin = Math.round(page.width * 0.12)
  const box = { w: page.width - 2 * margin, h: page.height - 2 * margin - 20 }
  const fontSize = page.width < 500 ? 10.5 : 11.5
  const urls = new Map<ExportImage, string | undefined>()
  const image = (img?: ExportImage) => { if (!img) return undefined; if (!urls.has(img)) urls.set(img, dataUrl(img)); return urls.get(img) }

  let figures = 0
  const maths = (chapter: number) => chapter >= 0 ? src.chapters[chapter]?.maths : undefined
  const blocks = (bs: Block[], chapter: number): Content[] => bs.map((b, n): Content => {
    switch (b.t) {
      case 'p': return { text: inl(b.inl, maths(chapter)), leadingIndent: startsSection(bs[n - 1]) ? 0 : fontSize * 1.5, alignment: 'justify', lineHeight: 1.3 }
      case 'h': return { text: inl(b.inl, maths(chapter)), bold: true, fontSize: fontSize * (b.level <= 1 ? 1.3 : 1.1), margin: [0, fontSize, 0, fontSize / 2], headlineLevel: 1 } as Content
      case 'quote': return { stack: blocks(b.blocks, chapter), italics: true, margin: [fontSize * 2, fontSize / 2, fontSize * 2, fontSize / 2] }
      case 'list': return b.ordered ? { ol: b.items.map(i => ({ stack: blocks(i, chapter) })), margin: [0, 4, 0, 4] }
                                    : { ul: b.items.map(i => ({ stack: blocks(i, chapter) })), margin: [0, 4, 0, 4] }
      case 'break': return { text: '*     *     *', alignment: 'center', margin: [0, fontSize, 0, fontSize] }
      case 'code': {
        const lines = highlightLines(b.text, b.lang).map((line, i, all) => [...line.map(r => ({ text: r.text, color: r.color, bold: r.bold, italics: r.italic })), ...(i < all.length - 1 ? [{ text: '\n' }] : [])]).flat()
        return { table: { widths: ['*'], body: [[{ text: lines.length ? lines : ' ', font: 'Courier', fontSize: fontSize * 0.78, lineHeight: 1.2, preserveLeadingSpaces: true, fillColor: '#f6f8fa', margin: [6, 5, 6, 5] }]] }, layout: 'noBorders', margin: [0, fontSize * 0.5, 0, fontSize * 0.5] }
      }
      case 'math': {
        const f = maths(chapter)?.[b.index]
        if (!f) return { text: '' }
        const m = texToSvg(f.tex, true)
        if (m.error) return { text: f.tex, font: 'Courier', fontSize: fontSize * 0.85, alignment: 'center', margin: [0, fontSize * 0.5, 0, fontSize * 0.5] }
        const ex = fontSize * 0.45
        return { svg: m.svg, width: Math.min(box.w, m.widthEx * ex), alignment: 'center', margin: [0, fontSize * 0.6, 0, fontSize * 0.6] } as Content
      }
      case 'table': {
        const cell = (c: Inline[], i: number, head: boolean) => ({ text: inl(c), bold: head, alignment: b.align[i] ?? 'left', fillColor: head ? '#f0f0f0' : undefined })
        return {
          table: { headerRows: 1, widths: b.head.map(() => '*'), body: [b.head.map((c, i) => cell(c, i, true)), ...b.rows.map(r => b.head.map((_, i) => cell(r[i] ?? [], i, false)))] },
          layout: { hLineWidth: () => 0.5, vLineWidth: () => 0.5, hLineColor: () => '#bbbbbb', vLineColor: () => '#bbbbbb', paddingLeft: () => 4, paddingRight: () => 4, paddingTop: () => 2, paddingBottom: () => 2 },
          fontSize: fontSize * 0.9, margin: [0, fontSize * 0.5, 0, fontSize * 0.8],
          // Short tables stay on one page; long ones break between rows and repeat their header.
          unbreakable: b.rows.length <= 15, dontBreakRows: true,
        } as Content
      }
      case 'img': {
        const img = src.images.get(`${chapter}:${b.key}`)
        const url = image(img)
        // A diagram the device couldn't turn into a PNG is drawn as a vector picture.
        const vector = img?.mime === 'image/svg+xml' ? new TextDecoder().decode(img.data) : undefined
        if (!url && !vector) return { text: '' }
        const picture: Content = vector ? { svg: vector, fit: [box.w, box.h * 0.55], alignment: 'center', margin: [0, fontSize, 0, fontSize / 2] } : { image: url!, fit: [box.w, box.h * 0.55], alignment: 'center', margin: [0, fontSize, 0, fontSize / 2] }
        if (!src.figures || !b.alt.trim()) return { ...picture, margin: [0, fontSize, 0, fontSize] }
        return { stack: [picture, { text: `Figure ${++figures}. ${b.alt}`, italics: true, fontSize: fontSize * 0.9, alignment: 'center', margin: [0, 0, 0, fontSize] }], unbreakable: true }
      }
    }
  })

  const body: Content[] = []
  const cover = image(src.cover)
  if (cover) body.push({ image: cover, fit: [box.w, box.h], alignment: 'center', pageBreak: 'after' })
  body.push({ text: src.title, fontSize: fontSize * 2.4, alignment: 'center', margin: [0, box.h * 0.3, 0, fontSize * 2] })
  if (src.author) body.push({ text: src.author, fontSize: fontSize * 1.4, alignment: 'center' })
  if (contents && src.chapters.length > 1)
    body.push({ toc: { title: { text: 'Contents', fontSize: fontSize * 1.6, alignment: 'center', margin: [0, 0, 0, fontSize * 2] } }, pageBreak: 'before' })
  for (const piece of readingOrder(src)) {
    if (piece.kind === 'part') {
      body.push({ text: piece.title, tocItem: true, tocStyle: { bold: true }, tocMargin: [0, fontSize * 0.6, 0, 0], fontSize: fontSize * 2, bold: true, alignment: 'center', pageBreak: 'before', margin: [0, box.h * 0.35, 0, 0] })
      continue
    }
    if (piece.kind === 'bibliography') {
      body.push({ text: 'Bibliography', tocItem: true, fontSize: fontSize * 1.8, alignment: 'center', pageBreak: 'before', margin: [0, box.h * 0.15, 0, fontSize * 3] })
      for (const entry of src.bibliography!)
        body.push(...blocks(parse(entry), -1).map(b => ({ ...(b as object), leadingIndent: 0, alignment: 'left', margin: [0, 0, 0, fontSize * 0.6] }) as Content))
      continue
    }
    const { chapter: c, index: n } = piece
    body.push({ text: c.title, tocItem: true, tocMargin: piece.part ? [fontSize * 1.2, 0, 0, 0] : [0, 0, 0, 0], fontSize: fontSize * 1.8, alignment: 'center', pageBreak: 'before', margin: [0, box.h * 0.15, 0, fontSize * 3] })
    body.push(...blocks(parse(c.markdown), n))
    // Notes go at the end of each chapter, numbered as in the text.
    if (c.footnotes?.length) {
      const notes: Content[] = c.footnotes.map((text, k) => ({
        columns: [{ width: fontSize * 1.6, text: `${k + 1}.`, fontSize: fontSize * 0.85 }, { width: '*', stack: blocks(parse(text), n).map(b => ({ ...(b as object), leadingIndent: 0, fontSize: fontSize * 0.85, alignment: 'left' }) as Content) }],
        margin: [0, 0, 0, fontSize * 0.3],
      }))
      // Keep the heading with the first note, so it is never left alone at the foot of a page.
      body.push({ unbreakable: true, stack: [
        { canvas: [{ type: 'line', x1: 0, y1: 0, x2: box.w * 0.3, y2: 0, lineWidth: 0.5 }], margin: [0, fontSize * 1.5, 0, fontSize * 0.5] },
        { text: 'Notes', bold: true, fontSize: fontSize * 0.9, margin: [0, 0, 0, fontSize * 0.4] },
        notes[0],
      ] })
      body.push(...notes.slice(1))
    }
  }

  const front = (cover ? 1 : 0) + 1
  const doc: TDocumentDefinitions = {
    pageSize: page,
    pageMargins: [margin, margin, margin, margin + 10],
    info: { title: src.title, author: src.author },
    defaultStyle: { fontSize, font: 'Roboto' },
    content: body,
    // Never leave a heading alone at the foot of a page.
    pageBreakBefore: (node, pages) =>
      (node as { headlineLevel?: number }).headlineLevel === 1 && pages.getFollowingNodesOnPage().length === 0 && pages.getNodesOnNextPage().length > 0,
    // Physical page numbers, so they match the contents page. The cover and title page show none.
    footer: (current: number) => current <= front ? '' : { text: String(current), alignment: 'center', fontSize: fontSize * 0.8, margin: [0, 10, 0, 0] },
  }
  const buffer = await (pdfMake.createPdf(doc) as unknown as { getBuffer(): Promise<Uint8Array | ArrayBuffer> }).getBuffer()
  return buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
}
