// Offline check of a downloaded installer (pure, unit-tested). The app never goes online: you download the
// release and its SHA256SUMS.txt in your browser, then compare them here.
import { createHash } from 'node:crypto'

export const sha256 = (data: Uint8Array) => createHash('sha256').update(data).digest('hex')

/** Accepts a bare hash, or the whole SHA256SUMS.txt (the line naming this file is used). */
export function expectedHash(input: string, fileName: string): string | null {
  const lines = input.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  const named = lines.find((l) => l.toLowerCase().endsWith(fileName.toLowerCase()))
  const pick = named ?? (lines.length === 1 ? lines[0] : '')
  const m = /(?:^|\s)([0-9a-fA-F]{64})(?=\s|$)/.exec(pick)
  return m ? m[1].toLowerCase() : null
}
