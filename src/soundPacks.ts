// Mechvibes-compatible sound-pack import (main process).
// Supports BOTH Mechvibes config formats and converts them to one internal format:
//   v1: { key_define_type: "single"|"multi", sound: "x.ogg", defines: { "30": [startMs, durMs] | "a.ogg" } }
//   v2: { config_version: "2", definition_method: "single"|"multi", audio_file: "x.ogg",
//         definitions: { "KeyA": { audio_file: "a.ogg", timing: [[startMs, durMs]] } } }
// Internal (stored as config.json in userData/soundpacks/<id>/):
//   { norm: 1, name, keys: { "<uiohook code>": { f: file, s: startMs, d: durMs (0 = whole file) } }, fallback }
// Nothing here touches the network.
import { app } from 'electron'
import { join, posix, extname, basename, resolve, sep } from 'node:path'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import AdmZip from 'adm-zip'
import type { SoundPackData, SoundPackInfo } from './shared/types'

const AUDIO = new Set(['.ogg', '.wav', '.mp3', '.m4a', '.flac', '.webm', '.opus'])
const MAX_FILE = 25 * 1024 * 1024
const MAX_TOTAL = 90 * 1024 * 1024

interface NormKey { f: string; s: number; d: number }
interface NormPack { norm: 1; name: string; keys: Record<string, NormKey>; fallback: NormKey | null }

// DOM KeyboardEvent.code -> libuiohook scancode (what uiohook-napi reports)
const DOM: Record<string, number> = {
  Escape: 1, Digit1: 2, Digit2: 3, Digit3: 4, Digit4: 5, Digit5: 6, Digit6: 7, Digit7: 8, Digit8: 9, Digit9: 10, Digit0: 11,
  Minus: 12, Equal: 13, Backspace: 14, Tab: 15, KeyQ: 16, KeyW: 17, KeyE: 18, KeyR: 19, KeyT: 20, KeyY: 21, KeyU: 22,
  KeyI: 23, KeyO: 24, KeyP: 25, BracketLeft: 26, BracketRight: 27, Enter: 28, ControlLeft: 29, KeyA: 30, KeyS: 31, KeyD: 32,
  KeyF: 33, KeyG: 34, KeyH: 35, KeyJ: 36, KeyK: 37, KeyL: 38, Semicolon: 39, Quote: 40, Backquote: 41, ShiftLeft: 42,
  Backslash: 43, KeyZ: 44, KeyX: 45, KeyC: 46, KeyV: 47, KeyB: 48, KeyN: 49, KeyM: 50, Comma: 51, Period: 52, Slash: 53,
  ShiftRight: 54, NumpadMultiply: 55, AltLeft: 56, Space: 57, CapsLock: 58,
  F1: 59, F2: 60, F3: 61, F4: 62, F5: 63, F6: 64, F7: 65, F8: 66, F9: 67, F10: 68, NumLock: 69, ScrollLock: 70,
  Numpad7: 71, Numpad8: 72, Numpad9: 73, NumpadSubtract: 74, Numpad4: 75, Numpad5: 76, Numpad6: 77, NumpadAdd: 78,
  Numpad1: 79, Numpad2: 80, Numpad3: 81, Numpad0: 82, NumpadDecimal: 83, F11: 87, F12: 88,
  NumpadEnter: 3612, ControlRight: 3613, NumpadDivide: 3637, PrintScreen: 3639, AltRight: 3640, Home: 3655, ArrowUp: 57416,
  PageUp: 3657, ArrowLeft: 57419, ArrowRight: 57421, End: 3663, ArrowDown: 57424, PageDown: 3665, Insert: 3666, Delete: 3667,
  MetaLeft: 3675, MetaRight: 3676, ContextMenu: 3677
}

const root = () => join(app.getPath('userData'), 'soundpacks')

function slug(name: string) {
  const s = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32)
  return `${s || 'pack'}-${Date.now().toString(36)}`
}

/** Relative audio path check: no absolute paths, no "..", known audio extension. Returns normalised path or null. */
function safeRel(v: unknown): string | null {
  if (typeof v !== 'string' || !v) return null
  const n = posix.normalize(v.replace(/\\/g, '/'))
  if (n.startsWith('..') || n.startsWith('/') || /^[a-zA-Z]:/.test(n)) throw new Error('مسیر نامعتبر در config.json')
  if (!AUDIO.has(extname(n).toLowerCase())) throw new Error('فرمت فایل صوتی پشتیبانی نمی‌شود: ' + basename(n))
  return n
}

function codeOf(k: string): number | undefined {
  if (k in DOM) return DOM[k]
  return /^\d+$/.test(k) ? Number(k) : undefined
}

function normalize(cfg: Record<string, unknown>): NormPack {
  const name = String(cfg.name ?? 'Sound pack').slice(0, 60)
  const keys: Record<string, NormKey> = {}
  const defs = (cfg.definitions ?? cfg.defines) as Record<string, unknown> | undefined
  if (!defs || typeof defs !== 'object') throw new Error('فرمت config.json شناخته نشد (نه definitions دارد نه defines)')
  const method = String(cfg.definition_method ?? cfg.key_define_type ?? 'single')
  const topFile = safeRel(cfg.audio_file ?? cfg.sound)

  for (const [k, v] of Object.entries(defs)) {
    const code = codeOf(k)
    if (code === undefined || v == null) continue
    let f: string | null = null, s = 0, d = 0
    if (typeof v === 'string') f = safeRel(v)                                  // v1 multi
    else if (Array.isArray(v)) {                                               // v1 single: [start, dur]
      f = method === 'multi' && typeof v[0] === 'string' ? safeRel(v[0]) : topFile
      if (method !== 'multi') { s = Number(v[0]) || 0; d = Number(v[1]) || 0 }
    } else if (typeof v === 'object') {                                        // v2
      const o = v as { audio_file?: unknown; timing?: unknown }
      f = safeRel(o.audio_file) ?? topFile
      const t = Array.isArray(o.timing) ? o.timing[0] : null                   // first entry = key-down sound
      if (Array.isArray(t)) { s = Number(t[0]) || 0; d = Number(t[1]) || 0 }
    }
    if (f) keys[String(code)] = { f, s: Math.max(0, s), d: Math.max(0, d) }
  }
  if (!Object.keys(keys).length) throw new Error('هیچ کلید صوتی در این پک پیدا نشد')
  return { norm: 1, name, keys, fallback: method === 'multi' && topFile ? { f: topFile, s: 0, d: 0 } : null }
}

function filesOf(p: NormPack): string[] {
  const out = new Set<string>(Object.values(p.keys).map((k) => k.f))
  if (p.fallback) out.add(p.fallback.f)
  return [...out]
}

/** Keep only keys whose audio file really exists, store everything. */
function finish(p: NormPack, load: (rel: string) => Buffer | null): SoundPackInfo {
  const files = new Map<string, Buffer>()
  let total = 0
  for (const rel of filesOf(p)) {
    const b = load(rel)
    if (!b) continue
    if (b.length > MAX_FILE) throw new Error('فایل صوتی خیلی بزرگ است: ' + basename(rel))
    total += b.length
    files.set(rel, b)
  }
  if (total > MAX_TOTAL) throw new Error('حجم پک بیشتر از حد مجاز است')
  for (const [k, v] of Object.entries(p.keys)) if (!files.has(v.f)) delete p.keys[k]
  if (p.fallback && !files.has(p.fallback.f)) p.fallback = null
  if (!Object.keys(p.keys).length) throw new Error('فایل‌های صوتی پک پیدا نشدند (کنار config.json باشند)')
  const id = slug(p.name)
  const dir = join(root(), id)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'config.json'), JSON.stringify(p))
  for (const [rel, buf] of files) {
    const dest = resolve(dir, rel)
    if (!dest.startsWith(resolve(dir) + sep)) throw new Error('مسیر نامعتبر')
    mkdirSync(join(dest, '..'), { recursive: true })
    writeFileSync(dest, buf)
  }
  return { id, name: p.name }
}

export function importFolder(dir: string): SoundPackInfo {
  let base = dir
  if (!existsSync(join(base, 'config.json'))) {
    const sub = readdirSync(dir).map((d) => join(dir, d)).find((d) => statSync(d).isDirectory() && existsSync(join(d, 'config.json')))
    if (!sub) throw new Error('فایل config.json در این پوشه پیدا نشد')
    base = sub
  }
  const p = normalize(JSON.parse(readFileSync(join(base, 'config.json'), 'utf8')))
  return finish(p, (rel) => {
    const f = resolve(base, rel)
    return f.startsWith(resolve(base) + sep) && existsSync(f) ? readFileSync(f) : null
  })
}

export function importZip(file: string): SoundPackInfo {
  const zip = new AdmZip(file)
  const entries = zip.getEntries().filter((e) => !e.isDirectory)
  const cfgEntry = entries.filter((e) => basename(e.entryName) === 'config.json').sort((a, b) => a.entryName.length - b.entryName.length)[0]
  if (!cfgEntry) throw new Error('فایل config.json داخل zip پیدا نشد')
  const prefix = cfgEntry.entryName.slice(0, cfgEntry.entryName.length - 'config.json'.length)
  const p = normalize(JSON.parse(cfgEntry.getData().toString('utf8')))
  return finish(p, (rel) => {
    const want = (prefix + rel).toLowerCase()
    const e = entries.find((x) => x.entryName.toLowerCase() === want)
    return e ? e.getData() : null
  })
}

export function readPack(id: string): SoundPackData | null {
  if (!/^[a-z0-9-]+$/.test(id)) return null
  const dir = join(root(), id)
  if (!existsSync(join(dir, 'config.json'))) return null
  try {
    const config = JSON.parse(readFileSync(join(dir, 'config.json'), 'utf8')) as NormPack
    const files: Record<string, Uint8Array> = {}
    for (const rel of filesOf(config)) {
      const p = resolve(dir, rel)
      if (p.startsWith(resolve(dir) + sep) && existsSync(p)) files[rel] = new Uint8Array(readFileSync(p))
    }
    return { config: config as unknown as Record<string, unknown>, files }
  } catch { return null }
}

export function deletePack(id: string) {
  if (!/^[a-z0-9-]+$/.test(id)) return
  rmSync(join(root(), id), { recursive: true, force: true })
}
