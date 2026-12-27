import { describe, expect, it } from 'vitest'
import { MAX_OFFSET, hangTarget, newStretch, settled, stepStretch, warp, weight } from '../stretch'

describe('stretch', () => {
  it('keeps the grabbed point pinned and moves the far body fully', () => {
    const s = newStretch(20, 60)
    const g = { x: 210, y: 110 }
    expect(warp(g, g, s, 160)).toEqual(g)
    const feet = warp({ x: 210, y: 345 }, g, s, 160)
    expect(feet).toEqual({ x: 230, y: 405 })
  })
  it('stretches the area around the grab (displacement grows with distance)', () => {
    expect(weight(0, 160)).toBe(0)
    expect(weight(40, 160)).toBeLessThan(weight(90, 160))
    expect(weight(400, 160)).toBe(1)
  })
  it('hangs under gravity and trails behind the hand', () => {
    expect(hangTarget({ x: 210, y: 110 }, { x: 0, y: 0 }).y).toBeGreaterThan(hangTarget({ x: 210, y: 340 }, { x: 0, y: 0 }).y)
    expect(hangTarget({ x: 350, y: 300 }, { x: 0, y: 0 }).x).toBeLessThan(0) // held by the tail: the body pulls away from it
    expect(hangTarget({ x: 210, y: 110 }, { x: 800, y: 0 }).x).toBeLessThan(0)
  })
  it('keeps a rigid core (the face does not distort when held by the head)', () => {
    expect(warp({ x: 210, y: 140 }, { x: 210, y: 90 }, newStretch(0, 80), 175, 68)).toEqual({ x: 210, y: 140 })
  })
  it('oscillates, settles on the target and never explodes on a slow frame', () => {
    let s = newStretch()
    for (let i = 0; i < 200; i++) s = stepStretch(s, { x: 0, y: 60 }, 0.016)
    expect(s.oy).toBeCloseTo(60, 0)
    for (let i = 0; i < 200; i++) s = stepStretch(s, { x: 0, y: 0 }, 0.05)
    expect(settled(s)).toBe(true)
    s = stepStretch(newStretch(0, 100), { x: 900, y: 900 }, 1)
    expect(Math.hypot(s.ox, s.oy)).toBeLessThanOrEqual(MAX_OFFSET + 0.001)
  })
})
