// uiohook-napi key code -> logical key id used by the on-screen keyboard.
// Codes are the (decimal) values from UiohookKey. Only the code is ever handled; nothing is stored.

export interface KeyInfo { id: string; label: string; code: number }

const T: Array<[number, string, string]> = [
  [1, 'esc', 'Esc'],
  [2, '1', '1'], [3, '2', '2'], [4, '3', '3'], [5, '4', '4'], [6, '5', '5'],
  [7, '6', '6'], [8, '7', '7'], [9, '8', '8'], [10, '9', '9'], [11, '0', '0'],
  [12, 'minus', '-'], [13, 'equal', '='], [14, 'bksp', '⌫'], [15, 'tab', '⇥'],
  [16, 'q', 'Q'], [17, 'w', 'W'], [18, 'e', 'E'], [19, 'r', 'R'], [20, 't', 'T'],
  [21, 'y', 'Y'], [22, 'u', 'U'], [23, 'i', 'I'], [24, 'o', 'O'], [25, 'p', 'P'],
  [26, 'lbr', '['], [27, 'rbr', ']'], [28, 'enter', '↵'], [29, 'ctrlL', 'Ctrl'],
  [30, 'a', 'A'], [31, 's', 'S'], [32, 'd', 'D'], [33, 'f', 'F'], [34, 'g', 'G'],
  [35, 'h', 'H'], [36, 'j', 'J'], [37, 'k', 'K'], [38, 'l', 'L'],
  [39, 'semi', ';'], [40, 'quote', "'"], [41, '1', '`'], [42, 'shiftL', '⇧'],
  [43, 'bslash', '\\'], [44, 'z', 'Z'], [45, 'x', 'X'], [46, 'c', 'C'], [47, 'v', 'V'],
  [48, 'b', 'B'], [49, 'n', 'N'], [50, 'm', 'M'], [51, 'comma', ','], [52, 'period', '.'],
  [53, 'slash', '/'], [54, 'shiftR', '⇧'], [56, 'altL', 'Alt'], [57, 'space', '␣'],
  [58, 'caps', '⇪'], [3613, 'ctrlR', 'Ctrl'], [3640, 'altR', 'Alt'],
  [3675, 'metaL', '⊞'], [3676, 'metaR', '⊞'],
  [57419, 'slash', '←'], [57416, 'slash', '↑'], [57421, 'slash', '→'], [57424, 'slash', '↓'],
  [3667, 'bksp', 'Del']
]

const BY_CODE = new Map<number, KeyInfo>(T.map(([c, id, label]) => [c, { id, label, code: c }]))

// Keys we don't draw (F-keys, numpad, media...): still make the paw tap somewhere, but show no letter.
const FALLBACK_IDS = ['g', 'h', 'f', 'j', 'd', 'k', 't', 'y', 'r', 'u']

export function lookupKey(code: number): KeyInfo {
  const k = BY_CODE.get(code)
  if (k) return k
  return { id: FALLBACK_IDS[code % FALLBACK_IDS.length], label: '', code }
}

// Reverse lookup, used only by the browser demo shim.
export function codeForId(id: string): number | undefined {
  return T.find(([, i]) => i === id)?.[0]
}

// DOM KeyboardEvent.code -> uiohook code (Mechvibes v2 packs name their keys this way).
export const DOM_CODE_TO_UIO: Record<string, number> = {
  Escape: 1, Digit1: 2, Digit2: 3, Digit3: 4, Digit4: 5, Digit5: 6, Digit6: 7, Digit7: 8, Digit8: 9, Digit9: 10, Digit0: 11,
  Minus: 12, Equal: 13, Backspace: 14, Tab: 15,
  KeyQ: 16, KeyW: 17, KeyE: 18, KeyR: 19, KeyT: 20, KeyY: 21, KeyU: 22, KeyI: 23, KeyO: 24, KeyP: 25,
  BracketLeft: 26, BracketRight: 27, Enter: 28, ControlLeft: 29,
  KeyA: 30, KeyS: 31, KeyD: 32, KeyF: 33, KeyG: 34, KeyH: 35, KeyJ: 36, KeyK: 37, KeyL: 38,
  Semicolon: 39, Quote: 40, Backquote: 41, ShiftLeft: 42, Backslash: 43,
  KeyZ: 44, KeyX: 45, KeyC: 46, KeyV: 47, KeyB: 48, KeyN: 49, KeyM: 50,
  Comma: 51, Period: 52, Slash: 53, ShiftRight: 54, NumpadMultiply: 55, AltLeft: 56, Space: 57, CapsLock: 58,
  F1: 59, F2: 60, F3: 61, F4: 62, F5: 63, F6: 64, F7: 65, F8: 66, F9: 67, F10: 68, NumLock: 69, ScrollLock: 70,
  Numpad7: 71, Numpad8: 72, Numpad9: 73, NumpadSubtract: 74, Numpad4: 75, Numpad5: 76, Numpad6: 77, NumpadAdd: 78,
  Numpad1: 79, Numpad2: 80, Numpad3: 81, Numpad0: 82, NumpadDecimal: 83, F11: 87, F12: 88,
  NumpadEnter: 3612, ControlRight: 3613, NumpadDivide: 3637, PrintScreen: 3639, AltRight: 3640,
  Home: 3655, ArrowUp: 57416, PageUp: 3657, ArrowLeft: 57419, ArrowRight: 57421, End: 3663, ArrowDown: 57424,
  PageDown: 3665, Insert: 3666, Delete: 3667, MetaLeft: 3675, MetaRight: 3676, ContextMenu: 3677
}
