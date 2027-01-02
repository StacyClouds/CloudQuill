import { loadMermaid, loadMathJax } from 'obsidian'
import type { ExportImage } from './export/source'

const FENCE = /^([ \t]*)(`{3,}|~{3,})[ \t]*mermaid\b[ \t]*([^\n]*)\n([\s\S]*?)\n\1\2[`~]*[ \t]*$/gm
// Plain SVG text instead of HTML labels, so the picture can be turned into a PNG; light colours for print.
const SETUP = '%%{init: {"theme": "default", "htmlLabels": false, "flowchart": {"htmlLabels": false}, "class": {"htmlLabels": false}}}%%\n'
let counter = 0

/** Turns an SVG into a PNG at twice its size, on a white background. Returns null where the device won't allow it. */
export async function svgToPng(svg: string, scale = 2): Promise<Uint8Array | null> {
  const box = svg.match(/viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/)
  const w = Math.ceil(Number(box?.[1] ?? 800)), h = Math.ceil(Number(box?.[2] ?? 600))
  const sized = svg.replace(/<svg\b[^>]*?>/, tag => tag.replace(/\s(width|height)="[^"]*"/g, '').replace(/\sstyle="[^"]*max-width[^"]*"/, '').replace(/^<svg/, `<svg width="${w}" height="${h}"`))
  try {
    const img = new Image()
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sized)}`
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = w * scale; canvas.height = h * scale
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/png'))
    return blob ? new Uint8Array(await blob.arrayBuffer()) : null
  } catch { return null }
}

/**
 * Draws each ```mermaid block with Obsidian's own Mermaid and puts a picture in its place. Text after
 * the word mermaid becomes the picture's description, so it can be numbered as a figure.
 * A diagram that fails to draw stays as code, so nothing is lost.
 */
export async function renderDiagrams(markdown: string): Promise<{ markdown: string; images: ExportImage[]; failed: number }> {
  const found = [...markdown.matchAll(FENCE)]
  if (!found.length) return { markdown, images: [], failed: 0 }
  const mermaid = await loadMermaid()
  const images: ExportImage[] = []
  let failed = 0, out = markdown
  for (const m of found) {
    const [all, , , caption, code] = m
    try {
      const { svg } = await mermaid.render(`cloudquill-diagram-${++counter}`, SETUP + code) as { svg: string }
      const png = await svgToPng(svg)
      const n = images.push(png ? { name: `diagram-${counter}.png`, mime: 'image/png', data: png } : { name: `diagram-${counter}.svg`, mime: 'image/svg+xml', data: new TextEncoder().encode(svg) }) - 1
      out = out.replace(all, `${m[1]}![${caption.trim().replace(/[[\]]/g, '')}](bookimg:g${n})`)
    } catch (e) {
      console.warn('Cloudquill: a diagram could not be drawn', e)
      failed++
    }
  }
  return { markdown: out, images, failed }
}

/** What this device can do, for the "Check maths and diagrams" command. */
export async function checkDevice(): Promise<string[]> {
  const lines: string[] = []
  try {
    const { images, failed } = await renderDiagrams('```mermaid\ngraph LR\n  A --> B\n```')
    lines.push(failed ? 'Diagrams: Mermaid could not draw a test diagram.' : images[0]?.mime === 'image/png' ? 'Diagrams: ready.' : 'Diagrams: ready, as vector pictures (this device does not allow PNG conversion).')
  } catch (e) { lines.push(`Diagrams: not available (${e instanceof Error ? e.message : String(e)}).`) }
  try {
    const { texToSvg } = await import('./export/math')
    lines.push(texToSvg('E = mc^2', false).error ? 'Maths: the test formula failed.' : 'Maths: ready.')
  } catch (e) { lines.push(`Maths: not available (${e instanceof Error ? e.message : String(e)}).`) }
  try {
    await loadMathJax()
    const mj = (window as unknown as { MathJax?: Record<string, unknown> }).MathJax
    lines.push(`Obsidian's own MathJax: ${typeof mj?.tex2svg === 'function' ? 'can make SVG' : 'cannot make SVG'}, ${typeof mj?.tex2mml === 'function' ? 'can make MathML' : 'cannot make MathML'}.`)
  } catch { lines.push("Obsidian's own MathJax: not available.") }
  return lines
}
