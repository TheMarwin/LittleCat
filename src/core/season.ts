// Seasons (pure, unit-tested): used for the optional particles drifting around the desktop cat.
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const
export type Season = (typeof SEASONS)[number]
export type SeasonSetting = 'auto' | 'off' | Season

export function seasonOf(d: Date): Season {
  const m = d.getMonth() // 0 = January, northern hemisphere
  return m === 11 || m < 2 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn'
}
export const effectiveSeason = (s: SeasonSetting, d: Date): Season | null => (s === 'off' ? null : s === 'auto' ? seasonOf(d) : s)
export const parseSeason = (v: unknown): SeasonSetting | null => (v === 'auto' || v === 'off' || (SEASONS as readonly unknown[]).includes(v) ? (v as SeasonSetting) : null)
