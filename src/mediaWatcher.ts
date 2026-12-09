// Detects what is playing on the PC so the cat can react (popcorn for videos, headphones for music).
//
// How: Windows exposes every playing media session (Spotify, VLC, Chrome/Edge/Firefox tabs such as
// YouTube, Netflix, SoundCloud …) through the "System Media Transport Controls". A small, hidden
// Windows PowerShell process reads them every few seconds and prints ONE word per round:
// none | music | video.
//
// PRIVACY: nothing leaves this machine. The script reads only whether a session is playing plus, for
// browsers, the media title/artist text to tell a video site from a music site; that text is matched
// against a built-in keyword list inside PowerShell and is never printed, stored, logged or sent.
// Only the single word above reaches the app.
import { spawn, type ChildProcess } from 'node:child_process'
import type { MediaKind } from './shared/types'

export const MEDIA_SCRIPT = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation` + "`" + String.raw`1' })[0]
function Await($op, $type) { $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(-1) | Out-Null; $t.Result }
[void][Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime]
[void][Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType=WindowsRuntime]
$mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$musicApps = 'spotify|zunemusic|itunes|applemusic|tidal|deezer|foobar|musicbee|winamp|aimp|groove|amazonmusic|pandora|youtubemusic|ytmusic|anghami|radiojavan|soundcloud|yandex.*music'
$videoApps = 'vlc|potplayer|mpc-hc|mpc-be|mpv|kmplayer|smplayer|netflix|zunevideo|video\.ui|primevideo|disney|plex|kodi|jellyfin|stremio|gomplayer|wmplayer|twitch|hulu|crunchyroll'
$browsers = 'chrome|msedge|firefox|brave|opera|vivaldi|yandex|chromium|thorium|waterfox|librewolf|zen'
$musicWeb = 'music\.youtube|youtube music|spotify|soundcloud|deezer|tidal|music\.apple|apple music|anghami|radiojavan|radio javan|bandcamp|pandora|music\.amazon|napster|jiosaavn|gaana|audiomack|mixcloud|podcast'
$videoWeb = 'youtube|netflix|twitch|vimeo|primevideo|prime video|disneyplus|disney\+|hulu|aparat|filimo|namava|telewebion|dailymotion|crunchyroll|hbomax|max\.com|bilibili|rumble|kick\.com|peacock|tubi|movie|film|anime|episode|trailer'
function Classify($s) {
  $id = ([string]$s.SourceAppUserModelId).ToLower()
  if ($id -match $musicApps) { return 'music' }
  if ($id -match $videoApps) { return 'video' }
  if ($id -match $browsers) {
    $txt = ''
    try {
      $p = Await ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
      $txt = (([string]$p.Artist) + ' ' + ([string]$p.AlbumTitle) + ' ' + ([string]$p.Title)).ToLower()
    } catch {}
    if ($txt -match $musicWeb) { return 'music' }
    if ($txt -match $videoWeb) { return 'video' }
    return 'video'
  }
  $t = 0
  try { $t = [int]$s.GetPlaybackInfo().PlaybackType } catch {}
  if ($t -eq 2) { return 'video' }
  return 'music'
}
while ($true) {
  $res = 'none'
  try {
    $found = @()
    foreach ($s in $mgr.GetSessions()) {
      if ([int]$s.GetPlaybackInfo().PlaybackStatus -eq 4) { $found += (Classify $s) }
    }
    if ($found -contains 'video') { $res = 'video' } elseif ($found -contains 'music') { $res = 'music' }
  } catch {}
  [Console]::Out.WriteLine($res)
  [Console]::Out.Flush()
  Start-Sleep -Milliseconds 2500
}
`

export class MediaWatcher {
  private child: ChildProcess | null = null
  private wanted = false
  private fails = 0
  private pending: MediaKind = 'none'
  private pendingN = 0
  current: MediaKind = 'none'

  constructor(private onChange: (m: MediaKind) => void) {}

  /** Windows only (needs Windows 10 1809+). Anywhere else this quietly does nothing. */
  start() {
    if (process.platform !== 'win32' || this.wanted) return
    this.wanted = true
    this.fails = 0
    this.spawn()
  }

  stop() {
    this.wanted = false
    if (this.child) { try { this.child.kill() } catch { /* already gone */ } this.child = null }
    this.set('none')
  }

  private spawn() {
    if (!this.wanted) return
    const b64 = Buffer.from(MEDIA_SCRIPT, 'utf16le').toString('base64')
    let buf = ''
    try {
      this.child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', b64], {
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'ignore']
      })
    } catch { this.give(); return }
    const started = Date.now()
    this.child.stdout?.on('data', (d: Buffer) => {
      buf += d.toString('utf8')
      let i: number
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim().toLowerCase()
        buf = buf.slice(i + 1)
        if (line === 'none' || line === 'music' || line === 'video') { this.fails = 0; this.reading(line) }
      }
    })
    this.child.on('error', () => this.give())
    this.child.on('exit', () => {
      this.child = null
      if (!this.wanted) return
      // died quickly = unsupported system → back off and eventually give up; died late = just restart
      if (Date.now() - started < 8000) this.fails++
      this.set('none')
      if (this.fails >= 4) { this.wanted = false; return }
      setTimeout(() => this.spawn(), 4000 * (this.fails + 1))
    })
  }

  private give() { this.wanted = false; this.set('none') }

  /** A new value must be seen twice in a row (≈5 s) before it is reported, so short gaps don't flicker. */
  private reading(v: MediaKind) {
    if (v === this.pending) this.pendingN++
    else { this.pending = v; this.pendingN = 1 }
    if (v !== this.current && this.pendingN >= (v === 'none' ? 3 : 2)) this.set(v)
  }

  private set(v: MediaKind) {
    this.pending = v
    this.pendingN = 0
    if (v === this.current) return
    this.current = v
    this.onChange(v)
  }
}
