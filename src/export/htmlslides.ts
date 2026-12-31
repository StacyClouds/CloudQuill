import type { Block, Inline } from './markdown'
import { highlight } from './highlight'
import { texToMathML } from './math'
import { base64, type TalkSource } from './slides'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

let formulas: { tex: string }[] = []
function inl(xs: Inline[]) {
  return xs.map(x => {
    if (x.math !== undefined) return formulas[x.math] ? texToMathML(formulas[x.math].tex, false) : ''
    let h = x.text === '\n' ? '<br>' : esc(x.text)
    if (x.code) h = `<code>${h}</code>`
    if (x.s) h = `<del>${h}</del>`
    if (x.i) h = `<em>${h}</em>`
    if (x.b) h = `<strong>${h}</strong>`
    return h
  }).join('')
}

function html(bs: Block[]): string {
  return bs.map(b => {
    switch (b.t) {
      case 'p': return `<p>${inl(b.inl)}</p>`
      case 'h': return `<h3>${inl(b.inl)}</h3>`
      case 'quote': return `<blockquote>${html(b.blocks)}</blockquote>`
      case 'list': { const t = b.ordered ? 'ol' : 'ul'; return `<${t}>${b.items.map(i => `<li>${html(i)}</li>`).join('')}</${t}>` }
      case 'code': return `<pre><code>${highlight(b.text, b.lang).map(r => {
        const style = [r.color && `color:${r.color}`, r.bold && 'font-weight:bold', r.italic && 'font-style:italic'].filter(Boolean).join(';')
        return style ? `<span style="${style}">${esc(r.text)}</span>` : esc(r.text)
      }).join('')}</code></pre>`
      case 'math': return formulas[b.index] ? `<div class="math">${texToMathML(formulas[b.index].tex, true)}</div>` : ''
      case 'table': return `<table><thead><tr>${b.head.map((c, i) => `<th${b.align[i] ? ` style="text-align:${b.align[i]}"` : ''}>${inl(c)}</th>`).join('')}</tr></thead><tbody>${b.rows.map(r => `<tr>${b.head.map((_, i) => `<td${b.align[i] ? ` style="text-align:${b.align[i]}"` : ''}>${inl(r[i] ?? [])}</td>`).join('')}</tr>`).join('')}</tbody></table>`
      case 'break': return '<hr>'
      case 'img': return ''
    }
  }).join('')
}

const CSS = `
*{box-sizing:border-box}html,body{margin:0;height:100%;background:#111;color:#1f2328;font-family:Calibri,Carlito,"Segoe UI",system-ui,sans-serif}
#deck{position:fixed;inset:0;overflow:hidden}
#stage{position:absolute;left:50%;top:50%;width:1600px;height:900px;transform-origin:center}
.slide{position:absolute;inset:0;background:#fff;overflow:hidden}
.slide:not(.active){display:none!important}
.slide h1,.slide h2{margin:0;line-height:1.1}
.slide ul,.slide ol{margin:0;padding-left:1.2em}.slide li{margin:.25em 0}.slide p{margin:0 0 .5em}
.slide pre{font-size:.7em;background:#f6f8fa;padding:.5em .7em;border-radius:6px;white-space:pre-wrap;line-height:1.35}.slide code{font-family:Consolas,Menlo,"Courier New",monospace}
.slide table{border-collapse:collapse;width:100%;font-size:.8em;margin:.3em 0}.slide th,.slide td{border:1px solid #bbb;padding:.25em .5em;text-align:left}.slide th{background:#f0f0f0}
.slide blockquote{margin:0;font-style:italic}.slide .math{text-align:center;margin:.4em 0;font-size:1.1em}
.text h2,.image-left h2,.image-right h2{font-size:56px;color:#1f2328}
.text h2{position:absolute;left:80px;top:64px;right:80px}
.text .body{position:absolute;left:80px;top:220px;right:80px;bottom:80px;font-size:40px}
.image-left .media,.image-right .media{position:absolute;top:56px;bottom:56px;width:720px;display:grid;place-items:center}
.image-left .media{left:56px}.image-right .media{right:56px}
.image-left .copy,.image-right .copy{position:absolute;top:72px;bottom:72px;width:680px}
.image-left .copy{right:72px}.image-right .copy{left:80px}
.copy .body{margin-top:40px;font-size:34px}
.media img{max-width:100%;max-height:100%;object-fit:contain;display:block}
.title{display:grid;place-content:center;text-align:center;padding:0 120px}
.title h1{font-size:72px}.title .sub{margin-top:36px;font-size:34px;color:#5b636d}
.title.has-image{color:#fff}.title.has-image .sub{color:#eee}
.title .bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0;filter:brightness(.55)}
.title .fg{position:relative;z-index:1}
.section{background:#1a5fb4;color:#fff;display:grid;place-content:center;text-align:center;padding:0 120px}
.section h2{font-size:72px}.section .body{margin-top:28px;font-size:34px}
.image{background:#111}.image .media{position:absolute;inset:0 0 90px 0;display:grid;place-items:center}
.image.no-caption .media{bottom:0}.image .caption{position:absolute;left:0;right:0;bottom:0;height:90px;display:grid;place-items:center;color:#fff;font-size:34px}
.num{position:absolute;right:40px;bottom:24px;font-size:20px;color:#5b636d}.image .num{color:#bbb}
#notes{position:fixed;left:0;right:0;bottom:0;max-height:40vh;overflow:auto;background:#fffbe6;color:#1f2328;padding:16px 24px;font-size:20px;line-height:1.5;white-space:pre-wrap;display:none;border-top:3px solid #c9a400}
body.show-notes #notes{display:block}
#bar{position:fixed;left:0;bottom:0;height:4px;background:#1a5fb4;transition:width .2s}
#help{position:fixed;top:12px;right:16px;color:#aaa;font-size:14px;opacity:.0;transition:opacity .3s}body:hover #help{opacity:.9}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
@media print{
  @page{size:16in 9in;margin:0}
  html,body{background:#fff;height:auto}#deck{position:static}#stage{position:static;transform:none!important;width:1600px;height:auto}
  .slide,.slide:not(.active){display:block!important;position:relative;width:1600px;height:900px;page-break-after:always;break-after:page}
  .slide.title,.slide.section{display:grid!important}
  #notes,#bar,#help{display:none!important}
}`

const JS = `
const slides=[...document.querySelectorAll('.slide')],notes=JSON.parse(document.getElementById('notes-data').textContent)
const stage=document.getElementById('stage'),bar=document.getElementById('bar'),live=document.getElementById('live'),pane=document.getElementById('notes')
let at=Math.min(slides.length-1,Math.max(0,(parseInt(location.hash.slice(1))||1)-1))
function fit(){const s=Math.min(innerWidth/1600,innerHeight/900);stage.style.transform='translate(-50%,-50%) scale('+s+')'}
function show(n){at=Math.max(0,Math.min(slides.length-1,n));slides.forEach((s,i)=>{s.classList.toggle('active',i===at);s.setAttribute('aria-hidden',i!==at)})
  bar.style.width=((at+1)/slides.length*100)+'%';pane.textContent=notes[at]||'(No notes for this slide)'
  live.textContent='Slide '+(at+1)+' of '+slides.length+': '+(slides[at].dataset.title||'');history.replaceState(null,'','#'+(at+1))}
addEventListener('keydown',e=>{if(e.altKey||e.ctrlKey||e.metaKey)return
  if(['ArrowRight','ArrowDown','PageDown',' ','Enter'].includes(e.key)){show(at+1);e.preventDefault()}
  else if(['ArrowLeft','ArrowUp','PageUp','Backspace'].includes(e.key)){show(at-1);e.preventDefault()}
  else if(e.key==='Home')show(0);else if(e.key==='End')show(slides.length-1)
  else if(e.key==='n'||e.key==='N')document.body.classList.toggle('show-notes')
  else if(e.key==='f'||e.key==='F'){document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()}})
let x0=null;addEventListener('touchstart',e=>{x0=e.touches[0].clientX},{passive:true})
addEventListener('touchend',e=>{if(x0===null)return;const dx=e.changedTouches[0].clientX-x0;if(Math.abs(dx)>40)show(at+(dx<0?1:-1));x0=null})
document.getElementById('deck').addEventListener('click',e=>{if(e.target.closest('a'))return;show(at+(e.clientX>innerWidth/2?1:-1))})
addEventListener('resize',fit);addEventListener('hashchange',()=>show((parseInt(location.hash.slice(1))||1)-1));fit();show(at)`

/** One self-contained HTML file: open it in any browser to present. Arrow keys move, N shows notes, F goes full screen. */
export function buildHtmlDeck(talk: TalkSource): string {
  const urls = new Map<unknown, string>()
  const src = (img?: SlideData['image']) => {
    if (!img || !img.mime.startsWith('image/')) return undefined
    if (!urls.has(img)) urls.set(img, `data:${img.mime};base64,${base64(img.data)}`)
    return urls.get(img)
  }
  const slides = talk.slides.map((s, n) => {
    formulas = s.maths ?? []
    const img = src(s.image)
    const media = img ? `<div class="media"><img src="${img}" alt=""></div>` : ''
    const body = s.blocks.length ? `<div class="body">${html(s.blocks)}</div>` : ''
    const num = `<div class="num" aria-hidden="true">${n + 1}</div>`
    let inner: string, cls: string = s.layout
    switch (s.layout) {
      case 'title': {
        const sub = s.blocks.length ? html(s.blocks) : esc([talk.author, talk.event, talk.date].filter(Boolean).join(' · '))
        inner = `${img ? `<img class="bg" src="${img}" alt="">` : ''}<div class="fg"><h1>${esc(s.title || talk.title)}</h1><div class="sub">${sub}</div></div>`
        if (img) cls += ' has-image'
        break
      }
      case 'section': inner = `<h2>${esc(s.title)}</h2>${body}`; break
      case 'image': inner = `${media}${s.title ? `<div class="caption">${esc(s.title)}</div>` : ''}${num}`; if (!s.title) cls += ' no-caption'; break
      case 'image-left': case 'image-right': inner = `${media}<div class="copy">${s.title ? `<h2>${esc(s.title)}</h2>` : ''}${body}</div>${num}`; break
      default: inner = `${s.title ? `<h2>${esc(s.title)}</h2>` : ''}${body}${num}`
    }
    return `<section class="slide ${cls}" aria-roledescription="slide" aria-label="${n + 1} of ${talk.slides.length}" data-title="${esc(s.title)}">${inner}</section>`
  })
  const notes = JSON.stringify(talk.slides.map(s => s.notes)).replace(/</g, '\\u003c')
  return `<!DOCTYPE html>
<html lang="${esc(talk.language || 'en')}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(talk.title)}</title><meta name="author" content="${esc(talk.author)}"><style>${CSS}</style></head>
<body>
<main id="deck"><div id="stage">${slides.join('\n')}</div></main>
<div id="bar"></div><div id="help">← → move · N notes · F full screen</div>
<aside id="notes" aria-label="Speaker notes"></aside><div id="live" class="sr" aria-live="polite"></div>
<script type="application/json" id="notes-data">${notes}</script>
<script>${JS}</script>
</body></html>`
}

type SlideData = TalkSource['slides'][number]
