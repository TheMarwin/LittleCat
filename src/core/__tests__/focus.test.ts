import { describe, expect, it } from 'vitest'
import { EventBus } from '../eventBus'
import { Scheduler } from '../scheduler'
import { FocusEngine, type FocusConfig, type FocusSnapshot } from '../focus'
import { FakeClock } from './helpers'
import type { AppEvents } from '../events'
import type { FocusRecord } from '../stats'

const MIN = 60000
const cfg: FocusConfig = { focusMs: 25 * MIN, shortMs: 5 * MIN, longMs: 15 * MIN, rounds: 2, autoNext: true }

function setup(over: Partial<FocusConfig> = {}) {
  const clock = new FakeClock()
  const bus = new EventBus<AppEvents>()
  const sched = new Scheduler(clock)
  const records: FocusRecord[] = []
  const saved: FocusSnapshot[] = []
  const log: string[] = []
  for (const k of ['focus:started', 'focus:paused', 'focus:resumed', 'focus:completed', 'focus:interrupted', 'focus:break-started', 'focus:stopped'] as const)
    bus.on(k, (p) => log.push(k + ((p as { phase?: string }).phase ? ':' + (p as { phase: string }).phase : '')))
  const conf = { ...cfg, ...over }
  const eng = new FocusEngine(bus, sched, () => clock.now(), () => conf, (r) => records.push(r), (s) => saved.push(s))
  return { clock, bus, sched, eng, records, saved, log, conf }
}

describe('FocusEngine', () => {
  it('runs focus → short → focus → long with auto transitions and records history', () => {
    const t = setup()
    t.eng.start()
    expect(t.eng.state.phase).toBe('focus')
    t.clock.advance(25 * MIN); expect(t.eng.state.phase).toBe('short')
    t.clock.advance(5 * MIN); expect(t.eng.state.phase).toBe('focus')
    t.clock.advance(25 * MIN); expect(t.eng.state.phase).toBe('long') // 2 rounds done
    t.clock.advance(15 * MIN); expect(t.eng.state.phase).toBe('focus'); expect(t.eng.state.round).toBe(0)
    expect(t.records.filter((r) => r.completed)).toHaveLength(2)
  })
  it('pause/resume keeps the exact remaining time', () => {
    const t = setup()
    t.eng.start(); t.clock.advance(10 * MIN)
    t.eng.pause(); expect(t.eng.remaining()).toBe(15 * MIN)
    t.clock.advance(3 * 60 * MIN); expect(t.eng.remaining()).toBe(15 * MIN) // paused: time does not run
    t.eng.resume(); t.clock.advance(15 * MIN - 1); expect(t.eng.state.phase).toBe('focus')
    t.clock.advance(2); expect(t.eng.state.phase).toBe('short')
    expect(t.log).toContain('focus:paused:focus')
  })
  it('stop records a partial focus as interrupted; very short ones are ignored', () => {
    const t = setup()
    t.eng.start(); t.clock.advance(10 * MIN); t.eng.stop()
    expect(t.records).toEqual([expect.objectContaining({ completed: false, durationMs: 10 * MIN })])
    t.eng.start(); t.clock.advance(5000); t.eng.stop()
    expect(t.records).toHaveLength(1)
    expect(t.eng.state.phase).toBe('idle')
  })
  it('quick timer completes once and goes back to idle', () => {
    const t = setup()
    t.eng.start(10 * MIN); expect(t.eng.state.kind).toBe('quick')
    t.clock.advance(10 * MIN)
    expect(t.eng.state.phase).toBe('idle')
    expect(t.records).toEqual([expect.objectContaining({ completed: true, kind: 'quick', durationMs: 10 * MIN })])
  })
  it('skip: break → focus, focus → break (interrupted)', () => {
    const t = setup()
    t.eng.start(); t.clock.advance(MIN); t.eng.skip()
    expect(t.eng.state.phase).toBe('short')
    expect(t.records[0].completed).toBe(false)
    t.eng.skip(); expect(t.eng.state.phase).toBe('focus')
  })
  it('reset restarts the phase from full length', () => {
    const t = setup()
    t.eng.start(); t.clock.advance(20 * MIN); t.eng.reset()
    expect(t.eng.remaining()).toBe(25 * MIN)
  })
  it('without autoNext the next phase waits for resume', () => {
    const t = setup({ autoNext: false })
    t.eng.start(); t.clock.advance(25 * MIN)
    expect(t.eng.state.phase).toBe('short'); expect(t.eng.state.running).toBe(false)
    t.clock.advance(60 * MIN); expect(t.eng.state.phase).toBe('short')
    t.eng.resume(); t.clock.advance(5 * MIN); expect(t.eng.state.phase).toBe('focus'); expect(t.eng.state.running).toBe(false)
  })
  it('sleep: the timer finishes on wake-up when resync runs (system sleep tolerated)', () => {
    const t = setup()
    t.eng.start(); t.clock.jump(40 * MIN) // laptop slept through the whole focus
    t.sched.resync()
    expect(t.eng.state.phase).toBe('short')
    expect(t.records.filter((r) => r.completed)).toHaveLength(1)
  })
  it('restart recovery: a running session resumes, an expired one completes, a paused one stays paused', () => {
    const a = setup(); a.eng.start(); a.clock.advance(10 * MIN)
    const snap = a.saved[a.saved.length - 1]
    const b = setup(); b.clock.t = a.clock.t; b.eng.restore(snap)
    expect(b.eng.remaining()).toBe(15 * MIN)
    b.clock.advance(15 * MIN); expect(b.eng.state.phase).toBe('short')

    const c = setup(); c.clock.t = a.clock.t + 30 * MIN; c.eng.restore(snap)
    expect(c.eng.state.phase).toBe('short'); expect(c.records).toHaveLength(1)

    const d = setup(); d.eng.start(); d.clock.advance(5 * MIN); d.eng.pause()
    const e = setup(); e.eng.restore(d.saved[d.saved.length - 1]); e.clock.advance(99 * MIN)
    expect(e.eng.remaining()).toBe(20 * MIN)
  })
  it('emits events in order', () => {
    const t = setup(); t.eng.start(); t.clock.advance(25 * MIN)
    expect(t.log.slice(0, 3)).toEqual(['focus:started:focus', 'focus:completed:focus', 'focus:break-started:short'])
  })
})
