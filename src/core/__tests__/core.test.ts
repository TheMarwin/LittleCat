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
