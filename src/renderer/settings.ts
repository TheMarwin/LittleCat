// Settings window UI. Every change is applied live (sent to main, saved by electron-store and
// broadcast back to the cat window). All text goes through t() (see shared/i18n.ts).
import './settings.css'
import { MEOW_STYLES, PRESETS, SIZE_PRESETS, SOUND_PROFILES, type Behavior, type MediaKind, type Coat, type KbStyle, type MouseStyle, type Settings, type SizePreset } from '../shared/types'
import { LANGS, isLang, isRtl, t as tr, type Key } from '../shared/i18n'
import { Sfx } from './audio'
import { installShim } from './api-shim'

if (!window.api) installShim()
const api = window.api
const sfx = new Sfx()
let importMsg = ''
let meowMsg = ''
let media: MediaKind = 'none'
let version = ''
const app = document.getElementById('app') as HTMLElement
let s: Settings
let draft: Coat = { ...PRESETS.black, name: '' }

const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
const set = (p: Partial<Settings>) => void api.setSettings(p)
const T = (k: Key, vars?: Record<string, string | number>) => tr(s.lang, k, vars)
const detText = () => T('det_now', { x: T(media === 'music' ? 'det_music_v' : media === 'video' ? 'det_video_v' : 'det_none') })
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

function render() {
  document.documentElement.lang = s.lang
  document.documentElement.dir = isRtl(s.lang) ? 'rtl' : 'ltr'
  document.title = T('win_title')
  const pct = (v: number) => Math.round(v * 100) + '%'
  const presets = Object.keys(PRESETS).map((id) =>
    `<button class="chip ${s.coat === id ? 'on' : ''}" data-coat="${id}"><span class="dot" style="background:${PRESETS[id].fur}"></span>${T(('coat_' + id) as Key)}</button>`).join('')
  const customs = s.customCoats.map((c) =>
    `<button class="chip ${s.coat === 'custom:' + c.name ? 'on' : ''}" data-coat="custom:${esc(c.name)}"><span class="dot" style="background:${c.fur}"></span>${esc(c.name)}<span class="x" data-del="${esc(c.name)}" title="${T('delete')}">×</span></button>`).join('')
  const isPack = s.soundProfile.startsWith('pack:')
  app.innerHTML = `
  <h1>🐈 ${T('title')}</h1><p class="sub">${T('subtitle')} · ${T('version', { v: version })}</p>

  <section><h2>${T('sec_behavior')}</h2>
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
  </section>

  <section><h2>${T('sec_auto')}</h2>
    ${toggle('autoDet', T('auto_on'), s.autoDetect, T('auto_hint'))}
    ${s.autoDetect ? `${toggle('detMusic', T('det_music'), s.detectMusic)}${toggle('detVideo', T('det_video'), s.detectVideo)}<div class="hint" id="detNow">${detText()}</div>` : ''}
  </section>

  <section><h2>${T('sec_coat')}</h2><div class="chips">${presets}</div></section>

  <section><h2>${T('sec_custom')}</h2>
    <div class="grid2">${COLOR_FIELDS.map(([k, l]) => `<div class="row"><label>${T(l)}</label><input type="color" data-c="${k}" value="${draft[k] as string}"></div>`).join('')}</div>
    <div class="row"><input type="text" id="cname" placeholder="${esc(T('ph_name'))}" value="${esc(draft.name)}"><button class="btn" id="csave">${T('save')}</button></div>
    ${s.customCoats.length ? `<div class="hint" style="margin:8px 0 6px">${T('saved_coats')}</div><div class="chips">${customs}</div>` : ''}
  </section>

  <section><h2>${T('sec_size')}</h2>
    <div class="chips" style="margin-bottom:8px">${(Object.keys(SIZE_PRESETS) as Array<keyof typeof SIZE_PRESETS>).map((k) =>
      `<button class="chip ${s.sizePreset === k ? 'on' : ''}" data-size="${k}">${T(SIZE_KEYS[k])}</button>`).join('')}</div>
    ${slider('scale', T('scale'), s.scale, 0.3, 2.2, 0.01, pct(s.scale))}
    ${slider('opacity', T('opacity'), s.opacity, 0.3, 1, 0.01, pct(s.opacity))}
    ${toggle('green', T('green'), s.greenScreen, T('green_hint'))}
  </section>

  <section><h2>${T('sec_fat')}</h2>
    <div class="chips" style="margin-bottom:8px">${FAT_PRESETS.map(([l, v]) => `<button class="chip ${Math.abs(s.fat - v) < 0.04 ? 'on' : ''}" data-fat="${v}">${T(l)}</button>`).join('')}</div>
    ${slider('fat', T('fat_body'), s.fat, 0, 1, 0.01, pct(s.fat))}
    ${slider('faceFat', T('fat_face'), s.faceFat, 0, 1, 0.01, pct(s.faceFat))}
    <div class="hint">${T('fat_hint')}</div>
  </section>

  <section><h2>${T('sec_kbmouse')}</h2>
    <div class="hint" style="margin-bottom:6px">${T('kb_model')}</div>
    <div class="chips" style="margin-bottom:10px">${KB_STYLES.map(([k, l]) => `<button class="chip ${s.kbStyle === k ? 'on' : ''}" data-kb="${k}">${T(l)}</button>`).join('')}</div>
    <div class="hint" style="margin-bottom:6px">${T('mouse_model')}</div>
    <div class="chips" style="margin-bottom:10px">${MOUSE_STYLES.map(([k, l]) => `<button class="chip ${s.mouseStyle === k ? 'on' : ''}" data-mouse="${k}">${T(l)}</button>`).join('')}</div>
    <div class="hint">${T('kbmouse_hint')}</div>
  </section>

  <section><h2>${T('sec_sound')}</h2>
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
  </section>

  <section><h2>${T('sec_voice')}</h2>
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
  </section>

  <section><h2>${T('sec_privacy')}</h2>
    ${toggle('letters', T('letters'), s.lettersOn)}
    ${toggle('privacy', T('privacy'), s.privacy)}
    <div class="note">${T('privacy_note')}</div>
  </section>

  <section><h2>${T('sec_system')}</h2>
    <div class="row"><label for="lang">🌐 ${T('language')}</label>
      <select id="lang">${LANGS.map((l) => `<option value="${l.id}" ${s.lang === l.id ? 'selected' : ''}>${l.name}</option>`).join('')}</select></div>
    ${toggle('auto', T('autolaunch'), s.autoLaunch, T('autolaunch_hint'))}
    <div class="row"><label>${T('quit_row')}</label><button class="btn ghost" id="quit">${T('quit')}</button></div>
  </section>

  <section class="gh"><div class="row"><label>${T('github')}<div class="hint">${T('github_hint')} · github.com/TheMarwin/LittleCat</div></label><button class="btn" id="github">GitHub ↗</button></div></section>`
  bind()
}

function bind() {
  const q = <T extends HTMLElement>(sel: string) => app.querySelector(sel) as T
  const chk = (id: string, key: keyof Settings) => q<HTMLInputElement>('#' + id).addEventListener('change', (e) => set({ [key]: (e.target as HTMLInputElement).checked }))
  chk('green', 'greenScreen'); app.querySelector('#follow')?.addEventListener('change', (e) => set({ followMouse: (e.target as HTMLInputElement).checked })); chk('locked', 'locked'); chk('sound', 'soundOn')
  chk('purr', 'purrOn'); app.querySelector('#packRandom')?.addEventListener('change', (e) => set({ packRandom: (e.target as HTMLInputElement).checked })); chk('letters', 'lettersOn'); chk('privacy', 'privacy'); chk('auto', 'autoLaunch')

  const on = (id: string, key: keyof Settings) => app.querySelector(`#${id}`)?.addEventListener('change', (e) => set({ [key]: (e.target as HTMLInputElement).checked }))
  on('autoDet', 'autoDetect'); on('detMusic', 'detectMusic'); on('detVideo', 'detectVideo'); on('voiceOn', 'catVoice')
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
  live('sleepMouse', 'catSleepMouseMin', undefined, mins); live('sleepPlay', 'catSleepPlayMin', undefined, mins)
  app.querySelector('#catSound')?.addEventListener('change', (e) => set({ catKeySound: (e.target as HTMLInputElement).checked }))
  app.querySelectorAll<HTMLElement>('[data-fat]').forEach((b) => b.addEventListener('click', () => set({ fat: Number(b.dataset.fat) })))
  app.querySelectorAll<HTMLElement>('[data-kb]').forEach((b) => b.addEventListener('click', () => set({ kbStyle: b.dataset.kb as KbStyle })))
  app.querySelectorAll<HTMLElement>('[data-mouse]').forEach((b) => b.addEventListener('click', () => set({ mouseStyle: b.dataset.mouse as MouseStyle })))
  app.querySelectorAll<HTMLElement>('[data-beh]').forEach((b) => b.addEventListener('click', () => set({ behavior: b.dataset.beh as Behavior })))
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
  q('#reset').addEventListener('click', () => api.resetPosition())
  q('#quit').addEventListener('click', () => api.quit())
}

api.onSettings((n) => {
  const typing = document.activeElement instanceof HTMLInputElement && ['range', 'color', 'text'].includes(document.activeElement.type)
  const prevCoat = s?.coat
  s = n
  if (!typing || prevCoat !== n.coat) render() // don't rebuild the DOM under an active slider/picker
})
api.onMedia((m) => { media = m; const el = app.querySelector('#detNow'); if (el) el.textContent = detText() })
void api.getMedia().then((m) => { media = m; const el = app.querySelector('#detNow'); if (el) el.textContent = detText() })
void api.getVersion().then((v) => { version = v; if (s) render() })
void api.getSettings().then((n) => {
  s = n
  const cur = n.coat.startsWith('custom:') ? n.customCoats.find((c) => 'custom:' + c.name === n.coat) : PRESETS[n.coat]
  draft = { ...(cur ?? PRESETS.black), name: '' }
  render()
})
