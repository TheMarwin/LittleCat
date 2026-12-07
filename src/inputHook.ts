// Global keyboard / mouse hook (uiohook-napi). Runs in the MAIN process, so it works while any
// other app or a fullscreen game has focus. Electron's globalShortcut can't tell us which key was
// pressed, which is why this native hook is used.
//
// PRIVACY: events are forwarded immediately as bare numeric key codes. Nothing is logged, stored
// or sent over any network. There is intentionally no buffer, history or text reconstruction here.
//
// RELIABILITY: on Windows the low-level hooks behind uiohook can be dropped silently after hours
// of running (the app keeps working, but keystrokes never arrive). `restartInput()` re-creates
// them; main calls it on a timer. Listeners are registered only once, so restarting never duplicates.
import { uIOhook } from 'uiohook-napi'
import type { MouseMsg } from './shared/types'

export interface InputHandlers {
  key(down: boolean, code: number): void
  mouse(m: MouseMsg): void
}

let handlers: InputHandlers | null = null
let listening = false
let running = false

function listen() {
  if (listening) return
  listening = true
  uIOhook.on('keydown', (e) => handlers?.key(true, e.keycode))
  uIOhook.on('keyup', (e) => handlers?.key(false, e.keycode))
  uIOhook.on('mousedown', (e) => handlers?.mouse({ t: 'down', b: Number(e.button) }))
  uIOhook.on('mouseup', (e) => handlers?.mouse({ t: 'up', b: Number(e.button) }))
  uIOhook.on('wheel', (e) => handlers?.mouse({ t: 'wheel', d: Math.sign(e.rotation) || 1 }))
}

export function startInput(h: InputHandlers): boolean {
  handlers = h
  if (running) return true
  try {
    listen()
    uIOhook.start()
    running = true
    return true
  } catch (err) {
    // Message only – never any input data.
    console.error('[input] global hook failed to start:', (err as Error).message)
    return false
  }
}

/** Re-create the native hooks (no listener duplication). Safe to call at any time. */
export function restartInput(): void {
  if (!handlers) return
  try { uIOhook.stop() } catch { /* ignore */ }
  running = false
  try {
    uIOhook.start()
    running = true
  } catch (err) {
    console.error('[input] global hook restart failed:', (err as Error).message)
  }
}

export function stopInput(): void {
  if (!running) return
  try { uIOhook.stop() } catch { /* ignore */ }
  running = false
}
