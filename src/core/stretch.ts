// The rubber-band feel of picking the cat up (pure, unit-tested).
// The grabbed point is pinned under the cursor; the rest of the body lags behind on a spring,
// pulled by gravity and by the movement of the hand. Every point of the drawing is displaced by
// `offset × weight(distance from the grab point)`, so the area around the grab is what stretches.

export interface Vec { x: number; y: number }
export interface StretchState { ox: number; oy: number; vx: number; vy: number }

export const newStretch = (ox = 0, oy = 0): StretchState => ({ ox, oy, vx: 0, vy: 0 })

export const STIFFNESS = 140
export const DAMPING = 10
export const MAX_OFFSET = 110

/** Where the rest of the body wants to hang, relative to the grab point. Units = cat viewBox. */
export function hangTarget(grab: Vec, handVel: Vec): Vec {
  // the body falls away from wherever it is held, plus gravity (much less when held by the bottom)
  const dx = BODY_CENTRE.x - grab.x, dy = BODY_CENTRE.y - grab.y
  const d = Math.hypot(dx, dy) || 1
  const pull = 46 * Math.min(1, d / 80)
  const lag = (v: number) => Math.max(-85, Math.min(85, -v * 0.045))
  return { x: (dx / d) * pull + lag(handVel.x), y: (dy / d) * pull + (grab.y < 260 ? 34 : 6) + lag(handVel.y) }
}
export const BODY_CENTRE: Vec = { x: 210, y: 240 }

/** One spring step (sub-stepped so a slow frame can never make it explode). */
export function stepStretch(s: StretchState, target: Vec, dt: number): StretchState {
  const n = Math.max(1, Math.ceil(dt / 0.008))
  const h = dt / n
  let { ox, oy, vx, vy } = s
  for (let i = 0; i < n; i++) {
    vx += (STIFFNESS * (target.x - ox) - DAMPING * vx) * h
    vy += (STIFFNESS * (target.y - oy) - DAMPING * vy) * h
    ox += vx * h
    oy += vy * h
  }
  const len = Math.hypot(ox, oy)
  if (len > MAX_OFFSET) { ox *= MAX_OFFSET / len; oy *= MAX_OFFSET / len }
  return { ox, oy, vx, vy }
}

export const settled = (s: StretchState) => Math.hypot(s.ox, s.oy) < 1.2 && Math.hypot(s.vx, s.vy) < 14

/** `core` = radius around the grab that stays rigid (the whole head, when held by it). 0 at the grab point, 1 for everything further than `reach` away. */
export function weight(d: number, reach: number, core = 10): number {
  const t = Math.max(0, Math.min(1, (d - core) / Math.max(1, reach - core)))
  return t * t * (3 - 2 * t)
}

/** Displace one point of the drawing. A stretched body also gets slimmer in the middle of the stretch. */
export function warp(p: Vec, grab: Vec, s: StretchState, reach: number, core = 10): Vec {
  const w = weight(Math.hypot(p.x - grab.x, p.y - grab.y), reach, core)
  const slim = Math.min(0.22, Math.hypot(s.ox, s.oy) / 420) * 4 * w * (1 - w)
  return { x: p.x + s.ox * w - (p.x - grab.x) * slim, y: p.y + s.oy * w }
}
