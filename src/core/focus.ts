// Focus engine: Pomodoro cycles + quick timers. Pure logic driven by the Scheduler and a clock.
//  • all times are absolute timestamps, so the timer stays exact across sleep / renderer reloads
//  • `snapshot()` / `restore()` make a running session survive an app restart
import type { EventBus } from './eventBus'
import type { AppEvents, FocusPhase } from './events'
import type { Scheduler } from './scheduler'
import type { FocusRecord } from './stats'

export interface FocusConfig { focusMs: number; shortMs: number; longMs: number; rounds: number; autoNext: boolean }

export interface FocusSnapshot {
  phase: FocusPhase | 'idle'
  kind: 'pomodoro' | 'quick'
  running: boolean
  phaseStart: number     // wall time the phase (re)started, used for history
  endsAt: number         // when running
  remainingMs: number    // when paused (or waiting for the next phase)
  totalMs: number
  round: number          // focus sessions completed in the current cycle
  elapsedBefore: number  // focus time already done in this phase before the last pause
}

export const IDLE: FocusSnapshot = { phase: 'idle', kind: 'pomodoro', running: false, phaseStart: 0, endsAt: 0, remainingMs: 0, totalMs: 0, round: 0, elapsedBefore: 0 }

const TASK = 'focus:end'
const MIN_RECORD_MS = 30000 // an interrupted focus shorter than this is not worth a history entry

export class FocusEngine {
  private s: FocusSnapshot = { ...IDLE }

  constructor(
    private bus: EventBus<AppEvents>,
    private sched: Scheduler,
    private now: () => number,
    private cfg: () => FocusConfig,
    private record: (r: FocusRecord) => void,
    private save: (s: FocusSnapshot) => void = () => undefined
  ) {}

  get state(): FocusSnapshot { return { ...this.s } }

  /** Remaining ms of the current phase right now. */
  remaining(): number {
    if (this.s.phase === 'idle') return 0
    return this.s.running ? Math.max(0, this.s.endsAt - this.now()) : this.s.remainingMs
  }

  /** Start a Pomodoro cycle, or (with quickMs) a one-off quick timer. */
  start(quickMs?: number) {
    if (this.s.phase === 'focus' && this.s.running) return
    this.sched.cancel(TASK)
    const c = this.cfg()
    const kind = quickMs ? 'quick' : 'pomodoro'
    const total = quickMs ? Math.max(1000, quickMs) : c.focusMs
    this.begin('focus', kind, total, 0)
  }

  pause() {
    if (this.s.phase === 'idle' || !this.s.running) return
    const rem = this.remaining()
    this.sched.cancel(TASK)
    this.s = { ...this.s, running: false, remainingMs: rem, elapsedBefore: this.s.elapsedBefore + (this.now() - this.s.phaseStart) }
    this.persist()
    this.bus.emit('focus:paused', { phase: this.s.phase as FocusPhase })
  }

  resume() {
    if (this.s.phase === 'idle' || this.s.running) return
    const t = this.now()
    this.s = { ...this.s, running: true, endsAt: t + this.s.remainingMs, phaseStart: t }
    this.sched.at(TASK, this.s.endsAt, () => this.onEnd())
    this.persist()
    this.bus.emit('focus:resumed', { phase: this.s.phase as FocusPhase })
  }

  /** Stop completely. A focus phase that ran for a while is stored as interrupted. */
  stop() {
    if (this.s.phase === 'idle') return
    this.interruptRecord()
    this.sched.cancel(TASK)
    this.s = { ...IDLE }
    this.persist()
    this.bus.emit('focus:stopped', {})
  }

  /** Skip the current phase: a break → next focus; a focus → counts as interrupted and moves on to the break. */
  skip() {
    const p = this.s.phase
    if (p === 'idle') return
    if (p === 'focus') {
      this.interruptRecord()
      if (this.s.kind === 'quick') { this.sched.cancel(TASK); this.s = { ...IDLE }; this.persist(); this.bus.emit('focus:stopped', {}); return }
      this.nextPhase(false)
    } else this.begin('focus', 'pomodoro', this.cfg().focusMs, this.s.round)
  }

  /** Restart the current phase from its full length. */
  reset() {
    const p = this.s.phase
    if (p === 'idle') return
    this.sched.cancel(TASK)
    if (p === 'focus') this.interruptRecord()
    this.begin(p, this.s.kind, this.s.totalMs, this.s.round, this.s.running)
  }

  /** Re-creates a saved session after an app restart. */
  restore(snap: FocusSnapshot | null) {
    if (!snap || snap.phase === 'idle') return
    this.s = { ...IDLE, ...snap }
    if (this.s.running) {
      if (this.s.endsAt <= this.now()) this.onEnd(true)
      else this.sched.at(TASK, this.s.endsAt, () => this.onEnd())
    }
  }

  // ───────────── internals ─────────────

  private begin(phase: FocusPhase, kind: 'pomodoro' | 'quick', total: number, round: number, running = true) {
    const t = this.now()
    this.s = { phase, kind, running, phaseStart: t, endsAt: t + total, remainingMs: total, totalMs: total, round, elapsedBefore: 0 }
    if (running) this.sched.at(TASK, this.s.endsAt, () => this.onEnd())
    this.persist()
    if (phase === 'focus') this.bus.emit('focus:started', { phase, kind, totalMs: total })
    else this.bus.emit('focus:break-started', { phase, totalMs: total })
  }

  private elapsedFocus(): number {
    if (this.s.phase !== 'focus') return 0
    return this.s.elapsedBefore + (this.s.running ? this.now() - this.s.phaseStart : 0)
  }

  private interruptRecord() {
    if (this.s.phase !== 'focus') return
    const el = Math.min(this.s.totalMs, this.elapsedFocus())
    if (el >= MIN_RECORD_MS) this.record({ start: this.now() - el, durationMs: el, completed: false, kind: this.s.kind })
    this.bus.emit('focus:interrupted', { phase: 'focus', elapsedMs: el })
  }

  private onEnd(late = false) {
    const { phase, kind } = this.s
    if (phase === 'idle') return
    if (phase === 'focus') {
      const dur = this.s.totalMs
      this.record({ start: this.s.endsAt - dur, durationMs: dur, completed: true, kind })
      this.bus.emit('focus:completed', { phase, kind, durationMs: dur })
      if (kind === 'quick') { this.s = { ...IDLE }; this.persist(); return }
      this.nextPhase(true, late)
    } else {
      this.bus.emit('focus:completed', { phase, kind, durationMs: this.s.totalMs })
      const keepRound = phase === 'long' ? 0 : this.s.round
      if (this.cfg().autoNext) this.begin('focus', 'pomodoro', this.cfg().focusMs, keepRound)
      else this.waiting('focus', this.cfg().focusMs, keepRound)
    }
  }

  /** After a focus phase: pick short or long break. `completedOne` adds the finished session to the cycle. */
  private nextPhase(completedOne: boolean, late = false) {
    const c = this.cfg()
    const round = this.s.round + (completedOne ? 1 : 0)
    const long = round >= c.rounds
    const phase: FocusPhase = long ? 'long' : 'short'
    const total = long ? c.longMs : c.shortMs
    if (c.autoNext || !completedOne) this.begin(phase, 'pomodoro', total, round)
    else this.waiting(phase, total, round)
    void late
  }

  /** The next phase is ready but waits until the user presses resume. */
  private waiting(phase: FocusPhase, total: number, round: number) {
    this.s = { phase, kind: 'pomodoro', running: false, phaseStart: 0, endsAt: 0, remainingMs: total, totalMs: total, round, elapsedBefore: 0 }
    this.persist()
    if (phase !== 'focus') this.bus.emit('focus:break-started', { phase, totalMs: total })
  }

  private persist() { this.save({ ...this.s }) }
}
