// The two small helper windows behind the playful moments. Both are transparent, click-through and
// never take focus:
//  • "desk": keyboard + mouse, which stay behind while the cat is carried and then hop after it
//  • "roam": a strip around the cat's spot where it walks and chases a butterfly
import { BrowserWindow, ipcMain, screen, type Rectangle, type WebPreferences } from 'electron'
import { BASE_H, BASE_W, type RoamInit, type Settings } from './shared/types'

interface Deps {
  pet: () => BrowserWindow | null
  webPrefs: () => WebPreferences
  loadPage: (w: BrowserWindow, page: 'desk' | 'roam') => void
  watch: (w: BrowserWindow, name: string) => void
  settings: () => Settings
}

let deps: Deps
let desk: BrowserWindow | null = null
let roam: BrowserWindow | null = null
let roamParams: RoamInit | null = null
let flight: NodeJS.Timeout | null = null
let roamGuard: NodeJS.Timeout | null = null

export const roamWindow = () => roam
export const stageWindows = () => [desk, roam].filter((w): w is BrowserWindow => !!w)

function overlay(name: 'desk' | 'roam', bounds: Rectangle): BrowserWindow {
  const w = new BrowserWindow({
    ...bounds,
    transparent: true, frame: false, resizable: false, maximizable: false, minimizable: false,
    fullscreenable: false, hasShadow: false, alwaysOnTop: true, skipTaskbar: true, focusable: false,
    show: false, backgroundColor: '#00000000',
    webPreferences: { ...deps.webPrefs(), backgroundThrottling: false }
  })
  w.setAlwaysOnTop(true, 'screen-saver')
  w.setIgnoreMouseEvents(true)
  deps.watch(w, `${name} window`)
  deps.loadPage(w, name)
  return w
}

export function initPlayWindows(d: Deps) {
  deps = d
  ipcMain.handle('roam:init', () => roamParams)
  ipcMain.on('roam:ready', () => {
    const pet = deps.pet()
    if (!roam || roam.isDestroyed() || !pet) return
    roam.showInactive()
    pet.moveTop() // the keyboard stays in front of the walking cat
    pet.webContents.send('roam', 'begin')
  })
  ipcMain.on('roam:done', () => endRoam())
}

// ── keyboard and mouse follow the cat ──

export function warmDesk() {
  const pet = deps.pet()
  if (desk && !desk.isDestroyed()) return
  if (!pet) return
  desk = overlay('desk', pet.getBounds())
  desk.on('closed', () => { desk = null })
}

export function showDeskAt(b: Rectangle) {
  if (flight) { clearInterval(flight); flight = null }
  warmDesk()
  if (!desk) return
  desk.setBounds(b)
  desk.setOpacity(deps.settings().opacity)
  desk.showInactive()
}

/** A hop along an arc from where the cat was picked up to where it was put down. */
export function flyDesk(from: Rectangle, to: Rectangle, done: () => void) {
  if (flight) { clearInterval(flight); flight = null }
  const finish = () => {
    if (flight) { clearInterval(flight); flight = null }
    done()
    setTimeout(() => { if (desk && !desk.isDestroyed() && !flight) desk.hide() }, 60) // overlap a moment, no blink
  }
  const dist = Math.hypot(to.x - from.x, to.y - from.y)
  if (!desk || desk.isDestroyed() || !desk.isVisible() || dist < 8) return finish()
  // never fly off the top of the screen
  const top = screen.getDisplayMatching(to).workArea.y
  const lift = Math.max(0, Math.min(160, dist * 0.3, Math.min(from.y, to.y) - top + to.height * 0.5))
  const dur = Math.max(380, Math.min(900, 320 + dist * 0.45))
  const start = Date.now()
  flight = setInterval(() => {
    if (!desk || desk.isDestroyed()) return finish()
    const u = Math.min(1, (Date.now() - start) / dur)
    const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2
    desk.setBounds({
      x: Math.round(from.x + (to.x - from.x) * e),
      y: Math.round(from.y + (to.y - from.y) * e - Math.sin(Math.PI * u) * lift),
      width: to.width, height: to.height
    })
    if (u >= 1) finish()
  }, 16)
}

// ── the walk ──

export function startRoam() {
  const pet = deps.pet()
  if (!pet || pet.isDestroyed() || !pet.isVisible() || roam) return
  const s = deps.settings().scale
  const b = pet.getBounds()
  const wa = screen.getDisplayMatching(b).workArea
  const width = Math.min(Math.round(BASE_W * s * 3), wa.width)
  const centre = b.x + b.width / 2
  const x = Math.round(Math.max(wa.x, Math.min(wa.x + wa.width - width, centre - width / 2)))
  const units = width / s
  const home = Math.max(95, Math.min(units - 95, (centre - x) / s))
  roamParams = { home, min: Math.max(95, home - BASE_W), max: Math.min(units - 95, home + BASE_W), scale: s }
  roam = overlay('roam', { x, y: b.y, width, height: Math.round(BASE_H * s) })
  roam.setOpacity(deps.settings().opacity)
  roam.on('closed', () => { roam = null })
  roamGuard = setTimeout(endRoam, 40000) // never leave the sitting cat hidden
}

export function recallRoam() {
  if (roam && !roam.isDestroyed()) roam.webContents.send('roam', 'recall')
}

export function endRoam() {
  if (roamGuard) { clearTimeout(roamGuard); roamGuard = null }
  if (!roam) return
  const w = roam
  roam = null
  const pet = deps?.pet()
  if (pet && !pet.isDestroyed()) pet.webContents.send('roam', 'end')
  setTimeout(() => { if (!w.isDestroyed()) w.destroy() }, 140) // the sitting cat is back before this one goes
}
