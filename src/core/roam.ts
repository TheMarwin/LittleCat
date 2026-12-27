// The short walk around home with a butterfly (pure, unit-tested; the drawing lives in renderer/roam.ts).
// Units are cat viewBox units. x grows to the right, heights (h, by) are measured up from the floor.

export type RoamPhase = 'rise' | 'stalk' | 'crouch' | 'pounce' | 'land' | 'watch' | 'return' | 'settle' | 'done'

export interface Butterfly { x: number; h: number; vx: number; vh: number; flap: number; gone: boolean }

export interface RoamState {
  phase: RoamPhase
  t: number            // seconds in this phase
  time: number         // seconds since the start
  home: number
  min: number
  max: number
  x: number
  h: number            // cat height above the floor (only while pouncing)
  vx: number
  vh: number
  face: 1 | -1
  dist: number         // distance walked, drives the gait
  pounces: number
  maxPounces: number
  hurry: boolean
  bf: Butterfly
}

export const GRAVITY = 900
export const STRIDE = 66
export const DUTY = 0.64
/** Lateral-sequence walk, as cats do it: back-left, front-left, back-right, front-right. */
export const LEG_PHASE = { backFar: 0, frontFar: 0.25, backNear: 0.5, frontNear: 0.75 } as const
export type LegName = keyof typeof LEG_PHASE

/** Foot position relative to its hip. While on the ground it moves back exactly as fast as the body moves forward. */
export function footAt(dist: number, offset: number, lift = 16): { dx: number; h: number; planted: boolean } {
  const p = ((((dist / STRIDE + offset) % 1) + 1) % 1)
  const half = (STRIDE * DUTY) / 2
  if (p < DUTY) return { dx: half - p * STRIDE, h: 0, planted: true }
  const u = (p - DUTY) / (1 - DUTY)
  const e = u * u * (3 - 2 * u)
  return { dx: -half + e * 2 * half, h: Math.sin(Math.PI * u) * lift, planted: false }
}

/** Two-segment leg: the knee/hock position for a hip and a foot. `bend` picks the side the joint points to. */
export function knee(hip: { x: number; y: number }, foot: { x: number; y: number }, a: number, b: number, bend: 1 | -1) {
  const dx = foot.x - hip.x, dy = foot.y - hip.y
  const d = Math.max(Math.abs(a - b) + 0.01, Math.min(a + b - 0.01, Math.hypot(dx, dy)))
  const base = Math.atan2(dy, dx)
  const ang = Math.acos((a * a + d * d - b * b) / (2 * a * d))
  return { x: hip.x + a * Math.cos(base + bend * ang), y: hip.y + a * Math.sin(base + bend * ang) }
}

export function newRoam(home: number, min: number, max: number, rng: () => number = Math.random): RoamState {
  const side = rng() < 0.5 ? -1 : 1
  return {
    phase: 'rise', t: 0, time: 0, home, min, max, x: home, h: 0, vx: 0, vh: 0, face: side as 1 | -1,
    dist: 0, pounces: 0, maxPounces: 2 + Math.floor(rng() * 3), hurry: false,
    bf: { x: side > 0 ? max + 40 : min - 40, h: 190 + rng() * 70, vx: -side * 60, vh: 0, flap: 0, gone: false }
  }
}

/** The user needs the desk back (typing, clicking, cursor on the cat): run home. */
export function recall(s: RoamState): void {
  if (s.phase === 'done' || s.phase === 'settle') return
  s.hurry = true
  if (s.phase !== 'pounce' && s.phase !== 'return') enter(s, 'return')
}

function enter(s: RoamState, p: RoamPhase) { s.phase = p; s.t = 0 }
const approach = (v: number, to: number, step: number) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step))

function stepButterfly(s: RoamState, dt: number, rng: () => number) {
  const b = s.bf
  if (b.gone) return
  b.flap += dt * (s.phase === 'pounce' ? 34 : 22)
  const leaving = s.hurry || s.pounces >= s.maxPounces
  // lazy, fluttery flight: drifts around a point inside the play area, bobbing as it goes
  const centre = leaving ? (s.face > 0 ? s.max + 300 : s.min - 300) : s.home + Math.sin(s.time * 0.55) * (s.max - s.min) * 0.33
  const height = leaving ? 420 : 150 + Math.sin(s.time * 1.3) * 45
  b.vx += ((centre - b.x) * 1.1 + (rng() - 0.5) * 900) * dt
  b.vh += ((height - b.h) * 3 + Math.sin(b.flap * 0.5) * 140 + (rng() - 0.5) * 700) * dt
  // it notices the pounce just in time and darts up and away
  if (s.phase === 'pounce' && Math.hypot(b.x - s.x, b.h - (s.h + 110)) < 105) { b.vh += 900 * dt; b.vx += s.face * 420 * dt }
  const drag = Math.exp(-1.7 * dt)
  b.vx *= drag; b.vh *= drag
  b.x += b.vx * dt
  b.h += b.vh * dt
  if (b.h < 70) { b.h = 70; b.vh = Math.abs(b.vh) }
  if (leaving && (b.h > 400 || b.x < s.min - 80 || b.x > s.max + 80)) b.gone = true
}

export function stepRoam(s: RoamState, dt: number, rng: () => number = Math.random): RoamState {
  s.t += dt
  s.time += dt
  const b = s.bf
  const toFly = b.x - s.x
  stepButterfly(s, dt, rng)
  const move = (speed: number, accel: number) => {
    s.vx = approach(s.vx, speed, accel * dt)
    const nx = Math.max(s.min, Math.min(s.max, s.x + s.vx * dt))
    s.dist += Math.abs(nx - s.x)
    s.x = nx
  }
  switch (s.phase) {
    case 'rise':
      if (s.t > 0.55) enter(s, 'stalk')
      break
    case 'stalk': {
      if (Math.abs(toFly) > 12) s.face = toFly > 0 ? 1 : -1
      const gap = Math.abs(toFly)
      move(gap > 70 ? s.face * (gap > 190 ? 105 : 62) : 0, 260)
      const reachable = gap < 135 && b.x > s.min && b.x < s.max
      if ((reachable && s.t > 0.9 && b.h < 215) || s.t > 4.5) { enter(s, 'crouch') }
      break
    }
    case 'crouch':
      move(0, 500)
      if (Math.abs(toFly) > 12) s.face = toFly > 0 ? 1 : -1
      if (s.t > 0.75) {
        // ballistic jump toward where the butterfly is heading
        const apex = Math.max(45, Math.min(150, b.h - 95))
        const vh = Math.sqrt(2 * GRAVITY * apex)
        const air = (2 * vh) / GRAVITY
        const target = Math.max(s.min, Math.min(s.max, b.x + b.vx * 0.25))
        s.vh = vh
        s.vx = Math.max(-330, Math.min(330, (target - s.x) / air))
        s.pounces++
        enter(s, 'pounce')
      }
      break
    case 'pounce': {
      s.vh -= GRAVITY * dt
      s.h += s.vh * dt
      const nx = Math.max(s.min, Math.min(s.max, s.x + s.vx * dt))
      s.x = nx
      if (s.h <= 0 && s.vh < 0) { s.h = 0; s.vh = 0; enter(s, 'land') }
      break
    }
    case 'land':
      move(0, 900)
      if (s.t > 0.3) enter(s, s.hurry ? 'return' : 'watch')
      break
    case 'watch':
      move(0, 500)
      if (Math.abs(toFly) > 30 && !b.gone) s.face = toFly > 0 ? 1 : -1
      if (s.t > 1.1) enter(s, s.pounces >= s.maxPounces || s.time > 16 ? 'return' : 'stalk')
      break
    case 'return': {
      const d = s.home - s.x
      if (Math.abs(d) < 4) { s.x = s.home; s.vx = 0; enter(s, 'settle'); break }
      s.face = d > 0 ? 1 : -1
      const top = s.hurry ? 300 : 95
      move(s.face * Math.min(top, 30 + Math.abs(d) * 2.4), s.hurry ? 1400 : 320)
      break
    }
    case 'settle':
      if (s.t > (s.hurry ? 0.18 : 0.6)) enter(s, 'done')
      break
    case 'done':
      break
  }
  return s
}

// ── when may the walk start? ──
export const ROAM_FREQS = ['off', 'rare', 'normal', 'often'] as const
export type RoamFreq = (typeof ROAM_FREQS)[number]

/** Random pause between two walks, or null when walking is switched off. */
export function roamGap(freq: RoamFreq, rng: () => number = Math.random): number | null {
  const range = { off: null, rare: [12, 22], normal: [5, 10], often: [2, 4] }[freq]
  return range ? (range[0] + rng() * (range[1] - range[0])) * 60000 : null
}

export interface RoamContext {
  behavior: 'monitor' | 'cat'
  userIdleMs: number
  busy: boolean   // asleep, held, petted, focus session, watching/listening, full screen, locked, battery saver
}
/** In monitor mode the cat only wanders off while the user's hands are resting. */
export const canRoam = (c: RoamContext) => !c.busy && (c.behavior === 'cat' || (c.userIdleMs > 22000 && c.userIdleMs < 55000))
