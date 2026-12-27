// The list of optional features: what each one is allowed to look at and the setting that switches it off.
// This is also what the "Features & privacy" list in Settings is built from. None of them uses the network.
import type { Settings } from '../shared/types'

export interface FeatureModule {
  id: 'input' | 'media' | 'breaks' | 'talk' | 'walk' | 'sounds' | 'achievements'
  enabled(s: Settings): boolean
  patch(on: boolean): Partial<Settings>
}
const flag = (id: FeatureModule['id'], key: 'globalInput' | 'autoDetect' | 'breakOn' | 'dialogue' | 'soundOn' | 'achievementsOn'): FeatureModule =>
  ({ id, enabled: (s) => s[key], patch: (on) => ({ [key]: on }) })

export const MODULES: readonly FeatureModule[] = [
  flag('input', 'globalInput'),
  flag('media', 'autoDetect'),
  flag('breaks', 'breakOn'),
  flag('talk', 'dialogue'),
  { id: 'walk', enabled: (s) => s.roam !== 'off', patch: (on) => ({ roam: on ? 'normal' : 'off' }) },
  flag('sounds', 'soundOn'),
  flag('achievements', 'achievementsOn')
]
