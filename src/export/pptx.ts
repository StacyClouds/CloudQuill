import PptxGenJS from 'pptxgenjs'
import JSZip from 'jszip'
import type { Block, Inline } from './markdown'
import { highlightLines } from './highlight'
import { texToSvg } from './math'
import { texToUnicode } from './unimath'
import { base64, contain, type SlideData, type TalkSource } from './slides'

type Run = PptxGenJS.TextProps
const W = 10, H = 5.625, M = 0.5
const INK = '1F2328', MUTED = '5B636D', ACCENT = '1A5FB4', FONT = 'Calibri'
const SLIDE_IMAGES = ['image/png', 'image/jpeg', 'image/gif']

let formulas: { tex: string }[] = []
function runs(inl: Inline[], extra: PptxGenJS.TextPropsOptions = {}): Run[] {
  return inl.map(x => x.math !== undefined ? { ...x, text: texToUnicode(formulas[x.math]?.tex ?? ''), i: true } : x).filter(x => x.text).map(x => ({
    text: x.text === '\n' ? '' : x.text,
    options: { ...extra, bold: x.b || extra.bold, italic: x.i || extra.italic, strike: x.s ? 'sngStrike' : undefined, fontFace: x.code ? 'Courier New' : undefined, breakLine: x.text === '\n' || undefined },
  }))
}

/** Slide text as PowerPoint runs: paragraphs, bullets (nested) and numbered lists. */
function textRuns(blocks: Block[], level = 0): Run[] {
  const out: Run[] = []
  const end = () => { if (out.length) out[out.length - 1].options = { ...out[out.length - 1].options, breakLine: true } }
  for (const b of blocks) {
    switch (b.t) {
      case 'p': out.push(...runs(b.inl, level ? { indentLevel: level } : {})); end(); break
      case 'h': out.push(...runs(b.inl, { bold: true, color: ACCENT })); end(); break
      case 'quote': out.push(...textRuns(b.blocks, level).map(r => ({ ...r, options: { ...r.options, italic: true } }))); break
      case 'code':
        for (const line of highlightLines(b.text, b.lang)) {
          const parts: Run[] = line.length ? line.map(r => ({ text: r.text, options: { fontFace: 'Courier New', color: r.color?.slice(1), bold: r.bold, italic: r.italic } })) : [{ text: ' ', options: { fontFace: 'Courier New' } }]
          out.push(...parts); end()
        }
        break
      case 'list':
        for (const item of b.items) {
          const [first, ...rest] = item
          const bullet = b.ordered ? { type: 'number' as const } : true
          const head = first && (first.t === 'p' || first.t === 'h') ? runs(first.inl) : [{ text: '' }]
          head[0] = { ...head[0], options: { ...head[0].options, bullet, indentLevel: level } }
          out.push(...head); end()
          out.push(...textRuns(rest.filter(x => x.t === 'list'), level + 1))
        }
        break
    }
  }
  return out
}

/** Smaller type for longer slides, so text fits without PowerPoint having to shrink it. */
function bodySize(blocks: Block[], wide: boolean) {
  const chars = JSON.stringify(blocks).length / 3
  const base = wide ? 24 : 20
  return chars > 600 ? base - 8 : chars > 350 ? base - 4 : base
}

function addSlide(pptx: PptxGenJS, s: SlideData, talk: TalkSource, n: number) {
  const slide = pptx.addSlide()
  const image = s.image && SLIDE_IMAGES.includes(s.image.mime) ? s.image : undefined
  const data = image && `${image.mime};base64,${base64(image.data)}`
  const title = (box: PptxGenJS.TextPropsOptions) => s.title && slide.addText(s.title, { fontFace: FONT, color: INK, bold: true, fontSize: 30, valign: 'top', margin: 0, fit: 'shrink', ...box })
  formulas = s.maths ?? []
  const tables = s.blocks.filter(b => b.t === 'table'), text = s.blocks.filter(b => b.t !== 'table' && b.t !== 'math')
  const displays = s.blocks.filter(b => b.t === 'math')
  // Text goes first; a table takes the space below it.
  const body = (box: { x: number; y: number; w: number; h: number }, wide: boolean) => {
    let { y, h } = box
    if (text.length) {
      const th = tables.length || displays.length ? h * 0.35 : h
      slide.addText(textRuns(text), { fontFace: FONT, color: INK, fontSize: bodySize(text, wide), valign: 'top', margin: 0, paraSpaceAfter: 6, fit: 'shrink', x: box.x, w: box.w, y, h: th })
      y += th + 0.1; h -= th + 0.1
    }
    // Formulas on their own line go below the text as pictures, one under another.
    for (const d of displays) {
      const f = d.t === 'math' ? formulas[d.index] : undefined
      if (!f || h < 0.4) continue
      const m = texToSvg(f.tex, true)
      if (m.error) continue
      const ex = 0.11, w = Math.min(box.w, m.widthEx * ex), hh = Math.min(h, (m.heightEx * ex))
      const scale = Math.min(1, box.w / (m.widthEx * ex), h / (m.heightEx * ex))
      slide.addImage({ data: `data:image/svg+xml;base64,${base64(new TextEncoder().encode(m.svg.replace(/width="[\d.]+ex" height="[\d.]+ex"/, `width="${Math.round(m.widthEx * 9)}" height="${Math.round(m.heightEx * 9)}"`)))}`, x: box.x + (box.w - w * scale) / 2, y, w: w * scale, h: hh * scale })
      y += hh * scale + 0.15; h -= hh * scale + 0.15
    }
    const t = tables[0]
    if (t && t.t === 'table') {
      const cell = (c: Inline[], i: number, head: boolean): PptxGenJS.TableCell => ({ text: runs(c), options: { bold: head, align: t.align[i] ?? 'left', fill: head ? { color: 'F0F0F0' } : undefined } })
      slide.addTable([t.head.map((c, i) => cell(c, i, true)), ...t.rows.map(r => t.head.map((_, i) => cell(r[i] ?? [], i, false)))], {
        x: box.x, y, w: box.w, fontFace: FONT, fontSize: t.rows.length > 8 ? 11 : 14, color: INK, border: { type: 'solid', color: 'BBBBBB', pt: 0.75 }, margin: 0.05, valign: 'middle', autoPage: false,
      })
    }
  }

  switch (s.layout) {
    case 'title': {
      if (data) {
        slide.addImage({ data, x: 0, y: 0, w: W, h: H, sizing: { type: 'cover', w: W, h: H } })
        slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: W, h: H, fill: { color: '000000', transparency: 45 }, line: { type: 'none' } })
      }
      const on = data ? 'FFFFFF' : INK
      slide.addText(s.title || talk.title, { x: M, y: 1.5, w: W - 2 * M, h: 1.4, fontFace: FONT, fontSize: 40, bold: true, color: on, align: 'center', valign: 'bottom', fit: 'shrink' })
      const sub = s.blocks.length ? textRuns(s.blocks) : [{ text: [talk.author, talk.event, talk.date].filter(Boolean).join(' · ') }]
      slide.addText(sub, { x: M, y: 3.05, w: W - 2 * M, h: 1.2, fontFace: FONT, fontSize: 20, color: data ? 'FFFFFF' : MUTED, align: 'center', valign: 'top', fit: 'shrink' })
      break
    }
    case 'section':
      slide.background = { color: ACCENT }
      slide.addText(s.title, { x: M, y: 1.6, w: W - 2 * M, h: 1.6, fontFace: FONT, fontSize: 40, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle', fit: 'shrink' })
      if (s.blocks.length) slide.addText(textRuns(s.blocks), { x: M, y: 3.3, w: W - 2 * M, h: 1.2, fontFace: FONT, fontSize: 20, color: 'FFFFFF', align: 'center', valign: 'top' })
      break
    case 'image':
      slide.background = { color: '111111' }
      if (image && data) slide.addImage({ data, ...contain(image, { x: 0, y: 0, w: W, h: s.title ? H - 0.75 : H }) })
      if (s.title) slide.addText(s.title, { x: M, y: H - 0.72, w: W - 2 * M, h: 0.6, fontFace: FONT, fontSize: 20, color: 'FFFFFF', align: 'center', valign: 'middle', fit: 'shrink' })
      break
    case 'image-left': case 'image-right': {
      const left = s.layout === 'image-left'
      const half = W / 2
      if (image && data) slide.addImage({ data, ...contain(image, { x: left ? 0.35 : half + 0.15, y: 0.35, w: half - 0.5, h: H - 0.7 }) })
      const x = left ? half + 0.15 : M
      title({ x, y: 0.45, w: half - 0.65, h: 1.0 })
      body({ x, y: 1.55, w: half - 0.65, h: H - 2.0 }, false)
      break
    }
    case 'text':
      title({ x: M, y: 0.4, w: W - 2 * M, h: 0.85 })
      body({ x: M, y: 1.4, w: W - 2 * M, h: H - 1.9 }, true)
      break
  }
  if (s.layout !== 'title' && s.layout !== 'section')
    slide.addText(String(n + 1), { x: W - 0.9, y: H - 0.4, w: 0.6, h: 0.3, fontFace: FONT, fontSize: 10, color: s.layout === 'image' ? 'BBBBBB' : MUTED, align: 'right' })
  if (s.notes) slide.addNotes(s.notes)
}

export async function buildPptx(talk: TalkSource): Promise<Uint8Array> {
  const pptx = new PptxGenJS()
  pptx.layout = 'LAYOUT_16x9'
  pptx.title = talk.title
  pptx.author = talk.author
  pptx.subject = talk.event
  pptx.theme = { headFontFace: FONT, bodyFontFace: FONT }
  talk.slides.forEach((s, n) => addSlide(pptx, s, talk, n))
  const out = await pptx.write({ outputType: 'uint8array' }) as Uint8Array | ArrayBuffer
  return onePropertiesPerParagraph(out instanceof Uint8Array ? out : new Uint8Array(out))
}

/**
 * PptxGenJS writes paragraph settings before every run, not once per paragraph, so a bold word
 * inside a bullet turns the bullet off and PowerPoint may call the file damaged. Keep only the first.
 */
export async function onePropertiesPerParagraph(file: Uint8Array): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(file)
  const parts = Object.keys(zip.files).filter(n => /^ppt\/(slides|notesSlides|slideLayouts|slideMasters)\/[^/]+\.xml$/.test(n))
  for (const name of parts) {
    const xml = await zip.file(name)!.async('string')
    const fixed = xml.replace(/<a:p>([\s\S]*?)<\/a:p>/g, (_, inner: string) => {
      let first = true
      return `<a:p>${inner.replace(/<a:pPr\b[^>]*?(?:\/>|>[\s\S]*?<\/a:pPr>)/g, (m: string) => first ? (first = false, m) : '')}</a:p>`
    })
    if (fixed !== xml) zip.file(name, fixed)
  }
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' })
}
