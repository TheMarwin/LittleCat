// Settings window UI. Every change is applied live (sent to main, saved by electron-store and
// broadcast back to the cat window). All text goes through t() (see shared/i18n.ts).
import './settings.css'
import { SEASONS } from '../core/season'
import { ROAM_FREQS } from '../core/roam'
import { ACHIEVEMENTS } from '../core/achievements'
import { MODULES } from '../core/modules'
import { CLOTHES, DEFAULT_OUTFIT, GLASSES, HATS, MAX_CHARACTERS, MEOW_STYLES, NECKS, PRESETS, resolveCoat, type Character, SIZE_PRESETS, SOUND_PROFILES, type Behavior, type FocusView, type RemindersView, type MediaKind, type Coat, type KbStyle, type MouseStyle, type Settings, type SizePreset, type DashboardView } from '../shared/types'
import { LANGS, isLang, isRtl, t as tr, type Key } from '../shared/i18n'
import { Sfx } from './audio'
import { installShim } from './api-shim'

if (!window.api) installShim()
const api = window.api
const sfx = new Sfx()
let importMsg = ''
let meowMsg = ''
let media: MediaKind = 'none'
let fv: FocusView | null = null
let rv: RemindersView = { items: [], alert: null }
const localInput = (t: number) => { const d = new Date(t - new Date(t).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16) }
const PERS = ['lazy', 'playful', 'curious', 'professional', 'chaotic'] as const
const QUICK = [5, 10, 15, 25, 30, 60]
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const toMin = (v: string) => { const [h, m] = v.split(':').map(Number); return (h || 0) * 60 + (m || 0) }
let version = ''
const app = document.getElementById('app') as HTMLElement
let s: Settings
let draft: Coat = { ...PRESETS.black, name: '' }

const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
const set = (p: Partial<Settings>) => void api.setSettings(p)
const T = (k: Key, vars?: Record<string, string | number>) => tr(s.lang, k, vars)
const detText = () => T('det_now', { x: T(media === 'music' ? 'det_music_v' : media === 'video' ? 'det_video_v' : 'det_none') })
const minsOf = (ms: number) => T('unit_min', { n: Math.round(ms / 60000) })
const fmtClock = (ms: number) => { const x = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}` }
function focusStatus(): string {
  if (!fv || fv.phase === 'idle') return T('ph_idle')
  const rem = fv.running ? fv.endsAt - Date.now() : fv.remainingMs
  return `${T(('ph_' + fv.phase) as Key)} · ${fmtClock(rem)}${fv.running ? '' : ' ⏸'}`
}
function chart(): string {
  const d = fv?.stats.perDay ?? []
  const max = Math.max(60000, ...d.map((x) => x.ms))
  return `<svg viewBox="0 0 224 64" width="100%" height="64" role="img">${d.map((x, i) => {
    const h = Math.round((x.ms / max) * 40)
    const label = new Intl.DateTimeFormat(s.lang, { weekday: 'short' }).format(new Date(x.day + 'T12:00:00'))
    return `<rect x="${i * 32 + 6}" y="${46 - h}" width="20" height="${Math.max(2, h)}" rx="4" fill="${x.ms ? '#c9e834' : '#3a3b44'}"><title>${esc(minsOf(x.ms))}</title></rect><text x="${i * 32 + 16}" y="60" text-anchor="middle" font-size="8.5" fill="#9a9ba5">${esc(label)}</text>`
  }).join('')}</svg>`
}
function drawReminders() {
  const el = app.querySelector('#rList'); if (!el) return
  const fmtD = new Intl.DateTimeFormat(s.lang, { dateStyle: 'medium', timeStyle: 'short' })
  el.innerHTML = rv.items.length
    ? rv.items.map((r) => `<div class="row"><label>${esc(r.title)}<div class="hint">${fmtD.format(new Date(r.at))}${r.repeat !== 'none' ? ' · ' + T(r.repeat === 'daily' ? 'rep_daily' : 'rep_weekly') : ''}</div></label><button class="btn ghost" data-rm="${r.id}">×</button></div>`).join('')
    : `<div class="hint">${T('rem_empty')}</div>`
  el.querySelectorAll<HTMLElement>('[data-rm]').forEach((b) => b.addEventListener('click', () => void api.remindCmd({ t: 'remove', id: b.dataset.rm! })))
}
function drawFocus() {
  const st = app.querySelector('#fStatus'); if (st) st.textContent = focusStatus()
  const ch = app.querySelector('#fChart'); if (ch) ch.innerHTML = chart()
  const sm = app.querySelector('#fSummary')
  if (sm && fv) {
    const x = fv.stats
    sm.innerHTML = [['st_today', minsOf(x.todayMs)], ['st_week', minsOf(x.weekMs)], ['st_done', String(x.completed)], ['st_int', String(x.interrupted)], ['st_avg', minsOf(x.avgMs)], ['st_streak', T('st_days', { n: x.streakDays })]]
      .map(([k, v]) => `<div class="stat"><b>${esc(v)}</b><span>${T(k as Key)}</span></div>`).join('')
  }
  const run = app.querySelector('#fRun') as HTMLElement | null
  if (run) { run.dataset.state = !fv || fv.phase === 'idle' ? 'idle' : fv.running ? 'running' : 'paused' }
}
const mins = (n: number) => (n === 0 ? T('val_off') : T('unit_min', { n }))

const toggle = (id: string, label: string, on: boolean, hint = '') =>
  `<div class="row"><label for="${id}">${label}${hint ? `<div class="hint">${hint}</div>` : ''}</label><input type="checkbox" id="${id}" ${on ? 'checked' : ''}></div>`
const slider = (id: string, label: string, v: number, min: number, max: number, step: number, fmt: string) =>
  `<div class="row"><label>${label}</label><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${v}"><span class="val" id="${id}V">${fmt}</span></div>`
const FAT_PRESETS: Array<[Key, number]> = [['fat_normal', 0], ['fat_little', 0.35], ['fat_fat', 0.7], ['fat_very', 1]]
const KB_STYLES: Array<[KbStyle, Key]> = [['compact', 'kb_compact'], ['gaming', 'kb_gaming'], ['retro', 'kb_retro'], ['round', 'kb_round']]
const MOUSE_STYLES: Array<[MouseStyle, Key]> = [['modern', 'mouse_modern'], ['gaming', 'mouse_gaming'], ['retro', 'mouse_retro']]
const COLOR_FIELDS: Array<[keyof Coat, Key]> = [
  ['fur', 'f_fur'], ['belly', 'f_belly'], ['eye', 'f_eye'], ['keyboard', 'f_keyboard'], ['mouse', 'f_mouse'],
  ['earInner', 'f_earInner'], ['tailTip', 'f_tailTip'], ['points', 'f_points'], ['keyAccent', 'f_keyAccent']
]
const BEHAVIORS: Array<[Behavior, Key]> = [['monitor', 'beh_monitor'], ['cat', 'beh_cat']]
const SIZE_KEYS: Record<Exclude<SizePreset, 'custom'>, Key> = { mini: 'size_mini', small: 'size_small', medium: 'size_medium', large: 'size_large' }

// ── two-pane settings: a tab list on the left, the settings of the chosen tab on the right ──
const ICONS: Record<string, string> = {
  look: '<path d="M12 3a9 9 0 1 0 0 18c1.7 0 2-1.2 1.3-2.2-.8-1.1-.2-2.3 1.2-2.3H17a4 4 0 0 0 4-4c0-5-4-9.5-9-9.5z"/><circle cx="7.5" cy="11" r="1"/><circle cx="11" cy="7" r="1"/><circle cx="16" cy="8" r="1"/>',
  home: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  dash: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>',
  ach: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 4 3 4m10-4h3c0 3-1 4-3 4M12 14v4m-4 3h8"/>',
  memory: '<path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z"/>',
  modules: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  backup: '<path d="M4 6c0-4 16-4 16 0s-16 4-16 0v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0"/>',
  update: '<path d="M12 4v10m0 0l-4-4m4 4l4-4M5 20h14"/>',
  roam: '<path d="M12 12C9 4 3 4 3 8s4 5 9 4c5 1 9 0 9-4s-6-4-9 4zm0 0c-2 6-7 8-7 4 0-2 3-4 7-4zm0 0c2 6 7 8 7 4 0-2-3-4-7-4z"/>',
  season: '<path d="M12 3v18M4 7.5l16 9M20 7.5l-16 9"/><path d="M9 4l3 2 3-2M9 20l3-2 3 2"/>',
  general: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="var(--bg)"/><circle cx="15" cy="12" r="2" fill="var(--bg)"/><circle cx="8" cy="18" r="2" fill="var(--bg)"/>',
  behavior: '<path d="M5 9l2-5 4 3h2l4-3 2 5v6a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6z"/><circle cx="9.5" cy="12" r=".8"/><circle cx="14.5" cy="12" r=".8"/>',
  focus: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  remind: '<path d="M12 8v5l3 2M5 3L2 6M19 3l3 3"/><circle cx="12" cy="13" r="8"/>',
  stats: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  notif: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0"/>',
  comp: '<path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z"/>',
  auto: '<path d="M4 20L16 8M14 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM19 12l.7 1.3L21 14l-1.3.7L19 16l-.7-1.3L17 14l1.3-.7z"/>',
  coat: '<path d="M12 3a9 9 0 1 0 0 18c1.7 0 2-1.2 1.3-2.2-.8-1.1-.2-2.3 1.2-2.3H17a4 4 0 0 0 4-4c0-5-4-9.5-9-9.5z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
  custom: '<path d="M4 20l4-1 11-11a2.1 2.1 0 0 0-3-3L5 16z"/><path d="M14 6l3 3"/>',
  size: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  fat: '<ellipse cx="12" cy="13" rx="8" ry="7"/><path d="M7 7L6 3l4 2M17 7l1-4-4 2"/>',
  studio: '<path d="M4 11c0-5 3.5-7 8-7s8 2 8 7"/><path d="M3 11h18l-1 3H4z"/><circle cx="8" cy="18" r="2.4"/><circle cx="16" cy="18" r="2.4"/>',
  chars: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
  kbmouse: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
  sysint: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  sound: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  voice: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/>',
  privacy: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  system: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2-1.2L14 3h-4l-.6 2.7a7 7 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2 1.2L10 21h4l.6-2.7a7 7 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z"/>'
}
const svgIcon = (id: string) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[id] ?? ''}</svg>`
const TABS: [string][] = [['home'], ['look'], ['behavior'], ['focus'], ['remind'], ['sound'], ['general']]
let tab = 'home'
try { const v = localStorage.getItem('lc-tab'); if (v && TABS.some(([id]) => id === v)) tab = v } catch { /* optional */ }
const secOpen = (id: string) => {
  const title = T(('sec_' + id) as Key)
  return `<section class="sub" data-sec="${id}"><div class="sec-head"><span class="ic">${svgIcon(id)}</span><h2>${title}</h2></div>`
}
const secClose = '</section>'

function render() {
  document.documentElement.lang = s.lang
  const dir = isRtl(s.lang) ? 'rtl' : 'ltr'
  document.documentElement.dir = dir
  document.title = T('win_title')
  const pct = (v: number) => Math.round(v * 100) + '%'
  const presets = Object.keys(PRESETS).map((id) =>
    `<button class="chip ${s.coat === id ? 'on' : ''}" data-coat="${id}"><span class="dot" style="background:${PRESETS[id].fur}"></span>${T(('coat_' + id) as Key)}</button>`).join('')
  const customs = s.customCoats.map((c) =>
    `<button class="chip ${s.coat === 'custom:' + c.name ? 'on' : ''}" data-coat="custom:${esc(c.name)}"><span class="dot" style="background:${c.fur}"></span>${esc(c.name)}<span class="x" data-del="${esc(c.name)}" title="${T('delete')}">×</span></button>`).join('')
  const isPack = s.soundProfile.startsWith('pack:')
  app.innerHTML = `
  <header class="top">
    <div class="brand"><span class="logo">🐈</span><div><h1>${T('title')}</h1><div class="sub">${T('subtitle')} · ${T('version', { v: version })}</div></div></div>
    <label class="langbox" title="${esc(T('language'))}"><span aria-hidden="true">🌐</span>
      <select id="lang" aria-label="${esc(T('language'))}">${LANGS.map((l) => `<option value="${l.id}" ${s.lang === l.id ? 'selected' : ''}>${l.name}</option>`).join('')}</select></label>
  </header>

  <div class="shell" dir="ltr">
    <nav class="side" role="tablist" aria-orientation="vertical" dir="${dir}">${TABS.map(([id]) => `<button class="tab ${tab === id ? 'on' : ''}" role="tab" type="button" data-tab="${id}" aria-selected="${tab === id}" title="${esc(T(('tab_' + id) as Key))}"><span class="ic">${svgIcon(id)}</span><span class="t">${T(('tab_' + id) as Key)}</span></button>`).join('')}</nav>
    <div class="content" dir="${dir}">
    <div class="pane ${tab === 'home' ? 'on' : ''}" role="tabpanel" data-pane="home">
      <h1 class="pane-title"><span class="ic">${svgIcon('home')}</span>${T('tab_home')}</h1>
  ${secOpen('dash')}
    <div id="dash"></div>
    <div class="chips" style="margin-top:10px"><button class="chip" id="dFocus">🍅 ${T('f_start')}</button><button class="chip" id="dWalk">🦋 ${T('walk_now')}</button></div>
  ${secClose}
  ${secOpen('ach')}
    ${toggle('achOn', T('ach_on'), s.achievementsOn)}
    <div id="achList" class="ach-grid"></div>
  ${secClose}
  ${secOpen('memory')}
    <div class="row"><label for="uName">${T('mem_name')}<div class="hint">${T('mem_hint')}</div></label><input type="text" id="uName" maxlength="24" value="${esc(s.userName)}"></div>
    <div class="row"><button class="btn ghost" id="memReset">${T('mem_reset')}</button></div>
  ${secClose}
    </div>
    <div class="pane ${tab === 'look' ? 'on' : ''}" role="tabpanel" data-pane="look">
      <h1 class="pane-title"><span class="ic">${svgIcon('look')}</span>${T('tab_look')}</h1>
  ${secOpen('coat')}<div class="chips">${presets}</div>${secClose}
  ${secOpen('custom')}
    <div class="grid2">${COLOR_FIELDS.map(([k, l]) => `<div class="row"><label>${T(l)}</label><input type="color" data-c="${k}" value="${draft[k] as string}"></div>`).join('')}</div>
    <div class="row"><input type="text" id="cname" placeholder="${esc(T('ph_name'))}" value="${esc(draft.name)}"><button class="btn" id="csave">${T('save')}</button></div>
    ${s.customCoats.length ? `<div class="hint" style="margin:8px 0 6px">${T('saved_coats')}</div><div class="chips">${customs}</div>` : ''}
  ${secClose}
  ${secOpen('studio')}
    ${(['hat', 'glasses', 'neck', 'cloth'] as const).map((slot) => {
      const list = { hat: HATS, glasses: GLASSES, neck: NECKS, cloth: CLOTHES }[slot] as readonly string[]
      const pre = { hat: 'hat_', glasses: 'gl_', neck: 'nk_', cloth: 'cl_' }[slot]
      return `<div class="hint" style="margin-bottom:6px">${T(('st_' + slot) as Key)}</div><div class="chips" style="margin-bottom:10px">${list.map((v) =>
        `<button class="chip ${s[slot] === v ? 'on' : ''}" data-slot="${slot}" data-v="${v}">${v === 'none' ? T('st_none') : T((pre + v) as Key)}</button>`).join('')}</div>`
    }).join('')}
    <div class="row"><label>${T('st_color')}</label><input type="color" id="accColor" value="${s.accColor}"></div>
    ${toggle('seasonalOn', T('st_seasonal'), s.seasonal, T('st_seasonal_hint'))}
    <div class="hint">${T('studio_hint')}</div>
  ${secClose}

  ${secOpen('chars')}
    <div class="row"><input type="text" id="chName" maxlength="24" placeholder="${esc(T('ch_ph'))}"><button class="btn" id="chSave">${T('ch_save_cur')}</button></div>
    ${s.characters.length ? s.characters.map((c, i) => `<div class="row char"><input type="text" class="chn" data-chn="${i}" maxlength="24" value="${esc(c.name)}"><span class="dot" style="background:${c.coat.fur}"></span><button class="btn ghost" data-cha="${i}">${T('ch_apply')}</button><button class="btn ghost" data-che="${i}">${T('ch_export')}</button><button class="btn ghost" data-chd="${i}" title="${esc(T('delete'))}">×</button></div>`).join('') : `<div class="hint">${T('ch_empty')}</div>`}
    <div class="row"><button class="btn ghost" id="chImport">${T('ch_import')}</button><button class="btn ghost" id="chReset">${T('ch_reset')}</button></div>
    <div class="hint" id="chMsg" role="status"></div>
  ${secClose}

  ${secOpen('roam')}
    <div class="chips">${ROAM_FREQS.map((v) => `<button class="chip ${s.roam === v ? 'on' : ''}" data-roam="${v}">${T(`roam_${v}`)}</button>`).join('')}</div>
    <div class="hint">${T('roam_hint')}</div>
    <button class="btn ghost" id="walkNow" style="margin-top:8px">🦋 ${T('walk_now')}</button>
  ${secClose}

  ${secOpen('season')}
    <div class="chips" style="margin-bottom:8px">${(['auto', 'off', ...SEASONS] as const).map((v) => `<button class="chip ${s.season === v ? 'on' : ''}" data-season="${v}">${T(`season_${v}`)}</button>`).join('')}</div>
    ${toggle('seasonDesk', T('season_desktop'), s.seasonDesktop)}
  ${secClose}

  ${secOpen('size')}
    <div class="chips" style="margin-bottom:8px">${(Object.keys(SIZE_PRESETS) as Array<keyof typeof SIZE_PRESETS>).map((k) =>
      `<button class="chip ${s.sizePreset === k ? 'on' : ''}" data-size="${k}">${T(SIZE_KEYS[k])}</button>`).join('')}</div>
    ${slider('scale', T('scale'), s.scale, 0.3, 2.2, 0.01, pct(s.scale))}
    ${slider('opacity', T('opacity'), s.opacity, 0.3, 1, 0.01, pct(s.opacity))}
    ${toggle('green', T('green'), s.greenScreen, T('green_hint'))}
  ${secClose}
  ${secOpen('fat')}
    <div class="chips" style="margin-bottom:8px">${FAT_PRESETS.map(([l, v]) => `<button class="chip ${Math.abs(s.fat - v) < 0.04 ? 'on' : ''}" data-fat="${v}">${T(l)}</button>`).join('')}</div>
    ${slider('fat', T('fat_body'), s.fat, 0, 1, 0.01, pct(s.fat))}
    ${slider('faceFat', T('fat_face'), s.faceFat, 0, 1, 0.01, pct(s.faceFat))}
    <div class="hint">${T('fat_hint')}</div>
  ${secClose}
  ${secOpen('kbmouse')}
    <div class="hint" style="margin-bottom:6px">${T('kb_model')}</div>
    <div class="chips" style="margin-bottom:10px">${KB_STYLES.map(([k, l]) => `<button class="chip ${s.kbStyle === k ? 'on' : ''}" data-kb="${k}">${T(l)}</button>`).join('')}</div>
    <div class="hint" style="margin-bottom:6px">${T('mouse_model')}</div>
    <div class="chips" style="margin-bottom:10px">${MOUSE_STYLES.map(([k, l]) => `<button class="chip ${s.mouseStyle === k ? 'on' : ''}" data-mouse="${k}">${T(l)}</button>`).join('')}</div>
    <div class="hint">${T('kbmouse_hint')}</div>
  ${secClose}
    </div>
    <div class="pane ${tab === 'behavior' ? 'on' : ''}" role="tabpanel" data-pane="behavior">
      <h1 class="pane-title"><span class="ic">${svgIcon('behavior')}</span>${T('tab_behavior')}</h1>
  ${secOpen('behavior')}
    <div class="hint" style="margin-bottom:6px">${T('beh_mode')}</div>
    <div class="chips" style="margin-bottom:8px">${BEHAVIORS.map(([k, l]) => `<button class="chip ${s.behavior === k ? 'on' : ''}" data-beh="${k}">${T(l)}</button>`).join('')}</div>
    <div class="hint" style="margin-bottom:8px">${T('beh_hint')}</div>
    ${s.behavior === 'monitor' ? toggle('follow', T('follow'), s.followMouse) : `
      ${slider('sleepMouse', T('beh_sleep_mouse'), s.catSleepMouseMin, 0, 60, 1, mins(s.catSleepMouseMin))}
      ${slider('sleepPlay', T('beh_sleep_play'), s.catSleepPlayMin, 0, 60, 1, mins(s.catSleepPlayMin))}
      <div class="hint" style="margin-bottom:8px">${T('beh_sleep_hint')}</div>
      ${toggle('catSound', T('beh_catsound'), s.catKeySound)}`}
    ${toggle('locked', T('locked'), s.locked, T('locked_hint'))}
    <div class="row"><label>${T('position')} <div class="hint">${T('position_hint')}</div></label><button class="btn ghost" id="reset">${T('reset_pos')}</button></div>
  ${secClose}
  ${secOpen('comp')}
    <div class="hint" style="margin-bottom:6px">${T('pers')}</div>
    <div class="chips" style="margin-bottom:6px">${PERS.map((p) => `<button class="chip ${s.personality === p ? 'on' : ''}" data-pers="${p}">${T(('pers_' + p) as Key)}</button>`).join('')}</div>
    <div class="hint" style="margin-bottom:8px">${T('pers_hint')}</div>
    ${toggle('tBased', T('time_based'), s.timeBased)}${toggle('dlg', T('dialogue'), s.dialogue)}
  ${secClose}
    </div>
    <div class="pane ${tab === 'focus' ? 'on' : ''}" role="tabpanel" data-pane="focus">
      <h1 class="pane-title"><span class="ic">${svgIcon('focus')}</span>${T('tab_focus')}</h1>
  ${secOpen('focus')}
    <div class="row"><label><b id="fStatus">${focusStatus()}</b></label>
      <span id="fRun" data-state="${!fv || fv.phase === 'idle' ? 'idle' : fv.running ? 'running' : 'paused'}" class="fbtns">
        <button class="btn" data-f="start">${T('f_start')}</button><button class="btn ghost" data-f="pause">${T('f_pause')}</button><button class="btn" data-f="resume">${T('f_resume')}</button>
        <button class="btn ghost" data-f="skip">${T('f_skip')}</button><button class="btn ghost" data-f="reset">${T('f_reset')}</button><button class="btn ghost" data-f="stop">${T('f_stop')}</button></span></div>
    <div class="hint" style="margin:6px 0">${T('f_quick')}</div>
    <div class="chips" style="margin-bottom:8px">${QUICK.map((n) => `<button class="chip" data-quick="${n}">${T('unit_min', { n })}</button>`).join('')}
      <input type="number" id="qCustom" min="1" max="600" placeholder="${esc(T('f_custom'))}" style="width:110px"><button class="btn ghost" id="qGo">▶</button></div>
    ${slider('focusMin', T('f_focus_len'), s.focusMin, 5, 90, 1, T('unit_min', { n: s.focusMin }))}
    ${slider('shortMin', T('f_short_len'), s.shortMin, 1, 30, 1, T('unit_min', { n: s.shortMin }))}
    ${slider('longMin', T('f_long_len'), s.longMin, 5, 60, 1, T('unit_min', { n: s.longMin }))}
    ${slider('focusRounds', T('f_rounds'), s.focusRounds, 1, 8, 1, String(s.focusRounds))}
    ${toggle('fAuto', T('f_auto_next'), s.focusAutoNext)}${toggle('fSound', T('f_sound'), s.focusSound)}${toggle('fBadge', T('f_badge'), s.focusBadge)}
  ${secClose}
  ${secOpen('stats')}
    <div id="fSummary" class="stats"></div><div id="fChart"></div>
    <div class="row"><label><div class="hint">${T('st_hint')}</div></label><button class="btn ghost" id="fClear">${T('st_clear')}</button></div>
  ${secClose}
    </div>
    <div class="pane ${tab === 'remind' ? 'on' : ''}" role="tabpanel" data-pane="remind">
      <h1 class="pane-title"><span class="ic">${svgIcon('remind')}</span>${T('tab_remind')}</h1>
  ${secOpen('remind')}
    ${toggle('brkOn', T('break_on'), s.breakOn, T('break_hint'))}
    ${s.breakOn ? `${slider('breakMin', T('break_every'), s.breakMin, 15, 120, 5, T('unit_min', { n: s.breakMin }))}${slider('breakSnooze', T('break_snooze'), s.breakSnoozeMin, 1, 30, 1, T('unit_min', { n: s.breakSnoozeMin }))}` : ''}
    <div class="row"><input type="text" id="rText" maxlength="80" placeholder="${esc(T('rem_ph'))}"></div>
    <div class="row"><input type="datetime-local" id="rAt" value="${localInput(Date.now() + 30 * 60000)}">
      <select id="rRep"><option value="none">${T('rep_none')}</option><option value="daily">${T('rep_daily')}</option><option value="weekly">${T('rep_weekly')}</option></select>
      <button class="btn" id="rAdd">${T('rem_add')}</button></div>
    <div id="rList"></div>
  ${secClose}
  ${secOpen('notif')}
    ${toggle('nOn', T('notif_on'), s.notifOn)}${toggle('nFocus', T('notif_focus_c'), s.notifFocus)}${toggle('nComp', T('notif_comp_c'), s.notifCompanion)}
    ${toggle('qOn', T('quiet_on'), s.quietOn)}
    ${s.quietOn ? `<div class="row"><label>${T('quiet_from')} / ${T('quiet_to')}</label><input type="time" id="qStart" value="${hhmm(s.quietStart)}"><input type="time" id="qEnd" value="${hhmm(s.quietEnd)}"></div>` : ''}
    ${toggle('dndOn', T('dnd'), s.dnd)}
  ${secClose}
    </div>
    <div class="pane ${tab === 'sound' ? 'on' : ''}" role="tabpanel" data-pane="sound">
      <h1 class="pane-title"><span class="ic">${svgIcon('sound')}</span>${T('tab_sound')}</h1>
  ${secOpen('sound')}
    ${toggle('sound', T('snd_on'), s.soundOn)}
    <div class="row"><label>${T('snd_type')}</label>
      <select id="profile">
        <optgroup label="${esc(T('snd_builtin'))}">${SOUND_PROFILES.map((id) => `<option value="${id}" ${s.soundProfile === id ? 'selected' : ''}>${T(('sp_' + id) as Key)}</option>`).join('')}</optgroup>
        ${s.soundPacks.length ? `<optgroup label="${esc(T('snd_imported'))}">${s.soundPacks.map((p) => `<option value="pack:${p.id}" ${s.soundProfile === 'pack:' + p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</optgroup>` : ''}
      </select>
      <button class="btn ghost" id="preview">${T('snd_preview')}</button></div>
    <div class="row"><label>${T('snd_import')}<div class="hint">${T('snd_import_hint')}</div></label>
      <button class="btn ghost" id="impZip">${T('snd_zip')}</button><button class="btn ghost" id="impDir">${T('snd_dir')}</button></div>
    ${importMsg ? `<div class="hint" style="color:#ffb0a0">${esc(importMsg)}</div>` : ''}
    ${s.soundPacks.length ? toggle('packRandom', T('snd_random'), s.packRandom, T('snd_random_hint')) : ''}
    ${isPack ? `<div class="row"><label>${T('snd_delete_row')}</label><button class="btn ghost" id="delPack">${T('delete')}</button></div>` : ''}
    ${slider('volume', T('volume'), s.volume, 0, 1, 0.01, pct(s.volume))}
    ${toggle('purr', T('purr'), s.purrOn)}
  ${secClose}
  ${secOpen('voice')}
    ${toggle('voiceOn', T('voice_on'), s.catVoice, T('voice_hint'))}
    ${s.catVoice ? `
    <div class="row"><label>${T('meow_style')}</label>
      <select id="meowStyle">${MEOW_STYLES.map((id) => `<option value="${id}" ${s.meowStyle === id ? 'selected' : ''}>${T(('mw_' + id) as Key)}</option>`).join('')}${s.customMeows.length ? `<option value="custom" ${s.meowStyle === 'custom' ? 'selected' : ''}>${T('mw_custom')} (${s.customMeows.length})</option>` : ''}</select>
      <button class="btn ghost" id="meowTest">${T('meow_test')}</button></div>
    <div class="hint" style="margin-bottom:6px">${T('meow_freq')}</div>
    <div class="chips" style="margin-bottom:10px">${(['freq_rare', 'freq_normal', 'freq_often'] as Key[]).map((l, i) => `<button class="chip ${s.meowFreq === i ? 'on' : ''}" data-freq="${i}">${T(l)}</button>`).join('')}</div>
    <div class="row"><label>${T('meow_import')}<div class="hint">${T('meow_note')}</div></label><button class="btn ghost" id="meowImp">${T('meow_import')}</button></div>
    ${s.customMeows.length ? `<div class="row"><label>${T('meow_count', { n: s.customMeows.length })}</label><button class="btn ghost" id="meowClear">${T('meow_clear')}</button></div>` : ''}
    ${meowMsg ? `<div class="hint" style="color:#ffb0a0">${esc(meowMsg)}</div>` : ''}` : ''}
  ${secClose}
    </div>
    <div class="pane ${tab === 'general' ? 'on' : ''}" role="tabpanel" data-pane="general">
      <h1 class="pane-title"><span class="ic">${svgIcon('general')}</span>${T('tab_general')}</h1>
  ${secOpen('auto')}
    ${toggle('autoDet', T('auto_on'), s.autoDetect, T('auto_hint'))}
    ${s.autoDetect ? `${toggle('detMusic', T('det_music'), s.detectMusic)}${toggle('detVideo', T('det_video'), s.detectVideo)}<div class="hint" id="detNow">${detText()}</div>` : ''}
  ${secClose}
  ${secOpen('sysint')}
    <div class="hint" style="margin-bottom:6px">${T('fs_mode')}</div>
    <div class="chips" style="margin-bottom:6px">${(['off', 'quiet', 'hide'] as const).map((m) => `<button class="chip ${s.fsMode === m ? 'on' : ''}" data-fs="${m}">${T(('fs_' + m) as Key)}</button>`).join('')}</div>
    <div class="hint" style="margin-bottom:8px">${T('fs_hint')}</div>
    ${toggle('battSave', T('batt_saver'), s.batterySaver, T('batt_hint'))}
    ${toggle('welcomeOn', T('welcome_on'), s.welcomeBack)}
    <div class="row"><label>${T('logs_row')} <div class="hint">${T('logs_hint')}</div></label><button class="btn ghost" id="openLogs">${T('open_logs')}</button></div>
  ${secClose}

  ${secOpen('privacy')}
    ${toggle('gInput', T('global_input'), s.globalInput, T('global_input_hint'))}
    ${toggle('letters', T('letters'), s.lettersOn)}
    ${toggle('privacy', T('privacy'), s.privacy)}
    <div class="note">${T('privacy_note')}</div>
  ${secClose}
  ${secOpen('modules')}
    ${MODULES.map((m) => toggle('mod_' + m.id, T(`mod_${m.id}`), m.enabled(s), T(`mod_${m.id}_d`))).join('')}
  ${secClose}
  ${secOpen('backup')}
    <div class="hint" style="margin-bottom:8px">${T('bk_hint')}</div>
    <div class="row"><button class="btn ghost" id="bkOut">${T('bk_export')}</button><button class="btn ghost" id="bkIn">${T('bk_import')}</button><span class="hint" id="bkMsg" role="status"></span></div>
  ${secClose}
  ${secOpen('update')}
    <div class="hint" style="margin-bottom:8px">${T('up_hint')}</div>
    <textarea id="upHash" rows="3" dir="ltr" placeholder="${esc(T('up_ph'))}"></textarea>
    <div class="row"><button class="btn ghost" id="upPick">${T('up_pick')}</button><button class="btn ghost" id="upOpen">${T('up_releases')} ↗</button></div>
    <div class="hint" id="upMsg" role="status" style="word-break:break-all"></div>
  ${secClose}
  ${secOpen('system')}
    ${toggle('auto', T('autolaunch'), s.autoLaunch, T('autolaunch_hint'))}
    <div class="row"><label>${T('quit_row')}</label><button class="btn ghost" id="quit">${T('quit')}</button></div>
  ${secClose}
  <section class="gh"><div class="row"><label>${T('github')}<div class="hint">${T('github_hint')} · github.com/TheMarwin/LittleCat</div></label><button class="btn" id="github">GitHub ↗</button></div></section>
    </div>
    </div>
  </div>`
  bind()
  drawFocus()
  drawReminders()
  drawDash()
  if (!s.onboarded) onboarding()
}

let dash: DashboardView | null = null
function drawDash() {
  const el = app.querySelector('#dash'), list = app.querySelector('#achList')
  if (!el || !list || !dash) return
  const when = (at: number) => new Intl.DateTimeFormat(s.lang, { dateStyle: 'short', timeStyle: 'short' }).format(at)
  el.innerHTML = [
    [T('mood_now', { m: T(`mood_${dash.mood}` as Key) }), T('energy_now', { n: Math.round(dash.energy * 100) })],
    [T('dash_focus'), T('unit_min', { n: Math.round(dash.focusTodayMs / 60000) })],
    [T('dash_next'), dash.next ? `${esc(dash.next.title)} · ${when(dash.next.at)}` : T('rem_empty')],
    [T('dash_days'), String(dash.progress.days)]
  ].map(([a, b]) => `<div class="row"><label>${a}</label><span>${b}</span></div>`).join('')
  const p = dash.progress
  list.innerHTML = s.achievementsOn ? ACHIEVEMENTS.map((a) => `<div class="ach ${p[a.counter] >= a.goal ? 'on' : ''}"><span>${p[a.counter] >= a.goal ? '🏆' : '🔒'} ${T(`ach_${a.id}`)}</span><small>${Math.min(p[a.counter], a.goal)}/${a.goal}</small></div>`).join('') : ''
}
const refreshDash = () => void api.getDashboard().then((d) => { dash = d; drawDash() })
setInterval(refreshDash, 4000)
refreshDash()

/** First run: three choices and a plain statement about privacy. */
function onboarding() {
  const o = document.createElement('div')
  o.className = 'onboard'
  o.innerHTML = `<div class="ob-card" role="dialog" aria-modal="true"><h2>${T('ob_title')}</h2><p>${T('ob_hello')}</p>
    <div class="row"><label>${T('language')}</label><select id="obLang">${app.querySelector('.langbox select')?.innerHTML ?? ''}</select></div>
    <div class="row"><label>${T('mem_name')}</label><input type="text" id="obName" maxlength="24" value="${esc(s.userName)}"></div>
    <div class="hint">${T('beh_mode')}</div><div class="chips">${BEHAVIORS.map(([k, l]) => `<button class="chip ${s.behavior === k ? 'on' : ''}" data-obbeh="${k}">${T(l)}</button>`).join('')}</div>
    <div class="hint">${T('sec_roam')}</div><div class="chips">${ROAM_FREQS.map((v) => `<button class="chip ${s.roam === v ? 'on' : ''}" data-obroam="${v}">${T(`roam_${v}`)}</button>`).join('')}</div>
    <div class="note">${T('ob_privacy')}</div><button class="btn" id="obGo">${T('ob_start')}</button></div>`
  app.appendChild(o)
  const name = () => (o.querySelector('#obName') as HTMLInputElement).value
  const lang = o.querySelector('#obLang') as HTMLSelectElement
  lang.value = s.lang
  lang.addEventListener('change', () => set({ lang: lang.value as Settings['lang'], userName: name() }))
  o.querySelectorAll<HTMLElement>('[data-obbeh]').forEach((b) => b.addEventListener('click', () => set({ behavior: b.dataset.obbeh as Settings['behavior'], userName: name() })))
  o.querySelectorAll<HTMLElement>('[data-obroam]').forEach((b) => b.addEventListener('click', () => set({ roam: b.dataset.obroam as Settings['roam'], userName: name() })))
  o.querySelector('#obGo')!.addEventListener('click', () => set({ onboarded: true, userName: name() }))
}

function bind() {
  const q = <T extends HTMLElement>(sel: string) => app.querySelector(sel) as T
  const chk = (id: string, key: keyof Settings) => q<HTMLInputElement>('#' + id).addEventListener('change', (e) => set({ [key]: (e.target as HTMLInputElement).checked }))
  chk('green', 'greenScreen'); app.querySelector('#follow')?.addEventListener('change', (e) => set({ followMouse: (e.target as HTMLInputElement).checked })); chk('locked', 'locked'); chk('sound', 'soundOn')
  chk('purr', 'purrOn'); app.querySelector('#packRandom')?.addEventListener('change', (e) => set({ packRandom: (e.target as HTMLInputElement).checked })); chk('letters', 'lettersOn'); chk('privacy', 'privacy'); chk('auto', 'autoLaunch')

  const on = (id: string, key: keyof Settings) => app.querySelector(`#${id}`)?.addEventListener('change', (e) => set({ [key]: (e.target as HTMLInputElement).checked }))
  on('autoDet', 'autoDetect'); on('detMusic', 'detectMusic'); on('detVideo', 'detectVideo'); on('voiceOn', 'catVoice')
  on('brkOn', 'breakOn')
  const add = () => {
    const title = q<HTMLInputElement>('#rText').value.trim()
    const at = new Date(q<HTMLInputElement>('#rAt').value).getTime()
    if (!title) { q<HTMLInputElement>('#rText').focus(); return }
    if (!Number.isFinite(at)) return
    void api.remindCmd({ t: 'add', title, at, repeat: q<HTMLSelectElement>('#rRep').value as 'none' | 'daily' | 'weekly' })
    q<HTMLInputElement>('#rText').value = ''
  }
  q('#rAdd').addEventListener('click', add)
  q('#rText').addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter') add() })
  const fcmd = (t: 'start' | 'pause' | 'resume' | 'stop' | 'skip' | 'reset') => void api.focusCmd({ t })
  app.querySelectorAll<HTMLElement>('[data-f]').forEach((b) => b.addEventListener('click', () => fcmd(b.dataset.f as Parameters<typeof fcmd>[0])))
  app.querySelectorAll<HTMLElement>('[data-quick]').forEach((b) => b.addEventListener('click', () => void api.focusCmd({ t: 'quick', minutes: Number(b.dataset.quick) })))
  q('#qGo').addEventListener('click', () => { const n = Number(q<HTMLInputElement>('#qCustom').value); if (n >= 1) void api.focusCmd({ t: 'quick', minutes: n }) })
  q('#fClear').addEventListener('click', () => void api.clearFocusHistory())
  on('fAuto', 'focusAutoNext'); on('fSound', 'focusSound'); on('fBadge', 'focusBadge'); on('nOn', 'notifOn'); on('nFocus', 'notifFocus'); on('nComp', 'notifCompanion')
  on('qOn', 'quietOn'); on('dndOn', 'dnd'); on('tBased', 'timeBased'); on('dlg', 'dialogue'); on('gInput', 'globalInput'); on('battSave', 'batterySaver'); on('welcomeOn', 'welcomeBack')
  app.querySelectorAll<HTMLElement>('[data-fs]').forEach((b) => b.addEventListener('click', () => set({ fsMode: b.dataset.fs as Settings['fsMode'] })))
  q('#openLogs').addEventListener('click', () => api.openLogs())
  app.querySelector('#qStart')?.addEventListener('change', (e) => set({ quietStart: toMin((e.target as HTMLInputElement).value) }))
  app.querySelector('#qEnd')?.addEventListener('change', (e) => set({ quietEnd: toMin((e.target as HTMLInputElement).value) }))
  app.querySelectorAll<HTMLElement>('[data-pers]').forEach((b) => b.addEventListener('click', () => set({ personality: b.dataset.pers })))
  sfx.setCustomMeows(s.customMeows.map((m) => m.id), (id) => api.getMeow(id))
  app.querySelector('#meowStyle')?.addEventListener('change', (e) => { const v = (e.target as HTMLSelectElement).value; set({ meowStyle: v }); sfx.meow(Math.max(0.4, s.volume), v) })
  app.querySelector('#meowTest')?.addEventListener('click', () => sfx.meow(Math.max(0.4, s.volume), s.meowStyle))
  app.querySelectorAll<HTMLElement>('[data-freq]').forEach((b) => b.addEventListener('click', () => set({ meowFreq: Number(b.dataset.freq) })))
  app.querySelector('#meowImp')?.addEventListener('click', async () => { const r = await api.importMeows(); meowMsg = r.error ? T('import_failed', { e: r.error }) : ''; if (r.error) render() })
  app.querySelector('#meowClear')?.addEventListener('click', () => void api.clearMeows())

  // sliders update live without re-rendering (so dragging isn't interrupted)
  const live = (id: string, key: keyof Settings, extra?: (v: number) => Partial<Settings>, fmt?: (v: number) => string) => {
    const el = app.querySelector<HTMLInputElement>('#' + id)
    if (!el) return // e.g. the real-cat sliders exist only in that mode
    el.addEventListener('input', () => {
      const v = Number(el.value)
      q('#' + id + 'V').textContent = fmt ? fmt(v) : Math.round(v * 100) + '%'
      set({ [key]: v, ...(extra?.(v) ?? {}) } as Partial<Settings>)
    })
  }
  live('scale', 'scale', () => ({ sizePreset: 'custom' })); live('opacity', 'opacity'); live('volume', 'volume'); live('fat', 'fat'); live('faceFat', 'faceFat')
  live('breakMin', 'breakMin', undefined, (v) => T('unit_min', { n: v })); live('breakSnooze', 'breakSnoozeMin', undefined, (v) => T('unit_min', { n: v }))
  live('focusMin', 'focusMin', undefined, (v) => T('unit_min', { n: v })); live('shortMin', 'shortMin', undefined, (v) => T('unit_min', { n: v })); live('longMin', 'longMin', undefined, (v) => T('unit_min', { n: v })); live('focusRounds', 'focusRounds', undefined, (v) => String(v))
  live('sleepMouse', 'catSleepMouseMin', undefined, mins); live('sleepPlay', 'catSleepPlayMin', undefined, mins)
  app.querySelector('#catSound')?.addEventListener('change', (e) => set({ catKeySound: (e.target as HTMLInputElement).checked }))
  app.querySelectorAll<HTMLElement>('[data-fat]').forEach((b) => b.addEventListener('click', () => set({ fat: Number(b.dataset.fat) })))
  app.querySelectorAll<HTMLElement>('[data-kb]').forEach((b) => b.addEventListener('click', () => set({ kbStyle: b.dataset.kb as KbStyle })))
  app.querySelectorAll<HTMLElement>('[data-mouse]').forEach((b) => b.addEventListener('click', () => set({ mouseStyle: b.dataset.mouse as MouseStyle })))
  app.querySelectorAll<HTMLElement>('[data-beh]').forEach((b) => b.addEventListener('click', () => set({ behavior: b.dataset.beh as Behavior })))
  app.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.addEventListener('click', () => {
    tab = b.dataset.tab!
    try { localStorage.setItem('lc-tab', tab) } catch { /* optional */ }
    app.querySelectorAll<HTMLElement>('.tab').forEach((x) => { const o = x.dataset.tab === tab; x.classList.toggle('on', o); x.setAttribute('aria-selected', String(o)) })
    app.querySelectorAll<HTMLElement>('.pane').forEach((x) => x.classList.toggle('on', x.dataset.pane === tab))
    app.querySelector('.content')?.scrollTo({ top: 0 })
  }))
  q<HTMLSelectElement>('#lang').addEventListener('change', (e) => { const v = (e.target as HTMLSelectElement).value; if (isLang(v)) set({ lang: v }) })
  q('#github').addEventListener('click', () => api.openGithub())
  const profile = q<HTMLSelectElement>('#profile')
  const preview = async () => {
    sfx.setRandom(s.packRandom)
    await sfx.setProfile(profile.value, api)
    for (const [i, code] of [30, 33, 36, 57].entries()) setTimeout(() => sfx.click(Math.max(0.35, s.volume), code), i * 150)
  }
  profile.addEventListener('change', () => { importMsg = ''; set({ soundProfile: profile.value }); void preview() })
  q('#preview').addEventListener('click', () => void preview())
  const imp = async (kind: 'folder' | 'zip') => {
    const r = await api.importSoundPack(kind)
    importMsg = r.error ? T('import_failed', { e: r.error }) : ''
    if (r.error) render()
  }
  q('#impZip').addEventListener('click', () => void imp('zip'))
  q('#impDir').addEventListener('click', () => void imp('folder'))
  app.querySelector('#delPack')?.addEventListener('click', () => void api.deleteSoundPack(s.soundProfile.slice(5)))

  app.querySelectorAll<HTMLElement>('[data-size]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.size as Exclude<SizePreset, 'custom'>
    set({ sizePreset: k, scale: SIZE_PRESETS[k] })
  }))
  app.querySelectorAll<HTMLElement>('[data-coat]').forEach((b) => b.addEventListener('click', (e) => {
    const del = (e.target as HTMLElement).dataset.del
    if (del !== undefined) {
      const rest = s.customCoats.filter((c) => c.name !== del)
      set({ customCoats: rest, coat: s.coat === 'custom:' + del ? 'black' : s.coat })
      return
    }
    set({ coat: b.dataset.coat!, draftCoat: null })
  }))

  // custom coat creator: live preview through draftCoat
  app.querySelectorAll<HTMLInputElement>('[data-c]').forEach((inp) => inp.addEventListener('input', () => {
    ;(draft as unknown as Record<string, string>)[inp.dataset.c!] = inp.value
    draft.name = q<HTMLInputElement>('#cname').value
    set({ coat: 'custom-draft', draftCoat: { ...draft, patches: null } })
  }))
  q('#csave').addEventListener('click', () => {
    const name = q<HTMLInputElement>('#cname').value.trim()
    if (!name) { q<HTMLInputElement>('#cname').focus(); return }
    const coat: Coat = { ...draft, name, patches: null }
    const list = s.customCoats.filter((c) => c.name !== name).concat(coat)
    set({ customCoats: list, coat: 'custom:' + name, draftCoat: null })
  })
  // ── Character Studio ──
  app.querySelectorAll<HTMLElement>('[data-slot]').forEach((b) => b.addEventListener('click', () => set({ [b.dataset.slot!]: b.dataset.v! } as Partial<Settings>)))
  q<HTMLInputElement>('#accColor').addEventListener('input', (e) => set({ accColor: (e.target as HTMLInputElement).value }))
  on('seasonalOn', 'seasonal')
  const chMsg = (m: string) => { const el = app.querySelector('#chMsg'); if (el) el.textContent = m }
  const currentCharacter = (name: string): Character => ({ name, coat: { ...resolveCoat(s), name: resolveCoat(s).name || name }, hat: s.hat, glasses: s.glasses, neck: s.neck, cloth: s.cloth, accColor: s.accColor, kbStyle: s.kbStyle, mouseStyle: s.mouseStyle })
  const addCharacter = (c: Character) => {
    const rest = s.characters.filter((x) => x.name !== c.name)
    if (rest.length >= MAX_CHARACTERS) { chMsg(T('ch_limit')); return false }
    set({ characters: [...rest, c] }); return true
  }
  const applyCharacter = (c: Character) => {
    const presetId = Object.keys(PRESETS).find((id) => JSON.stringify(PRESETS[id]) === JSON.stringify(c.coat))
    const coatPatch = presetId
      ? { coat: presetId, draftCoat: null }
      : { coat: 'custom:' + c.coat.name, customCoats: s.customCoats.filter((x) => x.name !== c.coat.name).concat(c.coat), draftCoat: null }
    set({ ...coatPatch, hat: c.hat, glasses: c.glasses, neck: c.neck, cloth: c.cloth, accColor: c.accColor, kbStyle: c.kbStyle, mouseStyle: c.mouseStyle })
  }
  q('#chSave').addEventListener('click', () => {
    const name = q<HTMLInputElement>('#chName').value.trim()
    if (!name) { q<HTMLInputElement>('#chName').focus(); return }
    addCharacter(currentCharacter(name))
  })
  app.querySelectorAll<HTMLElement>('[data-cha]').forEach((b) => b.addEventListener('click', () => applyCharacter(s.characters[Number(b.dataset.cha)])))
  app.querySelectorAll<HTMLElement>('[data-che]').forEach((b) => b.addEventListener('click', () => void api.exportCharacter(s.characters[Number(b.dataset.che)]).then((r) => { if (r.ok) chMsg(T('ch_exported')); else if (r.error) chMsg(r.error) })))
  app.querySelectorAll<HTMLElement>('[data-chd]').forEach((b) => b.addEventListener('click', () => set({ characters: s.characters.filter((_, i) => i !== Number(b.dataset.chd)) })))
  app.querySelectorAll<HTMLInputElement>('[data-chn]').forEach((inp) => inp.addEventListener('change', () => {
    const i = Number(inp.dataset.chn)
    const name = inp.value.trim().slice(0, 24)
    if (!name || s.characters.some((x, j) => j !== i && x.name === name)) { inp.value = s.characters[i].name; return }
    set({ characters: s.characters.map((x, j) => (j === i ? { ...x, name } : x)) })
  }))
  q('#chImport').addEventListener('click', () => void api.importCharacter().then((r) => {
    if (r.ok && r.character) { if (addCharacter(r.character)) chMsg(T('ch_imported')) } else if (r.error) chMsg(r.error)
  }))
  q('#chReset').addEventListener('click', () => set({ coat: 'black', draftCoat: null, ...DEFAULT_OUTFIT, kbStyle: 'compact', mouseStyle: 'modern' }))

  app.querySelectorAll<HTMLElement>('[data-season]').forEach((b) => b.addEventListener('click', () => set({ season: b.dataset.season as Settings['season'] })))
  on('seasonDesk', 'seasonDesktop')
  app.querySelectorAll<HTMLElement>('[data-roam]').forEach((b) => b.addEventListener('click', () => set({ roam: b.dataset.roam as Settings['roam'] })))
  q('#walkNow').addEventListener('click', () => api.walkNow())

  q('#reset').addEventListener('click', () => api.resetPosition())
  q('#quit').addEventListener('click', () => api.quit())
  q('#dFocus').addEventListener('click', () => fcmd('start'))
  q('#dWalk').addEventListener('click', () => api.walkNow())
  on('achOn', 'achievementsOn')
  q<HTMLInputElement>('#uName').addEventListener('change', (e) => set({ userName: (e.target as HTMLInputElement).value }))
  q('#memReset').addEventListener('click', () => void api.resetMemory().then(refreshDash))
  for (const m of MODULES) q<HTMLInputElement>('#mod_' + m.id).addEventListener('change', (e) => set(m.patch((e.target as HTMLInputElement).checked)))
  const done = (r: { ok: boolean; error?: string }) => { q('#bkMsg').textContent = r.ok ? T('bk_done') : r.error ?? '' }
  q('#bkOut').addEventListener('click', () => void api.exportBackup().then(done))
  q('#bkIn').addEventListener('click', () => void api.importBackup().then(done))
  q('#upOpen').addEventListener('click', () => api.openReleases())
  q('#upPick').addEventListener('click', () => void api.verifyInstaller(q<HTMLTextAreaElement>('#upHash').value).then((r) => {
    if (!r) return
    q('#upMsg').textContent = `${r.file}: ${r.match === true ? T('up_ok') : r.match === false ? T('up_bad') : T('up_hash', { h: r.actual })}`
  }))
}

api.onSettings((n) => {
  const typing = document.activeElement instanceof HTMLInputElement && ['range', 'color', 'text'].includes(document.activeElement.type)
  const prevCoat = s?.coat
  s = n
  if (!typing || prevCoat !== n.coat) render() // don't rebuild the DOM under an active slider/picker
})
api.onReminders((v) => { rv = v; drawReminders() })
void api.getReminders().then((v) => { rv = v; drawReminders() })
api.onFocus((v) => { fv = v; drawFocus() })
void api.getFocus().then((v) => { fv = v; drawFocus() })
setInterval(drawFocus, 1000)
api.onMedia((m) => { media = m; const el = app.querySelector('#detNow'); if (el) el.textContent = detText() })
void api.getMedia().then((m) => { media = m; const el = app.querySelector('#detNow'); if (el) el.textContent = detText() })
void api.getVersion().then((v) => { version = v; if (s) render() })
void api.getSettings().then((n) => {
  s = n
  const cur = n.coat.startsWith('custom:') ? n.customCoats.find((c) => 'custom:' + c.name === n.coat) : PRESETS[n.coat]
  draft = { ...(cur ?? PRESETS.black), name: '' }
  render()
})
