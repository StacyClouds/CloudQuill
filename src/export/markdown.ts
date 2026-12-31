import { marked, type Token, type Tokens } from 'marked'

/** What a link in a chapter points at: an image (by key) or another note (by display name). */
export type Resolve = (link: string) => { image: string } | { name: string } | null

/** One run of text. `fn` marks a footnote reference: its text is the footnote's number. */
export interface Inline { text: string; b?: boolean; i?: boolean; s?: boolean; code?: boolean; fn?: number; math?: number }
export type Block =
  | { t: 'p'; inl: Inline[] }
  | { t: 'h'; level: number; inl: Inline[] }
  | { t: 'quote'; blocks: Block[] }
  | { t: 'list'; ordered: boolean; items: Block[][] }
  | { t: 'break' }
  | { t: 'img'; key: string; alt: string }
  | { t: 'code'; text: string; lang: string }
  | { t: 'table'; align: Align[]; head: Inline[][]; rows: Inline[][][] }
  | { t: 'math'; index: number }

/** A formula found in the text: `$…$` inline or `$$…$$` on its own. */
export interface Formula { tex: string; display: boolean }

export type Align = 'left' | 'center' | 'right' | null

/**
 * Turns Obsidian Markdown into plain Markdown a book can use. Comments (%%…%%) and callouts
 * (> [!note]) are treated as notes to yourself and left out. Links become their text.
 */
export function prepare(md: string, resolve: Resolve): { markdown: string; images: string[]; footnotes: string[]; maths: Formula[] } {
  const images: string[] = []
  const ref = (key: string) => { let n = images.indexOf(key); if (n < 0) n = images.push(key) - 1; return `bookimg:${n}` }
  let s = md.replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/, '')
  // Code is left exactly as written: no comments, links, highlights or maths are touched inside it.
  const code: string[] = []
  const keep = (m: string) => `${CODE_OPEN}${code.push(m) - 1}${CODE_CLOSE}`
  s = s.replace(/^([ \t]*)(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:\n\1\2[`~]*[ \t]*(?=\n|(?![\s\S]))|(?![\s\S]))/gm, keep)
  s = s.replace(/(`+)(?!`)[\s\S]*?[^`]\1(?!`)|``/g, keep)
  s = s.replace(/%%[\s\S]*?%%/g, '')
  s = s.replace(/^>[ \t]*\[![^\]]*\][^\n]*(?:\n>[^\n]*)*\n?/gm, '')
  s = s.replace(/!\[\[([^\]|#^]+)[^\]|]*(?:\|([^\]]*))?\]\]/g, (_, target: string, alt?: string) => {
    const r = resolve(target.trim())
    return r && 'image' in r ? `![${alt && !/^\d+(x\d+)?$/.test(alt) ? alt : ''}](${ref(r.image)})` : ''
  })
  s = s.replace(/!\[([^\]]*)\]\(<?([^)>]+)>?\)/g, (all, alt: string, href: string) => {
    if (href.startsWith('bookimg:')) return all
    if (/^[a-z]+:/i.test(href)) return ''
    const r = resolve(decodeURI(href.trim()))
    return r && 'image' in r ? `![${alt}](${ref(r.image)})` : ''
  })
  s = s.replace(/\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g, (_, target: string, alias?: string) => {
    if (alias) return alias
    const r = resolve(target.split('#')[0].trim())
    return r && 'name' in r ? r.name : target.split(/[#/]/).filter(Boolean).pop() ?? target
  })
  s = s.replace(/==([^=\n]+)==/g, '$1')
  // Formulas: $$…$$ on lines of their own, and $…$ inside a line. A $ followed by a space or digit-only
  // amounts like "$5 and $10" are left as text.
  const maths: Formula[] = []
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex: string) => `\n\n${MATH_OPEN}${maths.push({ tex: tex.trim(), display: true }) - 1}${MATH_CLOSE}\n\n`)
  s = s.replace(/(^|[^\\$\w])\$(?=\S)((?:\\.|[^$\\\n])+?)(?<=\S)\$(?![\w$])/g, (all, pre: string, tex: string) =>
    /^\d+([.,]\d+)?$/.test(tex) ? all : `${pre}${MATH_OPEN}${maths.push({ tex, display: false }) - 1}${MATH_CLOSE}`)
  const { text, footnotes } = takeFootnotes(s)
  const restore = (t: string) => t.replace(new RegExp(`${CODE_OPEN}(\\d+)${CODE_CLOSE}`, 'g'), (_, n: string) => code[Number(n)])
  return { markdown: restore(text), images, footnotes: footnotes.map(restore), maths }
}

/** Marks a footnote reference in text, so it survives Markdown parsing. */
export const FN_OPEN = '\uE000', FN_CLOSE = '\uE001'
const CODE_OPEN = '\uE010', CODE_CLOSE = '\uE011'
export const MATH_OPEN = '\uE002', MATH_CLOSE = '\uE003'

/**
 * Pulls footnotes out of the text and numbers them in the order they are first referred to.
 * Handles [^name] with a "[^name]: text" definition (later lines indented), and Obsidian's inline ^[text].
 */
export function takeFootnotes(s: string): { text: string; footnotes: string[] } {
  const defs = new Map<string, string>()
  s = s.replace(/^\[\^([^\]\s]+)\]:[ \t]*(.*(?:\r?\n(?:[ \t]+\S.*|[ \t]*(?=\r?\n[ \t]+\S)))*)/gm, (_, id: string, body: string) => {
    defs.set(id, body.replace(/\r?\n[ \t]+/g, '\n').trim()); return ''
  })
  const footnotes: string[] = [], seen = new Map<string, number>()
  const mark = (n: number) => `${FN_OPEN}${n}${FN_CLOSE}`
  s = s.replace(/\^\[((?:[^\[\]]|\[[^\]]*\])+)\]|\[\^([^\]\s]+)\]/g, (all, inline?: string, id?: string) => {
    if (inline !== undefined) return mark(footnotes.push(inline.trim()))
    if (!defs.has(id!)) return all
    if (!seen.has(id!)) seen.set(id!, footnotes.push(defs.get(id!)!))
    return mark(seen.get(id!)!)
  })
  return { text: s.replace(/\n{3,}/g, '\n\n'), footnotes }
}

export function parse(md: string): Block[] {
  return blocks(marked.lexer(md, { gfm: true }))
}

function blocks(tokens: Token[]): Block[] {
  const out: Block[] = []
  for (const t of tokens) {
    switch (t.type) {
      case 'paragraph': para((t as Tokens.Paragraph).tokens, out); break
      case 'text': para((t as Tokens.Text).tokens ?? [{ type: 'text', raw: t.raw, text: (t as Tokens.Text).text }], out); break
      case 'heading': out.push({ t: 'h', level: (t as Tokens.Heading).depth, inl: inline((t as Tokens.Heading).tokens) }); break
      case 'blockquote': out.push({ t: 'quote', blocks: blocks((t as Tokens.Blockquote).tokens) }); break
      case 'list': out.push({ t: 'list', ordered: (t as Tokens.List).ordered, items: (t as Tokens.List).items.map(i => blocks(i.tokens)) }); break
      case 'hr': out.push({ t: 'break' }); break
      case 'code': out.push({ t: 'code', text: (t as Tokens.Code).text, lang: ((t as Tokens.Code).lang ?? '').trim().split(/\s/)[0].toLowerCase() }); break
      case 'table': {
        const tt = t as Tokens.Table
        out.push({ t: 'table', align: tt.align.map(a => a ?? null), head: tt.header.map(c => inline(c.tokens)), rows: tt.rows.map(r => r.map(c => inline(c.tokens))) })
        break
      }
    }
  }
  return out
}

/** Images can't sit inside a paragraph in a book, so they split it. */
function para(tokens: Token[], out: Block[]) {
  const only = tokens.length === 1 && tokens[0].type === 'text' ? (tokens[0] as Tokens.Text).text.trim() : ''
  const display = only.match(new RegExp(`^${MATH_OPEN}(\\d+)${MATH_CLOSE}$`))
  if (display) { out.push({ t: 'math', index: Number(display[1]) }); return }
  let current: Inline[] = []
  const flush = () => {
    while (current.length && !current[0].text.trim()) current.shift()
    if (current.some(x => x.text.trim())) out.push({ t: 'p', inl: current })
    current = []
  }
  const walk = (ts: Token[], style: Omit<Inline, 'text'>) => {
    for (const t of ts) {
      if (t.type === 'image') {
        const href = (t as Tokens.Image).href
        if (href.startsWith('bookimg:')) { flush(); out.push({ t: 'img', key: href.slice(8), alt: (t as Tokens.Image).text }) }
      } else current.push(...inline([t], style))
    }
  }
  walk(tokens, {})
  flush()
}

function inline(tokens: Token[] | undefined, style: Omit<Inline, 'text'> = {}): Inline[] {
  const out: Inline[] = []
  // Text may hold footnote markers; split them out as their own runs.
  const text = (t: string) => {
    for (const part of decode(t).split(new RegExp(`(${FN_OPEN}\\d+${FN_CLOSE}|${MATH_OPEN}\\d+${MATH_CLOSE})`))) {
      if (!part) continue
      const n = Number(part.slice(1, -1))
      if (part.startsWith(FN_OPEN)) out.push({ ...style, text: String(n), fn: n })
      else if (part.startsWith(MATH_OPEN)) out.push({ ...style, text: '', math: n })
      else out.push({ ...style, text: part })
    }
  }
  for (const t of tokens ?? []) {
    const nested = (t as { tokens?: Token[] }).tokens
    switch (t.type) {
      case 'strong': out.push(...inline(nested, { ...style, b: true })); break
      case 'em': out.push(...inline(nested, { ...style, i: true })); break
      case 'del': out.push(...inline(nested, { ...style, s: true })); break
      case 'link': out.push(...inline(nested, style)); break
      case 'codespan': out.push({ ...style, code: true, text: decode((t as Tokens.Codespan).text) }); break
      case 'br': out.push({ ...style, text: '\n' }); break
      case 'image': case 'html': break
      case 'text': nested ? out.push(...inline(nested, style)) : text((t as Tokens.Text).text); break
      case 'escape': out.push({ ...style, text: decode((t as Tokens.Escape).text) }); break
      default: if ('text' in t) text(String(t.text))
    }
  }
  return out
}

/** marked escapes entities in text tokens; give the plain characters back. */
function decode(s: string) {
  return s.replace(/&(amp|lt|gt|quot|#39);/g, (_, e: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e]!)
}

/** Paragraphs are indented, except the first after a heading, break, image or quote, as in print. */
export function startsSection(prev: Block | undefined) {
  return !prev || prev.t !== 'p'
}
