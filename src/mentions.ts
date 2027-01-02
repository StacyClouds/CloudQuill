/** The rules for finding and writing links. Plain text in, plain data out, so they can be tested without Obsidian. */

export interface Names { id: string; names: string[] }
export interface Mention { id: string; start: number; end: number; text: string }

const BLANK = '\0'
const blank = (s: string, re: RegExp) => s.replace(re, m => BLANK.repeat(m.length))

const FRONTMATTER = /^\uFEFF?---\r?\n[\s\S]*?\r?\n---[ \t]*(?=\r?\n|$)/
const FENCE = /^([ \t]*)(`{3,}|~{3,})[^\n]*(?:\n[\s\S]*?(?:\n\1\2[`~]*[ \t]*(?=\n|(?![\s\S]))|(?![\s\S]))|(?![\s\S]))/gm
const INLINE_CODE = /(`+)(?!`)(?:(?!\n[ \t]*\n)[\s\S])*?[^`]\1(?!`)/g
const code = (md: string) => blank(blank(blank(md, FRONTMATTER), FENCE), INLINE_CODE)

/** Everything that is not prose to link from: code, properties, comments, links, addresses, tags and maths. */
const SKIP = [
  /%%[\s\S]*?%%/g, /<!--[\s\S]*?-->/g,
  /!?\[\[[^\]]*\]\]/g,
  /^\[(?!\^)[^\]]+\]:[ \t]*(?!\s)\S.*$/gm,
  /!?\[(?:[^[\]]|\[[^\]]*\])*\](?:\((?:[^()\n]|\([^()\n]*\))*\)|\[[^\]]*\])/g,
  /\[\^[^\]]*\]/g,
  /<[a-z!/][^>\n]*>/gi,
  /\b[a-z][\w+.-]*:\/\/[^\s)>\]]+/gi,
  /(?<=^|\s)#[^\s#]+/gm,
  /\$\$[\s\S]+?\$\$/g, /\$(?=\S)[^$\n]+?(?<=\S)\$(?!\w)/g,
]
const blankSkipped = (md: string) => SKIP.reduce(blank, code(md))

export const inCodeOrFrontmatter = (md: string, offset: number) => code(md)[offset] === BLANK

/** The trigger and what has been typed after it, up to the cursor. It only counts at the start of a word. */
export function findTrigger(line: string, ch: number, trigger: string): { start: number; query: string } | null {
  if (!trigger) return null
  const before = line.slice(0, ch)
  const start = before.lastIndexOf(trigger)
  if (start < 0 || (start && !/[\s([{"'“‘—–>*~=|]/.test(before[start - 1]))) return null
  const query = before.slice(start + trigger.length)
  if (query.length > 60 || /^\s|[[\]]/.test(query)) return null
  if (before.lastIndexOf('[[', start) > before.lastIndexOf(']]', start)) return null
  return { start, query }
}

/** Whether the text after a trigger reads as a sentence carrying on rather than a name being typed. */
export const sentenceLike = (query: string) => /[.!?,;:](\s|$)/.test(query) || query.trim().split(/\s+/).length > 5

const pattern = (name: string) => name.trim().split(/\s+/)
  .map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’]/g, "['’]")).join('[ \\t]+')

/** Whole-word mentions in the prose, whatever their case. Where two overlap the longer one wins. */
export function findMentions(md: string, entries: Names[]): Mention[] {
  const prose = blankSkipped(md)
  const all: Mention[] = []
  for (const { id, names } of entries) for (const name of names) {
    if (!name.trim()) continue
    for (const m of prose.matchAll(new RegExp(`(?<![\\p{L}\\p{N}_])${pattern(name)}(?![\\p{L}\\p{N}_])`, 'giu')))
      all.push({ id, start: m.index, end: m.index + m[0].length, text: md.slice(m.index, m.index + m[0].length) })
  }
  const kept: Mention[] = []
  for (const x of all.sort((a, b) => (b.end - b.start) - (a.end - a.start))) {
    // Entries that share a name are each offered for the same words.
    if (kept.every(k => x.end <= k.start || x.start >= k.end || (x.start === k.start && x.end === k.end && x.id !== k.id))) kept.push(x)
  }
  return kept.sort((a, b) => a.start - b.start)
}

/** Where the word at the cursor starts and ends. */
export function wordAt(line: string, ch: number): [number, number] | null {
  for (const m of line.matchAll(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu))
    if (m.index <= ch && ch <= m.index + m[0].length) return [m.index, m.index + m[0].length]
  return null
}

/** Whether these words can become a link: one line of prose, not linked already. */
export function canLink(md: string, start: number, end: number) {
  const words = md.slice(start, end)
  return !!words.trim() && !/[\n|[\]]/.test(words) && !blankSkipped(md).slice(start, end).includes(BLANK)
}

/** A bar in a table row ends the cell, unless it is escaped. */
export const forLine = (link: string, line: string) => (/^\s*\|/.test(line) ? link.replace(/(?<!\\)\|/g, '\\|') : link)

/** Replaces each mention that is still where it was found. Later ones are done first, so positions hold. */
export function applyLinks(md: string, picks: Mention[], link: (pick: Mention) => string): { text: string; done: number } {
  let text = md, done = 0, limit = md.length
  const prose = blankSkipped(md)
  for (const p of [...picks].sort((a, b) => b.start - a.start)) {
    if (p.end > limit || prose.slice(p.start, p.end) !== p.text) continue
    const line = md.slice(md.lastIndexOf('\n', p.start) + 1, p.start)
    text = text.slice(0, p.start) + forLine(link(p), line) + text.slice(p.end)
    limit = p.start
    done++
  }
  return { text, done }
}

/** A mention with a little of its line either side. */
export function snippet(md: string, start: number, end: number, around = 40) {
  const from = md.lastIndexOf('\n', start - 1) + 1
  const to = md.indexOf('\n', end)
  const before = md.slice(start ? from : 0, start), after = md.slice(end, to < 0 ? md.length : to)
  return {
    before: before.length > around ? `…${before.slice(-around)}` : before,
    text: md.slice(start, end),
    after: after.length > around ? `${after.slice(0, around)}…` : after,
  }
}
