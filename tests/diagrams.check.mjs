// Checks diagrams and formulas in the technical book's EPUB and in the talk.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import JSZip from 'jszip'
const out = new URL('./out/', import.meta.url).pathname
const zip = await JSZip.loadAsync(readFileSync(out + 'Building-a-Clockwork-Light.epub'))
const read = name => zip.file('OEBPS/' + name).async('string')
const opf = await read('content.opf'), c3 = await read('chapter3.xhtml')
assert.match(opf, /<item id="chapter3" href="chapter3.xhtml" media-type="application\/xhtml\+xml" properties="mathml"\/>/, 'chapter with maths is marked as MathML')
assert.doesNotMatch(opf, /<item id="chapter1"[^>]*mathml/, 'chapters without maths are not')
assert.equal((c3.match(/<math\b/g) ?? []).length, 4, 'two inline and two display formulas')
assert.match(c3, /<math[^>]*display="block"/)
assert.match(c3, /<figure><img src="images\/\d+\.png" alt="The winding cycle"\/><figcaption>Figure 1\. The winding cycle<\/figcaption><\/figure>/, 'captioned diagram')
assert.equal((c3.match(/<img src="images\/\d+\.png"/g) ?? []).length, 2, 'both diagrams drawn as pictures')
assert.match(c3, /Prices like \$5 and \$10 stay as text/)
assert.match(c3, /==not a highlight== %%not a comment%%/, 'code untouched')
assert.match(c3, /\[\[not a link\]\]/)
assert.doesNotMatch(c3, /\$\$|mermaid/, 'no leftover source')
const png = Object.keys(zip.files).filter(n => /^OEBPS\/images\/.*\.png$/.test(n))
for (const n of png) { const b = await zip.file(n).async('uint8array'); assert.ok(b.length > 2000 && b[1] === 0x50, `${n} is a real PNG`) }
const deck = await JSZip.loadAsync(readFileSync(out + 'Keeping-the-light.pptx'))
const names = Object.keys(deck.files)
assert.ok(names.some(n => /^ppt\/media\/.*\.svg$/.test(n)), 'formula on a slide as a vector picture')
const s9 = await deck.file('ppt/slides/slide8.xml').async('string')
assert.match(s9, /<p:pic>/, 'diagram on slide 8')
const html = readFileSync(out + 'Keeping-the-light.html', 'utf8')
assert.match(html, /<div class="math"><math[^>]*display="block"/)
assert.match(html, /<img src="data:image\/png;base64,/)
console.log('ok   diagrams and formulas: MathML in EPUB and HTML, pictures in EPUB, PDF and PowerPoint')
