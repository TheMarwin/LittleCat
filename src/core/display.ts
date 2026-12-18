// Multi-monitor placement logic (pure, no Electron): keeps the cat visible when monitors are
// unplugged, rearranged or rescaled, and brings it back to its own monitor when that one returns.
export interface Rect { x: number; y: number; width: number; height: number }
export interface DisplayInfo { id: number; bounds: Rect; workArea: Rect }
/** Where the cat lives: which monitor (by size+position signature) and the offset inside it. */
export interface HomePos { sig: string; dx: number; dy: number }

const MIN_VISIBLE = 60

export const displaySig = (d: DisplayInfo) => `${d.bounds.x},${d.bounds.y},${d.bounds.width}x${d.bounds.height}`

export function overlap(r: Rect, a: Rect): { ox: number; oy: number } {
  return {
    ox: Math.min(r.x + r.width, a.x + a.width) - Math.max(r.x, a.x),
    oy: Math.min(r.y + r.height, a.y + a.height) - Math.max(r.y, a.y)
  }
}

export function isVisible(r: Rect, displays: DisplayInfo[]): boolean {
  return displays.some((d) => { const o = overlap(r, d.workArea); return o.ox > MIN_VISIBLE && o.oy > MIN_VISIBLE })
}

function centre(r: Rect) { return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }

/** The display whose work area is closest to the rectangle's centre. */
export function nearestDisplay(r: Rect, displays: DisplayInfo[]): DisplayInfo | null {
  if (!displays.length) return null
  const c = centre(r)
  let best = displays[0], bd = Infinity
  for (const d of displays) {
    const a = d.workArea
    const dx = Math.max(a.x - c.x, 0, c.x - (a.x + a.width))
    const dy = Math.max(a.y - c.y, 0, c.y - (a.y + a.height))
    const dist = dx * dx + dy * dy
    if (dist < bd) { bd = dist; best = d }
  }
  return best
}

/** Returns `r` unchanged when it is visible, otherwise the same size moved into the nearest work area. */
export function fitBounds(r: Rect, displays: DisplayInfo[]): Rect {
  if (!displays.length || isVisible(r, displays)) return r
  const d = nearestDisplay(r, displays)!
  const a = d.workArea
  const w = Math.min(r.width, a.width), h = Math.min(r.height, a.height)
  return {
    x: Math.round(Math.min(Math.max(r.x, a.x), a.x + a.width - w)),
    y: Math.round(Math.min(Math.max(r.y, a.y), a.y + a.height - h)),
    width: r.width, height: r.height
  }
}

/** Remembers the monitor the cat is on and its offset from that monitor's corner. */
export function homeOf(r: Rect, displays: DisplayInfo[]): HomePos | null {
  const d = nearestDisplay(r, displays)
  return d ? { sig: displaySig(d), dx: Math.round(r.x - d.bounds.x), dy: Math.round(r.y - d.bounds.y) } : null
}

/** Where the cat should return to when its home monitor is connected again (null if it is not). */
export function resolveHome(home: HomePos | null | undefined, size: { width: number; height: number }, displays: DisplayInfo[]): Rect | null {
  if (!home) return null
  const d = displays.find((x) => displaySig(x) === home.sig)
  if (!d) return null
  const r = { x: d.bounds.x + home.dx, y: d.bounds.y + home.dy, width: size.width, height: size.height }
  return isVisible(r, [d]) ? r : fitBounds(r, [d])
}

export const sameRect = (a: Rect, b: Rect) => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height
