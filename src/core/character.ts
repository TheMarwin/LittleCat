// Character Studio logic (pure, unit-tested): validation of colours/looks, the share-file format and
// seasonal accessories. Everything that comes from a file or from the renderer goes through here.
import { CLOTHES, GLASSES, HATS, NECKS, type Character, type Coat, type KbStyle, type MouseStyle, type Outfit } from '../shared/types'

export const CHARACTER_FORMAT = 'littlecat-character'
export const MAX_FILE_BYTES = 20_000
const KB: readonly KbStyle[] = ['compact', 'gaming', 'retro', 'round']
const MOUSE: readonly MouseStyle[] = ['modern', 'gaming', 'retro']
const COLOR_KEYS = ['fur', 'belly', 'earInner', 'tailTip', 'points', 'eye', 'keyboard', 'keyAccent', 'mouse', 'nose'] as const

export const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)
const oneOf = <T extends string>(list: readonly T[], v: unknown, fallback: T): T => (typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : fallback)
const cleanName = (v: unknown, fallback: string) => {
  const n = typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24) : ''
  return n || fallback
}

/** A coat from untrusted data, or null when any colour is not #rrggbb. Unknown keys are dropped. */
export function parseCoat(raw: unknown): Coat | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const out: Record<string, unknown> = { name: cleanName(r.name, 'Custom') }
  for (const k of COLOR_KEYS) { if (!isHex(r[k])) return null; out[k] = (r[k] as string).toLowerCase() }
  const p = r.patches
  out.patches = Array.isArray(p) && p.length === 2 && isHex(p[0]) && isHex(p[1]) ? [p[0].toLowerCase(), p[1].toLowerCase()] : null
  return out as unknown as Coat
}

export function parseOutfit(raw: unknown): Outfit {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return {
    hat: oneOf(HATS, r.hat, 'none'), glasses: oneOf(GLASSES, r.glasses, 'none'),
    neck: oneOf(NECKS, r.neck, 'none'), cloth: oneOf(CLOTHES, r.cloth, 'none'),
    accColor: isHex(r.accColor) ? r.accColor.toLowerCase() : '#e5546e'
  }
}

export function parseCharacter(raw: unknown): Character | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const coat = parseCoat(r.coat)
  if (!coat) return null
  return {
    name: cleanName(r.name, coat.name), coat, ...parseOutfit(r),
    kbStyle: oneOf(KB, r.kbStyle, 'compact'), mouseStyle: oneOf(MOUSE, r.mouseStyle, 'modern')
  }
}

export function parseCharacterList(raw: unknown, max: number): Character[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: Character[] = []
  for (const x of raw) {
    const c = parseCharacter(x)
    if (!c || seen.has(c.name)) continue
    seen.add(c.name); out.push(c)
    if (out.length >= max) break
  }
  return out
}

export function serializeCharacter(c: Character): string {
  return JSON.stringify({ format: CHARACTER_FORMAT, version: 1, character: c }, null, 2)
}

export type ParseFile = { ok: true; character: Character } | { ok: false; error: string }
export function parseCharacterFile(text: string): ParseFile {
  if (text.length > MAX_FILE_BYTES) return { ok: false, error: 'File too large' }
  let j: unknown
  try { j = JSON.parse(text) } catch { return { ok: false, error: 'Not a valid JSON file' } }
  if (!j || typeof j !== 'object' || (j as Record<string, unknown>).format !== CHARACTER_FORMAT) return { ok: false, error: 'Not a LittleCat character file' }
  const c = parseCharacter((j as Record<string, unknown>).character)
  return c ? { ok: true, character: c } : { ok: false, error: 'The file has invalid colours' }
}

/** Festive accessories, used only for slots the user left empty. Dates are local. */
export function seasonalOutfit(d: Date): Partial<Pick<Outfit, 'hat' | 'neck'>> & { accColor?: string } {
  const m = d.getMonth() + 1, day = d.getDate()
  const out: Partial<Pick<Outfit, 'hat' | 'neck'>> & { accColor?: string } = {}
  if ((m === 12 && day >= 20) || (m === 1 && day <= 3)) out.hat = 'santa'
  if (m === 12 || m === 1 || m === 2) { out.neck = 'scarf'; out.accColor = '#4f8fd6' }
  return out
}

/** What is actually drawn: the saved outfit plus, when enabled, the seasonal extras in empty slots. */
export function effectiveOutfit(o: Outfit, seasonal: boolean, d: Date): Outfit {
  if (!seasonal) return o
  const s = seasonalOutfit(d)
  return {
    ...o,
    hat: o.hat === 'none' && s.hat ? s.hat : o.hat,
    neck: o.neck === 'none' && s.neck ? s.neck : o.neck,
    accColor: o.neck === 'none' && s.neck && s.accColor ? s.accColor : o.accColor
  }
}
