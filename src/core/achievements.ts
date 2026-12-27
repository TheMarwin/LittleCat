// Small, optional milestones (pure, unit-tested). Only counts of what you do *with the cat*:
// nothing about your typing, apps or files is ever counted.
export interface Progress { pets: number; walks: number; carries: number; focus: number; days: number; lastDay: string }
export type Counter = 'pets' | 'walks' | 'carries' | 'focus' | 'days'
export const COUNTERS: readonly Counter[] = ['pets', 'walks', 'carries', 'focus', 'days']
export const emptyProgress = (): Progress => ({ pets: 0, walks: 0, carries: 0, focus: 0, days: 0, lastDay: '' })

export const ACHIEVEMENTS = [
  { id: 'first_pet', counter: 'pets', goal: 1 },
  { id: 'pet_friend', counter: 'pets', goal: 100 },
  { id: 'pet_master', counter: 'pets', goal: 1000 },
  { id: 'first_walk', counter: 'walks', goal: 1 },
  { id: 'explorer', counter: 'walks', goal: 50 },
  { id: 'first_carry', counter: 'carries', goal: 1 },
  { id: 'traveller', counter: 'carries', goal: 50 },
  { id: 'first_focus', counter: 'focus', goal: 1 },
  { id: 'deep_focus', counter: 'focus', goal: 25 },
  { id: 'week', counter: 'days', goal: 7 },
  { id: 'month', counter: 'days', goal: 30 }
] as const satisfies ReadonlyArray<{ id: string; counter: Counter; goal: number }>
export type AchievementId = (typeof ACHIEVEMENTS)[number]['id']

export const unlocked = (p: Progress): AchievementId[] => ACHIEVEMENTS.filter((a) => p[a.counter] >= a.goal).map((a) => a.id)

/** Add one to a counter. `fresh` lists milestones reached by exactly this step. */
export function bump(p: Progress, c: Counter): { progress: Progress; fresh: AchievementId[] } {
  const progress = { ...p, [c]: Math.min(1e9, p[c] + 1) }
  const before = new Set(unlocked(p))
  return { progress, fresh: unlocked(progress).filter((id) => !before.has(id)) }
}

/** Counts a day together once per calendar day. */
export function visit(p: Progress, now: Date): { progress: Progress; fresh: AchievementId[] } {
  const today = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`
  return p.lastDay === today ? { progress: p, fresh: [] } : bump({ ...p, lastDay: today }, 'days')
}

export function parseProgress(v: unknown): Progress {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const p = emptyProgress()
  for (const c of COUNTERS) { const n = o[c]; if (typeof n === 'number' && Number.isFinite(n) && n > 0) p[c] = Math.min(1e9, Math.floor(n)) }
  if (typeof o.lastDay === 'string' && /^\d{4}-\d{1,2}-\d{1,2}$/.test(o.lastDay)) p.lastDay = o.lastDay
  return p
}
