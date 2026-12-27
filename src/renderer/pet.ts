// Pet window entry: wires settings, input, audio and the cat together, runs the render loop and
// handles the "click-through except on the cat" behaviour.
import './style.css'
import { BASE_W, resolveCoat, type FocusView, type MediaKind, type Settings, type SystemView } from '../shared/types'
import { effectiveOutfit } from '../core/character'
import { effectiveSeason } from '../core/season'
import { canRoam, roamGap } from '../core/roam'
import { Companion, type Context, type Personality } from '../core/companion'
import { EventBus } from '../core/eventBus'
import type { AppEvents } from '../core/events'
import { installShim } from './api-shim'
import { Cat } from './cat'
import { InputTracker } from './input'
import { PrivacyGuard } from './privacy'
import { Sfx } from './audio'
import { isRtl, line, t } from '../shared/i18n'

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
    if (roaming && settings.behavior === 'monitor') api.playRecall()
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
  api.reportMood(companion.state.mood, companion.state.energy)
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
  const greeting = /^say_(welcome|morning|noon|evening|night)$/.test(key)
  bubbleEl.textContent = (greeting && settings.userName ? settings.userName + (/^(fa|ar)$/.test(settings.lang) ? '، ' : ', ') : '') + line(settings.lang, key)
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

// small talk through the day: a greeting that fits the hour, then now and then a friendly line
let greetedPart = ''
let nextChatAt = performance.now() + 25000
setInterval(() => {
  if (!settings?.dialogue || !visible || performance.now() < nextChatAt || cat.state === 'sleep' || mediaNow !== 'none' || sys.fullscreen) return
  if (focusView && focusView.phase === 'focus' && focusView.running) return // no chatting while you concentrate
  if (input.idleMs(performance.now()) > 60000) return // nobody there to talk to
  const h = new Date().getHours()
  const part = h < 5 || h >= 23 ? 'night' : h < 11 ? 'morning' : h < 15 ? 'noon' : h >= 17 ? 'evening' : ''
  const stamp = `${new Date().toDateString()}:${part}`
  if (part && stamp !== greetedPart) { greetedPart = stamp; say(`say_${part}`) } else say('say_chat')
  nextChatAt = performance.now() + (18 + Math.random() * 22) * 60000
}, 5000)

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
  if (s.roam !== roamFreq) { roamFreq = s.roam; scheduleRoam() }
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
// where on the cat the current press started, and how far the rest of it lags when a pull turns into a drag
let press: { x: number; y: number; reach: number } | null = null
let pullLag = { x: 0, y: 0 }
let lifted = false
const reachFor = (t: EventTarget | null) => (t instanceof Element && t.closest('#tailG') ? 110 : t instanceof Element && t.closest('#armsG,#feet') ? 100 : t instanceof Element && t.closest('#headG') ? 175 : 150)
function startDrag(x: number, y: number, reach: number) {
  press = { x, y, reach }
  pullLag = { x: 0, y: 0 }
  dragging = true
  api.dragStart()
}
/** Pulling the head or the tail far enough picks the cat up by it. */
function pullUp(x: number, y: number) {
  if (!press || (!patHeld && !tailGrab)) return
  const dx = x - press.x, dy = y - press.y
  if (Math.hypot(dx, dy) < 42 || (patHeld && hitKind(document.elementFromPoint(x, y)) === 'head')) return
  patHeld = false
  releaseTail()
  const k = BASE_W / window.innerWidth
  pullLag = { x: -dx * k, y: -dy * k }
  dragging = true
  api.dragStart({ x: press.x, y: press.y })
}
window.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return
  const k = hitKind(e.target)
  if (k && k !== 'lock') press = { x: e.clientX, y: e.clientY, reach: reachFor(e.target) }
  if (k === 'head' || k === 'body') cat.poke()
  if (k === 'head' || k === 'body' || k === 'tail') { lastInteractAt = performance.now(); companion.interact(k === 'head' ? 'pet' : k === 'tail' ? 'tail' : 'poke') }
  if (k === 'head') api.track('pets')
  if (k === 'head' && Math.random() < 0.12) say('say_pet')
  if (k === 'tail') { tailGrab = true; cat.grabTail(true) }
  else if (k === 'head') { patHeld = true; lastPat = performance.now(); cat.pat(headDir(e)) }
  else if (k === 'body') {
    startDrag(e.clientX, e.clientY, reachFor(e.target))
    const n = performance.now()
    if (settings.catVoice && settings.behavior === 'cat' && cat.state !== 'sleep' && n - lastClickMeow > 5000 && Math.random() < 0.25) { lastClickMeow = n; doMeow() }
  }
})
window.addEventListener('pointermove', (e) => {
  if (e.buttons & 1) pullUp(e.clientX, e.clientY)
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
    if (k === 'body' && !dragging && leftDown) startDrag(c.x, c.y, 150)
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

// ── carried around: the body stretches, the desk follows after the drop ──
api.onDrag((e) => {
  if (e === 'lift') {
    if (!press) return
    endRoamNow()
    const grab = cat.toView(press.x, press.y)
    lifted = true
    api.track('carries')
    lastInteractAt = performance.now()
    document.body.classList.add('lifted')
    document.body.classList.remove('landed')
    cat.lift(grab, pullLag, press.reach)
    lastScreen = { x: window.screenX, y: window.screenY }
    hand = { x: 0, y: 0 }
  } else if (e === 'drop') {
    cat.drop()
    if (lifted && Math.random() < 0.5) say('say_drop')
    lifted = false
    setTimeout(() => { if (!lifted) document.body.classList.remove('lifted') }, 1500) // safety if the desk never reports back
  } else {
    document.body.classList.remove('lifted')
    document.body.classList.add('landed')
    setTimeout(() => document.body.classList.remove('landed'), 400)
  }
})
let lastScreen = { x: 0, y: 0 }
let hand = { x: 0, y: 0 }
/** The hand's speed, read from how the window itself moves. */
function trackHand(dt: number) {
  if (!lifted || dt <= 0) return
  const k = BASE_W / window.innerWidth
  const vx = ((window.screenX - lastScreen.x) / dt) * k, vy = ((window.screenY - lastScreen.y) / dt) * k
  lastScreen = { x: window.screenX, y: window.screenY }
  const f = 1 - Math.exp(-18 * dt)
  hand = { x: hand.x + (vx - hand.x) * f, y: hand.y + (vy - hand.y) * f }
  cat.setHand(hand)
}

// ── a short walk after a butterfly ──
let roaming = false
let roamAskedAt = -1e9
let nextRoamAt = 0
let roamFreq = ''
function scheduleRoam() {
  const gap = roamGap(settings.roam)
  nextRoamAt = gap === null ? Infinity : performance.now() + gap
}
function startWalk() {
  if (roaming || lifted || !visible || settings.locked || performance.now() - roamAskedAt < 3000) return
  roamAskedAt = performance.now()
  api.playStart()
}
function endRoamNow() { if (roaming) api.playStop() }
api.onRoam((e) => {
  if (e === 'request') startWalk()
  else if (e === 'begin') { api.track('walks'); roaming = true; document.body.classList.add('roaming'); setIgnore(true) }
  else if (e === 'end') {
    roaming = false
    document.body.classList.remove('roaming')
    lastInteractAt = performance.now()
    scheduleRoam()
    if (Math.random() < 0.4) say('say_played')
  }
})
setInterval(() => {
  if (!settings || !visible || roaming || performance.now() < nextRoamAt) return
  const busy = cat.state === 'sleep' || lifted || dragging || patHeld || cat.angry || cat.patting || mediaNow !== 'none' || (!!focusView && focusView.phase === 'focus' && focusView.running) || sys.frameMs !== 0 || sys.fullscreen || sys.mute
  if (canRoam({ behavior: settings.behavior, userIdleMs: input.idleMs(performance.now()), busy })) startWalk()
}, 3000)

// ── Windows state: battery saver, lock screen, full-screen apps ──
let sys: SystemView = { frameMs: 0, mute: false, locked: false, onBattery: false, fullscreen: false }
api.onSystem((v) => { sys = v; sfx.setMuted(v.mute); if (v.mute) sfx.stopPurr() })

// heartbeat for the main-process watchdog
setInterval(() => api.alive(), 2000)
api.alive()

// optional seasonal particles around the desktop cat
setInterval(() => {
  if (!settings?.seasonDesktop || !visible || sys.frameMs < 0 || document.hidden || cat.state === 'sleep') return
  const season = effectiveSeason(settings.season, new Date())
  if (season) cat.particles.season(30 + Math.random() * (BASE_W - 60), season === 'summer' ? 300 + Math.random() * 60 : 20 + Math.random() * 60, season)
}, 800)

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
  trackHand(dt)
  cat.update(dt, now)
}

if (demo) (window as unknown as { __cat: Cat }).__cat = cat
api.onVisible((v) => { visible = v; last = performance.now() })
api.onSettings(applySettings)
void api.getSettings().then((s) => { applySettings(s); requestAnimationFrame(frame) })
