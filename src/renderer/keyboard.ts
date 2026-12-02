// The little mechanical keyboard, drawn in SVG, with four looks:
//   compact (white 60%), gaming (dark + RGB), retro (beige IBM-style), round (typewriter round keys).
//
// The keyboard is rotated 180° compared to a "viewer" layout: the space-bar row sits next to the
// cat and the number row faces the viewer, so it reads correctly FROM THE CAT'S SEAT. The cat's left
// hand therefore lands on the viewer's right side of the screen (and vice-versa).
import { hexToRgb, mixRgb, rgbCss, type RGB } from './colors'
import type { KbStyle } from '../shared/types'

const NS = 'http://www.w3.org/2000/svg'
const mk = (tag: string, attrs: Record<string, string | number> = {}) => {
  const e = document.createElementNS(NS, tag)
  for (const k in attrs) e.setAttribute(k, String(attrs[k]))
  return e
}

/** Rows as seen from the cat: row 0 = number row (far from the cat), row 4 = space row (near). */
const ROWS: Array<Array<[string, number]>> = [
  [['esc', 1], ['1', 1], ['2', 1], ['3', 1], ['4', 1], ['5', 1], ['6', 1], ['7', 1], ['8', 1], ['9', 1], ['0', 1], ['minus', 1], ['equal', 1], ['bksp', 2]],
  [['tab', 1.5], ['q', 1], ['w', 1], ['e', 1], ['r', 1], ['t', 1], ['y', 1], ['u', 1], ['i', 1], ['o', 1], ['p', 1], ['lbr', 1], ['rbr', 1], ['bslash', 1.5]],
  [['caps', 1.75], ['a', 1], ['s', 1], ['d', 1], ['f', 1], ['g', 1], ['h', 1], ['j', 1], ['k', 1], ['l', 1], ['semi', 1], ['quote', 1], ['enter', 2.25]],
  [['shiftL', 2.25], ['z', 1], ['x', 1], ['c', 1], ['v', 1], ['b', 1], ['n', 1], ['m', 1], ['comma', 1], ['period', 1], ['slash', 1], ['shiftR', 2.75]],
  [['ctrlL', 1.5], ['metaL', 1.25], ['altL', 1.5], ['space', 6], ['altR', 1.5], ['metaR', 1.25], ['ctrlR', 2]]
]
const ACCENT_KEYS = new Set(['esc', 'enter'])

export const KB = { cx: 214, top: 352, U: 16, RY: 10.5, PAD: 7, UNITS: 15 }
const W = KB.UNITS * KB.U
const H = ROWS.length * KB.RY

interface StyleDef { round: boolean; rx: number; rgb: boolean; ring: boolean; pad: number }
const STYLES: Record<KbStyle, StyleDef> = {
  compact: { round: false, rx: 2.6, rgb: false, ring: false, pad: KB.PAD },
  gaming: { round: false, rx: 2.2, rgb: true, ring: false, pad: KB.PAD },
  retro: { round: false, rx: 1.4, rgb: false, ring: false, pad: KB.PAD + 1.5 },
  round: { round: true, rx: 4.6, rgb: false, ring: true, pad: KB.PAD }
}

interface KeyState {
  id: string
  cx: number; cy: number
  catLeft: boolean
  accent: boolean
  g: SVGGElement; top: SVGRectElement; glow: SVGRectElement
  down: boolean; minUntil: number; lit: number
}

export class KeyboardView {
  readonly group: SVGGElement
  private keys = new Map<string, KeyState>()
  private active = new Set<KeyState>()
  private pal = { kb: [243, 242, 238] as RGB, glow: [201, 232, 52] as RGB, accentKey: [241, 166, 58] as RGB }
  private style: KbStyle = 'compact'
  private under: SVGRectElement | null = null
  private rgbEdge: SVGRectElement | null = null
  private lastRgb = 0

  constructor(parent: Element) {
    this.group = mk('g', { id: 'kb', 'data-hit': 'body' }) as SVGGElement
    parent.appendChild(this.group)
    this.build('compact')
  }

  setStyle(style: KbStyle) {
    if (style !== this.style) this.build(style)
  }

  private build(style: KbStyle) {
    this.style = style
    const st = STYLES[style]
    this.keys.clear(); this.active.clear()
    this.group.replaceChildren()
    this.group.setAttribute('class', 'kb-' + style)
    const cx = KB.cx, pad = st.pad
    const left = cx - W / 2 - pad
    const cw = W + pad * 2, ch = H + pad * 2
    if (st.rgb) {
      // soft RGB under-glow around the case
      this.under = mk('rect', { x: left - 2, y: KB.top + 2, width: cw + 4, height: ch + 2, rx: 10, fill: 'none', 'stroke-width': 5, filter: 'url(#keyglow)', opacity: 0.9 }) as SVGRectElement
      this.group.appendChild(this.under)
    } else this.under = null
    this.group.appendChild(mk('rect', { x: left, y: KB.top + 4, width: cw, height: ch, rx: 8, class: 'case-side' }))
    this.group.appendChild(mk('rect', { x: left, y: KB.top, width: cw, height: ch, rx: 8, class: 'case' }))
    if (st.rgb) {
      this.rgbEdge = mk('rect', { x: left + 1, y: KB.top + 1, width: cw - 2, height: ch - 2, rx: 7, fill: 'none', 'stroke-width': 1.6 }) as SVGRectElement
      this.group.appendChild(this.rgbEdge)
    } else this.rgbEdge = null

    ROWS.forEach((row, r) => {
      let xu = 0
      for (const [id, wu] of row) {
        const catX = (xu + wu / 2) * KB.U
        const catY = (r + 0.5) * KB.RY
        const kx = cx + W / 2 - catX
        const ky = KB.top + pad + H - catY
        let kw = wu * KB.U - 2
        const kh = KB.RY - 1.8
        if (st.round && wu <= 1.3) kw = kh + 0.8 // single keys become round buttons
        if (st.round && wu > 1.3) kw = Math.min(kw, wu * KB.U - 2)
        const g = mk('g', { class: ACCENT_KEYS.has(id) ? 'key key-accent' : 'key' }) as SVGGElement
        const glow = mk('rect', { x: kx - kw / 2 - 2, y: ky - kh / 2 - 2, width: kw + 4, height: kh + 4, rx: st.round ? kh / 2 + 2 : 4, filter: 'url(#keyglow)', style: 'display:none' }) as SVGRectElement
        const rx = st.round ? kh / 2 : st.rx
        const side = mk('rect', { x: kx - kw / 2, y: ky - kh / 2 + 2.2, width: kw, height: kh, rx, class: 'key-side' })
        const top = mk('rect', { x: kx - kw / 2, y: ky - kh / 2, width: kw, height: kh, rx, class: 'key-top' }) as SVGRectElement
        g.append(glow, side, top)
        this.group.appendChild(g)
        this.keys.set(id, { id, cx: kx, cy: ky, catLeft: catX < W / 2, accent: ACCENT_KEYS.has(id), g, top, glow, down: false, minUntil: 0, lit: 0 })
        xu += wu
      }
    })
  }

  /** Colours of the keys (mixed with the glow colour while a key is lit). */
  setPalette(keyboard: string, glow: string, keyAccent: string) {
    this.pal = { kb: hexToRgb(keyboard), glow: hexToRgb(glow), accentKey: hexToRgb(keyAccent) }
    for (const k of this.keys.values()) k.top.style.fill = ''
  }

  has(id: string) { return this.keys.has(id) }
  center(id: string) { const k = this.keys.get(id); return k ? { x: k.cx, y: k.cy } : { x: KB.cx, y: KB.top + 30 } }
  /** Which paw: 'R' = viewer's right (the cat's left paw) for the cat's left-hand keys. */
  side(id: string): 'L' | 'R' | 'C' {
    if (id === 'space') return 'C'
    const k = this.keys.get(id)
    return !k || k.catLeft ? 'R' : 'L'
  }

  press(id: string, now: number) {
    const k = this.keys.get(id)
    if (!k) return
    k.down = true
    k.minUntil = now + 95 // a quick tap is always visible, even at 120+ WPM
    this.active.add(k)
  }

  release(id: string) {
    const k = this.keys.get(id)
    if (k) k.down = false
  }

  /** Dim the "lights" while the cat sleeps. */
  setDim(dim: boolean) {
    this.group.style.filter = dim ? 'brightness(0.7)' : ''
  }

  update(now: number, dt: number) {
    if (STYLES[this.style].rgb && now - this.lastRgb > 45) {
      this.lastRgb = now
      const h = (now * 0.05) % 360
      this.under?.setAttribute('stroke', `hsl(${h.toFixed(0)} 100% 60%)`)
      this.rgbEdge?.setAttribute('stroke', `hsl(${((h + 40) % 360).toFixed(0)} 100% 65%)`)
      for (const k of this.keys.values()) k.top.style.stroke = `hsl(${((k.cx * 1.2 + h) % 360).toFixed(0)} 100% 62%)`
    }
    for (const k of this.active) {
      const target = k.down || now < k.minUntil ? 1 : 0
      const rate = target ? 45 : 10
      k.lit += (target - k.lit) * (1 - Math.exp(-rate * dt))
      if (!target && k.lit < 0.02) {
        k.lit = 0
        k.glow.style.display = 'none'
        k.top.style.fill = ''
        k.top.removeAttribute('transform')
        this.active.delete(k)
        continue
      }
      const base = k.accent ? this.pal.accentKey : this.pal.kb
      k.top.style.fill = rgbCss(mixRgb(base, this.pal.glow, k.lit * 0.9))
      k.top.setAttribute('transform', `translate(0 ${(k.lit * 1.8).toFixed(2)})`)
      k.glow.style.display = ''
      k.glow.style.fill = rgbCss(this.pal.glow)
      k.glow.style.opacity = (k.lit * 0.9).toFixed(2)
    }
  }
}
