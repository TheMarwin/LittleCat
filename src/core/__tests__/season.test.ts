import { describe, expect, it } from 'vitest'
import { effectiveSeason, parseSeason, seasonOf } from '../season'

describe('season', () => {
  it('maps months to seasons', () => {
    expect(seasonOf(new Date(2026, 0, 5))).toBe('winter')
    expect(seasonOf(new Date(2026, 3, 5))).toBe('spring')
    expect(seasonOf(new Date(2026, 6, 5))).toBe('summer')
    expect(seasonOf(new Date(2026, 9, 5))).toBe('autumn')
  })
  it('honours the setting and rejects junk', () => {
    expect(effectiveSeason('off', new Date())).toBeNull()
    expect(effectiveSeason('spring', new Date(2026, 9, 1))).toBe('spring')
    expect(parseSeason('monsoon')).toBeNull()
    expect(parseSeason('auto')).toBe('auto')
  })
})
