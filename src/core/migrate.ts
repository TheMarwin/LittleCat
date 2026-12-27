// Versioned settings + safe recovery. Pure functions (no Electron) so they can be unit-tested.
//  • `schemaVersion` is stored in the settings; migrations run in order and never drop user data
//  • unknown keys are kept out, missing keys are filled from the defaults
//  • values of the wrong type fall back to the default instead of breaking the app
export const SCHEMA_VERSION = 5

export interface Migration { to: number; up(s: Record<string, unknown>): Record<string, unknown> }

/** v1 → v2: introduced the focus / companion settings (all new keys come from the defaults). */
export const MIGRATIONS: Migration[] = [
  { to: 2, up: (s) => s },
  /** v2 → v3: system integration settings (fsMode, batterySaver, welcomeBack, home) come from the defaults. */
  { to: 3, up: (s) => s },
  /** v3 → v4: Season settings come from the defaults. */
  { to: 4, up: (s) => s },
  /** v4 → v5: walking, companion name, milestones and onboarding; the removed room keys are dropped. */
  { to: 5, up: (s) => s }
]

function sameType(a: unknown, b: unknown): boolean {
  if (Array.isArray(b)) return Array.isArray(a)
  if (b === null) return a === null || typeof a === 'object'
  return typeof a === typeof b
}

/**
 * Takes whatever was read from disk and returns a complete, valid settings object.
 * `repaired` lists keys that had a wrong type and were reset.
 */
export function migrateSettings<T extends object>(raw: unknown, defaults: T): { settings: T; fromVersion: number; repaired: string[] } {
  const repaired: string[] = []
  const src: Record<string, unknown> = raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...(raw as Record<string, unknown>) } : {}
  const fromVersion = typeof src.schemaVersion === 'number' ? src.schemaVersion : 1
  let cur = src
  for (const m of MIGRATIONS) if (fromVersion < m.to) cur = m.up(cur)
  const out: Record<string, unknown> = { ...(defaults as Record<string, unknown>) }
  for (const key of Object.keys(defaults as Record<string, unknown>)) {
    if (!(key in cur)) continue
    const dv = (defaults as Record<string, unknown>)[key]
    if (sameType(cur[key], dv)) out[key] = cur[key]
    else if (key !== 'schemaVersion') repaired.push(key)
  }
  out.schemaVersion = SCHEMA_VERSION
  return { settings: out as T, fromVersion, repaired }
}

/** Parses a JSON string from disk; returns null when it is not a JSON object (corrupted file). */
export function parseJsonObject(text: string): Record<string, unknown> | null {
  try {
    const v: unknown = JSON.parse(text)
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null
  } catch { return null }
}
