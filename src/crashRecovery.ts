// Local error log + automatic recovery from renderer crashes / hangs.
//  The log lives in userData/logs/littlecat.log, is capped (rotated at 256 KB) and never leaves the PC.
//  It records error messages and recovery events only: never keystrokes or typed text.
import { app, type BrowserWindow, type WebContents } from 'electron'
import { appendFileSync, existsSync, mkdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CrashGuard, formatLogLine, needsRotation } from './core/crashGuard'

const logDir = () => join(app.getPath('userData'), 'logs')
const logFile = () => join(logDir(), 'littlecat.log')
export const logFolder = logDir

export function log(kind: string, message: string) {
  try {
    mkdirSync(logDir(), { recursive: true })
    const f = logFile()
    if (existsSync(f) && needsRotation(statSync(f).size)) renameSync(f, f + '.old')
    appendFileSync(f, formatLogLine(Date.now(), kind, message))
  } catch { /* logging must never crash the app */ }
}

const flagFile = () => join(app.getPath('userData'), 'running.flag')

/** Call once at start. Returns true when the previous session did not end cleanly. */
export function markSessionStart(): boolean {
  const crashed = existsSync(flagFile())
  if (crashed) log('session', 'previous session ended unexpectedly')
  try { writeFileSync(flagFile(), String(Date.now())) } catch { /* ignore */ }
  return crashed
}
export function markSessionEnd() { try { unlinkSync(flagFile()) } catch { /* ignore */ } }

export function installProcessHandlers() {
  process.on('uncaughtException', (e) => log('uncaught', e?.stack ?? String(e)))
  process.on('unhandledRejection', (e) => log('rejection', e instanceof Error ? e.stack ?? e.message : String(e)))
  app.on('child-process-gone', (_e, d) => log('child-gone', `${d.type} ${d.reason} code=${d.exitCode}`))
}

const guard = new CrashGuard(3, 60000)

/** Reloads a window whose renderer crashed or hung (at most 3 times per minute). */
export function watchWindow(win: BrowserWindow, name: string) {
  const wc: WebContents = win.webContents
  const recover = (why: string) => {
    log('recover', `${name}: ${why}`)
    if (win.isDestroyed()) return
    if (!guard.allow(Date.now())) { log('recover', `${name}: too many failures, not reloading`); return }
    try { wc.reloadIgnoringCache() } catch (e) { log('recover', `${name}: reload failed ${String(e)}`) }
  }
  wc.on('render-process-gone', (_e, d) => { if (d.reason !== 'clean-exit') recover(`renderer gone (${d.reason})`) })
  let hangTimer: NodeJS.Timeout | null = null
  win.on('unresponsive', () => {
    log('hang', `${name} is not responding`)
    hangTimer = setTimeout(() => { if (!win.isDestroyed()) recover('still unresponsive after 8 s') }, 8000)
  })
  win.on('responsive', () => { if (hangTimer) clearTimeout(hangTimer); hangTimer = null })
  win.on('closed', () => { if (hangTimer) clearTimeout(hangTimer) })
}
