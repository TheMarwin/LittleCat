// Global keyboard / mouse hook (uiohook-napi). Runs in the MAIN process, so it works while any
// other app or a fullscreen game has focus. Electron's globalShortcut can't tell us which key was
// pressed, which is why this native hook is used.
//
// PRIVACY: events are forwarded immediately as bare numeric key codes. Nothing is logged, stored
// or sent over any network. There is intentionally no buffer, history or text reconstruction here.
import { uIOhook } from 'uiohook-napi'
import type { MouseMsg } from './shared/types'

export interface InputHandlers {
  key(down: boolean, code: number): void
  mouse(m: MouseMsg): void
}

let running = false

export function startInput(h: InputHandlers): boolean {
  if (running) return true
  try {
    uIOhook.on('keydown', (e) => h.key(true, e.keycode))
    uIOhook.on('keyup', (e) => h.key(false, e.keycode))
    uIOhook.on('mousedown', (e) => h.mouse({ t: 'down', b: Number(e.button) }))
    uIOhook.on('mouseup', (e) => h.mouse({ t: 'up', b: Number(e.button) }))
    uIOhook.on('wheel', (e) => h.mouse({ t: 'wheel', d: Math.sign(e.rotation) || 1 }))
    uIOhook.start()
    running = true
    return true
  } catch (err) {
    // Message only – never any input data.
    console.error('[input] global hook failed to start:', (err as Error).message)
    return false
  }
}

export function stopInput(): void {
  if (!running) return
  try { uIOhook.stop() } catch { /* ignore */ }
  running = false
}
