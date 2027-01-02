import hljs from 'highlight.js/lib/core'
import bash from 'highlight.js/lib/languages/bash'
import c from 'highlight.js/lib/languages/c'
import cpp from 'highlight.js/lib/languages/cpp'
import csharp from 'highlight.js/lib/languages/csharp'
import css from 'highlight.js/lib/languages/css'
import diff from 'highlight.js/lib/languages/diff'
import dockerfile from 'highlight.js/lib/languages/dockerfile'
import go from 'highlight.js/lib/languages/go'
import java from 'highlight.js/lib/languages/java'
import javascript from 'highlight.js/lib/languages/javascript'
import json from 'highlight.js/lib/languages/json'
import kotlin from 'highlight.js/lib/languages/kotlin'
import markdown from 'highlight.js/lib/languages/markdown'
import php from 'highlight.js/lib/languages/php'
import powershell from 'highlight.js/lib/languages/powershell'
import python from 'highlight.js/lib/languages/python'
import ruby from 'highlight.js/lib/languages/ruby'
import rust from 'highlight.js/lib/languages/rust'
import shell from 'highlight.js/lib/languages/shell'
import sql from 'highlight.js/lib/languages/sql'
import swift from 'highlight.js/lib/languages/swift'
import typescript from 'highlight.js/lib/languages/typescript'
import xml from 'highlight.js/lib/languages/xml'
import yaml from 'highlight.js/lib/languages/yaml'

const LANGUAGES = { bash, c, cpp, csharp, css, diff, dockerfile, go, java, javascript, json, kotlin, markdown, php, powershell, python, ruby, rust, shell, sql, swift, typescript, xml, yaml }
let ready = false
function setup() {
  if (ready) return
  for (const [name, lang] of Object.entries(LANGUAGES)) hljs.registerLanguage(name, lang)
  ready = true
}

/** A run of code with the colour it should have, from a light theme that prints well. */
export interface CodeRun { text: string; color?: string; bold?: boolean; italic?: boolean }

const THEME: Record<string, { color: string; bold?: boolean; italic?: boolean }> = {
  keyword: { color: '#cf222e' }, built_in: { color: '#8250df' }, type: { color: '#cf222e' }, literal: { color: '#0550ae' },
  number: { color: '#0550ae' }, string: { color: '#0a3069' }, regexp: { color: '#116329' }, symbol: { color: '#0550ae' },
  comment: { color: '#6e7781', italic: true }, doctag: { color: '#cf222e' }, meta: { color: '#953800' },
  title: { color: '#8250df' }, 'title.class': { color: '#953800' }, 'title.function': { color: '#8250df' },
  attr: { color: '#0550ae' }, attribute: { color: '#0550ae' }, property: { color: '#0550ae' }, variable: { color: '#953800' },
  params: { color: '#24292f' }, tag: { color: '#116329' }, name: { color: '#116329' }, 'selector-tag': { color: '#116329' },
  'selector-class': { color: '#6639ba' }, 'selector-id': { color: '#6639ba' }, section: { color: '#0550ae', bold: true },
  bullet: { color: '#953800' }, addition: { color: '#116329' }, deletion: { color: '#82071e' }, subst: { color: '#24292f' },
  emphasis: { color: '#24292f', italic: true }, strong: { color: '#24292f', bold: true }, quote: { color: '#116329' },
}

const decode = (s: string) => s.replace(/&(lt|gt|amp|quot|#x27|#39);/g, (_, e: string) => ({ lt: '<', gt: '>', amp: '&', quot: '"', '#x27': "'", '#39': "'" })[e]!)

/**
 * Splits code into coloured runs. Unknown or missing languages come back as one plain run.
 * Languages: bash, C, C++, C#, CSS, diff, Dockerfile, Go, Java, JavaScript, JSON, Kotlin, Markdown,
 * PHP, PowerShell, Python, Ruby, Rust, shell, SQL, Swift, TypeScript, HTML/XML and YAML, with their usual short names.
 */
export function highlight(code: string, lang: string): CodeRun[] {
  setup()
  if (!lang || !hljs.getLanguage(lang)) return [{ text: code }]
  const html = hljs.highlight(code, { language: lang, ignoreIllegals: true }).value
  const runs: CodeRun[] = [], stack: string[] = []
  for (const [, open, close, text] of html.matchAll(/<span class="hljs-([^"]+)">|(<\/span>)|([^<]+)/g)) {
    if (open) stack.push(open.split(' ')[0].replace(/_$/, ''))
    else if (close) stack.pop()
    else if (text) {
      const kind = [...stack].reverse().find(k => THEME[k] || THEME[k.split('.')[0]])
      const style = kind ? THEME[kind] ?? THEME[kind.split('.')[0]] : undefined
      const run: CodeRun = { text: decode(text), ...(style && { color: style.color, bold: style.bold, italic: style.italic }) }
      const last = runs[runs.length - 1]
      if (last && last.color === run.color && last.bold === run.bold && last.italic === run.italic) last.text += run.text
      else runs.push(run)
    }
  }
  return runs
}

/** Code broken into lines of runs, for exporters that lay code out line by line. */
export function highlightLines(code: string, lang: string): CodeRun[][] {
  const lines: CodeRun[][] = [[]]
  for (const run of highlight(code, lang)) {
    run.text.split('\n').forEach((part, i) => {
      if (i) lines.push([])
      if (part) lines[lines.length - 1].push({ ...run, text: part })
    })
  }
  return lines
}
