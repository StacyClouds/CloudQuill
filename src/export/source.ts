export interface ExportImage { name: string; mime: string; data: Uint8Array }
export type Matter = 'front' | 'main' | 'back'
export interface ExportChapter {
  title: string
  markdown: string
  /** Footnote texts in Markdown, numbered from 1 in the order they are referred to. */
  footnotes?: string[]
  /** The part this chapter starts or continues, such as "Part One: Arrival". */
  part?: string
  /** Front matter (preface, dedication) comes before the main text, back matter (appendices) after. */
  matter?: Matter
  /** Formulas, numbered as prepare() found them. */
  maths?: { tex: string; display: boolean }[]
}

/** What goes into the book, in reading order: part pages, chapters and the bibliography. */
export type Piece =
  | { kind: 'part'; title: string; number: number }
  | { kind: 'chapter'; index: number; chapter: ExportChapter; part?: number }
  | { kind: 'bibliography' }

export function readingOrder(src: ExportSource): Piece[] {
  const out: Piece[] = []
  let part = '', parts = 0
  const by = (m: Matter) => src.chapters.map((chapter, index) => ({ chapter, index })).filter(x => (x.chapter.matter ?? 'main') === m)
  for (const x of by('front')) out.push({ kind: 'chapter', ...x })
  for (const x of by('main')) {
    const p = x.chapter.part?.trim() ?? ''
    if (p && p !== part) out.push({ kind: 'part', title: p, number: ++parts })
    part = p
    out.push({ kind: 'chapter', ...x, part: p ? parts : undefined })
  }
  for (const x of by('back')) out.push({ kind: 'chapter', ...x })
  if (src.bibliography?.length) out.push({ kind: 'bibliography' })
  return out
}
export interface ExportSource {
  id: string
  title: string
  author: string
  language: string
  chapters: ExportChapter[]
  /** Keyed by the numbers that prepare() put in image links, per chapter: "<chapter>:<n>". */
  images: Map<string, ExportImage>
  cover?: ExportImage
  /** Formatted entries in Markdown, already sorted. */
  bibliography?: string[]
  /** Caption pictures that have alt text as "Figure 1. …". */
  figures?: boolean
  /** Mermaid diagrams that could not be drawn and were left as code. */
  diagramFailures?: number
}

export function mimeFor(name: string) {
  const ext = name.split('.').pop()?.toLowerCase()
  return ({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' } as Record<string, string>)[ext ?? ''] ?? ''
}

/** A stable id for the book, so readers treat a new export as the same book. */
export function bookId(seed: string) {
  const hex = [0x811c9dc5, 0x01000193, 0x2a3b4c5d, 0x7f4a7c15].map(h => {
    for (const c of seed) h = Math.imul(h ^ c.codePointAt(0)!, 16777619) >>> 0
    return h.toString(16).padStart(8, '0')
  }).join('')
  return `urn:uuid:${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}
