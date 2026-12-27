// Electron side of the focus engine: persistence, notifications, IPC views.
//  PRIVACY: only timestamps and durations of focus sessions are stored (userData/activity.json). Nothing is sent anywhere.
import { Notification } from 'electron'
import Store from 'electron-store'
import { EventBus } from './core/eventBus'
import type { AppEvents } from './core/events'
import { FocusEngine, type FocusSnapshot } from './core/focus'
import { inQuietHours, shouldNotify, type NotifyCategory, type NotifyPolicy } from './core/notify'
import type { Scheduler } from './core/scheduler'
import { summarize, type FocusRecord } from './core/stats'
import { line, t } from './shared/i18n'
import type { CompanionMsg, FocusCmd, FocusView, Settings } from './shared/types'

interface Activity { state: FocusSnapshot | null; history: FocusRecord[] }
const MAX_HISTORY = 3000
const MIN = 60000

/** Set by the system service while a full-screen app runs or the screen is locked: acts like Do Not Disturb. */
let systemQuiet = false
export function setSystemQuiet(q: boolean) { systemQuiet = q }

export function policyOf(s: Settings): NotifyPolicy {
  return {
    enabled: s.notifOn, dnd: s.dnd || systemQuiet, quietEnabled: s.quietOn, quietStart: s.quietStart, quietEnd: s.quietEnd,
    categories: { focus: s.notifFocus, companion: s.notifCompanion }
  }
}

export class FocusService {
  readonly engine: FocusEngine
  private activity = new Store<Activity>({ name: 'activity', defaults: { state: null, history: [] } })
  private lastNotif: Partial<Record<NotifyCategory, number>> = {}

  constructor(
    private bus: EventBus<AppEvents>,
    sched: Scheduler,
    private settings: () => Settings,
    private push: (ch: string, payload: unknown) => void
  ) {
    const cfg = () => {
      const s = this.settings()
      return { focusMs: s.focusMin * MIN, shortMs: s.shortMin * MIN, longMs: s.longMin * MIN, rounds: s.focusRounds, autoNext: s.focusAutoNext }
    }
    this.engine = new FocusEngine(bus, sched, () => Date.now(), cfg, (r) => this.addRecord(r), (snap) => this.activity.set('state', snap))
    for (const ev of ['focus:started', 'focus:paused', 'focus:resumed', 'focus:break-started', 'focus:stopped', 'focus:interrupted', 'focus:completed'] as const)
      bus.on(ev, () => this.pushView())
    bus.on('focus:completed', (e) => this.announce(e.phase, e.kind, e.durationMs))
    this.engine.restore(this.activity.get('state'))
  }

  view(): FocusView {
    const st = this.engine.state
    const s = this.settings()
    const sum = summarize(this.activity.get('history'), Date.now())
    return {
      phase: st.phase, kind: st.kind, running: st.running, endsAt: st.endsAt, remainingMs: st.remainingMs, totalMs: st.totalMs,
      round: st.round, rounds: s.focusRounds, stats: sum
    }
  }

  cmd(c: FocusCmd): FocusView {
    const e = this.engine
    switch (c.t) {
      case 'start': if (e.state.phase === 'idle') e.start(); else if (!e.state.running) e.resume(); break
      case 'quick': e.stop(); e.start(c.minutes * MIN); break
      case 'pause': e.pause(); break
      case 'resume': e.resume(); break
      case 'stop': e.stop(); break
      case 'skip': e.skip(); break
      case 'reset': e.reset(); break
    }
    this.pushView()
    return this.view()
  }

  clearHistory() { this.activity.set('history', []); this.pushView() }

  private pushView() { this.push('focus', this.view()) }

  private addRecord(r: FocusRecord) {
    const h = this.activity.get('history')
    h.push(r)
    this.activity.set('history', h.length > MAX_HISTORY ? h.slice(h.length - MAX_HISTORY) : h)
  }

  /** A phase finished: chime + speech bubble (renderer) and a desktop notification, each subject to the user's rules. */
  private announce(phase: 'focus' | 'short' | 'long', kind: 'pomodoro' | 'quick', durationMs: number) {
    const s = this.settings()
    const now = Date.now()
    const d = new Date(now)
    const quiet = s.quietOn && inQuietHours(d.getHours() * 60 + d.getMinutes(), s.quietStart, s.quietEnd)
    const calm = !s.dnd && !quiet
    const isFocus = phase === 'focus'
    const msg: CompanionMsg = { kind: isFocus ? 'focus-done' : 'break-done', bubble: s.dialogue && !s.dnd, chime: s.focusSound && calm }
    this.push('say', msg)
    if (!shouldNotify(policyOf(s), 'focus', now, this.lastNotif).ok) return
    this.lastNotif.focus = now
    const L = s.lang
    let title: string, body: string
    if (kind === 'quick') { title = t(L, 'notif_quick_t'); body = line(L, 'notif_quick_b', { n: Math.round(durationMs / MIN) }) }
    else if (isFocus) {
      const next = this.engine.state
      title = t(L, 'notif_focus_t'); body = line(L, 'notif_focus_b', { n: Math.round(next.totalMs / MIN) })
    } else { title = t(L, 'notif_break_t'); body = line(L, 'notif_break_b') }
    try { if (Notification.isSupported()) new Notification({ title, body, silent: true }).show() } catch { /* notifications are optional */ }
  }
}
