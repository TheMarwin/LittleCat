// Quick Actions panel: a small window that opens from the tray (click) or by right-clicking the cat.
import './settings.css'
import './quick.css'
import { isRtl, t as tr, type Key } from '../shared/i18n'
import type { FocusView, RemindersView, Settings } from '../shared/types'
import { installShim } from './api-shim'

if (!window.api) installShim()
const api = window.api
const app = document.getElementById('app') as HTMLElement
let s: Settings
let fv: FocusView | null = null
let rv: RemindersView = { items: [], alert: null }
const QUICK = [5, 10, 15, 25, 30, 60]
const WHEN = [10, 30, 60, 120]

const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
const T = (k: Key, vars?: Record<string, string | number>) => tr(s.lang, k, vars)
const ic = (d: string) => `<span class="ic"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg></span>`
const ICON = {
  focus: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  timer: '<path d="M10 2h4M12 14l3-3M12 22a8 8 0 1 0 0-16 8 8 0 0 0 0 16z"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'
}
const clock = (ms: number) => { const x = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}` }
const when = (at: number) => new Intl.DateTimeFormat(s.lang, { weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(at))

function render() {
  document.documentElement.lang = s.lang
  document.documentElement.dir = isRtl(s.lang) ? 'rtl' : 'ltr'
  const st = !fv || fv.phase === 'idle' ? 'idle' : fv.running ? 'running' : 'paused'
  const a = rv.alert
  app.innerHTML = `<div id="qa">
    ${a ? `<div class="qa-card qa-alert"><b>${esc(a.title)}</b><div class="qa-row">
        <button class="btn" data-alert="snooze">${T('alert_snooze', { n: s.breakSnoozeMin })}</button><button class="btn ghost" data-alert="dismiss">${T('alert_done')}</button></div></div>` : ''}
    <div class="qa-card"><h3>${ic(ICON.focus)}${T('qa_focus')} <span class="mute" id="qFocus" style="margin-inline-start:auto"></span></h3>
      <div class="qa-row" style="margin-top:8px" id="qBtns">${st === 'idle'
        ? `<button class="btn" data-f="start">${T('f_start')}</button>`
        : `<button class="btn" data-f="${st === 'running' ? 'pause' : 'resume'}">${T(st === 'running' ? 'f_pause' : 'f_resume')}</button><button class="btn ghost" data-f="skip">${T('f_skip')}</button><button class="btn ghost" data-f="stop">${T('f_stop')}</button>`}</div></div>
    <div class="qa-card"><h3>${ic(ICON.timer)}${T('qa_timer')}</h3><div class="qa-grid" style="margin-top:8px">${QUICK.map((n) => `<button class="chip" data-quick="${n}">${T('unit_min', { n })}</button>`).join('')}</div></div>
    <div class="qa-card"><h3>${ic(ICON.bell)}${T('qa_new')}</h3>
      <div class="qa-row" style="margin-top:8px"><input type="text" id="rText" maxlength="80" placeholder="${esc(T('rem_ph'))}"></div>
      <div class="qa-row" style="margin-top:6px"><select id="rWhen">${WHEN.map((n) => `<option value="${n}">${T('rem_in', { n })}</option>`).join('')}</select><button class="btn" id="rAdd">${T('rem_add')}</button></div></div>
    <div class="qa-card"><h3>${ic(ICON.list)}${T('qa_upcoming')}</h3><div class="qa-list" style="margin-top:6px">${rv.items.length
      ? rv.items.slice(0, 3).map((r) => `<div><span>${esc(r.title)}</span><span class="mute">${when(r.at)} <button class="x" data-rm="${r.id}" title="${T('delete')}">×</button></span></div>`).join('')
      : `<span class="mute">${T('rem_empty')}</span>`}</div></div>
    <div class="qa-card">
      <div class="qa-tog"><span>${T('dnd')}</span><input type="checkbox" id="tDnd" ${s.dnd ? 'checked' : ''}></div>
      <div class="qa-tog"><span>${T('qa_privacy')}</span><input type="checkbox" id="tPriv" ${s.privacy ? 'checked' : ''}></div>
      <div class="qa-tog"><span>${T('qa_lock')}</span><input type="checkbox" id="tLock" ${s.locked ? 'checked' : ''}></div></div>
    <div class="qa-foot"><button class="btn ghost" data-qa="settings">${ic(ICON.bolt)} ${T('qa_settings')}</button><button class="btn ghost" data-qa="toggleCat">${T('qa_toggle_cat')}</button></div>
    <button class="btn ghost" id="qaWalk">🦋 ${T('walk_now')}</button>
    <button class="btn ghost" data-qa="quit">${T('qa_quit')}</button>
  </div>`
  bind()
  drawFocus()
}

function drawFocus() {
  const el = document.getElementById('qFocus')
  if (!el) return
  el.textContent = !fv || fv.phase === 'idle' ? T('ph_idle') : `${T(('ph_' + fv.phase) as Key)} · ${clock(fv.running ? fv.endsAt - Date.now() : fv.remainingMs)}`
}

function bind() {
  const set = (p: Partial<Settings>) => void api.setSettings(p)
  app.querySelectorAll<HTMLElement>('[data-f]').forEach((b) => b.addEventListener('click', () => void api.focusCmd({ t: b.dataset.f as 'start' | 'pause' | 'resume' | 'stop' | 'skip' })))
  app.querySelectorAll<HTMLElement>('[data-quick]').forEach((b) => b.addEventListener('click', () => void api.focusCmd({ t: 'quick', minutes: Number(b.dataset.quick) })))
  app.querySelectorAll<HTMLElement>('[data-alert]').forEach((b) => b.addEventListener('click', () => void api.remindCmd(b.dataset.alert === 'snooze' ? { t: 'snooze', minutes: s.breakSnoozeMin } : { t: 'dismiss' })))
  app.querySelectorAll<HTMLElement>('[data-rm]').forEach((b) => b.addEventListener('click', () => void api.remindCmd({ t: 'remove', id: b.dataset.rm! })))
  app.querySelectorAll<HTMLElement>('[data-qa]').forEach((b) => b.addEventListener('click', () => api.quickAction(b.dataset.qa as 'settings' | 'toggleCat' | 'quit')))
  const add = () => {
    const el = document.getElementById('rText') as HTMLInputElement
    const title = el.value.trim()
    if (!title) { el.focus(); return }
    const mins = Number((document.getElementById('rWhen') as HTMLSelectElement).value)
    void api.remindCmd({ t: 'add', title, at: Date.now() + mins * 60000, repeat: 'none' })
  }
  document.getElementById('rAdd')?.addEventListener('click', add)
  document.getElementById('rText')?.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter') add() })
  document.getElementById('qaWalk')?.addEventListener('click', () => api.walkNow())
  document.getElementById('tDnd')?.addEventListener('change', (e) => set({ dnd: (e.target as HTMLInputElement).checked }))
  document.getElementById('tPriv')?.addEventListener('change', (e) => set({ privacy: (e.target as HTMLInputElement).checked }))
  document.getElementById('tLock')?.addEventListener('change', (e) => set({ locked: (e.target as HTMLInputElement).checked }))
}

const typing = () => document.activeElement instanceof HTMLInputElement && document.activeElement.type === 'text'
api.onSettings((n) => { s = n; if (!typing()) render() })
api.onFocus((v) => { fv = v; if (!typing()) render() })
api.onReminders((v) => { rv = v; if (!typing()) render() })
setInterval(drawFocus, 1000)
void Promise.all([api.getSettings(), api.getFocus(), api.getReminders()]).then(([a, b, c]) => { s = a; fv = b; rv = c; render() })
