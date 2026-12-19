// Preload: exposes a tiny, typed bridge to the renderer. No Node access leaks through.
import { contextBridge, ipcRenderer } from 'electron'
import type { PetApi } from './shared/types'

const api: PetApi = {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (patch) => ipcRenderer.invoke('settings:set', patch),
  onSettings: (cb) => { ipcRenderer.on('settings', (_e, s) => cb(s)) },
  onKey: (cb) => { ipcRenderer.on('key', (_e, m) => cb(m)) },
  onMouse: (cb) => { ipcRenderer.on('mouse', (_e, m) => cb(m)) },
  onCursor: (cb) => { ipcRenderer.on('cursor', (_e, m) => cb(m)) },
  onVisible: (cb) => { ipcRenderer.on('visible', (_e, v) => cb(v)) },
  setIgnoreMouse: (ignore) => ipcRenderer.send('pet:ignore', ignore),
  dragStart: () => ipcRenderer.send('pet:dragStart'),
  dragStop: () => ipcRenderer.send('pet:dragStop'),
  alive: () => ipcRenderer.send('pet:alive'),
  reportSleeping: (s) => ipcRenderer.send('pet:sleeping', s),
  openSettings: () => ipcRenderer.send('app:openSettings'),
  resetPosition: () => ipcRenderer.send('app:resetPosition'),
  importSoundPack: (kind) => ipcRenderer.invoke('sound:import', kind),
  deleteSoundPack: (id) => ipcRenderer.invoke('sound:delete', id),
  getSoundPack: (id) => ipcRenderer.invoke('sound:get', id),
  getVersion: () => ipcRenderer.invoke('app:version'),
  openGithub: () => ipcRenderer.send('app:openGithub'),
  onMedia: (cb) => { ipcRenderer.on('media', (_e, m) => cb(m)) },
  getMedia: () => ipcRenderer.invoke('media:get'),
  importMeows: () => ipcRenderer.invoke('meow:import'),
  clearMeows: () => ipcRenderer.invoke('meow:clear'),
  getMeow: (id) => ipcRenderer.invoke('meow:get', id),
  getReminders: () => ipcRenderer.invoke('remind:get'),
  remindCmd: (cmd) => ipcRenderer.invoke('remind:cmd', cmd),
  onReminders: (cb) => { ipcRenderer.on('reminders', (_e, v) => cb(v)) },
  openQuick: () => ipcRenderer.send('quick:open'),
  quickAction: (a) => ipcRenderer.send('quick:action', a),
  getFocus: () => ipcRenderer.invoke('focus:get'),
  focusCmd: (cmd) => ipcRenderer.invoke('focus:cmd', cmd),
  onFocus: (cb) => { ipcRenderer.on('focus', (_e, v) => cb(v)) },
  onSay: (cb) => { ipcRenderer.on('say', (_e, m) => cb(m)) },
  clearFocusHistory: () => ipcRenderer.invoke('focus:clear'),
  healClicks: () => ipcRenderer.send('pet:heal'),
  onSystem: (cb) => { ipcRenderer.on('system', (_e, v) => cb(v)) },
  exportCharacter: (c) => ipcRenderer.invoke('char:export', c),
  importCharacter: () => ipcRenderer.invoke('char:import'),
  openLogs: () => ipcRenderer.send('app:openLogs'),
  quit: () => ipcRenderer.send('app:quit')
}

contextBridge.exposeInMainWorld('api', api)
