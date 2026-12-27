import { describe, expect, it } from 'vitest'
import { bump, emptyProgress, parseProgress, unlocked, visit } from '../achievements'
import { parseBackup, serializeBackup } from '../backup'
import { MODULES } from '../modules'
import { expectedHash, sha256 } from '../verify'
import { migrateSettings, SCHEMA_VERSION } from '../migrate'
import { DEFAULT_SETTINGS } from '../../shared/types'

describe('achievements', () => {
  it('unlocks once, counts a day once and ignores junk', () => {
    const a = bump(emptyProgress(), 'pets')
    expect(a.fresh).toEqual(['first_pet'])
    expect(bump(a.progress, 'pets').fresh).toEqual([])
    const d = visit(emptyProgress(), new Date(2026, 11, 27))
    expect(visit(d.progress, new Date(2026, 11, 27)).progress.days).toBe(1)
    expect(unlocked(parseProgress({ pets: 'x', walks: -3, days: 8 }))).toEqual(['week'])
  })
})

describe('backup', () => {
  it('round-trips settings and reminders without machine-specific data', () => {
    const text = serializeBackup({ ...DEFAULT_SETTINGS, userName: 'Sam', position: { x: 1, y: 2 } }, [{ title: 'tea', at: 5, repeat: 'daily' }], '1.7.0')
    const r = parseBackup(text, DEFAULT_SETTINGS)
    expect(r.ok && r.backup.settings.userName).toBe('Sam')
    expect(r.ok && r.backup.settings.position).toBeUndefined()
    expect(r.ok && r.backup.reminders.length).toBe(1)
  })
  it('rejects other files and drops wrong types', () => {
    expect(parseBackup('{}', DEFAULT_SETTINGS).ok).toBe(false)
    expect(parseBackup('nope', DEFAULT_SETTINGS).ok).toBe(false)
    const r = parseBackup(JSON.stringify({ format: 'littlecat-backup', version: 1, settings: { volume: 'loud', evil: 1, constructor: 2 } }), DEFAULT_SETTINGS)
    expect(r.ok && r.backup.settings).toEqual({})
  })
})

describe('installer check', () => {
  const h = sha256(new TextEncoder().encode('abc'))
  it('reads a bare hash or the right line of SHA256SUMS', () => {
    expect(h).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    expect(expectedHash(h.toUpperCase(), 'a.exe')).toBe(h)
    expect(expectedHash(`${'0'.repeat(64)}  b.exe\n${h}  a.exe`, 'a.exe')).toBe(h)
    expect(expectedHash(`${h}  b.exe\n${h}  c.exe`, 'a.exe')).toBeNull()
    expect(expectedHash('hello', 'a.exe')).toBeNull()
  })
})

describe('modules and upgrade', () => {
  it('every module can be switched off and on', () => {
    for (const m of MODULES) for (const on of [true, false]) expect(m.enabled({ ...DEFAULT_SETTINGS, ...m.patch(on) })).toBe(on)
  })
  it('keeps old settings when upgrading', () => {
    const m = migrateSettings({ schemaVersion: 4, coat: 'white', volume: 0.2, roomTheme: 'cozy' }, DEFAULT_SETTINGS)
    expect(m.settings.coat).toBe('white')
    expect(m.settings.roam).toBe('normal')
    expect('roomTheme' in m.settings).toBe(false)
    expect(m.settings.schemaVersion).toBe(SCHEMA_VERSION)
  })
})
