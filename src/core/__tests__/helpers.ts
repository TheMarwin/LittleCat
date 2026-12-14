import type { Clock } from '../scheduler'

/** A manual clock: time only moves when the test says so (like a machine that sleeps). */
export class FakeClock implements Clock {
  t = 1_700_000_000_000
  private timers: Array<{ id: number; at: number; fn: () => void }> = []
  private seq = 1
  now() { return this.t }
  setTimeout(fn: () => void, ms: number) { const id = this.seq++; this.timers.push({ id, at: this.t + ms, fn }); return id }
  clearTimeout(h: unknown) { this.timers = this.timers.filter((x) => x.id !== h) }
  /** Moves time forward in real timer order, firing timers on the way. */
  advance(ms: number) {
    const end = this.t + ms
    for (;;) {
      const next = this.timers.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0]
      if (!next) break
      this.timers = this.timers.filter((x) => x.id !== next.id)
      this.t = Math.max(this.t, next.at)
      next.fn()
    }
    this.t = end
  }
  /** Time jumps without any timer firing (system sleep / clock change). */
  jump(ms: number) { this.t += ms }
  get pending() { return this.timers.length }
}
