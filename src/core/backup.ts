// Backup / restore file format (pure, unit-tested). Settings and reminders only: imported sound files and
// window positions belong to one computer and are left out.
export const BACKUP_FORMAT = 'littlecat-backup'
export const BACKUP_VERSION = 1
const LOCAL_ONLY = ['position', 'home', 'soundPacks', 'customMeows', 'schemaVersion', 'draftCoat']

export interface BackupReminder { title: string; at: number; repeat: 'none' | 'daily' | 'weekly' }
export interface Backup { settings: Record<string, unknown>; reminders: BackupReminder[] }

export function serializeBackup(settings: object, reminders: readonly BackupReminder[], appVersion: string): string {
  const s: Record<string, unknown> = { ...(settings as Record<string, unknown>) }
  for (const k of LOCAL_ONLY) delete s[k]
  if (typeof s.soundProfile === 'string' && s.soundProfile.startsWith('pack:')) delete s.soundProfile
  if (s.meowStyle === 'custom') delete s.meowStyle
  return JSON.stringify({ format: BACKUP_FORMAT, version: BACKUP_VERSION, app: appVersion, settings: s, reminders: reminders.map(({ title, at, repeat }) => ({ title, at, repeat })) }, null, 2)
}

/** Unknown keys and values of the wrong type are dropped; the caller validates ranges as for any change. */
export function parseBackup(text: string, defaults: object): { ok: true; backup: Backup } | { ok: false; error: string } {
  if (text.length > 500000) return { ok: false, error: 'File too large' }
  let raw: unknown
  try { raw = JSON.parse(text) } catch { return { ok: false, error: 'Not a JSON file' } }
  const o = raw as { format?: unknown; version?: unknown; settings?: unknown; reminders?: unknown } | null
  if (!o || o.format !== BACKUP_FORMAT || typeof o.settings !== 'object' || !o.settings) return { ok: false, error: 'Not a LittleCat backup' }
  if (typeof o.version !== 'number' || o.version > BACKUP_VERSION) return { ok: false, error: 'This backup was made by a newer LittleCat' }
  const d = defaults as Record<string, unknown>
  const settings: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(o.settings as Record<string, unknown>)) {
    if (LOCAL_ONLY.includes(k) || !Object.prototype.hasOwnProperty.call(d, k)) continue
    const dv = d[k]
    if (Array.isArray(dv) ? Array.isArray(v) : dv === null ? typeof v === 'object' : typeof dv === typeof v) settings[k] = v
  }
  const reminders = (Array.isArray(o.reminders) ? o.reminders : []).slice(0, 100).filter((r): r is BackupReminder =>
    !!r && typeof r.title === 'string' && Number.isFinite(r.at) && ['none', 'daily', 'weekly'].includes(r.repeat))
  return { ok: true, backup: { settings, reminders } }
}
