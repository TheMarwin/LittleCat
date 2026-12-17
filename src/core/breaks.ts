// Smart break reminders (pure). Works only from "how long has the user been at the PC" — the OS idle time —
// never from keystrokes, so it also works with global input monitoring switched off.
//  • active time accumulates while the idle time is short; a long idle (a real break) resets it
//  • a reminder is due once active time reaches the interval, then it is silenced for a cooldown
//  • snooze, focus sessions and DND/quiet hours are handled by the caller via `suppressUntil` / `pause`
export interface BreakConfig { intervalMs: number; idleResetMs: number; cooldownMs: number }

export class BreakTracker {
  private activeMs = 0
  private lastAt = 0
  private suppressUntil = 0

  constructor(private cfg: () => BreakConfig) {}

  get active() { return this.activeMs }

  /**
   * Feed one sample. `now` is wall-clock ms, `idleMs` the OS idle time, `paused` true while a focus session runs
   * (the Pomodoro already schedules breaks). Returns true when a break reminder is due now.
   */
  sample(now: number, idleMs: number, paused = false): boolean {
    const c = this.cfg()
    const gap = this.lastAt ? now - this.lastAt : 0
    this.lastAt = now
    if (gap > 5 * 60000) { this.activeMs = 0; return false } // the PC slept / the app was suspended: that was a break
    if (idleMs >= c.idleResetMs) { this.activeMs = 0; return false }
    if (paused) { this.activeMs = 0; return false }
    if (idleMs < 60000) this.activeMs += gap
    if (this.activeMs >= c.intervalMs && now >= this.suppressUntil) {
      this.suppressUntil = now + c.cooldownMs
      return true
    }
    return false
  }

  /** The user snoozed: stay quiet for `ms` and let the active time count again afterwards. */
  snooze(now: number, ms: number) { this.suppressUntil = now + ms }

  /** The user took the break / dismissed it. */
  reset() { this.activeMs = 0 }
}
