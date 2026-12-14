import { describe, expect, it } from 'vitest'
import { EventBus } from '../eventBus'
import { BEHAVIORS, Companion, PERSONALITIES, PROFILES, timeOfDay, type Context } from '../companion'
import type { AppEvents, Mood } from '../events'

const ctx = (o: Partial<Context> = {}): Context => ({ focus: 'none', media: 'none', userIdleMs: 0, hour: 14, sinceInteractionMs: 1e9, asleep: false, ...o })
const seeded = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
function counts(c: Companion, x: Context, n = 400, seed = 7) {
  const r = seeded(seed), m: Record<string, number> = {}
  for (let i = 0; i < n; i++) { c.update(25, x); const b = c.pick(x, r); if (b) m[b] = (m[b] ?? 0) + 1 }
  return m
}

describe('Companion', () => {
  it('time of day buckets', () => {
    expect([6, 13, 19, 2].map(timeOfDay)).toEqual(['morning', 'afternoon', 'evening', 'night'])
  })
  it('never picks anything while asleep', () => {
    expect(new Companion(new EventBus<AppEvents>()).pick(ctx({ asleep: true }))).toBeNull()
  })
  it('personality really changes behaviour: playful loves yarn, lazy yawns, curious looks around', () => {
    const bus = new EventBus<AppEvents>()
    const play = counts(new Companion(bus, 'playful'), ctx()), lazy = counts(new Companion(bus, 'lazy'), ctx()), cur = counts(new Companion(bus, 'curious'), ctx())
    expect((play.yarn ?? 0)).toBeGreaterThan(lazy.yarn ?? 0)
    expect((lazy.yawn ?? 0)).toBeGreaterThan(play.yawn ?? 0)
    expect((cur.lookAround ?? 0)).toBeGreaterThan(play.lookAround ?? 0)
  })
  it('during focus the noisy activities (yarn, scratching) are clearly less frequent', () => {
    const c = counts(new Companion(new EventBus<AppEvents>(), 'playful'), ctx({ focus: 'focus' }))
    const free = counts(new Companion(new EventBus<AppEvents>(), 'playful'), ctx())
    expect((c.yarn ?? 0) + (c.scratch ?? 0)).toBeLessThan(((free.yarn ?? 0) + (free.scratch ?? 0)) * 0.75)
  })
  it('does not repeat the same activity back-to-back (anti-loop) and spreads across behaviours', () => {
    const c = new Companion(new EventBus<AppEvents>(), 'chaotic'); const r = seeded(3); const seq: string[] = []
    for (let i = 0; i < 60; i++) { c.update(25, ctx()); const b = c.pick(ctx(), r); if (b) seq.push(b) }
    for (let i = 1; i < seq.length; i++) expect(seq[i]).not.toBe(seq[i - 1])
    expect(new Set(seq).size).toBeGreaterThanOrEqual(4)
  })
  it('energy drains slowly while active, recovers while idle, and stays in bounds', () => {
    const c = new Companion(new EventBus<AppEvents>(), 'playful')
    c.update(3600 * 3, ctx()); const tired = c.state.energy
    expect(tired).toBeLessThan(0.8); expect(tired).toBeGreaterThanOrEqual(0.05)
    c.update(3600 * 6, ctx({ userIdleMs: 1e7 })); expect(c.state.energy).toBeGreaterThan(tired); expect(c.state.energy).toBeLessThanOrEqual(1)
  })
  it('mood changes gradually (hysteresis) and emits one event', () => {
    const bus = new EventBus<AppEvents>(); const seen: Mood[] = []
    bus.on('companion:mood-changed', (e) => seen.push(e.mood))
    const c = new Companion(bus, 'lazy')
    c.update(5, ctx({ media: 'music' })); expect(c.state.mood).toBe('relaxed') // not instantly
    c.update(30, ctx({ media: 'music' })); expect(c.state.mood).toBe('excited')
    expect(seen).toEqual(['excited'])
  })
  it('too many pokes make it annoyed, but calm returns', () => {
    const c = new Companion(new EventBus<AppEvents>(), 'lazy')
    for (let i = 0; i < 7; i++) c.interact('poke')
    c.update(1, ctx()); c.update(25, ctx()); expect(c.state.mood).toBe('annoyed')
    c.update(70, ctx()); c.update(25, ctx()); expect(c.state.mood).not.toBe('annoyed')
  })
  it('delayScale: playful acts sooner than lazy; night is slower', () => {
    const bus = new EventBus<AppEvents>()
    expect(new Companion(bus, 'playful').delayScale(ctx())).toBeLessThan(new Companion(bus, 'lazy').delayScale(ctx()))
    const c = new Companion(bus, 'playful')
    expect(c.delayScale(ctx({ hour: 2 }))).toBeGreaterThan(c.delayScale(ctx({ hour: 14 })))
    c.setTimeBased(false); expect(c.delayScale(ctx({ hour: 2 }))).toBe(c.delayScale(ctx({ hour: 14 })))
  })
  it('all profiles define every behaviour', () => {
    for (const p of PERSONALITIES) for (const b of BEHAVIORS) expect(PROFILES[p].weights[b]).toBeGreaterThan(0)
  })
})
