// Checks the technical test book's EPUB and the talk's table slide.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import JSZip from 'jszip'
const out = new URL('./out/', import.meta.url).pathname
const zip = await JSZip.loadAsync(readFileSync(out + 'Building-a-Clockwork-Light.epub'))
const read = name => zip.file('OEBPS/' + name).async('string')
const c1 = await read('chapter1.xhtml'), c2 = await read('chapter2.xhtml'), nav = await read('nav.xhtml')
assert.match(nav, /1\. Modelling the clockwork[\s\S]*2\. Keeping a log[\s\S]*>Appendix - Units</, 'main chapters numbered, appendix not')
assert.match(c1, /<h3>1\.1 The spring<\/h3>/); assert.match(c1, /<h4>1\.1\.1 Winding it<\/h4>/); assert.match(c1, /<h3>1\.2 The lens<\/h3>/)
assert.match(c1, /<span style="color:#cf222e">class<\/span>/, 'Python keyword coloured')
assert.match(c1, /<span style="color:#6e7781;font-style:italic"># hours of turning left<\/span>/, 'comment styled')
assert.match(c1, /<th style="text-align:center">Turns per minute<\/th>/); assert.match(c1, /<td style="text-align:right">2,400<\/td>/)
assert.match(c1, /<code>wind\(\)<\/code>/)
assert.match(c2, /<span style="color:#cf222e">public<\/span>/, 'C# keyword coloured')
assert.match(c2, /<pre><code>14:00  wound   fair\n18:00/, 'plain block kept as it is')
const deck = await JSZip.loadAsync(readFileSync(out + 'Keeping-the-light.pptx'))
const slide4 = await deck.file('ppt/slides/slide4.xml').async('string')
assert.match(slide4, /<a:tbl>/, 'table on slide 4'); assert.match(slide4, /Wind and log/)
assert.match(readFileSync(out + 'Keeping-the-light.html', 'utf8'), /<th>Time<\/th>/)
console.log('ok   technical EPUB: numbered headings, highlighted code, tables; table on a slide')
