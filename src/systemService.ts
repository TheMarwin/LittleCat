// Windows system integration: battery, lock screen, full-screen apps, idle/active.
//  PRIVACY: only OS-level states are used (power source, session lock, "busy/presentation" flag and
//  seconds since the last input). No keystrokes, no window titles, no screen content.
import { powerMonitor } from 'electron'
import type { EventBus } from './core/eventBus'
import type { AppEvents } from './core/events'
import type { Scheduler } from './core/scheduler'
import { deriveEffects, IdleTracker, type SysEffects, type SysState } from './core/system'
import { FullscreenWatcher } from './fullscreenWatcher'
import { setSystemQuiet } from './focusService'
import type { CompanionMsg, Settings, SystemView } from './shared/types'

const WELCOME_AWAY_MS = 30 * 60000

export class SystemService {
  private state: SysState
  private idle = new IdleTracker(5 * 60000)
  private fsw: FullscreenWatcher
  private effects: SysEffects = { frameMs: 0, mute: false, hide: false }

  constructor(
    private bus: EventBus<AppEvents>,
    sched: Scheduler,
    private settings: () => Settings,
    private push: (ch: string, payload: unknown) => void,
    private setPetHidden: (hidden: boolean) => void,
    private onPollRate: (ms: number) => void
  ) {
    let onBattery = false
    try { onBattery = powerMonitor.isOnBatteryPower() } catch { /* desktop PCs without a battery */ }
    this.state = { locked: false, onBattery, fullscreen: false }
    this.fsw = new FullscreenWatcher((on) => { this.state.fullscreen = on; bus.emit('system:fullscreen', { on }); this.update() })
    powerMonitor.on('on-battery', () => { this.state.onBattery = true; bus.emit('system:power', { onBattery: true }); this.update() })
    powerMonitor.on('on-ac', () => { this.state.onBattery = false; bus.emit('system:power', { onBattery: false }); this.update() })
    bus.on('system:lock', () => { this.state.locked = true; this.update() })
    bus.on('system:unlock', () => { this.state.locked = false; this.update() })
    sched.every('system:idle-sample', 15000, () => this.sampleIdle())
    this.syncWatcher()
    this.update()
  }

  view(): SystemView {
    return { frameMs: this.effects.frameMs, mute: this.effects.mute, locked: this.state.locked, onBattery: this.state.onBattery, fullscreen: this.state.fullscreen }
  }

  dispose() { this.fsw.stop() }

  /** Call when settings changed. */
  settingsChanged() { this.syncWatcher(); this.update() }

  private syncWatcher() {
    if (this.settings().fsMode === 'off') this.fsw.stop()
    else this.fsw.start()
  }

  private update() {
    const s = this.settings()
    const prevHide = this.effects.hide
    this.effects = deriveEffects(this.state, { fsMode: s.fsMode, batterySaver: s.batterySaver })
    setSystemQuiet(this.effects.mute)
    this.onPollRate(this.effects.frameMs === -1 ? 250 : this.effects.frameMs > 0 ? 33 : 16)
    if (prevHide !== this.effects.hide) this.setPetHidden(this.effects.hide)
    this.push('system', this.view())
  }

  private sampleIdle() {
    let ms = 0
    try { ms = powerMonitor.getSystemIdleTime() * 1000 } catch { return }
    const ev = this.idle.sample(Date.now(), ms)
    if (!ev) return
    if (ev.type === 'idle') this.bus.emit('system:idle', {})
    else {
      this.bus.emit('system:active', { awayMs: ev.awayMs })
      const s = this.settings()
      if (s.welcomeBack && s.dialogue && !s.dnd && !this.effects.mute && ev.awayMs >= WELCOME_AWAY_MS) {
        const msg: CompanionMsg = { kind: 'welcome', bubble: true, chime: false }
        this.push('say', msg)
      }
    }
  }
}
