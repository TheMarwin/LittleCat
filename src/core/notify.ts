// Notification policy (pure): decides whether a notification may be shown right now.
export type NotifyCategory = 'focus' | 'reminder' | 'system' | 'companion' | 'achievement'

export interface NotifyPolicy {
  enabled: boolean
  dnd: boolean                 // Do Not Disturb: nothing is shown
  quietEnabled: boolean
  quietStart: number           // minutes after midnight
  quietEnd: number
  categories: Partial<Record<NotifyCategory, boolean>>
}

/** Minimum gap between two notifications of the same category (ms). */
export const COOLDOWN: Record<NotifyCategory, number> = {
  focus: 5000, reminder: 5000, system: 60000, companion: 600000, achievement: 5000
}

export function inQuietHours(minuteOfDay: number, start: number, end: number): boolean {
  if (start === end) return false
  return start < end ? minuteOfDay >= start && minuteOfDay < end : minuteOfDay >= start || minuteOfDay < end // spans midnight
}

export function shouldNotify(p: NotifyPolicy, cat: NotifyCategory, now: number, last: Partial<Record<NotifyCategory, number>>): { ok: boolean; reason?: string } {
  if (!p.enabled) return { ok: false, reason: 'disabled' }
  if (p.categories[cat] === false) return { ok: false, reason: 'category-off' }
  if (p.dnd) return { ok: false, reason: 'dnd' }
  const d = new Date(now)
  if (p.quietEnabled && inQuietHours(d.getHours() * 60 + d.getMinutes(), p.quietStart, p.quietEnd)) return { ok: false, reason: 'quiet-hours' }
  const l = last[cat]
  if (l !== undefined && now - l < COOLDOWN[cat]) return { ok: false, reason: 'cooldown' }
  return { ok: true }
}
