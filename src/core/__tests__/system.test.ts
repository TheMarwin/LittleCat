import { describe, expect, it } from 'vitest'
import { CrashGuard, formatLogLine, needsRotation } from '../crashGuard'
import { displaySig, fitBounds, homeOf, isVisible, resolveHome, type DisplayInfo } from '../display'
import { Debounce, deriveEffects, IdleTracker, isFullscreenState } from '../system'

const d1: DisplayInfo = { id: 1, bounds: { x: 0, y: 0, width: 1920, height: 1080 }, workArea: { x: 0, y: 0, width: 1920, height: 1040 } }
const d2: DisplayInfo = { id: 2, bounds: { x: 1920, y: 0, width: 1280, height: 1024 }, workArea: { x: 1920, y: 0, width: 1280, height: 984 } }
const cat = (x: number, y: number) => ({ x, y, width: 300, height: 400 })

describe('multi-monitor placement', () => {
  it('keeps a visible cat where it is', () => {
    expect(fitBounds(cat(500, 500), [d1, d2])).toEqual(cat(500, 500))
    expect(isVisible(cat(2000, 300), [d1, d2])).toBe(true)
  })
  it('moves a cat from a removed monitor into the nearest one, keeping its size', () => {
    const r = fitBounds(cat(2300, 400), [d1])
    expect(isVisible(r, [d1])).toBe(true)
    expect(r.width).toBe(300); expect(r.height).toBe(400)
    expect(r.x).toBeLessThanOrEqual(1920 - 300)
  })
  it('handles monitors placed at negative coordinates', () => {
    const left: DisplayInfo = { id: 3, bounds: { x: -1280, y: 0, width: 1280, height: 1024 }, workArea: { x: -1280, y: 0, width: 1280, height: 984 } }
    const r = fitBounds(cat(-900, 100), [d1, left])
    expect(r).toEqual(cat(-900, 100))
    expect(isVisible(fitBounds(cat(-900, 100), [d1]), [d1])).toBe(true)
  })
  it('returns to its own monitor when it is plugged in again', () => {
    const home = homeOf(cat(2100, 300), [d1, d2])!
    expect(home.sig).toBe(displaySig(d2))
    expect(resolveHome(home, { width: 300, height: 400 }, [d1])).toBeNull()
    expect(resolveHome(home, { width: 300, height: 400 }, [d1, d2])).toEqual(cat(2100, 300))
  })
  it('re-fits the home position when the monitor came back smaller offset', () => {
    const home = { sig: displaySig(d2), dx: 5000, dy: 5000 }
    const r = resolveHome(home, { width: 300, height: 400 }, [d1, d2])!
    expect(isVisible(r, [d2])).toBe(true)
  })
  it('never throws without displays', () => {
    expect(fitBounds(cat(1, 1), [])).toEqual(cat(1, 1))
    expect(homeOf(cat(1, 1), [])).toBeNull()
  })
})

describe('system effects', () => {
  const base = { locked: false, onBattery: false, fullscreen: false }
  const set = { fsMode: 'quiet' as const, batterySaver: true }
  it('does nothing special on AC power', () => {
    expect(deriveEffects(base, set)).toEqual({ frameMs: 0, mute: false, hide: false })
  })
  it('lowers the frame rate on battery only when the saver is on', () => {
    expect(deriveEffects({ ...base, onBattery: true }, set).frameMs).toBeGreaterThan(0)
    expect(deriveEffects({ ...base, onBattery: true }, { ...set, batterySaver: false }).frameMs).toBe(0)
  })
  it('pauses animation and sound while locked', () => {
    const e = deriveEffects({ ...base, locked: true, onBattery: true }, set)
    expect(e.frameMs).toBe(-1); expect(e.mute).toBe(true)
  })
  it('full-screen modes: off / quiet / hide', () => {
    const fs = { ...base, fullscreen: true }
    expect(deriveEffects(fs, { ...set, fsMode: 'off' })).toEqual({ frameMs: 0, mute: false, hide: false })
    expect(deriveEffects(fs, set)).toEqual({ frameMs: 0, mute: true, hide: false })
    expect(deriveEffects(fs, { ...set, fsMode: 'hide' })).toEqual({ frameMs: 0, mute: true, hide: true })
  })
  it('maps Windows notification states to full screen', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(isFullscreenState)).toEqual([false, true, true, true, false, false, false])
  })
})

describe('debounce and idle tracking', () => {
  it('needs two equal readings before it flips', () => {
    const d = new Debounce(false, 2)
    expect(d.push(true)).toBe(false)
    expect(d.push(false)).toBe(false) // flicker ignored
    expect(d.push(true)).toBe(false)
    expect(d.push(true)).toBe(true)
    expect(d.value).toBe(true)
  })
  it('reports idle once, then active with the time away', () => {
    const t = new IdleTracker(5 * 60000)
    const t0 = 1_000_000_000
    expect(t.sample(t0, 10_000)).toBeNull()
    expect(t.sample(t0 + 300_000, 310_000)).toEqual({ type: 'idle' })
    expect(t.sample(t0 + 600_000, 610_000)).toBeNull()
    const a = t.sample(t0 + 1_800_000, 2_000)
    expect(a).toMatchObject({ type: 'active' })
    expect((a as { awayMs: number }).awayMs).toBeGreaterThan(25 * 60000)
  })
})

describe('crash recovery helpers', () => {
  it('allows 3 automatic recoveries per minute, then stops the loop', () => {
    const g = new CrashGuard(3, 60000)
    expect([0, 1000, 2000].map((t) => g.allow(t))).toEqual([true, true, true])
    expect(g.allow(3000)).toBe(false)
    expect(g.allow(70000)).toBe(true)
  })
  it('formats single-line, truncated log entries', () => {
    const l = formatLogLine(0, 'render-gone', 'a\nb   c' + 'x'.repeat(3000))
    expect(l.endsWith('\n')).toBe(true)
    expect(l.trim().includes('\n')).toBe(false)
    expect(l.length).toBeLessThan(1600)
    expect(l.startsWith('1970-01-01T00:00:00.000Z [render-gone] a b c')).toBe(true)
  })
  it('rotates big logs', () => {
    expect(needsRotation(10)).toBe(false); expect(needsRotation(300 * 1024)).toBe(true)
  })
})
