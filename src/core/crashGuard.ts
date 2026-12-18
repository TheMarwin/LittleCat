// Crash-recovery helpers (pure): a rate limit for automatic window reloads and the log-line format.
/** Allows at most `max` automatic recoveries per `windowMs`; beyond that something is badly wrong. */
export class CrashGuard {
  private hits: number[] = []
  constructor(private max = 3, private windowMs = 60000) {}
  allow(now: number): boolean {
    this.hits = this.hits.filter((t) => now - t < this.windowMs)
    if (this.hits.length >= this.max) return false
    this.hits.push(now)
    return true
  }
}

const MAX_LINE = 1500
/** One log line: ISO time, kind, message (single line, truncated). Never receives typed text. */
export function formatLogLine(now: number, kind: string, message: string): string {
  const flat = message.replace(/\s+/g, ' ').trim()
  const msg = flat.length > MAX_LINE ? flat.slice(0, MAX_LINE) + '…' : flat
  return `${new Date(now).toISOString()} [${kind}] ${msg}\n`
}

export const LOG_MAX_BYTES = 256 * 1024
export const needsRotation = (size: number) => size > LOG_MAX_BYTES
