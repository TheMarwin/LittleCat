// Browser-only fallback so the renderer can be previewed with `npm run web-demo` (and tested
// headlessly). In the real app `window.api` comes from the preload script and this is never used.
import { DEFAULT_SETTINGS, type Settings } from '../shared/types'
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
  const L = { settings: [] as ((s: Settings) => void)[], key: [] as ((m: never) => void)[], mouse: [] as ((m: never) => void)[], cursor: [] as ((m: never) => void)[], media: [] as ((m: never) => void)[] }
  const emit = (k: 'key' | 'mouse' | 'cursor' | 'media', m: unknown) => (L[k] as ((m: unknown) => void)[]).forEach((cb) => cb(m))
  ch?.addEventListener('message', (e) => { settings = e.data; L.settings.forEach((cb) => cb(settings)) })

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
    reportSleeping: () => {},
    openSettings: () => { window.open('settings.html', '_blank', 'width=580,height=800') },
    resetPosition: () => {},
    importSoundPack: async () => ({ ok: false, error: 'Only works in the desktop app' }),
    deleteSoundPack: async () => {},
    getSoundPack: async () => null,
    getVersion: async () => 'dev',
    healClicks: () => {},
    onMedia: (cb) => { L.media.push(cb as never) },
    getMedia: async () => 'none',
    importMeows: async () => ({ ok: false, error: 'Only works in the desktop app' }),
    clearMeows: async () => {},
    getMeow: async () => null,
    openGithub: () => { window.open('https://github.com/TheMarwin/LittleCat', '_blank') },
    quit: () => {}
  }

  const idOf = (e: KeyboardEvent) =>
    DOM_TO_ID[e.code] ?? (/^Key[A-Z]$/.test(e.code) ? e.code.slice(3).toLowerCase() : /^Digit\d$/.test(e.code) ? e.code.slice(5) : '')
  window.addEventListener('keydown', (e) => { const c = codeForId(idOf(e)); if (c) emit('key', { t: 1, c }) })
  window.addEventListener('keyup', (e) => { const c = codeForId(idOf(e)); if (c) emit('key', { t: 0, c }) })
  window.addEventListener('mousemove', (e) => emit('cursor', { x: e.clientX, y: e.clientY }))
  ;(window as unknown as { __media: (m: string) => void }).__media = (m) => emit('media', m)
  window.addEventListener('mousedown', (e) => emit('mouse', { t: 'down', b: e.button + 1 }))
  window.addEventListener('mouseup', (e) => emit('mouse', { t: 'up', b: e.button + 1 }))
  window.addEventListener('wheel', (e) => emit('mouse', { t: 'wheel', d: Math.sign(e.deltaY) || 1 }), { passive: true })
}
