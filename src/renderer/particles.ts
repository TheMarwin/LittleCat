// Floating things: key-cap letters, hearts (head pats) and "Z z z" (sleep). Plain SVG nodes that
// are created on demand and removed when their life ends.
const NS = 'http://www.w3.org/2000/svg'
const mk = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}) => {
  const e = document.createElementNS(NS, tag)
  for (const k in attrs) e.setAttribute(k, String(attrs[k]))
  return e
}
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

interface P {
  el: SVGGElement
  kind: 'cap' | 'heart' | 'z' | 'note' | 'crumb' | 'anger' | 'season'
  age: number
  life: number
  x: number
  y: number
  drift: number
  vx?: number
  vy?: number
}

export class Particles {
  private list: P[] = []
  static readonly MAX_CAPS = 5

  constructor(private layer: SVGGElement) {}

  /** A key-cap that rises ~40px and fades out over ~700ms. At most 5 at once. */
  keycap(x: number, y: number, label: string) {
    const caps = this.list.filter((p) => p.kind === 'cap')
    while (caps.length >= Particles.MAX_CAPS) this.remove(caps.shift()!)
    const w = label.length > 2 ? 36 : label.length === 2 ? 28 : 24
    const g = mk('g')
    g.appendChild(mk('rect', { x: -w / 2, y: -10, width: w, height: 24, rx: 6, fill: 'rgba(0,0,0,.28)' }))
    g.appendChild(mk('rect', { x: -w / 2, y: -12, width: w, height: 24, rx: 6, fill: '#fff', stroke: '#cfcfd3', 'stroke-width': 1.2 }))
    const t = mk('text', {
      y: 4.6, 'text-anchor': 'middle', 'font-size': label.length > 2 ? 10 : 14, 'font-weight': 700,
      'font-family': 'Segoe UI, Arial, sans-serif', fill: '#1d1d22'
    })
    t.textContent = label
    g.appendChild(t)
    this.add({ el: g, kind: 'cap', age: 0, life: 0.7, x: Math.min(395, Math.max(25, x)), y, drift: 0 })
  }

  heart(x: number, y: number) {
    const g = mk('g')
    g.appendChild(mk('path', { d: 'M0 6 C-13 -3 -9 -14 0 -8 C9 -14 13 -3 0 6 Z', fill: '#ff7aa8', stroke: '#e24a82', 'stroke-width': 1 }))
    this.add({ el: g, kind: 'heart', age: 0, life: 1.1, x, y, drift: (Math.random() - 0.5) * 16 })
  }

  zzz(x: number, y: number, size: number) {
    const g = mk('g')
    const t = mk('text', { 'text-anchor': 'middle', 'font-weight': 800, 'font-size': size, 'font-family': 'Segoe UI, Arial, sans-serif', class: 'z-text' })
    t.textContent = 'Z'
    g.appendChild(t)
    this.add({ el: g, kind: 'z', age: 0, life: 2.6, x, y, drift: 14 })
  }

  /** A little music note drifting up from the headphones. */
  note(x: number, y: number) {
    const g = mk('g')
    g.appendChild(mk('path', { d: 'M-3 8 L-3 -7 L6 -9 L6 5', fill: 'none', stroke: '#8a7cff', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }))
    g.appendChild(mk('ellipse', { cx: -5, cy: 8, rx: 3.6, ry: 2.8, fill: '#8a7cff' }))
    g.appendChild(mk('ellipse', { cx: 4, cy: 5, rx: 3.6, ry: 2.8, fill: '#8a7cff' }))
    this.add({ el: g, kind: 'note', age: 0, life: 1.8, x, y, drift: (Math.random() - 0.5) * 30 })
  }

  /** A popcorn piece that pops up and falls back down (parabola). */
  crumb(x: number, y: number, fill = '#fff6d6', edge = '#e8c860') {
    const g = mk('g')
    g.appendChild(mk('circle', { cx: 0, cy: 0, r: 4.6, fill, stroke: edge, 'stroke-width': 1 }))
    g.appendChild(mk('circle', { cx: 3, cy: -2, r: 3, fill, stroke: edge, 'stroke-width': 1 }))
    this.add({ el: g, kind: 'crumb', age: 0, life: 0.7, x, y, drift: 0, vx: (Math.random() - 0.5) * 50, vy: -(70 + Math.random() * 40) })
  }

  /** The red "angry" cross-mark. */
  anger(x: number, y: number) {
    const g = mk('g')
    g.appendChild(mk('path', { d: 'M-8 -3 Q-3 -3 -3 -8 M8 -3 Q3 -3 3 -8 M-8 3 Q-3 3 -3 8 M8 3 Q3 3 3 8', fill: 'none', stroke: '#e5383b', 'stroke-width': 3, 'stroke-linecap': 'round' }))
    this.add({ el: g, kind: 'anger', age: 0, life: 0.9, x, y, drift: 0 })
  }

  private add(p: P) {
    this.layer.appendChild(p.el)
    this.list.push(p)
    this.apply(p)
  }

  private remove(p: P) {
    p.el.remove()
    const i = this.list.indexOf(p)
    if (i >= 0) this.list.splice(i, 1)
  }

  /** A snowflake, leaf, petal or firefly drifting past the desktop cat. */
  season(x: number, y: number, kind: 'spring' | 'summer' | 'autumn' | 'winter') {
    if (this.list.filter((p) => p.kind === 'season').length >= 10) return
    const g = mk('g')
    if (kind === 'winter') g.appendChild(mk('circle', { r: 3.4, fill: '#fff', stroke: '#b9d2ea', 'stroke-width': 1.2 }))
    else if (kind === 'autumn') g.appendChild(mk('path', { d: 'M0 -7 q10 3 6 13 q-12 0 -6 -13 z', fill: Math.random() < 0.5 ? '#e0782f' : '#c94a2c' }))
    else if (kind === 'spring') g.appendChild(mk('ellipse', { rx: 5.4, ry: 3.4, fill: '#ffb7ce', stroke: '#e98bab', 'stroke-width': 0.8 }))
    else g.appendChild(mk('circle', { r: 3, fill: '#f4ff7a', stroke: '#c9c93a', 'stroke-width': 0.8 }))
    // summer fireflies float upwards, everything else falls
    this.add({ el: g, kind: 'season', age: 0, life: 5.5, x, y, drift: 12 + Math.random() * 16, vy: kind === 'summer' ? -26 : 42 })
  }

  clear() { for (const p of [...this.list]) this.remove(p) }

  update(dt: number) {
    for (const p of [...this.list]) {
      p.age += dt
      if (p.age >= p.life) this.remove(p)
      else this.apply(p)
    }
  }

  private apply(p: P) {
    const k = p.age / p.life
    let rise = 0, op = 1, sc = 1
    if (p.kind === 'crumb') {
      const t = p.age
      p.el.setAttribute('transform', `translate(${(p.x + (p.vx ?? 0) * t).toFixed(1)} ${(p.y + (p.vy ?? 0) * t + 260 * t * t).toFixed(1)})`)
      p.el.setAttribute('opacity', Math.max(0, k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3).toFixed(2))
      return
    }
    if (p.kind === 'season') {
      p.el.setAttribute('transform', `translate(${(p.x + Math.sin(p.age * 1.7) * p.drift).toFixed(1)} ${(p.y + (p.vy ?? 40) * p.age).toFixed(1)}) rotate(${(p.age * p.drift * 3).toFixed(0)})`)
      p.el.setAttribute('opacity', (k < 0.12 ? k / 0.12 : k > 0.75 ? (1 - k) / 0.25 : 1).toFixed(2))
      return
    }
    if (p.kind === 'note') {
      rise = 52 * k
      op = k < 0.15 ? k / 0.15 : k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1
    } else if (p.kind === 'anger') {
      sc = 0.5 + 0.8 * Math.min(1, k * 4) + Math.sin(k * 30) * 0.08
      op = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3
    } else if (p.kind === 'cap') {
      rise = 40 * easeOut(k)
      op = k < 0.35 ? 1 : 1 - (k - 0.35) / 0.65
      sc = Math.min(1, 0.6 + p.age / 0.08 * 0.4)
    } else if (p.kind === 'heart') {
      rise = 46 * easeOut(k)
      op = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4
      sc = 0.6 + 0.5 * Math.min(1, k * 3)
    } else {
      rise = 38 * k
      op = k < 0.15 ? k / 0.15 : k > 0.65 ? 1 - (k - 0.65) / 0.35 : 1
    }
    const sway = p.kind === 'cap' ? 0 : Math.sin(k * 5) * 4 + p.drift * k
    p.el.setAttribute('transform', `translate(${(p.x + sway).toFixed(1)} ${(p.y - rise).toFixed(1)}) scale(${sc.toFixed(2)})`)
    p.el.setAttribute('opacity', Math.max(0, op).toFixed(2))
  }
}
