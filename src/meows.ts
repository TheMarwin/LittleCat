// Custom meow files (main process): the user may import their own cat sounds (wav / mp3 / ogg).
// Stored in userData/meows/. Nothing here touches the network.
import { app } from 'electron'
import { join, extname, basename } from 'node:path'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, copyFileSync } from 'node:fs'
import type { MeowInfo } from './shared/types'

const OK = new Set(['.wav', '.mp3', '.ogg'])
export const MAX_MEOW_BYTES = 2 * 1024 * 1024
export const MAX_MEOWS = 12

const dir = () => join(app.getPath('userData'), 'meows')

/** Copies the chosen files into the app folder. Returns the new list (existing + added). */
export function importMeowFiles(paths: string[], existing: MeowInfo[]): { list: MeowInfo[]; added: number; skipped: number } {
  mkdirSync(dir(), { recursive: true })
  const list = [...existing]
  let added = 0
  let skipped = 0
  for (const p of paths) {
    const ext = extname(p).toLowerCase()
    try {
      if (list.length >= MAX_MEOWS || !OK.has(ext) || statSync(p).size > MAX_MEOW_BYTES) { skipped++; continue }
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
      copyFileSync(p, join(dir(), id + ext))
      const name = basename(p, extname(p)).replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 40) || 'meow'
      list.push({ id, name })
      added++
    } catch { skipped++ }
  }
  return { list, added, skipped }
}

export function clearMeowFiles() {
  try { rmSync(dir(), { recursive: true, force: true }) } catch { /* ignore */ }
}

export function readMeow(id: string): Uint8Array | null {
  if (!/^[a-z0-9]+$/.test(id) || !existsSync(dir())) return null
  const f = readdirSync(dir()).find((n) => n.startsWith(id + '.'))
  if (!f) return null
  try { return new Uint8Array(readFileSync(join(dir(), f))) } catch { return null }
}
