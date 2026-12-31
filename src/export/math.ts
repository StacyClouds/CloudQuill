import { mathjax } from '@mathjax/src/mjs/mathjax.js'
import { TeX } from '@mathjax/src/mjs/input/tex.js'
import { SVG } from '@mathjax/src/mjs/output/svg.js'
import { liteAdaptor } from '@mathjax/src/mjs/adaptors/liteAdaptor.js'
import { RegisterHTMLHandler } from '@mathjax/src/mjs/handlers/html.js'
import { STATE } from '@mathjax/src/mjs/core/MathItem.js'
import { SerializedMmlVisitor } from '@mathjax/src/mjs/core/MmlTree/SerializedMmlVisitor.js'
import '@mathjax/src/mjs/input/tex/base/BaseConfiguration.js'
import '@mathjax/src/mjs/input/tex/ams/AmsConfiguration.js'
import '@mathjax/src/mjs/input/tex/newcommand/NewcommandConfiguration.js'
import '@mathjax/src/mjs/input/tex/boldsymbol/BoldsymbolConfiguration.js'
import '@mathjax/src/mjs/input/tex/textmacros/TextMacrosConfiguration.js'
import { MathJaxTexFont } from '@mathjax/mathjax-tex-font/mjs/svg.js'

/**
 * TeX to SVG and MathML, entirely inside the plugin, so formulas export the same way on every
 * device without anything being downloaded.
 */
type Doc = ReturnType<typeof mathjax.document>
let doc: Doc | undefined
let adaptor: ReturnType<typeof liteAdaptor>
function setup(): Doc {
  if (doc) return doc
  adaptor = liteAdaptor()
  RegisterHTMLHandler(adaptor)
  const tex = new TeX({ packages: ['base', 'ams', 'newcommand', 'boldsymbol', 'textmacros'] })
  // Inline breaking would split a formula into several SVGs; a book page breaks lines itself.
  const svg = new SVG({ fontCache: 'none', fontData: MathJaxTexFont, linebreaks: { inline: false } })
  doc = mathjax.document('', { InputJax: tex, OutputJax: svg })
  return doc
}

export interface MathSvg { svg: string; widthEx: number; heightEx: number; depthEx: number; error: boolean }

/** SVG with black ink, sized in ex as MathJax measures it. */
export function texToSvg(tex: string, display: boolean): MathSvg {
  const d = setup()
  const node = d.convert(tex, { display }) as Parameters<typeof adaptor.tags>[0]
  const el = adaptor.tags(node, 'svg')[0]
  let svg = adaptor.serializeXML(el)
  const num = (re: RegExp) => Number(svg.match(re)?.[1] ?? 0)
  const widthEx = num(/width="([\d.]+)ex"/), heightEx = num(/height="([\d.]+)ex"/), depthEx = -num(/vertical-align:\s*(-?[\d.]+)ex/)
  svg = svg.replace(/currentColor/g, '#000000').replace(/ data-[a-z-]+="[^"]*"/g, '')
  return { svg, widthEx, heightEx, depthEx, error: /<g[^>]*merror|data-mjx-error/.test(adaptor.serializeXML(el)) }
}

/** MathML for EPUB and HTML, without MathJax's own data attributes. */
export function texToMathML(tex: string, display: boolean): string {
  const d = setup()
  const mml = d.convert(tex, { display, end: STATE.COMPILED })
  const out = new SerializedMmlVisitor().visitTree(mml as Parameters<SerializedMmlVisitor['visitTree']>[0])
  return out.replace(/ data-[a-z-]+="[^"]*"/g, '').replace(/ class="MathML[^"]*"/g, '').replace(/>\s+</g, '><')
}
