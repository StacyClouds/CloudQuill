// Checks the non-fiction test book's EPUB: front matter, parts, notes, figures and bibliography.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import JSZip from 'jszip'
const out = new URL('./out/', import.meta.url).pathname
const zip = await JSZip.loadAsync(readFileSync(out + 'The-Keeper-s-Handbook.epub'))
const read = name => zip.file('OEBPS/' + name).async('string')
const opf = await read('content.opf'), nav = await read('nav.xhtml')
const spine = [...opf.matchAll(/<itemref idref="([^"]+)"/g)].map(m => m[1])
assert.deepEqual(spine, ['cover', 'title', 'chapter1', 'chapter2', 'part1', 'chapter3', 'chapter4', 'part2', 'chapter5', 'chapter6', 'bibliography'])
assert.match(nav, /Part One: The Light<\/a><ol><li><a href="chapter3.xhtml">How the light works<\/a><\/li><li><a href="chapter4.xhtml">Keeping time/)
const c3 = await read('chapter3.xhtml')
assert.equal((c3.match(/epub:type="noteref"/g) ?? []).length, 3, 'three note references in chapter 3')
assert.equal((c3.match(/epub:type="footnote"/g) ?? []).length, 3, 'three notes in chapter 3')
assert.match(c3, /<figcaption>Figure 1\. The northern point of Varra/)
assert.match(c3, /falling weight/, 'inline note text')
assert.doesNotMatch(c3, /\[\^/, 'no raw footnote markers')
assert.match(await read('chapter1.xhtml'), /epub:type="frontmatter chapter"/)
assert.match(await read('chapter6.xhtml'), /epub:type="backmatter chapter"/)
const bib = await read('bibliography.xhtml')
assert.match(bib, /A\. Keeper \(1888\)\. <em>Notes on Clockwork Lights<\/em>\. Varra Harbour Press\./)
assert.match(bib, /Harbour board of Varra \(1890\)\. <em>Tide tables of Varra<\/em>\./)
assert.doesNotMatch(bib, /Unused source/)
console.log('ok   non-fiction EPUB: front matter, parts, notes, figures and bibliography')
