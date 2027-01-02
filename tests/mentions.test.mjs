// The rules for finding and writing links, without Obsidian. Usage: node tests/mentions.test.mjs
import assert from 'node:assert/strict'
import esbuild from 'esbuild'

const built = await esbuild.build({ entryPoints: ['src/mentions.ts'], bundle: true, format: 'esm', write: false, logLevel: 'silent' })
const m = await import('data:text/javascript,' + encodeURIComponent(built.outputFiles[0].text))
const step = (name, fn) => { fn(); console.log('ok   linking:', name) }
const at = (line, trigger = '@') => m.findTrigger(line, line.length, trigger)

step('the trigger works only at the start of a word', () => {
  assert.deepEqual(at('@dis'), { start: 0, query: 'dis' })
  assert.deepEqual(at('they reached @the pl'), { start: 13, query: 'the pl' })
  assert.deepEqual(at('("@Mi'), { start: 2, query: 'Mi' })
  assert.deepEqual(at('@'), { start: 0, query: '' })
  for (const line of ['writer@example', 'a1@x', 'me.@x', 'no trigger', '@ spaced', '@done]] after', '[[Note @x', '@' + 'x'.repeat(61)]) assert.equal(at(line), null, line)
  assert.deepEqual(m.findTrigger('@Mira and more', 5, '@'), { start: 0, query: 'Mira' })
  assert.deepEqual(at('see ;;va', ';;'), { start: 4, query: 'va' })
  assert.equal(at('see @va', ''), null)
})

step('writing on past a trigger is recognised', () => {
  for (const q of ['Bob. Then', 'Bob,', 'why?', 'one two three four five six']) assert.ok(m.sentenceLike(q), q)
  for (const q of ['Disused train yard', 'Mr.P', 'the']) assert.ok(!m.sentenceLike(q), q)
})

step('code and frontmatter are told apart from prose', () => {
  const md = '---\npov: x\n---\nprose `co de` more\n```\nfenced\n```\n%% note %%\n'
  const inside = word => m.inCodeOrFrontmatter(md, md.indexOf(word))
  assert.ok(inside('pov') && inside('co de') && inside('fenced'))
  assert.ok(!inside('prose') && !inside('more') && !inside('note'))
})

const entries = [{ id: 'varra', names: ['Varra', 'the island'] }, { id: 'mira', names: ['Mira Vos', 'Mira'] }, { id: 'oren', names: ['Oren Vos'] }, { id: 'vos', names: ['Vos'] }]
const found = md => m.findMentions(md, entries).map(x => `${x.id}:${x.text}`)

step('mentions are whole words, whatever their case', () => {
  assert.deepEqual(found("VARRA, varra's and Varrah, xVarra, Varra_2. The  Island."), ['varra:VARRA', 'varra:varra', 'varra:The  Island'])
  assert.deepEqual(found('the\nisland'), [])
})

step('the longest name wins, and shared names are each offered', () => {
  assert.deepEqual(found('Mira Vos met Oren Vos and a Vos.'), ['mira:Mira Vos', 'oren:Oren Vos', 'vos:Vos'])
  assert.deepEqual(m.findMentions('Kit', [{ id: 'a', names: ['Kit'] }, { id: 'b', names: ['kit', 'KIT'] }]).map(x => x.id), ['a', 'b'])
})

step('apostrophes match either way round', () => {
  assert.equal(m.findMentions('the keeper’s log', [{ id: 'l', names: ["keeper's log"] }]).length, 1)
})

step('code, frontmatter, links and comments are skipped', () => {
  for (const md of [
    '---\nplaces: [Varra]\n---\n', '`Varra`', '``a ` Varra``', '```\nVarra\n```', '~~~js\nVarra\n~~~', '```\nVarra (never closed)',
    '[[Varra]]', '[[Varra|the island]]', '![[Varra.png]]', '[Varra](Varra.md)', '[the [old] Varra](x(1).md)', '![Varra](a.png)', '[Varra][ref]', '[ref]: Varra.md "Varra"',
    '%% Varra %%', '%%\nVarra\n%%', '<!-- Varra -->', '<span title="Varra">', '<https://varra.example>', 'https://example.com/Varra', '#Varra', '$Varra$', '$$\nVarra\n$$', '[^Varra]',
  ]) assert.deepEqual(found(md), [], md)
  const md = '---\nx: 1\n---\n# Varra\n\n`x` Varra [[Mira]] Varra\n'
  assert.deepEqual(m.findMentions(md, entries).map(x => x.start), [md.indexOf('# Varra') + 2, md.indexOf('`x` Varra') + 4, md.lastIndexOf('Varra')])
})

step('the word under the cursor', () => {
  const line = 'the keeper’s old-yard, (here)'
  const word = ch => { const r = m.wordAt(line, ch); return r && line.slice(...r) }
  assert.equal(word(0), 'the'); assert.equal(word(3), 'the'); assert.equal(word(6), 'keeper’s'); assert.equal(word(18), 'old-yard'); assert.equal(word(24), 'here')
  assert.equal(m.wordAt('a  b', 2), null)
})

step('only unlinked prose can be linked', () => {
  const md = 'at [[Varra]] or `Mira` or Oren'
  const free = word => m.canLink(md, md.indexOf(word), md.indexOf(word) + word.length)
  assert.ok(free('Oren')); assert.ok(!free('Varra')); assert.ok(!free('Mira')); assert.ok(!free('or `'))
  assert.ok(!m.canLink('a|b', 0, 3), 'a | would break the link'); assert.ok(!m.canLink('a\nb', 0, 3))
})

step('a link in a table row has its bar escaped', () => {
  assert.equal(m.forLine('[[Varra|the island]]', '| a | b |'), '[[Varra\\|the island]]')
  assert.equal(m.forLine('[[Varra|the island]]', 'the island'), '[[Varra|the island]]')
})

step('links are written only where the text still matches', () => {
  const md = 'Varra and the island.'
  const picks = m.findMentions(md, entries)
  assert.deepEqual(m.applyLinks(md, picks, p => `<${p.text}>`), { text: '<Varra> and <the island>.', done: 2 })
  assert.deepEqual(m.applyLinks('Changed, and the island.', picks, p => `<${p.text}>`).done, 0)
  assert.deepEqual(m.applyLinks(md, [picks[0], picks[0]], p => `<${p.text}>`), { text: '<Varra> and the island.', done: 1 })
})

step('a mention is shown with the words around it', () => {
  const md = 'first line\n' + 'a'.repeat(50) + ' Varra ' + 'b'.repeat(50)
  const s = m.snippet(md, md.indexOf('Varra'), md.indexOf('Varra') + 5)
  assert.equal(s.text, 'Varra'); assert.match(s.before, /^…a+ $/); assert.match(s.after, /^ b+…$/); assert.ok(s.before.length < 45)
  assert.deepEqual(m.snippet('Varra.', 0, 5), { before: '', text: 'Varra', after: '.' })
})

const { readFileSync } = await import('node:fs')
const vault = path => readFileSync(`tests/vault/Cloudquill test/Tides of Varra/${path}`, 'utf8')
step('the test vault has mentions to try linking', () => {
  assert.match(vault('Wiki/Varra.md'), /^aliases: \[.*the island\]$/m)
  const words = ['Arrival', 'The Engine', 'Thursday'].flatMap(c => m.findMentions(vault(`The Lighthouse Keeper/Chapters/${c}.md`), [{ id: 'v', names: ['Varra', 'the island'] }])).map(x => x.text)
  assert.ok(words.filter(w => w === 'Varra').length >= 3, words.join())
  assert.equal(words.filter(w => w === 'the island').length, 1)
})

step('edges: limits, neighbours, footnotes and stray spaces', () => {
  assert.equal(at('@' + 'x'.repeat(60)).query.length, 60)
  assert.ok(!m.sentenceLike('one two three four five'))
  assert.ok(!m.sentenceLike(' one two three four five '))
  assert.equal(m.findMentions('Varra Vos', [{ id: 'a', names: ['Varra'] }, { id: 'b', names: ['Vos'] }]).length, 2)
  assert.deepEqual(m.findMentions('VosVos Vos', [{ id: 'a', names: ['', '  ', ' Vos '] }]).map(x => x.start), [7])
  assert.deepEqual(found('Text[^1].\n\n[^1]: Varra again.'), ['varra:Varra'])
  assert.deepEqual(found('<!-- a\nVarra\n-->'), [])
  assert.deepEqual(found('costs $5 and Varra$ too'), [])
  assert.deepEqual(found('C#Varra'), ['varra:Varra'])
  assert.equal(at('see [[a]] @b').query, 'b')
})
