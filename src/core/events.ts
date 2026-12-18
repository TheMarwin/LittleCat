// Every event that flows through the app's bus. Only events that something really emits are listed.
import type { MediaKind } from '../shared/types'

export type FocusPhase = 'focus' | 'short' | 'long'
export type Mood = 'happy' | 'sleepy' | 'curious' | 'playful' | 'relaxed' | 'annoyed' | 'excited'

export interface AppEvents {
  'focus:started': { phase: FocusPhase; kind: 'pomodoro' | 'quick'; totalMs: number }
  'focus:paused': { phase: FocusPhase }
  'focus:resumed': { phase: FocusPhase }
  'focus:completed': { phase: FocusPhase; kind: 'pomodoro' | 'quick'; durationMs: number }
  'focus:interrupted': { phase: FocusPhase; elapsedMs: number }
  'focus:break-started': { phase: 'short' | 'long'; totalMs: number }
  'focus:stopped': Record<string, never>
  'reminder:created': { id: string; title: string }
  'reminder:triggered': { id: string; title: string; missed: boolean }
  'break:due': { activeMs: number }
  'media:changed': { kind: MediaKind }
  'system:suspend': Record<string, never>
  'system:resume': { sleptMs: number }
  'system:lock': Record<string, never>
  'system:unlock': Record<string, never>
  'system:power': { onBattery: boolean }
  'system:fullscreen': { on: boolean }
  'system:idle': Record<string, never>
  'system:active': { awayMs: number }
  'system:displays': Record<string, never>
  'companion:mood-changed': { mood: Mood; previous: Mood }
  'companion:behavior-changed': { behavior: string }
  'companion:interaction': { kind: 'pet' | 'poke' | 'tail' }
}
