// "Picked up" drawing: takes a vector snapshot of the sitting cat exactly as it looks right now
// (coat, patches, accessories) and bends every outline like rubber around the grabbed point.
import { warp, type StretchState, type Vec } from '../core/stretch'

const NS = 'http://www.w3.org/2000/svg'
const PARTS = ['tailG', 'bodyG', 'feet', 'armsG', 'headG']
const SHAPES = 'path,ellipse,circle,rect,line'

interface Shape { el: SVGPathElement; subs: Array<{ pts: Vec[]; closed: boolean }> }

export class HeldPose {
  private root: SVGGElement
  private shapes: Shape[] = []

  constructor(private svg: SVGSVGElement, before: Element) {
    this.root = document.createElementNS(NS, 'g') as SVGGElement
    const defs = document.createElementNS(NS, 'defs')
    this.root.appendChild(defs)
    const inv = svg.getScreenCTM()!.inverse()
    const clips = new Map<Element, SVGGElement>()
    let n = 0
    for (const id of PARTS) {
      const part = svg.querySelector(`#${id}`)
      if (!part) continue
      for (const src of Array.from(part.querySelectorAll<SVGGeometryElement>(SHAPES))) {
        if (src.id === 'tailHit' || src.closest('defs,clipPath')) continue
        const look = this.visibleStyle(src)
        const ctm = src.getScreenCTM()
        if (!look || !ctm) continue
        const m = inv.multiply(ctm)
        const subs = sample(src, m)
        if (!subs.length) continue
        const el = document.createElementNS(NS, 'path') as SVGPathElement
        const cs = getComputedStyle(src)
        el.style.fill = src.tagName === 'line' ? 'none' : cs.fill
        el.style.stroke = cs.stroke
        el.style.strokeWidth = String(parseFloat(cs.strokeWidth) * Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)))
        el.style.strokeLinecap = cs.strokeLinecap
        el.style.strokeLinejoin = cs.strokeLinejoin
        el.style.fillOpacity = cs.fillOpacity
        el.style.strokeOpacity = cs.strokeOpacity
        el.style.opacity = String(look.opacity)
        for (const a of ['pathLength', 'stroke-dasharray']) { const v = src.getAttribute(a); if (v) el.setAttribute(a, v) }

        // shapes that were clipped (coat patches, clothes) get a clip path that bends with them
        const clipped = src.closest('[clip-path]')
        let parent: SVGGElement = this.root
        if (clipped && part.contains(clipped)) {
          let g = clips.get(clipped)
          if (!g) {
            const ref = /#([\w-]+)/.exec(clipped.getAttribute('clip-path') ?? '')?.[1]
            const shape = ref ? svg.querySelector<SVGGeometryElement>(`#${ref} > *`) : null
            const gm = (clipped as SVGGElement).getScreenCTM()
            g = document.createElementNS(NS, 'g') as SVGGElement
            if (shape && gm) {
              const cp = document.createElementNS(NS, 'clipPath')
              cp.id = `held-clip-${++n}`
              const cpath = document.createElementNS(NS, 'path') as SVGPathElement
              cp.appendChild(cpath)
              defs.appendChild(cp)
              g.setAttribute('clip-path', `url(#${cp.id})`)
              this.shapes.push({ el: cpath, subs: sample(shape, inv.multiply(gm)) })
            }
            this.root.appendChild(g)
            clips.set(clipped, g)
          }
          parent = g
        }
        parent.appendChild(el)
        this.shapes.push({ el, subs })
      }
    }
    svg.insertBefore(this.root, before)
  }

  /** null = not drawn right now; otherwise the combined opacity of the element and its groups. */
  private visibleStyle(e: Element): { opacity: number } | null {
    let opacity = 1
    for (let n: Element | null = e; n && n !== this.svg; n = n.parentElement) {
      const cs = getComputedStyle(n)
      if (cs.display === 'none' || cs.visibility === 'hidden') return null
      opacity *= parseFloat(cs.opacity)
    }
    return opacity > 0.02 ? { opacity } : null
  }

  draw(grab: Vec, s: StretchState, reach: number, core: number) {
    for (const sh of this.shapes) {
      let d = ''
      for (const sub of sh.subs) {
        for (let i = 0; i < sub.pts.length; i++) {
          const p = warp(sub.pts[i], grab, s, reach, core)
          d += `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`
        }
        if (sub.closed) d += 'Z'
      }
      sh.el.setAttribute('d', d)
    }
  }

  remove() { this.root.remove() }
}

/** Turns any SVG shape into points (about one every 4 units) in the coordinates of the whole drawing. */
function sample(src: SVGGeometryElement, m: DOMMatrix): Array<{ pts: Vec[]; closed: boolean }> {
  const pieces: Array<{ geo: SVGGeometryElement; closed: boolean }> = []
  if (src.tagName === 'path') {
    for (const d of (src.getAttribute('d') ?? '').split(/(?=M)/)) {
      if (!d.trim()) continue
      const geo = document.createElementNS(NS, 'path') as SVGPathElement
      geo.setAttribute('d', d)
      pieces.push({ geo, closed: /z\s*$/i.test(d) })
    }
  } else pieces.push({ geo: src, closed: src.tagName !== 'line' })
  return pieces.map(({ geo, closed }) => {
    const len = geo.getTotalLength()
    const n = Math.max(6, Math.min(220, Math.ceil(len / 4)))
    const pts: Vec[] = []
    for (let i = 0; i <= n; i++) {
      const p = geo.getPointAtLength((len * i) / n)
      pts.push({ x: m.a * p.x + m.c * p.y + m.e, y: m.b * p.x + m.d * p.y + m.f })
    }
    return { pts, closed }
  })
}
