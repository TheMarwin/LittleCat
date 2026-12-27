// Renderer-side input aggregation. The native hook lives in the main process (src/inputHook.ts);
// this class receives its events through the preload bridge and keeps the small amount of state the
// animation needs: idle time, cursor position/velocity, and which key codes are currently held.
//
// PRIVACY: only numeric codes of CURRENTLY HELD keys are kept (so held-key repeats can be told apart
// from fresh presses); they are dropped on key-up. No history, no text, nothing persisted.
import type { PetApi } from '../shared/types'
import { lookupKey, type KeyInfo } from '../shared/keymap'

export interface InputHandlers {
  keyDown(k: KeyInfo, repeat: boolean): void
  keyUp(k: KeyInfo): void
  mouseButton(down: boolean): void
  wheel(dir: number): void
}

export class InputTracker {
  lastActivity = performance.now()
  lastKeyAt = 0
  lastMoveAt = performance.now()
  hasCursor = false
  cursor = { x: 0, y: 0 }        // DIP relative to the pet window
  vel = { x: 0, y: 0 }           // DIP / second, smoothed
  private lastCurT = 0
  private held = new Set<number>()

  constructor(api: Pick<PetApi, 'onKey' | 'onMouse' | 'onCursor'>, private h: InputHandlers) {
    api.onKey((m) => {
      const now = performance.now()
      this.lastActivity = now
      const info = lookupKey(m.c)
      if (m.t === 1) {
        const repeat = this.held.has(m.c)
        this.held.add(m.c)
        this.lastKeyAt = now
        this.h.keyDown(info, repeat)
      } else {
        this.held.delete(m.c)
        this.h.keyUp(info)
      }
    })
    api.onMouse((m) => {
      this.lastActivity = performance.now()
      if (m.t === 'down' && (m.b === 1 || m.b === undefined)) this.h.mouseButton(true)
      else if (m.t === 'up' && (m.b === 1 || m.b === undefined)) this.h.mouseButton(false)
      else if (m.t === 'wheel') this.h.wheel(m.d ?? 1)
    })
    api.onCursor((m) => {
      const now = performance.now()
      if (this.hasCursor) {
        const dx = m.x - this.cursor.x
        const dy = m.y - this.cursor.y
        if (Math.hypot(dx, dy) > 1.5) {
          const dtm = Math.max(4, now - this.lastCurT)
          const vx = Math.max(-6000, Math.min(6000, (dx / dtm) * 1000))
          const vy = Math.max(-6000, Math.min(6000, (dy / dtm) * 1000))
          this.vel.x += (vx - this.vel.x) * 0.4
          this.vel.y += (vy - this.vel.y) * 0.4
          this.lastActivity = now
          this.lastMoveAt = now
        }
      }
      this.cursor = { x: m.x, y: m.y }
      this.hasCursor = true
      this.lastCurT = now
    })
  }

  get speed() { return Math.hypot(this.vel.x, this.vel.y) }
  idleMs(now: number) { return now - this.lastActivity }

  /** Decay the velocity when no new cursor events arrive (the mouse stopped). */
  tick(dt: number, now: number) {
    if (now - this.lastCurT > 50) {
      const f = Math.exp(-9 * dt)
      this.vel.x *= f
      this.vel.y *= f
    }
  }
}
