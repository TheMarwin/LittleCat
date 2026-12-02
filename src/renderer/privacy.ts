// Privacy rules for the renderer.
//
//  * Key events arrive as bare numeric codes and are turned into a transient label only for the
//    floating keycap. Nothing is persisted, logged, or sent anywhere (the app has no network).
//  * Privacy Mode: floating letters are disabled completely – only the paw press + key light show,
//    so it is safe to type passwords with the cat on screen.
import type { Settings } from '../shared/types'
import type { KeyInfo } from '../shared/keymap'

export class PrivacyGuard {
  private privacy = false
  private lettersOn = true

  update(s: Settings) {
    this.privacy = s.privacy
    this.lettersOn = s.lettersOn
  }

  /** Privacy Mode: the cat must not reveal which keys are pressed at all. */
  get privacyMode(): boolean {
    return this.privacy
  }

  get lettersAllowed(): boolean {
    return this.lettersOn && !this.privacy
  }

  /** Text for the floating keycap, or null when no letter may be shown. */
  letterFor(k: KeyInfo): string | null {
    if (!this.lettersAllowed || !k.label) return null
    return k.label
  }
}
