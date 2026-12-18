// Detects "a full-screen app / game / presentation is running" so the cat can stay out of the way.
//
// How: Windows itself decides when an app is full-screen or presenting and publishes it through
// SHQueryUserNotificationState (the state used to suppress toasts). A hidden PowerShell process asks
// for that number every 3 seconds and prints ONE integer per round. Nothing about the screen's
// content, window titles or running programs is read; nothing is stored or sent.
import { spawn, type ChildProcess } from 'node:child_process'
import { Debounce, isFullscreenState } from './core/system'

export const FS_SCRIPT = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class LcNotif {
  [DllImport("shell32.dll")] public static extern int SHQueryUserNotificationState(out int state);
}
"@
while ($true) {
  $st = 0
  [void][LcNotif]::SHQueryUserNotificationState([ref]$st)
  [Console]::Out.WriteLine($st)
  [Console]::Out.Flush()
  Start-Sleep -Milliseconds 3000
}
`

export class FullscreenWatcher {
  private child: ChildProcess | null = null
  private wanted = false
  private fails = 0
  private deb = new Debounce(false, 2)
  constructor(private onChange: (on: boolean) => void) {}

  get on() { return this.deb.value }

  start() {
    if (process.platform !== 'win32' || this.wanted) return
    this.wanted = true
    this.fails = 0
    this.spawn()
  }

  stop() {
    this.wanted = false
    if (this.child) { try { this.child.kill() } catch { /* already gone */ } this.child = null }
    if (this.deb.value) { this.deb = new Debounce(false, 2); this.onChange(false) }
  }

  private spawn() {
    if (!this.wanted) return
    const b64 = Buffer.from(FS_SCRIPT, 'utf16le').toString('base64')
    let buf = ''
    try {
      this.child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', b64], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] })
    } catch { this.wanted = false; return }
    const started = Date.now()
    this.child.stdout?.on('data', (d: Buffer) => {
      buf += d.toString('utf8')
      let i: number
      while ((i = buf.indexOf('\n')) >= 0) {
        const n = Number(buf.slice(0, i).trim())
        buf = buf.slice(i + 1)
        if (Number.isInteger(n) && n >= 0 && n < 20) { this.fails = 0; if (this.deb.push(isFullscreenState(n))) this.onChange(this.deb.value) }
      }
    })
    this.child.on('error', () => { this.wanted = false })
    this.child.on('exit', () => {
      this.child = null
      if (!this.wanted) return
      if (Date.now() - started < 8000) this.fails++
      if (this.fails >= 4) { this.wanted = false; return }
      setTimeout(() => this.spawn(), 4000 * (this.fails + 1))
    })
  }
}
