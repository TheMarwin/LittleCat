// Main-process side of the companion extras: milestones, backup / restore and the installer check.
import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { bump, emptyProgress, parseProgress, visit, type AchievementId, type Counter } from './core/achievements'
import { parseBackup, serializeBackup } from './core/backup'
import { expectedHash, sha256 } from './core/verify'
import { t } from './shared/i18n'
import { DEFAULT_SETTINGS, type CompanionMsg, type DashboardView, type RemindCmd, type RemindersView, type Settings } from './shared/types'

interface Deps {
  get: () => Settings
  save: (p: Partial<Settings>) => void          // already-trusted values (progress)
  apply: (p: Partial<Settings>) => unknown      // untrusted values, validated like any change
  say: (m: CompanionMsg) => void
  parent: () => BrowserWindow | null
  reminders: () => RemindersView | undefined
  remind: (c: RemindCmd) => void
  focusTodayMs: () => number
}

export function initPlayerData(d: Deps) {
  let mood = { mood: 'relaxed', energy: 0.8 }
  const record = (step: { progress: Settings['progress']; fresh: AchievementId[] }) => {
    d.save({ progress: step.progress })
    const s = d.get()
    if (s.achievementsOn && step.fresh.length) d.say({ kind: 'achievement', bubble: true, chime: false, text: `🏆 ${t(s.lang, `ach_${step.fresh[0]}`)}` })
  }
  const count = (c: Counter) => record(bump(parseProgress(d.get().progress), c))
  const today = () => record(visit(parseProgress(d.get().progress), new Date()))
  today()
  setInterval(today, 30 * 60000)

  const dialogOpts = () => d.parent()
  const filters = [{ name: 'LittleCat backup', extensions: ['json'] }]

  ipcMain.on('pet:track', (_e, c: unknown) => { if (c === 'pets' || c === 'walks' || c === 'carries') count(c) })
  ipcMain.on('pet:mood', (_e, m: unknown) => {
    const o = m as { mood?: unknown; energy?: unknown } | null
    if (o && typeof o.mood === 'string' && typeof o.energy === 'number') mood = { mood: o.mood.slice(0, 20), energy: Math.max(0, Math.min(1, o.energy)) }
  })
  ipcMain.handle('dash:get', (): DashboardView => ({
    ...mood,
    progress: parseProgress(d.get().progress),
    focusTodayMs: d.focusTodayMs(),
    next: d.reminders()?.items[0] ?? null
  }))
  ipcMain.handle('data:reset', () => { d.apply({ userName: '' }); d.save({ progress: emptyProgress() }); today() })

  ipcMain.handle('backup:export', async () => {
    try {
      const w = dialogOpts()
      const opts = { defaultPath: 'littlecat-backup.json', filters }
      const r = w ? await dialog.showSaveDialog(w, opts) : await dialog.showSaveDialog(opts)
      if (r.canceled || !r.filePath) return { ok: false }
      writeFileSync(r.filePath, serializeBackup(d.get(), d.reminders()?.items ?? [], app.getVersion()), 'utf8')
      return { ok: true }
    } catch (err) { return { ok: false, error: (err as Error).message } }
  })
  ipcMain.handle('backup:import', async () => {
    try {
      const w = dialogOpts()
      const opts = { properties: ['openFile' as const], filters }
      const r = w ? await dialog.showOpenDialog(w, opts) : await dialog.showOpenDialog(opts)
      if (r.canceled || !r.filePaths[0]) return { ok: false }
      const res = parseBackup(readFileSync(r.filePaths[0], 'utf8'), DEFAULT_SETTINGS)
      if (!res.ok) return res
      const { progress, ...rest } = res.backup.settings
      d.apply(rest as Partial<Settings>)
      if (progress) d.save({ progress: parseProgress(progress) })
      const have = new Set((d.reminders()?.items ?? []).map((x) => `${x.title}|${x.at}`))
      for (const x of res.backup.reminders) if (!have.has(`${x.title}|${x.at}`)) d.remind({ t: 'add', ...x })
      return { ok: true }
    } catch (err) { return { ok: false, error: (err as Error).message } }
  })

  ipcMain.handle('update:verify', async (_e, input: unknown) => {
    try {
      const w = dialogOpts()
      const opts = { properties: ['openFile' as const], filters: [{ name: 'Installer', extensions: ['exe'] }] }
      const r = w ? await dialog.showOpenDialog(w, opts) : await dialog.showOpenDialog(opts)
      if (r.canceled || !r.filePaths[0]) return null
      const file = r.filePaths[0]
      if (statSync(file).size > 600 * 1024 * 1024) return null
      const actual = sha256(readFileSync(file))
      const expected = expectedHash(String(input ?? '').slice(0, 5000), basename(file))
      return { file: basename(file), actual, match: expected === null ? null : expected === actual }
    } catch { return null }
  })
  ipcMain.on('app:openReleases', () => { void shell.openExternal('https://github.com/TheMarwin/LittleCat/releases') })

  return { count }
}
