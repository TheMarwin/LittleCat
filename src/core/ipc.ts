// Validation of everything the renderer may send to the main process. Anything unexpected → null.
import type { FocusCmd } from '../shared/types'

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

export function parseFocusCmd(raw: unknown): FocusCmd | null {
  if (!isObj(raw) || typeof raw.t !== 'string') return null
  switch (raw.t) {
    case 'start': case 'pause': case 'resume': case 'stop': case 'skip': case 'reset':
      return { t: raw.t }
    case 'quick': {
      const m = raw.minutes
      if (typeof m !== 'number' || !Number.isFinite(m)) return null
      return { t: 'quick', minutes: Math.min(600, Math.max(1, Math.round(m))) }
    }
    default: return null
  }
}

/** Clamps all focus/notification related settings to sane ranges. */
export function clampFocusSettings(p: Record<string, unknown>) {
  const num = (k: string, lo: number, hi: number) => { if (p[k] !== undefined) p[k] = Math.min(hi, Math.max(lo, Math.round(Number(p[k]) || lo))) }
  num('focusMin', 1, 180); num('shortMin', 1, 60); num('longMin', 1, 120); num('focusRounds', 1, 12)
  num('quietStart', 0, 1439); num('quietEnd', 0, 1439)
  for (const k of ['focusAutoNext', 'focusSound', 'focusBadge', 'notifOn', 'notifFocus', 'notifCompanion', 'quietOn', 'dnd', 'dialogue', 'timeBased', 'globalInput'])
    if (p[k] !== undefined) p[k] = !!p[k]
  if (p.personality !== undefined && !['lazy', 'playful', 'curious', 'professional', 'chaotic'].includes(String(p.personality))) delete p.personality
}
