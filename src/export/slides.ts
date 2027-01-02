import { parse, type Block, type Inline } from './markdown'
import type { ExportImage } from './source'

export const LAYOUTS = ['title', 'section', 'text', 'image', 'image-left', 'image-right'] as const
export type Layout = typeof LAYOUTS[number]

export interface SlideData {
  title: string
  blocks: Block[]
  notes: string
  layout: Layout
  section: string
  minutes: number
  image?: ExportImage
  maths?: { tex: string; display: boolean }[]
}

export interface TalkSource {
  title: string
  author: string
  event: string
  date: string
  language: string
  slides: SlideData[]
}

/**
 * Splits one slide note into its title, the text on the slide and the speaker notes.
 * The first "# Heading" is the title. Everything under a "Notes" or "Speaker notes" heading is notes.
 */
export function splitSlide(markdown: string): { title?: string; body: string; notes: string } {
  const at = markdown.search(/^#{1,6}[ \t]+(speaker[ \t]+)?notes[ \t]*$/im)
  let body = at < 0 ? markdown : markdown.slice(0, at)
  const notes = at < 0 ? '' : markdown.slice(at).replace(/^.*\n?/, '')
  let title: string | undefined
  body = body.replace(/^#[ \t]+(.+?)[ \t]*#*[ \t]*$/m, (_, t: string) => { title ??= t; return '' })
  return { title, body: body.trim(), notes: notes.trim() }
}

export const pickLayout = (asked: unknown, index: number, hasImage: boolean, hasBody: boolean): Layout =>
  typeof asked === 'string' && (LAYOUTS as readonly string[]).includes(asked.trim()) ? asked.trim() as Layout
    : index === 0 ? 'title' : hasImage ? 'image-right' : hasBody ? 'text' : 'section'

/** Plain text for speaker notes, which PowerPoint shows without formatting. */
export function plainText(blocks: Block[], depth = 0): string {
  const line = (inl: Inline[]) => inl.map(x => x.text).join('')
  return blocks.map(b => {
    switch (b.t) {
      case 'p': case 'h': return line(b.inl)
      case 'quote': return plainText(b.blocks, depth)
      case 'list': return b.items.map((i, n) => `${'  '.repeat(depth)}${b.ordered ? `${n + 1}.` : '•'} ${plainText(i, depth + 1).trimStart()}`).join('\n')
      case 'code': return b.text
      case 'break': return '* * *'
      case 'img': case 'math': case 'table': return ''
    }
  }).filter(Boolean).join('\n\n')
}

export const notesText = (markdown: string) => plainText(parse(markdown))

/** Width and height of a PNG, JPEG or GIF, read from its header. */
export function imageSize(img: ExportImage): { w: number; h: number } | undefined {
  const d = img.data
  const u16 = (i: number) => (d[i] << 8) | d[i + 1]
  if (img.mime === 'image/png' && d.length > 24) return { w: (d[16] << 24 | d[17] << 16 | d[18] << 8 | d[19]) >>> 0, h: (d[20] << 24 | d[21] << 16 | d[22] << 8 | d[23]) >>> 0 }
  if (img.mime === 'image/gif' && d.length > 10) return { w: d[6] | d[7] << 8, h: d[8] | d[9] << 8 }
  if (img.mime === 'image/jpeg') {
    for (let i = 2; i + 9 < d.length;) {
      if (d[i] !== 0xff) { i++; continue }
      const marker = d[i + 1]
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { w: u16(i + 7), h: u16(i + 5) }
      i += 2 + u16(i + 2)
    }
  }
  return undefined
}

/** Fits an image inside a box without stretching it, centred. */
export function contain(img: ExportImage, box: { x: number; y: number; w: number; h: number }) {
  const size = imageSize(img)
  const ratio = size && size.w && size.h ? size.w / size.h : 4 / 3
  const w = Math.min(box.w, box.h * ratio), h = w / ratio
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h }
}

export function base64(data: Uint8Array) {
  let s = ''
  for (let i = 0; i < data.length; i += 0x8000) s += String.fromCharCode(...data.subarray(i, i + 0x8000))
  return btoa(s)
}
