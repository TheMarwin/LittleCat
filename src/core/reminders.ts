// Reminders: one-off, daily or weekly. Pure logic driven by the Scheduler (absolute timestamps).
//  • survives restarts: reminders that came due while the app was closed/asleep fire ONCE, flagged `missed`
//  • repeating reminders always continue with the next future occurrence (never a burst of old ones)
import type { EventBus } from './eventBus'
import type { AppEvents } from './events'
import type { Scheduler } from './scheduler'

export type Repeat = 'none' | 'daily' | 'weekly'
export interface Reminder { id: string; title: string; at: number; repeat: Repeat }

export const MAX_REMINDERS = 50
const DAY = 86400000

/** Next occurrence strictly after `after`. For repeat 'none' it is the stored time itself. */
export function nextOccurrence(r: Reminder, after: number): number {
  if (r.repeat === 'none') return r.at
  const step = r.repeat === 'daily' ? 1 : 7
  let d = new Date(r.at)
  let guard = 0
  while (d.getTime() <= after && guard++ < 4000) {
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + step, d.getHours(), d.getMinutes()) // same wall-clock time, DST-safe
  }
  return d.getTime()
}

export class ReminderEngine {
  private list: Reminder[]
  private seq = 0

  constructor(
    private bus: EventBus<AppEvents>,
    private sched: Scheduler,
    private now: () => number,
    initial: Reminder[],
    private save: (l: Reminder[]) => void = () => undefined
  ) {
    this.list = initial.filter((r) => r && typeof r.id === 'string' && typeof r.title === 'string' && Number.isFinite(r.at)).slice(0, MAX_REMINDERS)
    for (const r of this.list) this.arm(r, true)
  }

  all(): Reminder[] { return [...this.list].sort((a, b) => a.at - b.at) }

  upcoming(n = 3): Reminder[] { return this.all().slice(0, n) }

  add(title: string, at: number, repeat: Repeat = 'none'): Reminder | null {
    const clean = title.replace(/\s+/g, ' ').trim().slice(0, 80)
    if (!clean || this.list.length >= MAX_REMINDERS || !Number.isFinite(at)) return null
    const r: Reminder = { id: `${this.now().toString(36)}${(this.seq++).toString(36)}`, title: clean, at, repeat }
    this.list.push(r)
    this.arm(r, false)
    this.persist()
    this.bus.emit('reminder:created', { id: r.id, title: r.title })
    return r
  }

  remove(id: string): boolean {
    const n = this.list.length
    this.list = this.list.filter((r) => r.id !== id)
    this.sched.cancel('rem:' + id)
    if (this.list.length === n) return false
    this.persist()
    return true
  }

  private arm(r: Reminder, startup: boolean) {
    const t = this.now()
    if (r.at > t) { this.sched.at('rem:' + r.id, r.at, () => this.fire(r.id, false)); return }
    if (r.repeat !== 'none') { // a repeating reminder that was missed fires once (startup) and then continues
      if (startup) this.sched.at('rem:' + r.id, t + 1500, () => this.fire(r.id, true))
      else r.at = nextOccurrence(r, t), this.sched.at('rem:' + r.id, r.at, () => this.fire(r.id, false))
      return
    }
    this.sched.at('rem:' + r.id, t + 1500, () => this.fire(r.id, true)) // one-off that was missed: tell the user once
  }

  private fire(id: string, missed: boolean) {
    const r = this.list.find((x) => x.id === id)
    if (!r) return
    if (r.repeat === 'none') this.list = this.list.filter((x) => x.id !== id)
    else { r.at = nextOccurrence(r, this.now()); this.sched.at('rem:' + id, r.at, () => this.fire(id, false)) }
    this.persist()
    this.bus.emit('reminder:triggered', { id, title: r.title, missed })
  }

  private persist() { this.save(this.all()) }
}
