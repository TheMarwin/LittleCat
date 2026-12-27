// LittleCat – Electron main process (Windows).
//  - transparent, frameless, always-on-top pet window that never steals focus
//  - tray icon + menu, settings window
//  - global input hook (see inputHook.ts), cursor polling for eye tracking
//  - settings persistence (electron-store), remembered window position, start-with-Windows
//  - hard block on every network request: the app never talks to the internet
import { app, BrowserWindow, Menu, Tray, dialog, ipcMain, nativeImage, powerMonitor, screen, session, shell } from 'electron'
import { join } from 'node:path'
import { copyFileSync, existsSync, renameSync } from 'node:fs'
import Store from 'electron-store'
import { BASE_H, BASE_W, DEFAULT_SETTINGS, type Settings } from './shared/types'
import { restartInput, startInput, stopInput } from './inputHook'
import { isLang, t } from './shared/i18n'
import { deletePack, importFolder, importZip, readPack } from './soundPacks'
import { MediaWatcher } from './mediaWatcher'
import { clearMeowFiles, importMeowFiles, readMeow } from './meows'
import { MEOW_STYLES, type MediaKind } from './shared/types'
import { EventBus } from './core/eventBus'
import type { AppEvents } from './core/events'
import { Scheduler } from './core/scheduler'
import { migrateSettings, SCHEMA_VERSION } from './core/migrate'
import { clampFocusSettings, parseFocusCmd, parseRemindCmd } from './core/ipc'
import { FocusService } from './focusService'
import { ReminderService } from './reminderService'
import { SystemService } from './systemService'
import { installProcessHandlers, log, logFolder, markSessionEnd, markSessionStart, watchWindow } from './crashRecovery'
import { isHex, parseCharacter, parseCharacterFile, parseCharacterList, parseCoat, parseOutfit, serializeCharacter } from './core/character'
import { MAX_CHARACTERS, type Character } from './shared/types'
import { readFileSync, writeFileSync } from 'node:fs'
import { parseSeason } from './core/season'
import { ROAM_FREQS } from './core/roam'
import { initPlayerData } from './playerData'
import { endRoam, flyDesk, initPlayWindows, recallRoam, roamWindow, showDeskAt, startRoam, stageWindows, warmDesk } from './playWindows'
import { fitBounds, homeOf, resolveHome, sameRect, type DisplayInfo } from './core/display'
import trayIconPath from '../resources/tray.ico?asset'
import appIconPath from '../resources/icon.png?asset'

// ── storage: backup, corruption recovery, versioned migration ──
let upgrading = false // settings from an earlier version exist, so no first-run welcome
function openStore(): Store<Settings> {
  const file = join(app.getPath('userData'), 'config.json')
  try { upgrading = existsSync(file) && !readFileSync(file, 'utf8').includes('"onboarded"') } catch { /* unreadable: treated as new */ }
  try {
    if (existsSync(file)) copyFileSync(file, join(app.getPath('userData'), 'config.backup.json')) // one backup per launch
  } catch { /* backup is best-effort */ }
  try {
    return new Store<Settings>({ defaults: DEFAULT_SETTINGS })
  } catch {
    // unreadable / corrupted JSON: keep the broken file for inspection and start from defaults
    try { renameSync(file, file + '.corrupt-' + Date.now()) } catch { /* ignore */ }
    return new Store<Settings>({ defaults: DEFAULT_SETTINGS })
  }
}
const store = openStore()
if (upgrading) store.set('onboarded', true)
{
  const m = migrateSettings(store.store, DEFAULT_SETTINGS)
  if (m.fromVersion < SCHEMA_VERSION || m.repaired.length) store.set(m.settings)
}

const bus = new EventBus<AppEvents>()
const scheduler = new Scheduler()
let focus: FocusService | null = null
let reminders: ReminderService | null = null
let system: SystemService | null = null
installProcessHandlers()
const crashedBefore = markSessionStart()
let quickWin: BrowserWindow | null = null

let pet: BrowserWindow | null = null
let settingsWin: BrowserWindow | null = null
let tray: Tray | null = null
let media: MediaKind = 'none'
const mediaWatcher = new MediaWatcher((m) => {
  media = m
  for (const w of [pet, settingsWin, quickWin]) if (w && !w.isDestroyed()) w.webContents.send('media', m)
})

// ───────────────────────── helpers ─────────────────────────

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

function petSize() {
  const s = store.get('scale')
  return { width: Math.round(BASE_W * s), height: Math.round(BASE_H * s) }
}

function displaysInfo(): DisplayInfo[] {
  return screen.getAllDisplays().map((d) => ({ id: d.id, bounds: d.bounds, workArea: d.workArea }))
}

function defaultBounds() {
  const { width, height } = petSize()
  const wa = screen.getPrimaryDisplay().workArea
  return { x: wa.x + wa.width - width - 40, y: wa.y + wa.height - height - 10, width, height }
}

/** Remembers where the cat is: exact position plus which monitor it lives on. */
function savePosition(x: number, y: number) {
  const { width, height } = petSize()
  store.set('position', { x, y })
  store.set('home', homeOf({ x, y, width, height }, displaysInfo()))
}

function initialBounds() {
  const { width, height } = petSize()
  const saved = store.get('position')
  const ds = displaysInfo()
  if (saved) {
    // fitBounds keeps it as is when visible, otherwise moves it into the nearest monitor
    const r = fitBounds({ x: Math.round(saved.x), y: Math.round(saved.y), width, height }, ds)
    return r
  }
  return defaultBounds()
}

let displaced = false // the cat was moved away because its monitor disappeared
/** Monitors were plugged/unplugged, rearranged or rescaled: keep the cat visible and on its own monitor. */
function onDisplaysChanged() {
  bus.emit('system:displays', {})
  if (!pet || pet.isDestroyed() || drag) return
  const size = petSize()
  const b = pet.getBounds()
  const ds = displaysInfo()
  const back = displaced ? resolveHome(store.get('home'), size, ds) : null
  const fitted = fitBounds({ x: b.x, y: b.y, width: size.width, height: size.height }, ds)
  const target = back ?? fitted
  if (back) displaced = false
  else if (!sameRect(fitted, { x: b.x, y: b.y, width: size.width, height: size.height })) displaced = true
  if (!sameRect(target, b)) { pet.setBounds(target); log('display', `cat moved to ${target.x},${target.y}`) }
}

function loadPage(win: BrowserWindow, page: 'index' | 'settings' | 'quick' | 'desk' | 'roam') {
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (!app.isPackaged && devUrl) void win.loadURL(`${devUrl}/${page}.html`)
  else void win.loadFile(join(__dirname, `../renderer/${page}.html`))
}

const webPrefs = () => ({
  preload: join(__dirname, '../preload/index.js'),
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
  spellcheck: false
})

// ───────────────────── network lockdown ─────────────────────

function lockDownNetwork() {
  const ses = session.defaultSession
  ses.webRequest.onBeforeRequest((details, cb) => {
    const u = details.url
    const local =
      u.startsWith('file://') || u.startsWith('devtools://') || u.startsWith('data:') || u.startsWith('blob:')
    // The Vite dev server is only reachable in `npm run dev`.
    const dev = !app.isPackaged && /^(https?|wss?):\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(u)
    cb({ cancel: !(local || dev) })
  })
  ses.setPermissionRequestHandler((_wc, _perm, done) => done(false))
  ses.setSpellCheckerEnabled(false) // otherwise Chromium may fetch a dictionary from the internet
  app.on('web-contents-created', (_e, wc) => {
    wc.on('will-navigate', (ev) => ev.preventDefault())
    wc.setWindowOpenHandler(() => ({ action: 'deny' }))
  })
}

// ───────────────────── settings plumbing ─────────────────────

function sanitize(p: Partial<Settings>): Partial<Settings> {
  const out: Partial<Settings> = {}
  for (const k of Object.keys(p) as (keyof Settings)[]) {
    if (!(k in DEFAULT_SETTINGS)) continue
    ;(out as Record<string, unknown>)[k] = p[k]
  }
  if (out.scale !== undefined) out.scale = clamp(Number(out.scale) || 1, 0.3, 2.2)
  if (out.opacity !== undefined) out.opacity = clamp(Number(out.opacity) || 1, 0.3, 1)
  if (out.fat !== undefined) out.fat = clamp(Number(out.fat) || 0, 0, 1)
  if (out.faceFat !== undefined) out.faceFat = clamp(Number(out.faceFat) || 0, 0, 1)
  if (out.lang !== undefined && !isLang(out.lang)) delete out.lang
  for (const k of ['catSleepMouseMin', 'catSleepPlayMin'] as const) {
    if (out[k] !== undefined) out[k] = Math.min(180, Math.max(0, Math.round(Number(out[k]) || 0)))
  }
  if (out.behavior !== undefined && out.behavior !== 'monitor' && out.behavior !== 'cat') delete out.behavior
  if (out.volume !== undefined) out.volume = clamp(Number(out.volume) || 0, 0, 1)
  clampFocusSettings(out as Record<string, unknown>)
  delete out.schemaVersion
  for (const k of ['autoDetect', 'detectMusic', 'detectVideo', 'catVoice'] as const) {
    if (out[k] !== undefined) out[k] = !!out[k]
  }
  if (out.meowStyle !== undefined && out.meowStyle !== 'custom' && !(MEOW_STYLES as readonly string[]).includes(out.meowStyle)) delete out.meowStyle
  // Character Studio: everything is validated, nothing unknown is stored
  for (const k of ['hat', 'glasses', 'neck', 'cloth'] as const) {
    if (out[k] !== undefined) { const o = parseOutfit({ [k]: out[k] }); out[k] = o[k] as never }
  }
  if (out.accColor !== undefined && !isHex(out.accColor)) delete out.accColor
  if (out.seasonal !== undefined) out.seasonal = !!out.seasonal
  if (out.characters !== undefined) out.characters = parseCharacterList(out.characters, MAX_CHARACTERS)
  if (out.customCoats !== undefined) out.customCoats = (Array.isArray(out.customCoats) ? out.customCoats : []).map(parseCoat).filter((c): c is NonNullable<typeof c> => !!c).slice(0, 40)
  if (out.draftCoat !== undefined && out.draftCoat !== null) { const c = parseCoat(out.draftCoat); if (c) out.draftCoat = c; else delete out.draftCoat }
  if (out.season !== undefined && !parseSeason(out.season)) delete out.season
  if (out.roam !== undefined && !(ROAM_FREQS as readonly string[]).includes(out.roam)) delete out.roam
  for (const k of ['seasonDesktop'] as const) if (out[k] !== undefined) out[k] = !!out[k]
  delete out.home // managed by the app, never by the renderer
  delete out.progress
  if (out.userName !== undefined) out.userName = String(out.userName).replace(/[\u0000-\u001f|{}]/g, '').trim().slice(0, 24)
  for (const k of ['onboarded', 'achievementsOn', 'dialogue', 'soundOn', 'globalInput'] as const) if (out[k] !== undefined) out[k] = !!out[k]
  if (out.fsMode !== undefined && !['off', 'quiet', 'hide'].includes(out.fsMode)) delete out.fsMode
  for (const k of ['batterySaver', 'welcomeBack'] as const) if (out[k] !== undefined) out[k] = !!out[k]
  if (out.meowFreq !== undefined) out.meowFreq = clamp(Math.round(Number(out.meowFreq) || 0), 0, 2)
  return out
}

function broadcast() {
  const s = store.store
  for (const w of [pet, settingsWin, quickWin, ...stageWindows()]) if (!w?.isDestroyed()) w?.webContents.send('settings', s)
}

function applyPatch(raw: Partial<Settings>): Settings {
  const p = sanitize(raw)
  store.set(p)
  if ('globalInput' in p) syncInput()
  if ('quietOn' in p || 'dnd' in p || 'lang' in p || 'focusMin' in p) rebuildTrayMenu()
  if ('scale' in p || 'roam' in p || p.locked !== undefined) endRoam()
  if ('scale' in p) resizePet()
  if ('autoDetect' in p) syncMedia()
  if ('fsMode' in p || 'batterySaver' in p) system?.settingsChanged()
  if ('autoLaunch' in p) applyAutoLaunch()
  if ('locked' in p || 'privacy' in p || 'lang' in p) rebuildTrayMenu()
  if ('lang' in p && settingsWin && !settingsWin.isDestroyed()) settingsWin.setTitle(t(store.get('lang'), 'win_title'))
  broadcast()
  return store.store
}

function syncMedia() {
  if (store.get('autoDetect')) mediaWatcher.start()
  else mediaWatcher.stop()
}

/** Keep the cat's bottom-centre fixed when the size changes. */
function resizePet() {
  if (!pet || pet.isDestroyed()) return
  const b = pet.getBounds()
  const { width, height } = petSize()
  const x = Math.round(b.x + b.width / 2 - width / 2)
  const y = Math.round(b.y + b.height - height)
  pet.setBounds({ x, y, width, height })
  savePosition(x, y)
}

function applyAutoLaunch() {
  if (!app.isPackaged) return // only meaningful for the installed .exe
  // For the portable build the real exe path is in PORTABLE_EXECUTABLE_FILE (execPath is a temp copy).
  const exe = process.env['PORTABLE_EXECUTABLE_FILE'] || process.execPath
  app.setLoginItemSettings({ openAtLogin: store.get('autoLaunch'), path: exe, args: [] })
}

// ───────────────────────── pet window ─────────────────────────

function createPet() {
  const b = initialBounds()
  pet = new BrowserWindow({
    ...b,
    transparent: true,
    frame: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    hasShadow: false,
    alwaysOnTop: true,
    skipTaskbar: true, // lives only in the tray, never as a taskbar button
    focusable: false, // clicking the cat must never steal focus from what you're typing in
    show: false,
    backgroundColor: '#00000000',
    icon: nativeImage.createFromPath(appIconPath),
    webPreferences: { ...webPrefs(), autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false }
  })
  pet.setAlwaysOnTop(true, 'screen-saver') // stays above borderless-fullscreen games
  pet.setIgnoreMouseEvents(true, { forward: true }) // renderer toggles this on hover (click-through by default)
  loadPage(pet, 'index')
  watchWindow(pet, 'cat window')
  pet.webContents.on('did-finish-load', () => { if (system && pet && !pet.isDestroyed()) pet.webContents.send('system', system.view()) })
  pet.once('ready-to-show', () => pet?.showInactive())
  pet.on('show', () => notifyVisible(true))
  pet.on('hide', () => { endRoam(); notifyVisible(false) })
  pet.on('closed', () => { pet = null })
}

function notifyVisible(v: boolean) {
  if (pet && !pet.isDestroyed()) pet.webContents.send('visible', v)
  rebuildTrayMenu()
  v ? startPoll() : stopPoll()
}

function toggleVisible() {
  if (!pet) return
  pet.isVisible() ? pet.hide() : pet.showInactive()
}

// Windows can treat a transparent always-on-top overlay as "covered" and stop painting/ticking it, which
// shows up as a cat that stops reacting after a while. Turn that detection and background throttling off.
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion')
app.commandLine.appendSwitch('disable-renderer-backgrounding')
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')

let hiddenBySystem = false // the cat was hidden because a full-screen app is running
let ignoreNow = true
function applyIgnore() {
  if (pet && !pet.isDestroyed()) pet.setIgnoreMouseEvents(ignoreNow, ignoreNow ? { forward: true } : undefined)
}

// Self-heal: the renderer saw a real click on the cat that never reached the window, i.e. Windows
// left the window click-through. Re-create the window's input state. A second call within 3 s means
// the light fix didn't help, so hide/show the window as well.
let lastHeal = 0
let healTimes: number[] = []
let lastHardHeal = 0
function healClicks() {
  if (!pet || pet.isDestroyed()) return
  const now = Date.now()
  ignoreNow = false
  pet.setIgnoreMouseEvents(true, { forward: true })
  pet.setIgnoreMouseEvents(false)
  pet.setAlwaysOnTop(false)
  pet.setAlwaysOnTop(true, 'screen-saver')
  pet.moveTop()
  // Hiding/showing the window makes the cat blink, so it is the last resort: only when the light fix
  // failed 3 times within 12 s, and at most every 30 s. (Dragging no longer depends on it, see pet.ts.)
  healTimes = healTimes.filter((t) => now - t < 12000)
  healTimes.push(now)
  if (healTimes.length >= 3 && now - lastHardHeal > 30000) {
    lastHardHeal = now
    healTimes = []
    log('heal', 'window stayed click-through, re-showing it')
    pet.hide(); pet.showInactive(); pet.setIgnoreMouseEvents(false)
  }
  lastHeal = now
}

function resetPosition() {
  if (!pet) return
  const b = defaultBounds()
  pet.setBounds(b)
  savePosition(b.x, b.y)
  displaced = false
  pet.showInactive()
}

// Keep the window on top of fullscreen apps that grab the topmost slot.
setInterval(() => {
  if (pet && !pet.isDestroyed() && pet.isVisible()) {
    pet.setAlwaysOnTop(true, 'screen-saver')
    pet.moveTop()
    applyIgnore() // re-asserting the z-order can reset the click-through flags on Windows
  }
}, 5000)

// ──────────────── cursor polling (eye tracking) ────────────────
// Electron gives us the cursor position in DIP for the whole virtual desktop, so multi-monitor and
// display scaling work: we send it relative to the pet window's top-left corner.

let pollMs = 16
function setPollRate(ms: number) { if (ms === pollMs) return; pollMs = ms; if (pollTimer) startPoll() }
let pollTimer: NodeJS.Timeout | null = null
let lastCur = { x: -1e9, y: -1e9 }

function pollCursor() {
  if (!pet || pet.isDestroyed()) return
  const p = screen.getCursorScreenPoint()
  if (p.x === lastCur.x && p.y === lastCur.y) return
  lastCur = p
  const b = pet.getBounds()
  pet.webContents.send('cursor', { x: p.x - b.x, y: p.y - b.y })
  const r = roamWindow()
  if (r && !r.isDestroyed()) { const rb = r.getBounds(); r.webContents.send('cursor', { x: p.x - rb.x, y: p.y - rb.y }) }
}
function startPoll() { stopPoll(); pollTimer = setInterval(pollCursor, pollMs) }
function stopPoll() { if (pollTimer) clearInterval(pollTimer); pollTimer = null }

// ───────────────────────── dragging ─────────────────────────

let drag: { dx: number; dy: number; w: number; h: number; sx: number; sy: number; origin: Electron.Rectangle; lifted: boolean; timer: NodeJS.Timeout } | null = null

// Watchdog: the cat window reports 'alive' every 2 s. Silence for 15 s while it should be running
// means its renderer is frozen: reload it (the same rate limit as crash recovery applies).
let lastAlive = Date.now()
setInterval(() => {
  if (!pet || pet.isDestroyed() || !pet.isVisible() || pet.webContents.isLoading()) { lastAlive = Date.now(); return }
  if (Date.now() - lastAlive > 15000) {
    lastAlive = Date.now()
    log('watchdog', 'cat window sent no heartbeat for 15 s, reloading it')
    pet.webContents.reloadIgnoringCache()
  }
}, 5000)

function startDrag(raw?: unknown) {
  if (!pet) return
  stopDrag(false)
  endRoam()
  const c = screen.getCursorScreenPoint()
  const b = pet.getBounds()
  const started = Date.now()
  const timer = setInterval(() => {
    if (!pet || !drag) return
    if (Date.now() - started > 120000) { stopDrag(); return } // safety: a lost mouse-up must never leave the cat glued to the cursor
    const p = screen.getCursorScreenPoint()
    if (!drag.lifted) {
      if (Math.hypot(p.x - drag.sx, p.y - drag.sy) < 6 && !grab) return // a click, not a drag
      drag.lifted = true
      showDeskAt(drag.origin) // the keyboard and mouse stay behind for now
      pet.webContents.send('drag', 'lift')
      pet.moveTop()
    }
    pet.setBounds({ x: p.x - drag.dx, y: p.y - drag.dy, width: drag.w, height: drag.h })
  }, 8)
  // a pull from the head or tail keeps the original grab spot under the cursor
  const g = raw as { x?: unknown; y?: unknown } | undefined
  const grab = g && typeof g.x === 'number' && typeof g.y === 'number' && g.x >= 0 && g.y >= 0 && g.x <= b.width && g.y <= b.height ? { x: g.x, y: g.y } : null
  drag = { dx: Math.round(grab?.x ?? c.x - b.x), dy: Math.round(grab?.y ?? c.y - b.y), w: b.width, h: b.height, sx: c.x, sy: c.y, origin: b, lifted: false, timer }
}

function stopDrag(save = true) {
  if (!drag) return
  clearInterval(drag.timer)
  const { lifted, origin } = drag
  drag = null
  if (save && pet) {
    const b = pet.getBounds()
    const fit = fitBounds(b, displaysInfo()) // never leave the cat parked on a place nobody can see
    if (!sameRect(fit, b)) pet.setBounds(fit)
    displaced = false
    savePosition(fit.x, fit.y) // remembered for the next launch
    if (lifted) {
      pet.webContents.send('drag', 'drop')
      flyDesk(origin, fit, () => { if (pet && !pet.isDestroyed()) pet.webContents.send('drag', 'landed') })
    }
  } else if (lifted && pet) { pet.webContents.send('drag', 'drop'); pet.webContents.send('drag', 'landed') }
}

// ─────────────────────── settings window ───────────────────────

/** Quick Actions panel: small frameless window near the cursor (tray click / right-click on the cat). */
function toggleQuick() {
  if (quickWin && !quickWin.isDestroyed() && quickWin.isVisible()) { quickWin.hide(); return }
  const W = 340, H = 700
  if (!quickWin || quickWin.isDestroyed()) {
    quickWin = new BrowserWindow({
      width: W, height: H, show: false, frame: false, resizable: false, maximizable: false, minimizable: false, fullscreenable: false,
      skipTaskbar: true, alwaysOnTop: true, backgroundColor: '#17181c', icon: nativeImage.createFromPath(appIconPath), webPreferences: webPrefs()
    })
    quickWin.setMenu(null)
    watchWindow(quickWin, 'quick panel')
    quickWin.setAlwaysOnTop(true, 'screen-saver') // same level as the cat window, otherwise the cat covers the panel
    quickWin.on('blur', () => { if (quickWin && !quickWin.isDestroyed() && !quickWin.webContents.isDevToolsOpened()) quickWin.hide() })
    quickWin.on('closed', () => { quickWin = null })
    loadPage(quickWin, 'quick')
  }
  const pt = screen.getCursorScreenPoint()
  const wa = screen.getDisplayNearestPoint(pt).workArea
  const h = Math.min(H, wa.height - 16)
  quickWin.setBounds({
    width: W, height: h,
    x: Math.min(Math.max(pt.x - W / 2, wa.x + 8), wa.x + wa.width - W - 8),
    y: Math.min(Math.max(pt.y - h - 12 < wa.y ? pt.y + 12 : pt.y - h - 12, wa.y + 8), wa.y + wa.height - h - 8)
  })
  quickWin.show()
  quickWin.setAlwaysOnTop(true, 'screen-saver')
  quickWin.moveTop()
  quickWin.focus()
}

function openSettings() {
  if (settingsWin && !settingsWin.isDestroyed()) {
    settingsWin.show()
    settingsWin.focus()
    return
  }
  settingsWin = new BrowserWindow({
    width: 900,
    height: 680,
    minWidth: 640,
    minHeight: 480,
    title: t(store.get('lang'), 'win_title'),
    backgroundColor: '#17181c',
    autoHideMenuBar: true,
    icon: nativeImage.createFromPath(appIconPath),
    webPreferences: webPrefs()
  })
  settingsWin.setMenu(null)
  watchWindow(settingsWin, 'settings')
  loadPage(settingsWin, 'settings')
  settingsWin.on('closed', () => { settingsWin = null })
}

let inputOn = false
function syncInput() {
  const want = store.get('globalInput')
  if (want && !inputOn) {
    inputOn = true
    startInput({
      key: (down, code) => sendPet('key', { t: down ? 1 : 0, c: code }),
      mouse: (m) => {
        if (m.t === 'up' && m.b === 1) stopDrag() // a window drag ends on the global mouse-up
        sendPet('mouse', m)
      }
    })
  } else if (!want && inputOn) { inputOn = false; stopInput() }
}
function sendPet(ch: string, payload: unknown) {
  if (pet && !pet.isDestroyed() && pet.isVisible()) pet.webContents.send(ch, payload)
}
function sendAll(ch: string, payload: unknown) {
  for (const w of [pet, settingsWin, quickWin]) if (w && !w.isDestroyed()) w.webContents.send(ch, payload)
}

// ───────────────────────── tray ─────────────────────────

function focusMenu(L: Settings['lang']): Electron.MenuItemConstructorOptions[] {
  const st = focus?.engine.state
  const idle = !st || st.phase === 'idle'
  const items: Electron.MenuItemConstructorOptions[] = []
  if (idle) items.push({ label: t(L, 'tray_focus_start'), click: () => focus?.cmd({ t: 'start' }) })
  else {
    items.push(st.running ? { label: t(L, 'tray_focus_pause'), click: () => focus?.cmd({ t: 'pause' }) } : { label: t(L, 'tray_focus_resume'), click: () => focus?.cmd({ t: 'resume' }) })
    items.push({ label: t(L, 'tray_focus_stop'), click: () => focus?.cmd({ t: 'stop' }) })
  }
  items.push({ label: t(L, 'tray_quick'), submenu: [5, 10, 15, 25, 30, 60].map((n) => ({ label: t(L, 'unit_min', { n }), click: () => focus?.cmd({ t: 'quick', minutes: n }) })) })
  return items
}

function rebuildTrayMenu() {
  if (!tray) return
  const s = store.store
  const L = s.lang
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: pet?.isVisible() ? t(L, 'tray_hide') : t(L, 'tray_show'), click: toggleVisible },
      { label: t(L, 'qa_title'), click: toggleQuick },
      { label: t(L, 'tray_settings'), click: openSettings },
      { label: t(L, 'walk_now'), click: () => sendPet('roam', 'request') },
      { type: 'separator' },
      ...focusMenu(L),
      { label: t(L, 'tray_dnd'), type: 'checkbox', checked: s.dnd, click: (i) => applyPatch({ dnd: i.checked }) },
      { type: 'separator' },
      { label: t(L, 'tray_lock'), type: 'checkbox', checked: s.locked, click: (i) => applyPatch({ locked: i.checked }) },
      { label: t(L, 'tray_privacy'), type: 'checkbox', checked: s.privacy, click: (i) => applyPatch({ privacy: i.checked }) },
      { type: 'separator' },
      { label: t(L, 'tray_quit'), click: () => app.quit() }
    ])
  )
}

function createTray() {
  // 16px-class bright icon, visible on dark and light taskbars (Windows scales it for the tray)
  // bright lime badge icon (multi-size .ico): clearly visible on dark AND light tray backgrounds
  let img = nativeImage.createFromPath(trayIconPath)
  if (img.isEmpty()) img = nativeImage.createFromPath(appIconPath).resize({ width: 32, height: 32 })
  tray = new Tray(img)
  tray.setToolTip('LittleCat')
  tray.on('click', toggleQuick)
  tray.on('double-click', toggleVisible)
  rebuildTrayMenu()
}

// ───────────────────────── boot ─────────────────────────

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => openSettings())

  app.whenReady().then(() => {
    app.setAppUserModelId('com.marwin.littlecat')
    lockDownNetwork()
    initPlayWindows({ pet: () => pet, webPrefs, loadPage, watch: watchWindow, settings: () => store.store })
    createPet()
    createTray()
    setTimeout(warmDesk, 2500) // ready before the first drag
    ipcMain.on('roam:start', () => startRoam())
    ipcMain.on('roam:recall', () => recallRoam())
    ipcMain.on('roam:stop', () => endRoam())
    ipcMain.on('roam:walkNow', () => { quickWin?.hide(); sendPet('roam', 'request') })
    if (crashedBefore) log('session', 'recovered after an unclean exit')
    screen.on('display-added', onDisplaysChanged)
    screen.on('display-removed', onDisplaysChanged)
    screen.on('display-metrics-changed', onDisplaysChanged)
    applyAutoLaunch()
    startPoll()

    syncInput()

    // Refresh the native hooks every 30 s: if Windows dropped them, keys start arriving again.
    setInterval(() => { if (pet && !pet.isDestroyed() && inputOn) restartInput() }, 30000)

    // focus engine + system events
    focus = new FocusService(bus, scheduler, () => store.store, sendAll)
    for (const ev of ['focus:started', 'focus:paused', 'focus:resumed', 'focus:break-started', 'focus:stopped', 'focus:completed'] as const) bus.on(ev, () => rebuildTrayMenu())
    rebuildTrayMenu()
    let suspendedAt = 0
    powerMonitor.on('suspend', () => { suspendedAt = Date.now(); bus.emit('system:suspend', {}) })
    powerMonitor.on('resume', () => { bus.emit('system:resume', { sleptMs: suspendedAt ? Date.now() - suspendedAt : 0 }); scheduler.resync() }) // timers that came due during sleep run now
    powerMonitor.on('lock-screen', () => bus.emit('system:lock', {}))
    powerMonitor.on('unlock-screen', () => bus.emit('system:unlock', {}))
    reminders = new ReminderService(bus, scheduler, () => store.store, sendAll, () => { const st = focus?.engine.state; return !!st && st.phase === 'focus' && st.running }, toggleQuick)
    ipcMain.handle('remind:get', () => reminders?.view())
    ipcMain.handle('remind:cmd', (_e, raw: unknown) => {
      const c = parseRemindCmd(raw, Date.now())
      return c && reminders ? reminders.cmd(c) : reminders?.view()
    })
    const extras = initPlayerData({
      get: () => store.store,
      save: (p) => { store.set(p) }, // counters only: no need to redraw every window
      apply: applyPatch,
      say: (m) => sendPet('say', m),
      parent: () => (settingsWin && !settingsWin.isDestroyed() ? settingsWin : null),
      reminders: () => reminders?.view(),
      remind: (c) => { reminders?.cmd(c) },
      focusTodayMs: () => focus?.view().stats.todayMs ?? 0
    })
    bus.on('focus:completed', () => extras.count('focus'))
    if (!store.get('onboarded')) openSettings()
    system = new SystemService(bus, scheduler, () => store.store, sendAll, (hidden) => {
      if (!pet || pet.isDestroyed()) return
      if (hidden) { if (pet.isVisible()) { hiddenBySystem = true; pet.hide() } }
      else if (hiddenBySystem) { hiddenBySystem = false; pet.showInactive() }
    }, setPollRate)
    ipcMain.handle('char:export', async (_e, raw: unknown) => {
      try {
        const c = parseCharacter(raw)
        if (!c) return { ok: false, error: 'Invalid character' }
        const parent = settingsWin && !settingsWin.isDestroyed() ? settingsWin : undefined
        const opts = { title: t(store.get('lang'), 'dlg_char_export'), defaultPath: `${c.name.replace(/[^\p{L}\p{N} ._-]/gu, '')}.littlecat-character.json`, filters: [{ name: 'LittleCat character', extensions: ['json'] }] }
        const r = parent ? await dialog.showSaveDialog(parent, opts) : await dialog.showSaveDialog(opts)
        if (r.canceled || !r.filePath) return { ok: false }
        writeFileSync(r.filePath, serializeCharacter(c), 'utf8')
        return { ok: true }
      } catch (err) { return { ok: false, error: (err as Error).message } }
    })
    ipcMain.handle('char:import', async () => {
      try {
        const parent = settingsWin && !settingsWin.isDestroyed() ? settingsWin : undefined
        const opts = { properties: ['openFile' as const], title: t(store.get('lang'), 'dlg_char_import'), filters: [{ name: 'LittleCat character', extensions: ['json'] }] }
        const r = parent ? await dialog.showOpenDialog(parent, opts) : await dialog.showOpenDialog(opts)
        if (r.canceled || !r.filePaths.length) return { ok: false }
        const buf = readFileSync(r.filePaths[0])
        if (buf.length > 20000) return { ok: false, error: 'File too large' }
        const res = parseCharacterFile(buf.toString('utf8'))
        return res.ok ? { ok: true, character: res.character as Character } : { ok: false, error: res.error }
      } catch (err) { return { ok: false, error: (err as Error).message } }
    })
    ipcMain.on('app:openLogs', () => { void shell.openPath(logFolder()) })
    ipcMain.on('quick:open', () => toggleQuick())
    ipcMain.on('quick:action', (_e, a: unknown) => {
      if (a === 'settings') { quickWin?.hide(); openSettings() }
      else if (a === 'toggleCat') toggleVisible()
      else if (a === 'quit') app.quit()
    })
    ipcMain.handle('focus:get', () => focus?.view())
    ipcMain.handle('focus:cmd', (_e, raw: unknown) => {
      const c = parseFocusCmd(raw)
      return c && focus ? focus.cmd(c) : focus?.view()
    })
    ipcMain.handle('focus:clear', () => focus?.clearHistory())

    ipcMain.handle('settings:get', () => store.store)
    ipcMain.handle('settings:set', (_e, patch: Partial<Settings>) => {
      const { customMeows: _ignored, ...rest } = patch // the list is managed only by the import handlers below
      return applyPatch(rest)
    })
    syncMedia()
    ipcMain.handle('media:get', () => media)
    ipcMain.handle('meow:import', async () => {
      try {
        const parent = settingsWin && !settingsWin.isDestroyed() ? settingsWin : undefined
        const opts = { properties: ['openFile' as const, 'multiSelections' as const], title: t(store.get('lang'), 'dlg_meow'), filters: [{ name: 'Audio', extensions: ['wav', 'mp3', 'ogg'] }] }
        const r = parent ? await dialog.showOpenDialog(parent, opts) : await dialog.showOpenDialog(opts)
        if (r.canceled || !r.filePaths.length) return { ok: false }
        const res = importMeowFiles(r.filePaths, store.get('customMeows'))
        if (!res.added) return { ok: false, error: 'No usable files (wav / mp3 / ogg, up to 2 MB each, max 12).' }
        applyPatch({ customMeows: res.list, meowStyle: 'custom' })
        return { ok: true, count: res.added }
      } catch (err) {
        return { ok: false, error: (err as Error).message }
      }
    })
    ipcMain.handle('meow:clear', () => {
      clearMeowFiles()
      applyPatch({ customMeows: [], ...(store.get('meowStyle') === 'custom' ? { meowStyle: 'classic' } : {}) })
    })
    ipcMain.handle('meow:get', (_e, id: string) => readMeow(String(id)))
    ipcMain.on('pet:ignore', (_e, ignore: boolean) => {
      ignoreNow = ignore
      applyIgnore()
    })
    ipcMain.on('pet:dragStart', (_e, grab: unknown) => startDrag(grab))
    ipcMain.on('pet:dragStop', () => stopDrag())
    ipcMain.on('pet:alive', () => { lastAlive = Date.now() })
    ipcMain.on('pet:heal', healClicks)
    ipcMain.on('pet:sleeping', (_e, sleeping: boolean) => {
      pollMs = sleeping ? 60 : 16 // fewer wake-ups while the cat sleeps
      if (pet?.isVisible()) startPoll()
    })
    ipcMain.handle('sound:import', async (_e, kind: 'folder' | 'zip') => {
      try {
        const parent = settingsWin && !settingsWin.isDestroyed() ? settingsWin : undefined
        const opts = kind === 'folder'
          ? { properties: ['openDirectory' as const], title: t(store.get('lang'), 'dlg_folder') }
          : { properties: ['openFile' as const], title: t(store.get('lang'), 'dlg_zip'), filters: [{ name: 'Sound pack', extensions: ['zip'] }] }
        const r = parent ? await dialog.showOpenDialog(parent, opts) : await dialog.showOpenDialog(opts)
        if (r.canceled || !r.filePaths[0]) return { ok: false }
        const info = kind === 'folder' ? importFolder(r.filePaths[0]) : importZip(r.filePaths[0])
        applyPatch({ soundPacks: [...store.get('soundPacks'), info], soundProfile: 'pack:' + info.id })
        return { ok: true, id: info.id }
      } catch (err) {
        return { ok: false, error: (err as Error).message }
      }
    })
    ipcMain.handle('sound:delete', (_e, id: string) => {
      deletePack(id)
      const left = store.get('soundPacks').filter((p) => p.id !== id)
      applyPatch({ soundPacks: left, ...(store.get('soundProfile') === 'pack:' + id ? { soundProfile: 'cream' } : {}) })
    })
    ipcMain.handle('sound:get', (_e, id: string) => readPack(id))
    ipcMain.handle('app:version', () => app.getVersion())
    ipcMain.on('app:openGithub', () => { void shell.openExternal('https://github.com/TheMarwin/LittleCat') })
    ipcMain.on('app:openSettings', openSettings)
    ipcMain.on('app:resetPosition', resetPosition)
    ipcMain.on('app:quit', () => app.quit())
  })

  app.on('window-all-closed', () => { /* keep living in the tray */ })
  app.on('before-quit', () => {
    stopDrag()
    stopInput()
    stopPoll()
    mediaWatcher.stop()
    system?.dispose()
    scheduler.dispose()
    markSessionEnd()
  })
}
