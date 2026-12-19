// Pet window entry: wires settings, input, audio and the cat together, runs the render loop and
// handles the "click-through except on the cat" behaviour.
import './style.css'
import { BASE_W, resolveCoat, type FocusView, type MediaKind, type Settings, type SystemView } from '../shared/types'
import { effectiveOutfit } from '../core/character'
import { Companion, type Context, type Personality } from '../core/companion'
import { EventBus } from '../core/eventBus'
import type { AppEvents } from '../core/events'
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
  state: (s) => api.reportSleeping(s === 'sleep'),
  pickAct: () => companion.pick(ctxNow()),
  actDelay: () => companion.delayScale(ctxNow()),
  petReact: (k) => say(k === 'melt' ? 'say_melt' : 'say_enough'),
  voice: (ev) => {
    if (!settings?.catVoice) return
    const v = settings.volume
    if (ev === 'yowl') cat.meowAnim(sfx.meow(v, 'demand', 1.35))
    else if (ev === 'hiss') sfx.hiss(v)
    else if (ev === 'growl') sfx.startGrowl(v)
    else sfx.stopGrowl()
  }
})

// ── companion engine: mood, energy, personality (pure logic in core/companion.ts) ──
const bus = new EventBus<AppEvents>()
const companion = new Companion(bus)
let focusView: FocusView | null = null
let lastInteractAt = performance.now()
function ctxNow(): Context {
  const f = focusView
  return {
    focus: f && f.phase === 'focus' && f.running ? 'focus' : f && f.phase !== 'idle' && f.phase !== 'focus' ? 'break' : 'none',
    media: mediaNow,
    userIdleMs: input.idleMs(performance.now()),
    hour: new Date().getHours(),
    sinceInteractionMs: performance.now() - lastInteractAt,
    asleep: cat.state === 'sleep'
  }
}
bus.on('companion:mood-changed', (e) => cat.setMood(e.mood))
setInterval(() => {
  if (!settings || !visible) return
  companion.update(1, ctxNow())
  cat.setMood(companion.state.mood)
  setMoodState(companion.state.mood, companion.state.energy)
}, 1000)
let moodNow = { mood: 'relaxed', energy: 0.8 }
function setMoodState(mood: string, energy: number) { moodNow = { mood, energy } }
;(window as unknown as { __mood?: () => typeof moodNow }).__mood = () => moodNow

// ── speech bubble, focus countdown and chime ──
const bubbleEl = document.getElementById('bubble') as HTMLElement
const badgeEl = document.getElementById('focusBadge') as HTMLElement
let bubbleTimer = 0
let lastBubbleAt = 0
function say(key: Parameters<typeof t>[1], force = false) {
  const now = performance.now()
  if (!settings?.dialogue || (!force && now - lastBubbleAt < 90000)) return // never chatty: at most one every 90 s unless it's about the timer
  lastBubbleAt = now
  bubbleEl.textContent = t(settings.lang, key)
  bubbleEl.classList.add('on')
  clearTimeout(bubbleTimer)
  bubbleTimer = window.setTimeout(() => bubbleEl.classList.remove('on'), 5000)
}
function sayText(text: string) {
  lastBubbleAt = performance.now()
  bubbleEl.textContent = text
  bubbleEl.classList.add('on')
  clearTimeout(bubbleTimer)
  bubbleTimer = window.setTimeout(() => bubbleEl.classList.remove('on'), 9000)
}
const fmt = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
function drawBadge() {
  const f = focusView
  if (!f || f.phase === 'idle' || !settings?.focusBadge) { badgeEl.classList.remove('on', 'paused'); return }
  const rem = f.running ? f.endsAt - Date.now() : f.remainingMs
  badgeEl.textContent = `${f.phase === 'focus' ? '🍅' : '☕'} ${fmt(rem)}`
  badgeEl.classList.toggle('on', f.running)
  badgeEl.classList.toggle('paused', !f.running)
}
setInterval(drawBadge, 500)
function applyFocus(v: FocusView) {
  const prev = focusView
  focusView = v
  cat.setFocus(v.phase === 'focus' && v.running)
  if (prev && prev.phase === 'focus' && v.phase !== 'focus' && v.phase !== 'idle') cat.celebrate()
  drawBadge()
}
api.onFocus(applyFocus)
void api.getFocus().then(applyFocus)
api.onSay((m) => {
  if (m.chime && settings) sfx.chime(Math.max(0.35, settings.volume))
  if (m.bubble) {
    if (m.text) sayText(m.text)
    else say(m.kind === 'welcome' ? 'say_welcome' : m.kind === 'focus-done' ? 'say_focus_done' : 'say_break_done', true)
  }
})
// a tired cat sometimes says so (rarely, and only when speech bubbles are on)
setInterval(() => { if (!settings || !visible || cat.state === 'sleep') return
  if (companion.state.energy < 0.3) say('say_tired')
  else if (settings.behavior === 'cat' && performance.now() - lastInteractAt > 20 * 60000) say('say_attention')
}, 120000)

// ── auto-detected activity (music → headphones, video → popcorn) ──
let rawMedia: MediaKind = 'none'
let mediaNow: MediaKind = 'none'
function pushMedia() {
  const s = settings
  const m: MediaKind = !s || !s.autoDetect ? 'none' : rawMedia === 'music' && s.detectMusic ? 'music' : rawMedia === 'video' && s.detectVideo ? 'video' : 'none'
  mediaNow = m
  cat.setMedia(m)
}
api.onMedia((m) => { rawMedia = m; pushMedia() })
void api.getMedia().then((m) => { rawMedia = m; pushMedia() })

// ── cat voice: meows now and then, sometimes purrs on its own ──
let nextVoiceAt = performance.now() + 20000
let lastClickMeow = 0
function voiceGap() {
  const [a, b] = [[90, 240], [35, 110], [12, 45]][settings?.meowFreq ?? 1] ?? [35, 110]
  return (a + Math.random() * (b - a)) * 1000
}
function doMeow() {
  cat.meowAnim(sfx.meow(settings.volume, settings.meowStyle))
}
setInterval(() => {
  const now = performance.now()
  if (!settings || !visible || now < nextVoiceAt) return
  nextVoiceAt = now + voiceGap()
  if (!settings.catVoice || cat.state === 'sleep' || cat.angry || cat.patting) return
  if (Math.random() < 0.75) doMeow()
  else if (settings.purrOn) { sfx.startPurr(settings.volume * 0.7); setTimeout(() => { if (!cat.patting) sfx.stopPurr() }, 3500 + Math.random() * 2500) }
}, 1000)

function applySettings(s: Settings) {
  settings = s
  cat.setLook(resolveCoat(s), s.kbStyle, s.mouseStyle)
  cat.setOutfit(effectiveOutfit({ hat: s.hat, glasses: s.glasses, neck: s.neck, cloth: s.cloth, accColor: s.accColor }, s.seasonal, new Date()))
  cat.setFat(s.fat, s.faceFat)
  sfx.setRandom(s.packRandom)
  sfx.setCustomMeows(s.customMeows.map((m) => m.id), (id) => api.getMeow(id))
  void sfx.setProfile(s.soundProfile, api)
  companion.setPersonality(s.personality as Personality)
  companion.setTimeBased(s.timeBased)
  cat.setOptions({ followMouse: s.followMouse, purrOn: s.purrOn, behavior: s.behavior, sleepMouseMin: s.catSleepMouseMin, sleepPlayMin: s.catSleepPlayMin })
  privacy.update(s)
  pushMedia()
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
let tailGrab = false
function releaseTail() { if (tailGrab) { tailGrab = false; cat.grabTail(false) } }
function setIgnore(v: boolean) {
  if (v === ignoring) return
  ignoring = v
  api.setIgnoreMouse(v)
}
function hitKind(t: EventTarget | null): 'lock' | 'head' | 'body' | 'tail' | null {
  if (!(t instanceof Element)) return null
  if (t.closest('#lockBtn')) return 'lock'
  if (settings?.locked) return null
  const h = t.closest('[data-hit]')
  return h ? (h.getAttribute('data-hit') as 'head' | 'body' | 'tail') : null
}

function applyHover(t: EventTarget | null) {
  const k = hitKind(t)
  document.body.classList.toggle('hovering', k !== null)
  setIgnore(k === null)
}
window.addEventListener('mousemove', (e) => {
  if (e.buttons === 0) { dragging = false; patHeld = false; releaseTail() }
  if (dragging || patHeld || tailGrab) return
  applyHover(e.target)
})
// Hit-testing does NOT rely on Chromium's "forwarded" mouse-move events while the window is
// click-through: on Windows those silently stop arriving after a while (the window then ignores
// every click until restart). Main already polls the cursor, so test what is under it ourselves.
api.onCursor((c) => {
  if (dragging || patHeld || tailGrab) return
  const inside = c.x >= 0 && c.y >= 0 && c.x < window.innerWidth && c.y < window.innerHeight
  applyHover(inside ? document.elementFromPoint(c.x, c.y) : null)
})
// Safety nets: never get stuck "dragging"/"petting", and re-send the current state regularly so
// main and renderer can't drift apart.
setInterval(() => { api.setIgnoreMouse(ignoring) }, 1000)
window.addEventListener('contextmenu', (e) => { e.preventDefault(); if (hitKind(e.target)) api.openQuick() })
window.addEventListener('blur', () => { patHeld = false; releaseTail() }) // the cat window is not focusable, so blur says nothing about a drag
document.addEventListener('mouseleave', () => {
  if (dragging || patHeld || tailGrab) return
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
  if (k === 'head' || k === 'body' || k === 'tail') { lastInteractAt = performance.now(); companion.interact(k === 'head' ? 'pet' : k === 'tail' ? 'tail' : 'poke') }
  if (k === 'head' && Math.random() < 0.12) say('say_pet')
  if (k === 'tail') { tailGrab = true; cat.grabTail(true) }
  else if (k === 'head') { patHeld = true; lastPat = performance.now(); cat.pat(headDir(e)) }
  else if (k === 'body') {
    dragging = true; api.dragStart()
    const n = performance.now()
    if (settings.catVoice && settings.behavior === 'cat' && cat.state !== 'sleep' && n - lastClickMeow > 5000 && Math.random() < 0.25) { lastClickMeow = n; doMeow() }
  }
})
window.addEventListener('pointermove', (e) => {
  if (!patHeld) return
  const now = performance.now()
  if (hitKind(e.target) === 'head' && now - lastPat > 80) { lastPat = now; cat.pat(headDir(e)) }
})
function endPointer() { if (dragging) api.dragStop(); patHeld = false; dragging = false; releaseTail() }
window.addEventListener('pointerup', endPointer)
window.addEventListener('pointercancel', endPointer)
window.addEventListener('pointerdown', () => { lastPointerDownAt = performance.now() }, true)

// ── self-healing clicks ──
// If a real click lands on the cat but the window never receives it (Windows left it click-through),
// we notice through the global hook: re-create the window's input state and handle the click anyway.
let lastPointerDownAt = -1e9
let lastHealedBodyClick = 0
let leftDown = false
api.onMouse((m) => {
  if (m.b === undefined || m.b === 1) { if (m.t === 'down') leftDown = true; else if (m.t === 'up') leftDown = false }
  if (m.t === 'up') { if (dragging) api.dragStop(); dragging = false; patHeld = false; releaseTail(); return }   // never stay stuck in drag/pat
  if (m.t !== 'down' || (m.b !== undefined && m.b !== 1) || settings?.locked || !input.hasCursor) return
  const c = input.cursor
  const k = hitKind(document.elementFromPoint(c.x, c.y))
  if (k !== 'head' && k !== 'body') return
  const t0 = performance.now()
  setTimeout(() => {
    if (lastPointerDownAt > t0 - 150) return          // the window got the click: all fine
    api.healClicks()
    cat.poke()
    // The window never got the click, so also start the interaction ourselves: dragging is done by main
    // from the cursor position and ends on the global mouse-up, it does not need the window to receive events.
    if (k === 'body' && !dragging && leftDown) { dragging = true; api.dragStart() }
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

// ── Windows state: battery saver, lock screen, full-screen apps ──
let sys: SystemView = { frameMs: 0, mute: false, locked: false, onBattery: false, fullscreen: false }
api.onSystem((v) => { sys = v; sfx.setMuted(v.mute); if (v.mute) sfx.stopPurr() })

// heartbeat for the main-process watchdog
setInterval(() => api.alive(), 2000)
api.alive()

// ── render loop ──
let last = performance.now()
function frame(now: number) {
  requestAnimationFrame(frame)
  if (!visible || !settings) return                 // hidden: no animation, no eye-tracking maths
  if (sys.frameMs < 0) return                         // screen locked: nothing to animate
  if (sys.frameMs > 0 && now - last < sys.frameMs - 2) return // battery saver
  if (cat.state === 'sleep' && now - last < 66) return // ~15 fps while asleep
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  cat.update(dt, now)
}

if (demo) (window as unknown as { __cat: Cat }).__cat = cat
api.onVisible((v) => { visible = v; last = performance.now() })
api.onSettings(applySettings)
void api.getSettings().then((s) => { applySettings(s); requestAnimationFrame(frame) })
