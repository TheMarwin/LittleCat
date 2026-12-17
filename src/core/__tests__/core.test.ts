import { describe, expect, it, vi } from 'vitest'
import { EventBus } from '../eventBus'
import { Scheduler } from '../scheduler'
import { FakeClock } from './helpers'
import { migrateSettings, parseJsonObject, SCHEMA_VERSION } from '../migrate'
import { COOLDOWN, inQuietHours, shouldNotify, type NotifyPolicy } from '../notify'
import { summarize, type FocusRecord } from '../stats'
import { DEFAULT_SETTINGS } from '../../shared/types'
import type { AppEvents } from '../events'

describe('EventBus', () => {
  it('delivers payloads and unsubscribes', () => {
    const bus = new EventBus<AppEvents>()
    const fn = vi.fn()
    const off = bus.on('focus:paused', fn)
    bus.emit('focus:paused', { phase: 'focus' })
    off()
    bus.emit('focus:paused', { phase: 'focus' })
    expect(fn).toHaveBeenCalledTimes(1)
    expect(bus.listenerCount()).toBe(0)
  })
  it('once fires a single time, and a throwing listener does not break the others', () => {
    const errors: unknown[] = []
    const bus = new EventBus<AppEvents>((e) => errors.push(e))
    const ok = vi.fn(), once = vi.fn()
    bus.on('system:lock', () => { throw new Error('boom') })
    bus.on('system:lock', ok)
    bus.once('system:lock', once)
    bus.emit('system:lock', {}); bus.emit('system:lock', {})
    expect(ok).toHaveBeenCalledTimes(2)
    expect(once).toHaveBeenCalledTimes(1)
    expect(errors).toHaveLength(2)
  })
  it('allows unsubscribing while emitting', () => {
    const bus = new EventBus<AppEvents>()
    const calls: number[] = []
    const off = bus.on('system:lock', () => { calls.push(1); off() })
    bus.on('system:lock', () => calls.push(2))
    bus.emit('system:lock', {})
    expect(calls).toEqual([1, 2])
  })
})

describe('Scheduler', () => {
  it('runs a one-shot at its time and removes it', () => {
    const c = new FakeClock(); const s = new Scheduler(c); const fn = vi.fn()
    s.at('a', c.t + 5000, fn)
    c.advance(4999); expect(fn).not.toHaveBeenCalled()
    c.advance(2); expect(fn).toHaveBeenCalledTimes(1)
    expect(s.has('a')).toBe(false)
  })
  it('repeats and can be cancelled; no timer is left armed when empty', () => {
    const c = new FakeClock(); const s = new Scheduler(c); const fn = vi.fn()
    s.every('e', 1000, fn)
    c.advance(3500); expect(fn).toHaveBeenCalledTimes(3)
    s.cancel('e'); expect(c.pending).toBe(0)
  })
  it('after sleep, missed tasks run once on resync (no burst for repeating tasks)', () => {
    const c = new FakeClock(); const s = new Scheduler(c); const once = vi.fn(), rep = vi.fn()
    s.at('x', c.t + 60_000, once)
    s.every('r', 1000, rep)
    c.jump(3_600_000) // an hour of sleep
    s.resync()
    expect(once).toHaveBeenCalledTimes(1)
    expect(rep).toHaveBeenCalledTimes(1)
    c.advance(1000); expect(rep).toHaveBeenCalledTimes(2)
  })
  it('replaces tasks with the same id and survives a throwing callback', () => {
    const c = new FakeClock(); const errs: string[] = []; const s = new Scheduler(c, (_e, id) => errs.push(id)); const a = vi.fn(), b = vi.fn()
    s.at('t', c.t + 100, a); s.at('t', c.t + 200, b)
    s.at('bad', c.t + 50, () => { throw new Error('x') })
    c.advance(300)
    expect(a).not.toHaveBeenCalled(); expect(b).toHaveBeenCalledTimes(1); expect(errs).toEqual(['bad'])
  })
  it('long delays are hopped in ≤30 s steps', () => {
    const c = new FakeClock(); const s = new Scheduler(c); const fn = vi.fn()
    s.at('far', c.t + 10 * 60_000, fn)
    c.advance(10 * 60_000); expect(fn).toHaveBeenCalledTimes(1)
  })
})

describe('settings migration', () => {
  it('keeps valid user values and fills new keys with defaults', () => {
    const { settings, fromVersion } = migrateSettings({ scale: 1.4, coat: 'custom:x', lang: 'fa' }, DEFAULT_SETTINGS)
    expect(fromVersion).toBe(1)
    expect(settings.scale).toBe(1.4); expect(settings.coat).toBe('custom:x'); expect(settings.lang).toBe('fa')
    expect(settings.focusMin).toBe(DEFAULT_SETTINGS.focusMin)
    expect(settings.schemaVersion).toBe(SCHEMA_VERSION)
  })
  it('resets wrongly-typed values and drops unknown keys', () => {
    const { settings, repaired } = migrateSettings({ scale: 'huge', evil: 1, customCoats: 'nope' }, DEFAULT_SETTINGS)
    expect(settings.scale).toBe(DEFAULT_SETTINGS.scale)
    expect(Array.isArray(settings.customCoats)).toBe(true)
    expect(repaired).toEqual(expect.arrayContaining(['scale', 'customCoats']))
    expect('evil' in settings).toBe(false)
  })
  it('recovers from garbage input', () => {
    for (const bad of [null, undefined, 5, 'x', []]) expect(migrateSettings(bad, DEFAULT_SETTINGS).settings.scale).toBe(DEFAULT_SETTINGS.scale)
    expect(parseJsonObject('{broken')).toBeNull(); expect(parseJsonObject('[1]')).toBeNull(); expect(parseJsonObject('{"a":1}')).toEqual({ a: 1 })
  })
})

describe('notification policy', () => {
  const base: NotifyPolicy = { enabled: true, dnd: false, quietEnabled: false, quietStart: 22 * 60, quietEnd: 8 * 60, categories: {} }
  const at = (h: number, m = 0) => new Date(2026, 5, 10, h, m).getTime()
  it('quiet hours span midnight', () => {
    expect(inQuietHours(23 * 60, 22 * 60, 8 * 60)).toBe(true)
    expect(inQuietHours(7 * 60, 22 * 60, 8 * 60)).toBe(true)
    expect(inQuietHours(12 * 60, 22 * 60, 8 * 60)).toBe(false)
    expect(inQuietHours(600, 600, 600)).toBe(false)
  })
  it('blocks on disabled, category off, DND, quiet hours and cooldown', () => {
    expect(shouldNotify({ ...base, enabled: false }, 'focus', at(12), {}).reason).toBe('disabled')
    expect(shouldNotify({ ...base, categories: { focus: false } }, 'focus', at(12), {}).reason).toBe('category-off')
    expect(shouldNotify({ ...base, dnd: true }, 'focus', at(12), {}).reason).toBe('dnd')
    expect(shouldNotify({ ...base, quietEnabled: true }, 'focus', at(23), {}).reason).toBe('quiet-hours')
    expect(shouldNotify(base, 'companion', at(12), { companion: at(12) - 1000 }).reason).toBe('cooldown')
    expect(shouldNotify(base, 'companion', at(12), { companion: at(12) - COOLDOWN.companion - 1 }).ok).toBe(true)
  })
})

describe('statistics', () => {
  const day = (offset: number, h = 10) => new Date(2026, 5, 10 + offset, h).getTime()
  const rec = (start: number, min: number, completed = true): FocusRecord => ({ start, durationMs: min * 60000, completed, kind: 'pomodoro' })
  it('sums today/week, counts, average and streak', () => {
    const now = day(0, 18)
    const s = summarize([rec(day(0), 25), rec(day(0, 12), 25), rec(day(-1), 25), rec(day(-2), 25), rec(day(-4), 25), rec(day(0, 14), 10, false)], now)
    expect(s.todayMs).toBe(60 * 60000)
    expect(s.completed).toBe(5); expect(s.interrupted).toBe(1)
    expect(s.avgMs).toBe(25 * 60000)
    expect(s.streakDays).toBe(3)
    expect(s.perDay).toHaveLength(7)
    expect(s.weekMs).toBe(135 * 60000)
  })
  it('a day without sessions yet does not break yesterday’s streak', () => {
    expect(summarize([rec(day(-1), 25), rec(day(-2), 25)], day(0, 8)).streakDays).toBe(2)
    expect(summarize([], day(0)).streakDays).toBe(0)
  })
})

import { clampFocusSettings, parseFocusCmd } from '../ipc'
describe('IPC validation', () => {
  it('accepts only known focus commands', () => {
    expect(parseFocusCmd({ t: 'start' })).toEqual({ t: 'start' })
    expect(parseFocusCmd({ t: 'quick', minutes: 25.4 })).toEqual({ t: 'quick', minutes: 25 })
    expect(parseFocusCmd({ t: 'quick', minutes: 99999 })).toEqual({ t: 'quick', minutes: 600 })
    for (const bad of [null, 5, 'start', [], {}, { t: 'rm -rf' }, { t: 'quick' }, { t: 'quick', minutes: NaN }, { t: 'quick', minutes: '5' }]) expect(parseFocusCmd(bad)).toBeNull()
  })
  it('clamps settings ranges and drops bad personality', () => {
    const p: Record<string, unknown> = { focusMin: 99999, shortMin: -4, quietStart: 5000, dnd: 1, personality: 'evil', focusRounds: 'x' }
    clampFocusSettings(p)
    expect(p).toEqual({ focusMin: 180, shortMin: 1, quietStart: 1439, dnd: true, focusRounds: 1 })
  })
})

import { ReminderEngine, nextOccurrence, type Reminder } from '../reminders'
import { BreakTracker } from '../breaks'
import { parseRemindCmd } from '../ipc'

describe('ReminderEngine', () => {
  function setup(initial: Reminder[] = []) {
    const clock = new FakeClock(); const bus = new EventBus<AppEvents>(); const sched = new Scheduler(clock)
    const fired: Array<{ title: string; missed: boolean }> = []; const saved: Reminder[][] = []
    bus.on('reminder:triggered', (e) => fired.push({ title: e.title, missed: e.missed }))
    const eng = new ReminderEngine(bus, sched, () => clock.now(), initial, (l) => saved.push(l))
    return { clock, bus, sched, eng, fired, saved }
  }
  it('fires a one-off reminder at its time and removes it', () => {
    const t = setup(); t.eng.add('Tea', t.clock.t + 5 * 60000)
    t.clock.advance(5 * 60000 + 1)
    expect(t.fired).toEqual([{ title: 'Tea', missed: false }]); expect(t.eng.all()).toHaveLength(0)
  })
  it('daily reminders continue with the next day; sleep never causes a burst', () => {
    const t = setup(); t.eng.add('Stretch', t.clock.t + 60000, 'daily')
    t.clock.jump(3 * 86400000); t.sched.resync()
    expect(t.fired).toHaveLength(1)
    const next = t.eng.all()[0].at
    expect(next).toBeGreaterThan(t.clock.t); expect(next - t.clock.t).toBeLessThanOrEqual(86400000 + 3600000)
  })
  it('reminders missed while the app was closed fire once, flagged as missed', () => {
    const clock = new FakeClock(); const bus = new EventBus<AppEvents>(); const sched = new Scheduler(clock); const fired: boolean[] = []
    bus.on('reminder:triggered', (e) => fired.push(e.missed))
    new ReminderEngine(bus, sched, () => clock.now(), [{ id: 'a', title: 'Old', at: clock.t - 3600000, repeat: 'none' }, { id: 'b', title: 'Daily', at: clock.t - 5 * 86400000, repeat: 'daily' }])
    clock.advance(2000)
    expect(fired).toEqual([true, true])
  })
  it('remove cancels; limits and cleaning are enforced', () => {
    const t = setup(); const r = t.eng.add('  Call   mom  ', t.clock.t + 1000)!
    expect(r.title).toBe('Call mom')
    t.clock.advance(1500); expect(t.fired).toHaveLength(1)
    t.eng.add('Water', t.clock.t + 1000); t.clock.advance(1500)
    const r3 = t.eng.add('X', t.clock.t + 60000)!; expect(t.eng.remove(r3.id)).toBe(true); t.clock.advance(120000); expect(t.fired).toHaveLength(2)
    expect(t.eng.add('   ', t.clock.t + 1)).toBeNull()
    for (let i = 0; i < 60; i++) t.eng.add('n' + i, t.clock.t + 1e6)
    expect(t.eng.all().length).toBeLessThanOrEqual(50)
  })
  it('weekly next occurrence keeps the wall-clock time', () => {
    const r: Reminder = { id: 'w', title: 'W', at: new Date(2026, 0, 5, 9, 30).getTime(), repeat: 'weekly' }
    const n = new Date(nextOccurrence(r, new Date(2026, 0, 6).getTime()))
    expect([n.getDate(), n.getHours(), n.getMinutes()]).toEqual([12, 9, 30])
  })
  it('drops corrupt stored entries', () => {
    const t = setup([{ id: 'ok', title: 'ok', at: Date.now() + 1e6, repeat: 'none' }, { id: 5, title: 1 } as unknown as Reminder])
    expect(t.eng.all()).toHaveLength(1)
  })
})

describe('BreakTracker', () => {
  const cfg = { intervalMs: 50 * 60000, idleResetMs: 5 * 60000, cooldownMs: 10 * 60000 }
  const run = (b: BreakTracker, start: number, minutes: number, idleMs = 0) => { let due = 0; for (let m = 1; m <= minutes; m++) if (b.sample(start + m * 60000, idleMs)) due++; return due }
  it('is due after the interval of activity, then cools down', () => {
    const b = new BreakTracker(() => cfg); b.sample(0, 0)
    expect(run(b, 0, 49)).toBe(0); expect(run(b, 0, 51)).toBe(1)
  })
  it('a real break (long idle) or a sleep resets the counter', () => {
    const b = new BreakTracker(() => cfg); b.sample(0, 0); run(b, 0, 40)
    b.sample(41 * 60000, 6 * 60000); expect(b.active).toBe(0)
    b.sample(42 * 60000, 0); b.sample(42 * 60000 + 10 * 60000 * 3, 0) // gap > 5 min = sleep
    expect(b.active).toBe(0)
  })
  it('idle shorter than the reset does not count as activity; snooze and pause are respected', () => {
    const b = new BreakTracker(() => cfg); b.sample(0, 0)
    for (let m = 1; m <= 60; m++) b.sample(m * 60000, 120000) // 2 min idle samples: neither active nor reset
    expect(b.active).toBe(0)
    const c = new BreakTracker(() => cfg); c.sample(0, 0); run(c, 0, 49); c.snooze(49 * 60000, 20 * 60000)
    expect(run(c, 49 * 60000, 15)).toBe(0)
    const d = new BreakTracker(() => cfg); d.sample(0, 0)
    for (let m = 1; m <= 80; m++) expect(d.sample(m * 60000, 0, true)).toBe(false) // focus session running
  })
})

describe('reminder IPC validation', () => {
  const now = 1_800_000_000_000
  it('accepts valid commands and cleans them', () => {
    expect(parseRemindCmd({ t: 'add', title: '  hi  there ', at: now + 1000, repeat: 'daily' }, now)).toEqual({ t: 'add', title: 'hi there', at: now + 1000, repeat: 'daily' })
    expect(parseRemindCmd({ t: 'add', title: 'x', at: now + 1000, repeat: 'hourly' }, now)).toEqual(expect.objectContaining({ repeat: 'none' }))
    expect(parseRemindCmd({ t: 'snooze', minutes: 9999 }, now)).toEqual({ t: 'snooze', minutes: 240 })
  })
  it('rejects garbage', () => {
    for (const bad of [null, {}, { t: 'add' }, { t: 'add', title: '', at: now }, { t: 'add', title: 'x', at: 1 }, { t: 'add', title: 'x', at: now * 10 }, { t: 'remove', id: 5 }, { t: 'snooze' }, { t: 'x' }])
      expect(parseRemindCmd(bad, now)).toBeNull()
  })
})
