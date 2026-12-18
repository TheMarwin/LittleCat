// Windows system state → what the app should do about it (pure, unit-tested).
export type FsMode = 'off' | 'quiet' | 'hide'
export interface SysState { locked: boolean; onBattery: boolean; fullscreen: boolean }
export interface SysSettings { fsMode: FsMode; batterySaver: boolean }
export interface SysEffects {
  /** minimum milliseconds between animation frames; 0 = no cap, -1 = animation fully paused */
  frameMs: number
  /** all cat sounds, chimes and desktop notifications are silenced */
  mute: boolean
  /** the cat window is hidden */
  hide: boolean
}

export function deriveEffects(st: SysState, s: SysSettings): SysEffects {
  const fsQuiet = st.fullscreen && s.fsMode !== 'off'
  const hide = st.fullscreen && s.fsMode === 'hide'
  let frameMs = 0
  if (s.batterySaver && st.onBattery) frameMs = 34 // ~30 fps
  if (st.locked) frameMs = -1 // nobody can see the screen
  return { frameMs, mute: fsQuiet || st.locked, hide }
}

/** SHQueryUserNotificationState: 2 = busy (full-screen app), 3 = D3D full screen (game), 4 = presentation mode. */
export function isFullscreenState(code: number): boolean {
  return code === 2 || code === 3 || code === 4
}

/** Debounces a flapping boolean: a new value must be seen `need` times in a row before it is accepted. */
export class Debounce {
  private cand: boolean
  private n = 0
  constructor(public value = false, private need = 2) { this.cand = value }
  /** returns true when the accepted value changed */
  push(v: boolean): boolean {
    if (v === this.value) { this.cand = v; this.n = 0; return false }
    if (v !== this.cand) { this.cand = v; this.n = 0 }
    this.n++
    if (this.n >= this.need) { this.value = v; this.n = 0; return true }
    return false
  }
}

/** Reports idle → active transitions from periodic OS idle-time samples (never keystrokes). */
export class IdleTracker {
  private idle = false
  private since = 0
  constructor(private thresholdMs = 5 * 60000) {}
  /** `idleMs` = how long the user has not touched keyboard/mouse (from the OS). */
  sample(now: number, idleMs: number): { type: 'idle' } | { type: 'active'; awayMs: number } | null {
    if (!this.idle && idleMs >= this.thresholdMs) { this.idle = true; this.since = now - idleMs; return { type: 'idle' } }
    if (this.idle && idleMs < this.thresholdMs) { this.idle = false; return { type: 'active', awayMs: Math.max(0, now - this.since) } }
    return null
  }
  get isIdle() { return this.idle }
}
