/**
 * A readable plain-text form of simple TeX, for places that can't hold formulas, such as a line of
 * PDF text: x^2 becomes x², \alpha becomes α, \frac{a}{b} becomes a⁄b.
 */
const SYMBOLS: Record<string, string> = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', varpi: 'ϖ', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
  times: '×', cdot: '·', div: '÷', pm: '±', mp: '∓', leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠', approx: '≈', equiv: '≡', sim: '∼', propto: '∝',
  infty: '∞', partial: '∂', nabla: '∇', sum: '∑', prod: '∏', int: '∫', oint: '∮', in: '∈', notin: '∉', subset: '⊂', subseteq: '⊆', supset: '⊃', cup: '∪', cap: '∩', emptyset: '∅',
  forall: '∀', exists: '∃', neg: '¬', land: '∧', lor: '∨', to: '→', rightarrow: '→', leftarrow: '←', Rightarrow: '⇒', Leftarrow: '⇐', leftrightarrow: '↔', iff: '⇔', mapsto: '↦',
  ldots: '…', cdots: '⋯', dots: '…', degree: '°', circ: '∘', ast: '∗', star: '⋆', prime: '′', hbar: 'ℏ', ell: 'ℓ', angle: '∠', perp: '⊥', parallel: '∥',
  quad: ' ', qquad: '  ', ',': ' ', ';': ' ', ' ': ' ', '!': '', left: '', right: '', big: '', Big: '', displaystyle: '', textstyle: '',
}
const SUP: Record<string, string> = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', n: 'ⁿ', i: 'ⁱ', x: 'ˣ', y: 'ʸ', a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ', k: 'ᵏ', m: 'ᵐ', t: 'ᵗ', T: 'ᵀ' }
const SUB: Record<string, string> = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎', a: 'ₐ', e: 'ₑ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ', n: 'ₙ', o: 'ₒ', x: 'ₓ', m: 'ₘ', t: 'ₜ' }
const BB: Record<string, string> = { R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ', P: 'ℙ' }

function group(s: string, i: number): [string, number] {
  if (s[i] !== '{') return s[i] === '\\' ? (() => { const m = s.slice(i).match(/^\\([a-zA-Z]+|.)/)!; return [m[0], i + m[0].length] as [string, number] })() : [s[i] ?? '', i + 1]
  let depth = 0
  for (let j = i; j < s.length; j++) {
    if (s[j] === '{') depth++
    else if (s[j] === '}' && --depth === 0) return [s.slice(i + 1, j), j + 1]
  }
  return [s.slice(i + 1), s.length]
}

const script = (text: string, map: Record<string, string>, mark: string) =>
  [...text].every(c => map[c]) ? [...text].map(c => map[c]).join('') : `${mark}(${text})`

export function texToUnicode(tex: string): string {
  let out = '', i = 0
  while (i < tex.length) {
    const c = tex[i]
    if (c === '\\') {
      const m = tex.slice(i).match(/^\\([a-zA-Z]+|.)/)!
      const name = m[1]; i += m[0].length
      if (name === 'frac' || name === 'dfrac' || name === 'tfrac') {
        const [a, j] = group(tex, i); const [b, k] = group(tex, j); i = k
        const ta = texToUnicode(a), tb = texToUnicode(b)
        out += `${ta.length > 1 ? `(${ta})` : ta}/${tb.length > 1 ? `(${tb})` : tb}`
      } else if (name === 'sqrt') {
        const [a, j] = group(tex, i); i = j
        const t = texToUnicode(a); out += t.length > 1 ? `√(${t})` : `√${t}`
      } else if (name === 'mathbb') {
        const [a, j] = group(tex, i); i = j; out += [...a].map(x => BB[x] ?? x).join('')
      } else if (['mathrm', 'text', 'mathit', 'mathbf', 'mathcal', 'operatorname', 'textbf', 'textit', 'boldsymbol'].includes(name)) {
        const [a, j] = group(tex, i); i = j; out += name.startsWith('text') ? a : texToUnicode(a)
      } else if (['sin', 'cos', 'tan', 'log', 'ln', 'exp', 'lim', 'max', 'min', 'det'].includes(name)) out += name
      else out += SYMBOLS[name] ?? name
    } else if (c === '^' || c === '_') {
      const [a, j] = group(tex, i + 1); i = j
      out += script(texToUnicode(a), c === '^' ? SUP : SUB, c)
    } else if (c === '{' || c === '}') i++
    else if (c === '~') { out += ' '; i++ }
    else { out += c; i++ }
  }
  return out.replace(/\s+/g, ' ').trim()
}
