import { describe, expect, it } from 'vitest'
import { LEG_PHASE, canRoam, footAt, knee, roamGap, newRoam, recall, stepRoam, type RoamPhase } from '../roam'

const rng = () => { let n = 7; return () => ((n = (n * 16807) % 2147483647) / 2147483647) }

describe('gait', () => {
  it('plants the foot: no sliding while it touches the floor', () => {
    for (const off of Object.values(LEG_PHASE)) {
      for (let d = 0; d < 200; d += 1) {
        const a = footAt(d, off), b = footAt(d + 1, off)
        if (a.planted && b.planted && b.dx < a.dx) expect((d + 1 + b.dx) - (d + a.dx)).toBeCloseTo(0, 6)
      }
    }
  })
  it('keeps both leg segments at their lengths', () => {
    const hip = { x: 0, y: 0 }, foot = { x: 12, y: 60 }
    const k = knee(hip, foot, 36, 38, 1)
    expect(Math.hypot(k.x, k.y)).toBeCloseTo(36, 5)
    expect(Math.hypot(k.x - foot.x, k.y - foot.y)).toBeCloseTo(38, 5)
  })
})

describe('roam session', () => {
  it('walks, pounces, comes home and finishes inside its little area', () => {
    const r = rng()
    const s = newRoam(600, 250, 950, r)
    const seen = new Set<RoamPhase>()
    let top = 0
    for (let i = 0; i < 60 * 60 && s.phase !== 'done'; i++) {
      stepRoam(s, 1 / 60, r)
      seen.add(s.phase)
      top = Math.max(top, s.h)
      expect(s.x).toBeGreaterThanOrEqual(250)
      expect(s.x).toBeLessThanOrEqual(950)
    }
    expect(s.phase).toBe('done')
    for (const p of ['stalk', 'crouch', 'pounce', 'land', 'return'] as const) expect(seen.has(p)).toBe(true)
    expect(top).toBeGreaterThan(40)
    expect(s.x).toBe(600)
    expect(s.bf.gone).toBe(true)
  })
  it('hurries home when recalled', () => {
    const r = rng()
    const s = newRoam(600, 250, 950, r)
    for (let i = 0; i < 180; i++) stepRoam(s, 1 / 60, r)
    recall(s)
    let n = 0
    while (s.phase !== 'done' && n < 600) { stepRoam(s, 1 / 60, r); n++ }
    expect(n / 60).toBeLessThan(3.5)
    expect(s.x).toBe(600)
  })
})

describe('when to walk', () => {
  it('never when busy; in monitor mode only while the hands rest', () => {
    expect(canRoam({ behavior: 'cat', userIdleMs: 0, busy: false })).toBe(true)
    expect(canRoam({ behavior: 'cat', userIdleMs: 0, busy: true })).toBe(false)
    expect(canRoam({ behavior: 'monitor', userIdleMs: 1000, busy: false })).toBe(false)
    expect(canRoam({ behavior: 'monitor', userIdleMs: 30000, busy: false })).toBe(true)
  })
  it('spaces walks by frequency', () => {
    expect(roamGap('off')).toBeNull()
    expect(roamGap('rare', () => 0)!).toBeGreaterThan(roamGap('often', () => 1)!)
  })
})
