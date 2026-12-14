// One central scheduler (instead of a pile of setIntervals spread over the modules).
//  • every task stores an absolute wall-clock time, never a tick count
//  • a single real timer is armed for the nearest task (max 30 s per hop, so clock changes are noticed)
//  • `resync()` (call it after sleep/resume or a clock change) runs everything that became due
//  • a missed repeating task runs ONCE and then continues from now (no burst of catch-up runs)
export interface Clock {
  now(): number
  setTimeout(fn: () => void, ms: number): unknown
  clearTimeout(handle: unknown): void
}

export const realClock: Clock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>)
}

interface Task { id: string; next: number; every: number; cb: () => void }

export class Scheduler {
  private tasks = new Map<string, Task>()
  private handle: unknown = null
  static readonly MAX_HOP = 30000

  constructor(private clock: Clock = realClock, private onError: (err: unknown, id: string) => void = () => undefined) {}

  /** Run `cb` once at the absolute time `when` (ms since epoch). Re-using an id replaces the old task. */
  at(id: string, when: number, cb: () => void) {
    this.tasks.set(id, { id, next: when, every: 0, cb })
    this.arm()
  }

  /** Run `cb` every `ms` milliseconds, first time `ms` from now. */
  every(id: string, ms: number, cb: () => void) {
    this.tasks.set(id, { id, next: this.clock.now() + Math.max(10, ms), every: Math.max(10, ms), cb })
    this.arm()
  }

  cancel(id: string): boolean {
    const had = this.tasks.delete(id)
    this.arm()
    return had
  }

  has(id: string) { return this.tasks.has(id) }
  get size() { return this.tasks.size }

  /** Run everything that is due right now (after sleep/resume or when the system clock changed). */
  resync() { this.runDue(); this.arm() }

  dispose() {
    if (this.handle !== null) this.clock.clearTimeout(this.handle)
    this.handle = null
    this.tasks.clear()
  }

  private runDue() {
    const now = this.clock.now()
    for (const t of [...this.tasks.values()]) {
      if (this.tasks.get(t.id) !== t || t.next > now) continue
      if (t.every) t.next = now + t.every
      else this.tasks.delete(t.id)
      try { t.cb() } catch (err) { this.onError(err, t.id) }
    }
  }

  private arm() {
    if (this.handle !== null) { this.clock.clearTimeout(this.handle); this.handle = null }
    if (!this.tasks.size) return
    let min = Infinity
    for (const t of this.tasks.values()) min = Math.min(min, t.next)
    const delay = Math.min(Scheduler.MAX_HOP, Math.max(0, min - this.clock.now()))
    this.handle = this.clock.setTimeout(() => { this.handle = null; this.runDue(); this.arm() }, delay)
  }
}
