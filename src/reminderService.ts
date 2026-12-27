// Electron side of reminders + smart break reminders: persistence, alerts, notifications.
//  PRIVACY: reminder texts are typed by the user and stored only in userData/reminders.json.
//  Break reminders use ONLY the Windows idle time (seconds since the last input), never keystrokes.
import { Notification, powerMonitor } from 'electron'
import Store from 'electron-store'
import { BreakTracker } from './core/breaks'
import type { EventBus } from './core/eventBus'
import type { AppEvents } from './core/events'
import { inQuietHours, shouldNotify, type NotifyCategory } from './core/notify'
import { ReminderEngine, type Reminder } from './core/reminders'
import type { Scheduler } from './core/scheduler'
import { line, t } from './shared/i18n'
import type { AlertInfo, CompanionMsg, RemindCmd, RemindersView, Settings } from './shared/types'
import { policyOf } from './focusService'

const SAMPLE_MS = 30000

export class ReminderService {
  readonly engine: ReminderEngine
  private store = new Store<{ items: Reminder[] }>({ name: 'reminders', defaults: { items: [] } })
  private tracker: BreakTracker
  private alert: AlertInfo | null = null
  private lastNotif: Partial<Record<NotifyCategory, number>> = {}

  constructor(
    private bus: EventBus<AppEvents>,
    private sched: Scheduler,
    private settings: () => Settings,
    private push: (ch: string, payload: unknown) => void,
    private focusRunning: () => boolean,
    private openQuick: () => void
  ) {
    this.engine = new ReminderEngine(bus, sched, () => Date.now(), this.store.get('items'), (l) => this.store.set('items', l))
    bus.on('reminder:triggered', (e) => this.onReminder(e.id, e.title, e.missed))
    bus.on('reminder:created', () => this.pushView())
    this.tracker = new BreakTracker(() => {
      const s = this.settings()
      return { intervalMs: s.breakMin * 60000, idleResetMs: 5 * 60000, cooldownMs: Math.max(5, s.breakSnoozeMin) * 60000 }
    })
    sched.every('break:sample', SAMPLE_MS, () => this.sampleBreak())
  }

  view(): RemindersView { return { items: this.engine.all(), alert: this.alert } }

  cmd(c: RemindCmd): RemindersView {
    const now = Date.now()
    switch (c.t) {
      case 'add': this.engine.add(c.title, c.at, c.repeat); break
      case 'remove': this.engine.remove(c.id); break
      case 'snooze':
        if (this.alert?.kind === 'break') this.tracker.snooze(now, c.minutes * 60000)
        else if (this.alert) this.engine.add(this.alert.title, now + c.minutes * 60000, 'none')
        this.alert = null
        break
      case 'dismiss':
        if (this.alert?.kind === 'break') this.tracker.reset()
        this.alert = null
        break
    }
    this.pushView()
    return this.view()
  }

  private pushView() { this.push('reminders', this.view()) }

  private sampleBreak() {
    const s = this.settings()
    if (!s.breakOn) return
    let idleMs = 0
    try { idleMs = powerMonitor.getSystemIdleTime() * 1000 } catch { return }
    if (!this.tracker.sample(Date.now(), idleMs, this.focusRunning())) return
    this.bus.emit('break:due', { activeMs: this.tracker.active })
    this.raise({ kind: 'break', title: line(s.lang, 'break_msg') })
  }

  private onReminder(id: string, title: string, missed: boolean) {
    this.raise({ kind: 'reminder', id, title, missed })
  }

  /** Shows the alert (panel card, speech bubble, chime, notification), each subject to the user's rules. */
  private raise(a: AlertInfo) {
    this.alert = a
    this.pushView()
    const s = this.settings()
    const now = Date.now()
    const d = new Date(now)
    const quiet = s.quietOn && inQuietHours(d.getHours() * 60 + d.getMinutes(), s.quietStart, s.quietEnd)
    const calm = !s.dnd && !quiet
    const msg: CompanionMsg = { kind: a.kind === 'break' ? 'break-suggest' : 'reminder', bubble: s.dialogue && !s.dnd, chime: s.focusSound && calm, text: a.title }
    this.push('say', msg)
    // reminders the user asked for are shown even if the generic cooldown is short; DND / quiet hours still win
    if (!shouldNotify({ ...policyOf(s), categories: { ...policyOf(s).categories, reminder: true } }, 'reminder', now, this.lastNotif).ok) return
    this.lastNotif.reminder = now
    try {
      if (!Notification.isSupported()) return
      const n = new Notification({ title: t(s.lang, a.kind === 'break' ? 'brk_notif_t' : 'rem_notif_t'), body: a.title, silent: true })
      n.on('click', () => this.openQuick())
      n.show()
    } catch { /* notifications are optional */ }
  }
}
