// Browser-only fallback so the renderer can be previewed with `npm run web-demo` (and tested
// headlessly). In the real app `window.api` comes from the preload script and this is never used.
import { DEFAULT_SETTINGS, type CompanionMsg, type FocusCmd, type FocusView, type RemindCmd, type RemindersView, type Settings } from '../shared/types'
import { codeForId } from '../shared/keymap'

const DOM_TO_ID: Record<string, string> = {
  Space: 'space', ShiftLeft: 'shiftL', ShiftRight: 'shiftR', Enter: 'enter', Backspace: 'bksp', Tab: 'tab',
  Comma: 'comma', Period: 'period', Slash: 'slash', Semicolon: 'semi', Quote: 'quote', BracketLeft: 'lbr',
  BracketRight: 'rbr', Minus: 'minus', Equal: 'equal', Backslash: 'bslash', Escape: 'esc',
  ControlLeft: 'ctrlL', ControlRight: 'ctrlR', AltLeft: 'altL', AltRight: 'altR', CapsLock: 'caps'
}

export function installShim() {
  const KEY = 'littlecat-demo-settings'
  let settings: Settings = { ...DEFAULT_SETTINGS }
  try { settings = { ...settings, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { /* ignore */ }
  const ch = 'BroadcastChannel' in window ? new BroadcastChannel('littlecat-demo') : null
  const L = { settings: [] as ((s: Settings) => void)[], key: [] as ((m: never) => void)[], mouse: [] as ((m: never) => void)[], cursor: [] as ((m: never) => void)[], media: [] as ((m: never) => void)[], focus: [] as ((v: FocusView) => void)[], rem: [] as ((v: RemindersView) => void)[], say: [] as ((m: CompanionMsg) => void)[] }
  const emit = (k: 'key' | 'mouse' | 'cursor' | 'media', m: unknown) => (L[k] as ((m: unknown) => void)[]).forEach((cb) => cb(m))
  ch?.addEventListener('message', (e) => { settings = e.data; L.settings.forEach((cb) => cb(settings)) })

  // tiny in-browser stand-in for the focus engine (demo / tests only)
  const fv: FocusView = { phase: 'idle', kind: 'pomodoro', running: false, endsAt: 0, remainingMs: 0, totalMs: 0, round: 0, rounds: 4, stats: { todayMs: 0, weekMs: 0, completed: 0, interrupted: 0, avgMs: 0, streakDays: 0, perDay: [] } }
  const pushFocus = () => L.focus.forEach((cb) => cb({ ...fv }))
  const demoCmd = (c: FocusCmd) => {
    const MIN = 60000
    if (c.t === 'start' || c.t === 'quick') { const total = (c.t === 'quick' ? c.minutes : settings.focusMin) * MIN; Object.assign(fv, { phase: 'focus', kind: c.t === 'quick' ? 'quick' : 'pomodoro', running: true, totalMs: total, remainingMs: total, endsAt: Date.now() + total }) }
    else if (c.t === 'pause') Object.assign(fv, { running: false, remainingMs: Math.max(0, fv.endsAt - Date.now()) })
    else if (c.t === 'resume') Object.assign(fv, { running: true, endsAt: Date.now() + fv.remainingMs })
    else if (c.t === 'stop') Object.assign(fv, { phase: 'idle', running: false })
    else if (c.t === 'skip') Object.assign(fv, { phase: fv.phase === 'focus' ? 'short' : 'focus', running: true, totalMs: 5 * MIN, endsAt: Date.now() + 5 * MIN })
    pushFocus()
    return { ...fv }
  }

  const rvDemo: RemindersView = { items: [], alert: null }
  const demoRemind = (c: RemindCmd) => {
    if (c.t === 'add') rvDemo.items.push({ id: String(Date.now()), title: c.title, at: c.at, repeat: c.repeat })
    else if (c.t === 'remove') rvDemo.items = rvDemo.items.filter((r) => r.id !== c.id)
    else rvDemo.alert = null
    rvDemo.items.sort((a, b) => a.at - b.at)
    L.rem.forEach((cb) => cb({ ...rvDemo }))
    return { ...rvDemo }
  }
  ;(window as unknown as { __alert: (a: RemindersView['alert']) => void }).__alert = (a) => { rvDemo.alert = a; L.rem.forEach((cb) => cb({ ...rvDemo })) }

  window.api = {
    getSettings: async () => settings,
    setSettings: async (p) => {
      settings = { ...settings, ...p }
      try { localStorage.setItem(KEY, JSON.stringify(settings)) } catch { /* ignore */ }
      ch?.postMessage(settings)
      L.settings.forEach((cb) => cb(settings))
      return settings
    },
    onSettings: (cb) => { L.settings.push(cb) },
    onKey: (cb) => { L.key.push(cb as never) },
    onMouse: (cb) => { L.mouse.push(cb as never) },
    onCursor: (cb) => { L.cursor.push(cb as never) },
    onVisible: () => {},
    setIgnoreMouse: () => {},
    dragStart: () => {},
    onDrag: () => {},
    playStart: () => {},
    playRecall: () => {},
    playStop: () => {},
    onRoam: (cb) => { (window as unknown as { __roam: typeof cb }).__roam = cb },
    roamInit: async () => ({ home: window.innerWidth / 2, min: window.innerWidth / 2 - 420, max: window.innerWidth / 2 + 420, scale: 1 }),
    roamReady: () => {},
    roamDone: () => { (window as unknown as { __done: boolean }).__done = true },
    walkNow: () => {},
    track: () => {},
    reportMood: () => {},
    getDashboard: async () => ({ mood: 'playful', energy: 0.7, progress: { pets: 34, walks: 6, carries: 2, focus: 3, days: 8, lastDay: '' }, focusTodayMs: 50 * 60000, next: null }),
    resetMemory: async () => {},
    exportBackup: async () => ({ ok: true }),
    importBackup: async () => ({ ok: false }),
    verifyInstaller: async () => null,
    openReleases: () => {},
    reportSleeping: () => {},
    openSettings: () => { window.open('settings.html', '_blank', 'width=580,height=800') },
    resetPosition: () => {},
    importSoundPack: async () => ({ ok: false, error: 'Only works in the desktop app' }),
    deleteSoundPack: async () => {},
    getSoundPack: async () => null,
    getVersion: async () => 'dev',
    getReminders: async () => ({ ...rvDemo }),
    remindCmd: async (c) => demoRemind(c),
    onReminders: (cb) => { L.rem.push(cb) },
    openQuick: () => { window.open('quick.html', '_blank', 'width=330,height=640') },
    quickAction: () => {},
    getFocus: async () => ({ ...fv }),
    focusCmd: async (c) => demoCmd(c),
    onFocus: (cb) => { L.focus.push(cb) },
    onSay: (cb) => { L.say.push(cb) },
    clearFocusHistory: async () => {},
    healClicks: () => {},
    onMedia: (cb) => { L.media.push(cb as never) },
    getMedia: async () => 'none',
    importMeows: async () => ({ ok: false, error: 'Only works in the desktop app' }),
    clearMeows: async () => {},
    getMeow: async () => null,
    openGithub: () => { window.open('https://github.com/TheMarwin/LittleCat', '_blank') },
    exportCharacter: async () => ({ ok: true }),
    importCharacter: async () => ({ ok: false }),
    dragStop: () => {},
    alive: () => {},
    onSystem: () => {},
    openLogs: () => {},
    quit: () => {}
  }

  const idOf = (e: KeyboardEvent) =>
    DOM_TO_ID[e.code] ?? (/^Key[A-Z]$/.test(e.code) ? e.code.slice(3).toLowerCase() : /^Digit\d$/.test(e.code) ? e.code.slice(5) : '')
  window.addEventListener('keydown', (e) => { const c = codeForId(idOf(e)); if (c) emit('key', { t: 1, c }) })
  window.addEventListener('keyup', (e) => { const c = codeForId(idOf(e)); if (c) emit('key', { t: 0, c }) })
  window.addEventListener('mousemove', (e) => emit('cursor', { x: e.clientX, y: e.clientY }))
  ;(window as unknown as { __media: (m: string) => void }).__media = (m) => emit('media', m)
  ;(window as unknown as { __say: (m: CompanionMsg) => void }).__say = (m) => L.say.forEach((cb) => cb(m))
  window.addEventListener('mousedown', (e) => emit('mouse', { t: 'down', b: e.button + 1 }))
  window.addEventListener('mouseup', (e) => emit('mouse', { t: 'up', b: e.button + 1 }))
  window.addEventListener('wheel', (e) => emit('mouse', { t: 'wheel', d: Math.sign(e.deltaY) || 1 }), { passive: true })
}
