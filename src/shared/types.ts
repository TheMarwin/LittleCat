// Types + defaults shared by main, preload and both renderer windows.
import type { Lang } from './i18n'
import type { SeasonSetting } from '../core/season'
import type { RoamFreq } from '../core/roam'
import type { Progress } from '../core/achievements'

export interface Coat {
  name: string
  fur: string        // body + head
  belly: string      // chest patch
  earInner: string
  tailTip: string
  points: string     // ears (outer), paws, legs, tail, face mask (same as fur for solid cats)
  eye: string        // iris colour (also used as the key "accent" glow)
  keyboard: string
  keyAccent: string  // the orange keys
  mouse: string
  nose: string
  patches?: [string, string] | null // calico patch colours
}

export type Behavior = 'monitor' | 'cat'
export type KbStyle = 'compact' | 'gaming' | 'retro' | 'round'
export type MouseStyle = 'modern' | 'gaming' | 'retro'
export interface SoundPackInfo { id: string; name: string }

// ── Character Studio (1.4.0): accessories drawn on the cat ──
export const HATS = ['none', 'party', 'beanie', 'crown', 'santa', 'bow'] as const
export const GLASSES = ['none', 'round', 'sun', 'heart'] as const
export const NECKS = ['none', 'scarf', 'bowtie', 'collar'] as const
export const CLOTHES = ['none', 'tee', 'stripes', 'hoodie'] as const
export type Hat = (typeof HATS)[number]
export type Glasses = (typeof GLASSES)[number]
export type Neck = (typeof NECKS)[number]
export type Cloth = (typeof CLOTHES)[number]
export interface Outfit { hat: Hat; glasses: Glasses; neck: Neck; cloth: Cloth; accColor: string }
/** A saved look: colours + accessories + keyboard/mouse style. Shareable as a small JSON file. */
export interface Character extends Outfit { name: string; coat: Coat; kbStyle: KbStyle; mouseStyle: MouseStyle }
export const DEFAULT_OUTFIT: Outfit = { hat: 'none', glasses: 'none', neck: 'none', cloth: 'none', accColor: '#e5546e' }
export const MAX_CHARACTERS = 12

export type SizePreset = 'mini' | 'small' | 'medium' | 'large' | 'custom'

export interface Settings {
  coat: string                // preset id, or "custom:<name>"
  customCoats: Coat[]
  hat: Hat
  glasses: Glasses
  neck: Neck
  cloth: Cloth
  accColor: string
  /** festive accessories in season (only for empty slots) */
  seasonal: boolean
  characters: Character[]
  season: SeasonSetting
  /** seasonal particles around the desktop cat too */
  seasonDesktop: boolean
  /** how often the cat gets up to chase a butterfly around its spot */
  roam: RoamFreq
  /** what the cat calls you (stays on this computer) */
  userName: string
  onboarded: boolean
  achievementsOn: boolean
  /** milestone counters, written only by the main process */
  progress: Progress
  draftCoat: Coat | null      // live preview while editing in the creator
  sizePreset: SizePreset
  scale: number
  opacity: number             // 0.3 .. 1
  locked: boolean             // click-through
  greenScreen: boolean
  soundOn: boolean
  volume: number              // 0 .. 1
  purrOn: boolean
  lettersOn: boolean
  privacy: boolean
  behavior: Behavior          // monitor = types/clicks along with you, cat = acts like a real cat
  followMouse: boolean        // cat pushes the mouse when the real one moves
  fat: number                 // 0 = slim/normal (default) .. 1 = very chubby (body)
  faceFat: number             // extra face/cheek chubbiness on top of the body share
  soundProfile: string        // builtin id or "pack:<id>"
  soundPacks: SoundPackInfo[] // imported Mechvibes packs
  kbStyle: KbStyle
  mouseStyle: MouseStyle
  packRandom: boolean         // imported packs: one random key sound per press
  catSleepMouseMin: number    // real-cat mode: sleep after the mouse hasn't moved for N minutes (0 = never)
  catSleepPlayMin: number     // real-cat mode: sleep after N minutes without playing with it (0 = never)
  catKeySound: boolean        // real-cat mode: keep playing keyboard click sounds
  autoDetect: boolean         // react to what is playing: popcorn for videos, headphones for music
  detectMusic: boolean
  detectVideo: boolean
  catVoice: boolean           // the cat meows / purrs / hisses by itself
  meowStyle: string           // builtin id (see MEOW_STYLES) or "custom" (your own imported files)
  meowFreq: number            // 0 = rarely, 1 = normal, 2 = often
  customMeows: MeowInfo[]     // meow sound files imported by the user
  schemaVersion: number       // settings schema (see core/migrate.ts)
  globalInput: boolean        // listen to global keyboard/mouse (off = the cat no longer reacts to typing; nothing else is affected)
  focusMin: number            // Pomodoro: focus length
  shortMin: number
  longMin: number
  focusRounds: number         // focus sessions before a long break
  focusAutoNext: boolean      // start the next phase automatically
  focusSound: boolean         // chime when a phase ends
  focusBadge: boolean         // show the countdown next to the cat
  notifOn: boolean            // desktop notifications
  notifFocus: boolean
  notifCompanion: boolean
  quietOn: boolean            // quiet hours: no notifications and no chimes
  quietStart: number          // minutes after midnight
  quietEnd: number
  dnd: boolean                // Do Not Disturb
  dialogue: boolean           // short speech bubbles
  breakOn: boolean            // smart break reminders
  breakMin: number            // remind after this many minutes at the PC
  breakSnoozeMin: number
  personality: string         // lazy | playful | curious | professional | chaotic
  timeBased: boolean          // behaviour follows the time of day
  lang: Lang
  autoLaunch: boolean
  position: { x: number; y: number } | null
  /** which monitor the cat lives on + offset inside it (restored when that monitor is plugged in again) */
  home: { sig: string; dx: number; dy: number } | null
  fsMode: 'off' | 'quiet' | 'hide'
  batterySaver: boolean
  welcomeBack: boolean
}

export const BASE_W = 420
export const BASE_H = 440

export const SIZE_PRESETS: Record<Exclude<SizePreset, 'custom'>, number> = {
  mini: 0.45,   // ~190px wide
  small: 0.7,
  medium: 1,
  large: 1.4
}

const BLACK: Coat = {
  name: 'Black', fur: '#0b0b0d', belly: '#0b0b0d', earInner: '#17171b', tailTip: '#0b0b0d',
  points: '#0b0b0d', eye: '#c9e834', keyboard: '#f3f2ee', keyAccent: '#f1a63a', mouse: '#f5f5f3', nose: '#1a1a1d'
}

export const PRESETS: Record<string, Coat> = {
  black: BLACK,
  siamese: { ...BLACK, name: 'Siamese', fur: '#eadcc6', belly: '#f6eddf', earInner: '#7a5b50', tailTip: '#4b3a34', points: '#4b3a34', eye: '#69b4ee', nose: '#8a6a62' },
  orange: { ...BLACK, name: 'Orange Tabby', fur: '#e8913a', belly: '#f7d7ab', earInner: '#f4b592', tailTip: '#c96d1f', points: '#e8913a', eye: '#9fd65a', nose: '#d77f80' },
  white: { ...BLACK, name: 'White', fur: '#f7f7f5', belly: '#ffffff', earInner: '#f6b9c1', tailTip: '#f7f7f5', points: '#f7f7f5', eye: '#55aee9', nose: '#f0a0aa' },
  grey: { ...BLACK, name: 'Grey', fur: '#8d9099', belly: '#b9bcc4', earInner: '#c9a0a8', tailTip: '#6f727b', points: '#8d9099', eye: '#e8c630', nose: '#b87f88' },
  calico: { ...BLACK, name: 'Calico', fur: '#f5f2eb', belly: '#ffffff', earInner: '#f2b0b0', tailTip: '#1c1c1f', points: '#f5f2eb', eye: '#d9a030', nose: '#eba0a4', patches: ['#e08a2c', '#1c1c1f'] }
}

export const DEFAULT_SETTINGS: Settings = {
  coat: 'black',
  customCoats: [],
  hat: 'none',
  glasses: 'none',
  neck: 'none',
  cloth: 'none',
  accColor: '#e5546e',
  seasonal: true,
  characters: [],
  season: 'auto',
  seasonDesktop: false,
  roam: 'normal',
  userName: '',
  onboarded: false,
  achievementsOn: true,
  progress: { pets: 0, walks: 0, carries: 0, focus: 0, days: 0, lastDay: '' },
  draftCoat: null,
  sizePreset: 'medium',
  scale: 1,
  opacity: 1,
  locked: false,
  greenScreen: false,
  soundOn: true,
  volume: 0.5,
  purrOn: true,
  lettersOn: true,
  privacy: false,
  behavior: 'monitor',
  followMouse: true,
  fat: 0,
  faceFat: 0.3,
  soundProfile: 'cream',
  soundPacks: [],
  kbStyle: 'compact',
  mouseStyle: 'modern',
  packRandom: true,
  catSleepMouseMin: 5,
  catSleepPlayMin: 10,
  catKeySound: true,
  autoDetect: true,
  detectMusic: true,
  detectVideo: true,
  catVoice: true,
  meowStyle: 'classic',
  meowFreq: 1,
  customMeows: [],
  schemaVersion: 2,
  globalInput: true,
  focusMin: 25,
  shortMin: 5,
  longMin: 15,
  focusRounds: 4,
  focusAutoNext: true,
  focusSound: true,
  focusBadge: true,
  notifOn: true,
  notifFocus: true,
  notifCompanion: true,
  quietOn: false,
  quietStart: 1320,
  quietEnd: 480,
  dnd: false,
  dialogue: true,
  breakOn: false,
  breakMin: 50,
  breakSnoozeMin: 10,
  personality: 'playful',
  timeBased: true,
  lang: 'en',
  autoLaunch: false,
  position: null,
  home: null,
  fsMode: 'quiet',
  batterySaver: true,
  welcomeBack: true
}

export const SOUND_PROFILES = ['cream', 'blue', 'brown', 'red', 'topre', 'laptop', 'buckling', 'typewriter', 'wood', 'marble', 'pop', 'chip'] as const

export function resolveCoat(s: Settings): Coat {
  if (s.coat === 'custom-draft' && s.draftCoat) return s.draftCoat
  if (s.coat.startsWith('custom:')) {
    const name = s.coat.slice(7)
    const c = s.customCoats.find((x) => x.name === name)
    if (c) return c
  }
  return PRESETS[s.coat] ?? PRESETS.black
}

// Messages from main -> renderer. NOTE: key events carry ONLY the numeric key code.
export interface KeyMsg { t: 0 | 1; c: number }                 // 1 = down, 0 = up
export interface MouseMsg { t: 'down' | 'up' | 'wheel'; b?: number; d?: number }
export interface CursorMsg { x: number; y: number }             // DIP, relative to the pet window

export interface MeowInfo { id: string; name: string }
export type MediaKind = 'none' | 'music' | 'video'
export const MEOW_STYLES = ['classic', 'kitten', 'deep', 'sleepy', 'mrrp', 'demand'] as const

// ── focus (Pomodoro / quick timer) ──
export interface FocusView {
  phase: 'idle' | 'focus' | 'short' | 'long'
  kind: 'pomodoro' | 'quick'
  running: boolean
  endsAt: number       // when running
  remainingMs: number  // when paused
  totalMs: number
  round: number
  rounds: number
  stats: { todayMs: number; weekMs: number; completed: number; interrupted: number; avgMs: number; streakDays: number; perDay: Array<{ day: string; ms: number }> }
}
export type FocusCmd =
  | { t: 'start' } | { t: 'quick'; minutes: number }
  | { t: 'pause' } | { t: 'resume' } | { t: 'stop' } | { t: 'skip' } | { t: 'reset' }
// ── reminders / alerts / quick actions ──
export interface ReminderItem { id: string; title: string; at: number; repeat: 'none' | 'daily' | 'weekly' }
/** Something waiting for the user: a reminder that fired or a break suggestion. */
export interface AlertInfo { kind: 'reminder' | 'break'; id?: string; title: string; missed?: boolean }
export interface RemindersView { items: ReminderItem[]; alert: AlertInfo | null }
export type RemindCmd =
  | { t: 'add'; title: string; at: number; repeat: 'none' | 'daily' | 'weekly' }
  | { t: 'remove'; id: string } | { t: 'snooze'; minutes: number } | { t: 'dismiss' }

/** Sent by main when something happened that deserves a speech bubble and/or a chime. */
export interface CompanionMsg { kind: 'focus-done' | 'break-done' | 'reminder' | 'break-suggest' | 'welcome' | 'achievement'; bubble: boolean; chime: boolean; text?: string }

export interface SoundPackData { config: Record<string, unknown>; files: Record<string, Uint8Array> }

/** What the Windows session looks like right now, already turned into instructions for the cat window. */
export interface SystemView { frameMs: number; mute: boolean; locked: boolean; onBattery: boolean; fullscreen: boolean }

export type DragEvent_ = 'lift' | 'drop' | 'landed'
export type RoamEvent = 'request' | 'begin' | 'end' | 'recall'
/** Where the walk window puts the cat, in cat drawing units. */
export interface RoamInit { home: number; min: number; max: number; scale: number }

export interface DashboardView { mood: string; energy: number; progress: Progress; focusTodayMs: number; next: ReminderItem | null }
export interface VerifyResult { file: string; actual: string; match: boolean | null }

export interface PetApi {
  track(c: 'pets' | 'walks' | 'carries'): void
  reportMood(mood: string, energy: number): void
  getDashboard(): Promise<DashboardView>
  resetMemory(): Promise<void>
  exportBackup(): Promise<{ ok: boolean; error?: string }>
  importBackup(): Promise<{ ok: boolean; error?: string }>
  verifyInstaller(expected: string): Promise<VerifyResult | null>
  openReleases(): void
  getSettings(): Promise<Settings>
  setSettings(patch: Partial<Settings>): Promise<Settings>
  onSettings(cb: (s: Settings) => void): void
  onKey(cb: (m: KeyMsg) => void): void
  onMouse(cb: (m: MouseMsg) => void): void
  onCursor(cb: (m: CursorMsg) => void): void
  onVisible(cb: (v: boolean) => void): void
  setIgnoreMouse(ignore: boolean): void
  /** `grab` (CSS px in the cat window) = the spot that must stay under the cursor */
  dragStart(grab?: { x: number; y: number }): void
  onDrag(cb: (e: DragEvent_) => void): void
  playStart(): void
  playRecall(): void
  playStop(): void
  onRoam(cb: (e: RoamEvent) => void): void
  roamInit(): Promise<RoamInit | null>
  roamReady(): void
  roamDone(): void
  walkNow(): void
  dragStop(): void
  alive(): void
  reportSleeping(sleeping: boolean): void
  openSettings(): void
  resetPosition(): void
  importSoundPack(kind: 'folder' | 'zip'): Promise<{ ok: boolean; error?: string; id?: string }>
  deleteSoundPack(id: string): Promise<void>
  getSoundPack(id: string): Promise<SoundPackData | null>
  getVersion(): Promise<string>
  openGithub(): void
  onMedia(cb: (m: MediaKind) => void): void
  getMedia(): Promise<MediaKind>
  importMeows(): Promise<{ ok: boolean; error?: string; count?: number }>
  clearMeows(): Promise<void>
  getMeow(id: string): Promise<Uint8Array | null>
  getReminders(): Promise<RemindersView>
  remindCmd(cmd: RemindCmd): Promise<RemindersView>
  onReminders(cb: (v: RemindersView) => void): void
  openQuick(): void
  quickAction(a: 'toggleCat' | 'quit' | 'settings'): void
  getFocus(): Promise<FocusView>
  focusCmd(cmd: FocusCmd): Promise<FocusView>
  onFocus(cb: (v: FocusView) => void): void
  onSay(cb: (m: CompanionMsg) => void): void
  clearFocusHistory(): Promise<void>
  healClicks(): void
  onSystem(cb: (v: SystemView) => void): void
  exportCharacter(c: Character): Promise<{ ok: boolean; error?: string }>
  importCharacter(): Promise<{ ok: boolean; character?: Character; error?: string }>
  openLogs(): void
  quit(): void
}

declare global {
  interface Window { api: PetApi }
}
