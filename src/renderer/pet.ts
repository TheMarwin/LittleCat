// Pet window entry: wires settings, input, audio and the cat together, runs the render loop and
// handles the "click-through except on the cat" behaviour.
import './style.css'
import { BASE_W, resolveCoat, type Settings } from '../shared/types'
import { installShim } from './api-shim'
import { Cat } from './cat'
import { InputTracker } from './input'
import { PrivacyGuard } from './privacy'
import { Sfx } from './audio'
import { isRtl, t } from '../shared/i18n'

const demo = !window.api
if (demo) installShim()
const api = window.api

const stage = document.getElementById('stage') as HTMLElement
const lockBtn = document.getElementById('lockBtn') as HTMLButtonElement
const privacy = new PrivacyGuard()
const sfx = new Sfx()
let settings: Settings
let visible = true

const input = new InputTracker(api, {
  keyDown: (k, repeat) => {
    cat.keyDown(k, repeat)
    if (!repeat && settings?.soundOn && (settings.behavior === 'monitor' || settings.catKeySound)) sfx.click(settings.volume, k.code)
  },
  keyUp: (k) => cat.keyUp(k),
  mouseButton: (d) => cat.mouseButton(d),
  wheel: (dir) => cat.wheel(dir)
})

const cat = new Cat(stage, input, privacy, {
  purr: (on) => (on ? sfx.startPurr(settings.volume) : sfx.stopPurr()),
  state: (s) => api.reportSleeping(s === 'sleep')
})

function applySettings(s: Settings) {
  settings = s
  cat.setLook(resolveCoat(s), s.kbStyle, s.mouseStyle)
  cat.setFat(s.fat, s.faceFat)
  sfx.setRandom(s.packRandom)
  void sfx.setProfile(s.soundProfile, api)
  cat.setOptions({ followMouse: s.followMouse, purrOn: s.purrOn, behavior: s.behavior, sleepMouseMin: s.catSleepMouseMin, sleepPlayMin: s.catSleepPlayMin })
  privacy.update(s)
  document.body.classList.toggle('green', s.greenScreen)
  document.body.classList.toggle('locked', s.locked)
  stage.style.opacity = String(s.opacity)
  lockBtn.title = t(s.lang, s.locked ? 'lock_on' : 'lock_off')
  document.documentElement.lang = s.lang
  document.documentElement.dir = isRtl(s.lang) ? 'rtl' : 'ltr'
  if (!s.purrOn) sfx.stopPurr()
  if (s.locked) setIgnore(true)
  updateScale()
}

function updateScale() { cat.setScale(window.innerWidth / BASE_W) }
window.addEventListener('resize', updateScale)

// ── click-through: the window ignores the mouse except over the cat (or the lock button) ──
let ignoring = true
let dragging = false
let patHeld = false
function setIgnore(v: boolean) {
  if (v === ignoring) return
  ignoring = v
  api.setIgnoreMouse(v)
}
function hitKind(t: EventTarget | null): 'lock' | 'head' | 'body' | null {
  if (!(t instanceof Element)) return null
  if (t.closest('#lockBtn')) return 'lock'
  if (settings?.locked) return null
  const h = t.closest('[data-hit]')
  return h ? (h.getAttribute('data-hit') as 'head' | 'body') : null
}

function applyHover(t: EventTarget | null) {
  const k = hitKind(t)
  document.body.classList.toggle('hovering', k !== null)
  setIgnore(k === null)
}
window.addEventListener('mousemove', (e) => {
  if (e.buttons === 0) { dragging = false; patHeld = false }
  if (dragging || patHeld) return
  applyHover(e.target)
})
// Hit-testing does NOT rely on Chromium's "forwarded" mouse-move events while the window is
// click-through: on Windows those silently stop arriving after a while (the window then ignores
// every click until restart). Main already polls the cursor, so test what is under it ourselves.
api.onCursor((c) => {
  if (dragging || patHeld) return
  const inside = c.x >= 0 && c.y >= 0 && c.x < window.innerWidth && c.y < window.innerHeight
  applyHover(inside ? document.elementFromPoint(c.x, c.y) : null)
})
// Safety nets: never get stuck "dragging"/"petting", and re-send the current state regularly so
// main and renderer can't drift apart.
setInterval(() => { api.setIgnoreMouse(ignoring) }, 1000)
window.addEventListener('blur', () => { dragging = false; patHeld = false })
document.addEventListener('mouseleave', () => {
  if (dragging || patHeld) return
  document.body.classList.remove('hovering')
  setIgnore(true)
})

// ── head pats (click, click-drag, or repeated clicks) and window dragging ──
let lastPat = 0
function headDir(e: MouseEvent) {
  const r = stage.getBoundingClientRect()
  return e.clientX - (r.left + r.width / 2)
}
window.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return
  const k = hitKind(e.target)
  if (k === 'head' || k === 'body') cat.poke()
  if (k === 'head') { patHeld = true; lastPat = performance.now(); cat.pat(headDir(e)) }
  else if (k === 'body') { dragging = true; api.dragStart() }
})
window.addEventListener('pointermove', (e) => {
  if (!patHeld) return
  const now = performance.now()
  if (hitKind(e.target) === 'head' && now - lastPat > 80) { lastPat = now; cat.pat(headDir(e)) }
})
window.addEventListener('pointerup', () => { patHeld = false; dragging = false })
window.addEventListener('pointercancel', () => { patHeld = false; dragging = false })
window.addEventListener('pointerdown', () => { lastPointerDownAt = performance.now() }, true)

// ── self-healing clicks ──
// If a real click lands on the cat but the window never receives it (Windows left it click-through),
// we notice through the global hook: re-create the window's input state and handle the click anyway.
let lastPointerDownAt = -1e9
let lastHealedBodyClick = 0
api.onMouse((m) => {
  if (m.t === 'up') { dragging = false; patHeld = false; return }   // never stay stuck in drag/pat
  if (m.t !== 'down' || (m.b !== undefined && m.b !== 1) || settings?.locked || !input.hasCursor) return
  const c = input.cursor
  const k = hitKind(document.elementFromPoint(c.x, c.y))
  if (k !== 'head' && k !== 'body') return
  const t0 = performance.now()
  setTimeout(() => {
    if (lastPointerDownAt > t0 - 150) return          // the window got the click: all fine
    api.healClicks()
    cat.poke()
    if (k === 'head') {
      const r = stage.getBoundingClientRect()
      cat.pat(c.x - (r.left + r.width / 2))
    } else {
      const now = performance.now()
      if (now - lastHealedBodyClick < 500 && cat.state !== 'sleep') api.openSettings()
      lastHealedBodyClick = now
    }
  }, 90)
})
window.addEventListener('dblclick', (e) => { if (hitKind(e.target) === 'body' && cat.state !== 'sleep') api.openSettings() })
lockBtn.addEventListener('click', () => { void api.setSettings({ locked: !settings.locked }) })

// ── render loop ──
let last = performance.now()
function frame(now: number) {
  requestAnimationFrame(frame)
  if (!visible || !settings) return                 // hidden: no animation, no eye-tracking maths
  if (cat.state === 'sleep' && now - last < 66) return // ~15 fps while asleep
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  cat.update(dt, now)
}

if (demo) (window as unknown as { __cat: Cat }).__cat = cat
api.onVisible((v) => { visible = v; last = performance.now() })
api.onSettings(applySettings)
void api.getSettings().then((s) => { applySettings(s); requestAnimationFrame(frame) })
