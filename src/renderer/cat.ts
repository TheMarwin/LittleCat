// The cat: a flat 2D rig drawn in SVG (matching the reference look) and animated procedurally.
//
//  • breathing, random ear twitches, sine tail sway, blinking
//  • eyes + head follow the GLOBAL cursor; while typing the cat looks down at the keys, narrowed & focused
//  • paws stretch out to each pressed key (left paw = cat's-left keys); body leans into the reach
//  • when the real mouse moves the cat pushes its mouse around; clicks press it; wheel spins it
//  • head pats, zone-out after 20 s, sleep after 60 s, stretch on wake
import { BASE_H, BASE_W, PRESETS, type Coat, type KbStyle, type MediaKind, type MouseStyle, type Outfit } from '../shared/types'
import type { KeyInfo } from '../shared/keymap'
import { KB, KeyboardView } from './keyboard'
import { Particles } from './particles'
import { InputTracker } from './input'
import { PrivacyGuard } from './privacy'
import { luma, shade } from './colors'
import { hangTarget, newStretch, settled, stepStretch, type StretchState, type Vec } from '../core/stretch'
import { HeldPose } from './heldPose'
import { clothSvg, glassesSvg, hatSvg, neckSvg } from './accessories'

type Arm = 'L' | 'R' // viewer's left / right. Viewer-left = the cat's RIGHT paw (the mouse paw).
export type CatState = 'awake' | 'zone' | 'sleep'
export type Behavior = 'monitor' | 'cat'
type ActKind = 'lick' | 'scratch' | 'yarn' | 'yawn' | 'stretch' | 'lookAround'
interface Act { kind: ActKind; t: number; dur: number; arm: Arm; marks: number }
interface PawCmd { x: number; y: number; press: number; scale?: number }
interface ActOut { paw: Partial<Record<Arm, PawCmd>>; closure: number; roll: number; faceY: number; look: { x: number; y: number } | null; tongue: boolean; wide: number; mouth: number }
const LIE_HEAD = { x: 130, y: 316 }
const HELD_PARTS = ['tailG', 'bodyG', 'feet', 'armsG', 'headG']

export interface CatHooks {
  purr(on: boolean): void
  state(s: CatState): void
  /** the cat wants to make an angry noise (tail grabbed) */
  voice(ev: 'yowl' | 'hiss' | 'growl' | 'growlStop'): void
  /** petting reaction: 'melt' = long happy petting, 'enough' = annoyed cat had enough */
  petReact?(kind: 'melt' | 'enough'): void
  /** the companion engine chooses the next autonomous activity (null = let the cat pick) */
  pickAct?(): ActKind | null
  /** multiplier for how soon the cat does something on its own (<1 = sooner) */
  actDelay?(): number
}

// ── geometry (viewBox 420 × 440) ──
const NECK = { x: 210, y: 160 }
const PIVOT = { x: 210, y: 347 }
const HEAD_C = { x: 210, y: 112 }
const SHOULDER: Record<Arm, { x: number; y: number }> = { L: { x: 193, y: 214 }, R: { x: 227, y: 214 } }
const REST: Record<Arm, { x: number; y: number }> = { L: { x: 185, y: 342 }, R: { x: 235, y: 342 } }
const restOfArm = (a: Arm) => REST[a]
const EYE_X = [172, 248]
const EYE_Y = 107
const EYE_R = 21
const PUPIL_MAX = 7
const DECOYS = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'q', 'w', 'e', 'r', 'u', 'i', 'o', 'z', 'x', 'c', 'v', 'n', 'm']
const MOUSE_HOME = { x: 58, y: 378 }
const BUCKET = { x: 368, y: 384 } // popcorn bucket (viewer's right of the keyboard)

const BODY_D =
  'M184 158 C160 200 138 268 141 322 Q142 347 170 347 L250 347 Q278 347 279 322 C282 268 260 200 236 158 Z'
const EAR_L = 'M148 100 C142 70 144 44 154 26 C158 20 164 22 169 26 C186 38 198 52 207 68 Z'
const EAR_R = 'M272 100 C278 70 276 44 266 26 C262 20 256 22 251 26 C234 38 222 52 213 68 Z'
const EAR_L_IN = 'M157 88 C153 67 155 50 159 39 C172 47 184 58 192 70 Z'
const EAR_R_IN = 'M263 88 C267 67 265 50 261 39 C248 47 236 58 228 70 Z'

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const rand = (a: number, b: number) => a + Math.random() * (b - a)
const damp = (cur: number, target: number, rate: number, dt: number) => cur + (target - cur) * (1 - Math.exp(-rate * dt))

interface Paw {
  x: number; y: number; vx: number; vy: number
  press: number
  kx: number; ky: number          // last key target
  keyUntil: number                // ms timestamp: stay on that key until then
  pressUntil: number
  held: string | null
}

const TEMPLATE = `
<svg id="cat-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BASE_W} ${BASE_H}" preserveAspectRatio="xMidYMax meet">
  <defs>
    <filter id="keyglow" x="-60%" y="-150%" width="220%" height="400%"><feGaussianBlur stdDeviation="2.4"/></filter>
    <clipPath id="bodyClip"><path d="${BODY_D}"/></clipPath>
    <clipPath id="headClip"><ellipse cx="210" cy="112" rx="64" ry="52"/></clipPath>
    <linearGradient id="armGrad" gradientUnits="userSpaceOnUse" x1="210" y1="214" x2="210" y2="330">
      <stop offset="0.25" style="stop-color:var(--fur)"/><stop offset="0.8" style="stop-color:var(--points)"/>
    </linearGradient>
  </defs>

  <!-- lying-down (sleeping) pose -->
  <g id="lieG" style="display:none" data-hit="body">
    <clipPath id="lieClip"><path d="M96 336 C88 286 150 262 214 262 C290 262 338 290 336 334 C336 354 318 354 214 354 C112 354 100 354 96 336 Z"/></clipPath>
    <path id="lieTailO" fill="none" stroke-linecap="round" stroke-width="22" class="outline-s"/>
    <path id="lieTail" fill="none" stroke-linecap="round" stroke-width="19" class="pts-s" pathLength="100"/>
    <path id="lieTailTip" fill="none" stroke-linecap="round" stroke-width="19" class="tip-s" pathLength="100" stroke-dasharray="0 87 13"/>
    <g id="lieBody">
      <path d="M96 336 C88 286 150 262 214 262 C290 262 338 290 336 334 C336 354 318 354 214 354 C112 354 100 354 96 336 Z" class="fur outline"/>
      <g clip-path="url(#lieClip)" id="liePatches"><ellipse cx="262" cy="292" rx="40" ry="32" id="lieP1"/><ellipse cx="176" cy="334" rx="32" ry="22" id="lieP2"/></g>
      <path d="M182 277 C238 263 306 280 324 326" fill="none" class="rim" stroke-width="1.6"/>
    </g>
    <g id="lieHead" data-hit="head">
      <g id="lieHeadIn">
        <path d="M92 298 C92 280 94 268 100 256 C112 262 124 271 132 282 Z" class="pts outline"/>
        <path d="M128 281 C140 270 152 262 162 256 C168 268 170 286 168 300 Z" class="pts outline"/>
        <path d="M99 290 C99 279 101 272 104 266 C111 270 118 275 123 282 Z" class="ear-in"/>
        <path d="M136 282 C143 275 150 270 157 267 C160 275 161 285 160 293 Z" class="ear-in"/>
        <ellipse cx="130" cy="316" rx="48" ry="38" class="fur outline"/>
        <ellipse cx="130" cy="328" rx="25" ry="14" class="pts"/>
        <path d="M-11 0 Q0 7 11 0" class="eye-s" transform="translate(112 313)"/>
        <path d="M-11 0 Q0 7 11 0" class="eye-s" transform="translate(148 313)"/>
        <path d="M125 322 Q130 320 135 322 Q133 328 130 329 Q127 328 125 322 Z" class="nose"/>
        <g class="whisk" fill="none" stroke-width="1.4" stroke-linecap="round"><path d="M102 326 L82 321 M102 331 L80 334"/><path d="M158 326 L178 321 M158 331 L180 334"/></g>
        <ellipse cx="108" cy="350" rx="22" ry="11" class="pts outline"/>
        <ellipse cx="152" cy="352" rx="22" ry="11" class="pts outline"/>
      </g>
    </g>
  </g>

  <g id="tailG">
    <path id="tailOut" fill="none" stroke-linecap="round" stroke-width="23" class="outline-s"/>
    <path id="tail" fill="none" stroke-linecap="round" stroke-width="20" class="pts-s" pathLength="100"/>
    <path id="tailTip" fill="none" stroke-linecap="round" stroke-width="20" class="tip-s" pathLength="100" stroke-dasharray="0 88 12"/>
    <path id="tailHit" data-hit="tail" fill="none" stroke="rgba(0,0,0,0.004)" stroke-linecap="round" stroke-width="38"/>
  </g>

  <g id="bodyG" data-hit="body">
    <path d="${BODY_D}" class="fur outline"/>
    <g clip-path="url(#bodyClip)" id="bodyPatches">
      <ellipse cx="165" cy="262" rx="46" ry="58" id="patchA"/>
      <ellipse cx="262" cy="320" rx="40" ry="44" id="patchB"/>
    </g>
    <ellipse cx="210" cy="252" rx="22" ry="70" class="belly"/>
    <g id="clothG" clip-path="url(#bodyClip)" style="display:none"></g>
    <g id="neckG" style="display:none"></g>
    <path d="M178 262 C174 292 173 318 176 340 M242 262 C246 292 247 318 244 340 M210 288 L210 342" fill="none" class="rim" stroke-width="1.6"/>
  </g>

  <g id="feet" data-hit="body">
    <ellipse id="footL" cx="152" cy="342" rx="18" ry="11" class="pts outline"/>
    <ellipse id="footR" cx="268" cy="342" rx="18" ry="11" class="pts outline"/>
  </g>

  <g id="kbHost"></g>

  <g id="popG" style="display:none">
    <g id="popPuffs" fill="#fff6d6" stroke="#e8c860" stroke-width="1.2">
      <circle cx="-12" cy="-30" r="8"/><circle cx="0" cy="-35" r="9"/><circle cx="12" cy="-30" r="8"/><circle cx="-5" cy="-26" r="7"/><circle cx="8" cy="-25" r="6.5"/>
      <circle cx="-17" cy="-24" r="6"/><circle cx="17" cy="-24" r="6"/>
    </g>
    <path d="M-21 -24 L21 -24 L16 22 L-16 22 Z" fill="#ffffff" stroke="#b9b9c2" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M-14 -24 L-10 22 L-5 22 L-7 -24 Z M3 -24 L5 22 L10 22 L8 -24 Z M15 -24 L13 22 L16 22 L21 -24 Z" fill="#e5383b"/>
    <path d="M-21 -24 L21 -24" stroke="#b9b9c2" stroke-width="3" stroke-linecap="round"/>
  </g>

  <g id="mouseG" data-hit="body">
    <g id="mM">
      <ellipse rx="16.5" ry="20.5" cy="2.4" class="mouse-side"/>
      <ellipse rx="16.5" ry="20.5" class="mouse-top m-top"/>
      <path d="M-16 5 Q0 8.5 16 5 M0 5.5 L0 20" fill="none" stroke="rgba(0,0,0,.22)" stroke-width="1.2" stroke-linecap="round"/>
    </g>
    <g id="mG" style="display:none">
      <ellipse rx="18" ry="22.5" cy="2.6" class="mouse-side"/>
      <path d="M-17 4 C-18 -14 -9 -23 0 -23 C9 -23 18 -14 17 4 C16 18 9 23 0 23 C-9 23 -16 18 -17 4 Z" class="mouse-top m-top"/>
      <path d="M-17 4 C-18 -14 -9 -23 0 -23 C9 -23 18 -14 17 4 C16 18 9 23 0 23 C-9 23 -16 18 -17 4 Z" id="mRgb" fill="none" stroke-width="2"/>
      <path d="M-16 4 Q0 7 16 4 M0 5 L0 21 M-17 -4 L-21 -4 L-21 2 L-17 2" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="1.2" stroke-linecap="round"/>
    </g>
    <g id="mR" style="display:none">
      <path d="M0 21 C0 31 9 32 9 40" fill="none" stroke="#6b665a" stroke-width="2.4" stroke-linecap="round"/>
      <rect x="-15.5" y="-17.5" width="31" height="42" rx="9" class="mouse-side"/>
      <rect x="-15.5" y="-21" width="31" height="42" rx="9" class="mouse-top m-top"/>
      <path d="M-15.5 5 L15.5 5 M0 5 L0 21" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="1.3" stroke-linecap="round"/>
    </g>
    <g id="wheelG">
      <rect x="-2.4" y="-1" width="4.8" height="11" rx="2.4" class="mouse-wheel"/>
      <g id="wheelTicks" stroke="rgba(0,0,0,.45)" stroke-width="1.1"></g>
    </g>
  </g>

  <g id="armsG" data-hit="body">
    <path id="armLo" fill="none" stroke-linecap="round" class="outline-s"/>
    <path id="armRo" fill="none" stroke-linecap="round" class="outline-s"/>
    <path id="armL" fill="none" stroke-linecap="round" class="fur-s"/>
    <path id="armR" fill="none" stroke-linecap="round" class="fur-s"/>
    <g id="pawL"><ellipse rx="17.5" ry="14" class="pts outline"/><path d="M-12 -3 Q-10 -9 -3 -10.5" class="rim"/></g>
    <g id="pawR"><ellipse rx="17.5" ry="14" class="pts outline"/><path d="M-12 -3 Q-10 -9 -3 -10.5" class="rim"/></g>
    <g id="popHold" style="display:none" fill="#fff6d6" stroke="#e8c860" stroke-width="1.1"><circle cx="-4" cy="-14" r="6"/><circle cx="5" cy="-16" r="5.5"/><circle cx="0" cy="-20" r="4.6"/></g>
  </g>

  <g id="headG" data-hit="head">
    <g id="earLg"><path d="${EAR_L}" class="pts outline"/><path d="${EAR_L_IN}" class="ear-in"/></g>
    <g id="earRg"><path d="${EAR_R}" class="pts outline"/><path d="${EAR_R_IN}" class="ear-in"/></g>
    <g id="headShape">
      <ellipse cx="210" cy="112" rx="64" ry="52" class="fur outline"/>
      <g clip-path="url(#headClip)" id="headPatches">
        <ellipse cx="166" cy="88" rx="32" ry="30" id="patchH1"/>
        <ellipse cx="262" cy="96" rx="26" ry="28" id="patchH2"/>
      </g>
    </g>
    <g id="face">
      <ellipse id="muzzle" cx="210" cy="124" rx="40" ry="31" class="pts"/>
      <g id="eyeL" transform="translate(${EYE_X[0]} ${EYE_Y})">
        <circle r="${EYE_R}" class="eye-fill"/>
        <g class="pupilG"><circle r="11.4" class="pupil"/><circle cx="3.8" cy="-4.4" r="3.3" fill="#fff" opacity=".95"/></g>
      </g>
      <g id="eyeR" transform="translate(${EYE_X[1]} ${EYE_Y})">
        <circle r="${EYE_R}" class="eye-fill"/>
        <g class="pupilG"><circle r="11.4" class="pupil"/><circle cx="3.8" cy="-4.4" r="3.3" fill="#fff" opacity=".95"/></g>
      </g>
      <g id="eyeLx" transform="translate(${EYE_X[0]} ${EYE_Y})" style="display:none">
        <path class="sleepArc eye-s" d="M-15 -1 Q0 6.5 15 -1"/><path class="happyArc eye-s" d="M-15 4 Q0 -10 15 4"/>
      </g>
      <g id="eyeRx" transform="translate(${EYE_X[1]} ${EYE_Y})" style="display:none">
        <path class="sleepArc eye-s" d="M-15 -1 Q0 6.5 15 -1"/><path class="happyArc eye-s" d="M-15 4 Q0 -10 15 4"/>
      </g>
      <path id="smile" d="M199 137 Q205 144 210 138 Q215 144 221 137" fill="none" stroke="var(--whisker)" opacity=".75" stroke-width="2.2" stroke-linecap="round" style="display:none"/>
      <ellipse id="mouth" cx="210" cy="139" rx="7" ry="1" fill="#5a1d2a" style="display:none"/>
      <ellipse id="tongue" cx="221" cy="139" rx="5.5" ry="4" fill="#ff8fa6" style="display:none"/>
      <g id="brows" style="display:none" fill="none" stroke="var(--whisker)" stroke-width="4.4" stroke-linecap="round"><path d="M150 82 L192 97"/><path d="M270 82 L228 97"/></g>
      <path d="M204.5 126 Q210 124 215.5 126 Q213 133 210 133.6 Q207 133 204.5 126 Z" class="nose"/>
      <g id="whisk" class="whisk" fill="none" stroke-width="1.5" stroke-linecap="round">
        <path d="M158 126 L137 120 M158 132 L135 133 M159 138 L139 146"/>
        <path d="M262 126 L283 120 M262 132 L285 133 M261 138 L281 146"/>
      </g>
    </g>
    <g id="glassesG" style="display:none"></g>
    <g id="hatG" style="display:none"></g>
    <g id="phonesG" style="display:none">
      <path d="M147 104 C141 38 279 38 273 104" fill="none" stroke="#1d1e26" stroke-width="10" stroke-linecap="round"/>
      <path d="M149 98 C145 46 275 46 271 98" fill="none" stroke="var(--eye)" stroke-width="2.2" stroke-linecap="round" opacity=".85"/>
      <g id="cupL"><rect x="130" y="86" width="24" height="42" rx="11" fill="#2b2d38" stroke="#12131a" stroke-width="2"/><rect x="134" y="92" width="9" height="30" rx="4.5" fill="var(--eye)" opacity=".75"/></g>
      <g id="cupR"><rect x="266" y="86" width="24" height="42" rx="11" fill="#2b2d38" stroke="#12131a" stroke-width="2"/><rect x="277" y="92" width="9" height="30" rx="4.5" fill="var(--eye)" opacity=".75"/></g>
    </g>
  </g>

  <g id="yarnG" style="display:none"><g id="yarnRot"><circle r="12" fill="#e5546e" stroke="#a92f47" stroke-width="1.6"/><path d="M-9 -4 Q0 -9 9 -4 M-10 2 Q0 -3 10 3 M-6 8 Q0 4 7 8" fill="none" stroke="#ffb3c1" stroke-width="1.4" stroke-linecap="round"/></g></g>
  <g id="fx"></g>
</svg>`

export class Cat {
  readonly svg: SVGSVGElement
  readonly kb: KeyboardView
  readonly particles: Particles
  state: CatState = 'awake'

  private $: Record<string, SVGElement> = {}
  private scale = 1
  private followMouse = true
  private purrOn = true
  private mouseStyle: MouseStyle = 'modern'
  private mTop: SVGElement | null = null
  private fat = 0
  private face = 0
  private faceFatT = 0
  private fatTarget = 0

  private paws: Record<Arm, Paw>
  private spaceArm: Arm = 'L'
  private t = 0
  private lookX = 0; private lookY = 0
  private faceX = 0; private faceY = 0; private roll = 0
  private lean = 0; private shiftX = 0
  private baseClosure = 0; private wide = 0; private perk = 0
  private blinkT = -1; private blinkAt = performance.now() + rand(3000, 5000)
  private earT = -1; private earAt = performance.now() + rand(5000, 12000); private earSide = 0
  private patTotal = 0; private patIdle = 0; private enoughUntil = 0; private enoughCool = 0; private meltDone = false
  private patLeft = 0; private patDir = 1; private heartAcc = 0; private purring = false
  private wakeT = 0
  private scrollT = 0; private scrollDir = 0; private tilt = 0
  private mouseOff = { x: 0, y: 0 }; private mouseRot = 0
  private mouseActiveUntil = 0; private mouseDown = false; private mouseHoldUntil = 0; private clickFlash = 0
  private wheelPhase = 0
  private tailPhase = 0
  private lookAround = { x: 0, y: 0, next: 0 }
  private lastKeyPos = { x: 210, y: 380 }
  private lastKeyAt = -1e9
  private zAcc = 0
  private headWorld = { x: HEAD_C.x, y: HEAD_C.y }
  private breathPhase = 0
  private patTilt = 0
  private glowRgb = '#c9e834'

  // behaviour mode, lying pose, activities
  private mode: Behavior = 'monitor'
  private lieK = 0
  private lieJolt = 0
  private lastInteract = performance.now()
  private lastWakeAt = performance.now()
  private sleepMouseMs = 300000
  private sleepPlayMs = 600000
  private wakeClicks: number[] = []
  private wakeReq = false
  private act: Act | null = null
  private nextActAt = performance.now() + 20000
  private lastActKind: ActKind | '' = ''
  private swat = { until: 0, nextOk: 0 }
  private ball = { x: 392, y: 414, vx: 0, vy: 0, op: 0, rot: 0, cd: 0, cd0: 1 }
  private swatOn = false
  private pawScale: Record<Arm, number> = { L: 1, R: 1 }
  private marks: Array<{ el: SVGGElement; age: number }> = []

  // auto-detected activity + cute reactions
  private media: MediaKind = 'none'
  private phonesK = 0
  private popK = 0
  private noteAcc = 0
  private eat: { t: number; crumb: number } | null = null
  private eatNextAt = 0
  private tailHeld = false
  private angryUntil = 0
  private angryK = 0
  private angerAcc = 0
  private say = { t: 0, dur: 0 }
  private focusing = false
  private celT = 0
  private moodName = 'relaxed'
  private stretchAmt = 0
  private held: { pose: HeldPose; grab: Vec; reach: number; core: number; s: StretchState; down: boolean; hand: Vec; t: number } | null = null

  constructor(host: HTMLElement, private input: InputTracker, private privacy: PrivacyGuard, private hooks: CatHooks) {
    host.innerHTML = TEMPLATE
    this.svg = host.querySelector('svg') as SVGSVGElement
    this.svg.querySelectorAll<SVGElement>('[id]').forEach((e) => (this.$[e.id] = e))
    this.kb = new KeyboardView(this.$.kbHost)
    this.particles = new Particles(this.$.fx as unknown as SVGGElement)
    const mkPaw = (a: Arm): Paw => ({ x: REST[a].x, y: REST[a].y, vx: 0, vy: 0, press: 0, kx: 0, ky: 0, keyUntil: 0, pressUntil: 0, held: null })
    this.paws = { L: mkPaw('L'), R: mkPaw('R') }
    // little ticks on the mouse wheel (they scroll when the wheel spins)
    for (let i = 0; i < 4; i++) {
      const l = document.createElementNS('http://www.w3.org/2000/svg', 'line')
      l.setAttribute('x1', '-2.4'); l.setAttribute('x2', '2.4')
      this.$.wheelTicks.appendChild(l)
    }
  }

  // ───────────── configuration ─────────────

  private outfitKey = ''
  /** Accessories (Character Studio). They are drawn in the sitting pose and hidden while the cat lies down. */
  setOutfit(o: Outfit) {
    const key = JSON.stringify(o)
    if (key === this.outfitKey) return
    this.outfitKey = key
    const put = (id: string, svg: string) => { this.$[id].innerHTML = svg; this.$[id].style.display = svg ? '' : 'none' }
    put('hatG', hatSvg(o.hat, o.accColor))
    put('glassesG', glassesSvg(o.glasses))
    put('neckG', neckSvg(o.neck, o.accColor))
    put('clothG', clothSvg(o.cloth, o.accColor))
    this.hasHat = o.hat !== 'none'
  }
  private hasHat = false

  /** Apply colours + keyboard/mouse looks. Preset coats keep each style's own palette; custom coats override it. */
  setLook(c: Coat, kbStyle: KbStyle, mouseStyle: MouseStyle) {
    const s = this.svg.style
    const dark = luma(c.fur) < 0.5
    const custom = !Object.values(PRESETS).includes(c)
    const kbPal = {
      compact: { key: c.keyboard, accent: c.keyAccent, case: '#2a2a2f' },
      gaming: { key: '#2f323d', accent: '#4a4e5e', case: '#14151a' },
      retro: { key: '#d9d2bd', accent: '#8d8a80', case: '#b8af96' },
      round: { key: '#f4efe2', accent: '#d65b4b', case: '#3d3a38' }
    }[kbStyle]
    const keyCol = custom || kbStyle === 'compact' ? c.keyboard : kbPal.key
    const accentCol = custom || kbStyle === 'compact' ? c.keyAccent : kbPal.accent
    const mousePal = { modern: c.mouse, gaming: '#2a2c36', retro: '#d9d2bd' }[mouseStyle]
    const mouseCol = custom || mouseStyle === 'modern' ? c.mouse : mousePal
    s.setProperty('--fur', c.fur)
    s.setProperty('--belly', c.belly)
    s.setProperty('--ear-in', c.earInner)
    s.setProperty('--tip', c.tailTip)
    s.setProperty('--pts', c.points)
    s.setProperty('--eye', c.eye)
    s.setProperty('--kb', keyCol)
    s.setProperty('--kb-side', shade(keyCol, luma(keyCol) > 0.5 ? -0.2 : -0.45))
    s.setProperty('--kb-accent', accentCol)
    s.setProperty('--kb-accent-side', shade(accentCol, -0.28))
    s.setProperty('--case', kbPal.case)
    s.setProperty('--case-side', shade(kbPal.case, -0.45))
    s.setProperty('--key-ring', kbStyle === 'round' ? '#3a3a3f' : 'none')
    s.setProperty('--mouse', mouseCol)
    s.setProperty('--mouse-side', shade(mouseCol, luma(mouseCol) > 0.5 ? -0.22 : -0.5))
    s.setProperty('--nose', c.nose)
    s.setProperty('--whisker', dark ? 'rgba(235,235,240,.85)' : 'rgba(70,70,80,.8)')
    s.setProperty('--outline', dark ? 'transparent' : shade(c.fur, -0.5))
    s.setProperty('--rim', dark ? '0.55' : '0')
    s.setProperty('--pupil', '#0a0a0c')
    this.kb.setStyle(kbStyle)
    this.kb.setPalette(keyCol, c.eye, accentCol)
    this.mouseStyle = mouseStyle
    const shown = { modern: 'mM', gaming: 'mG', retro: 'mR' }
    for (const [k, id] of Object.entries(shown)) this.$[id].style.display = k === mouseStyle ? '' : 'none'
    this.$.wheelG.style.display = mouseStyle === 'retro' ? 'none' : ''
    this.mTop = this.$[shown[mouseStyle]].querySelector('.m-top') as SVGElement
    this.glowRgb = c.eye
    const patches = c.patches
    ;(this.$.liePatches as SVGElement).style.display = patches ? '' : 'none'
    if (patches) { this.$.lieP1.style.fill = patches[0]; this.$.lieP2.style.fill = patches[1] }
    for (const id of ['bodyPatches', 'headPatches']) (this.$[id] as SVGElement).style.display = patches ? '' : 'none'
    if (patches) {
      this.$.patchA.style.fill = patches[0]; this.$.patchB.style.fill = patches[1]
      this.$.patchH1.style.fill = patches[0]; this.$.patchH2.style.fill = patches[1]
    }
  }

  setFat(f: number, face = 0) {
    this.fatTarget = Math.min(1, Math.max(0, f))
    this.faceFatT = Math.min(1, Math.max(0, face))
  }

  setScale(s: number) { this.scale = s }

  /** What the PC is playing right now (music → headphones, video → popcorn). */
  setMedia(m: MediaKind) {
    if (m === this.media) return
    this.media = m
    if (m === 'video') this.eatNextAt = performance.now() + 3500
    if (m !== 'video') this.eat = null
  }

  /** A focus session is running: the cat works quietly (no autonomous play). */
  setFocus(on: boolean) { this.focusing = on }

  /** The cat's mood (from the companion engine) tints expressions and the tail. */
  setMood(m: string) { this.moodName = m }

  /** Little celebration (hearts + happy eyes + bounce) when a focus session is completed. */
  celebrate() { if (this.state !== 'sleep') this.celT = 2.4 }

  /** The user grabs (or lets go of) the tail. */
  grabTail(on: boolean) {
    const now = performance.now()
    if (on === this.tailHeld) return
    this.tailHeld = on
    this.lastInteract = now
    if (on) {
      if (this.state === 'sleep') { this.tailHeld = false; return }
      this.angryUntil = now + 99999
      this.eat = null
      this.hooks.voice('yowl')
      this.hooks.voice('growl')
    } else {
      this.angryUntil = now + 1400
      this.hooks.voice('growlStop')
      this.hooks.voice('hiss')
    }
  }

  get angry() { return this.tailHeld || performance.now() < this.angryUntil }

  /** The mouth opens for a meow of the given length (seconds). */
  meowAnim(dur: number) { this.say = { t: 0, dur: Math.max(0.2, dur) } }
  setOptions(o: { followMouse: boolean; purrOn: boolean; behavior: Behavior; sleepMouseMin: number; sleepPlayMin: number }) {
    if (o.behavior !== this.mode) { this.mode = o.behavior; this.lastInteract = this.lastWakeAt = performance.now(); this.endAct() }
    this.sleepMouseMs = o.sleepMouseMin * 60000
    this.sleepPlayMs = o.sleepPlayMin * 60000
    this.followMouse = o.followMouse
    this.purrOn = o.purrOn
    if (!o.purrOn && this.purring) { this.purring = false; this.hooks.purr(false) }
  }

  // ───────────── picked up ─────────────

  get lifted() { return !!this.held }

  /** A point of the window (CSS px) in the drawing's own coordinates. */
  toView(x: number, y: number): Vec {
    const m = this.svg.getScreenCTM()
    if (!m) return { x: BASE_W / 2, y: BASE_H / 2 }
    const p = new DOMPoint(x, y).matrixTransform(m.inverse())
    return { x: p.x, y: p.y }
  }

  /**
   * The user picked the cat up at `grab`. `lag` is where the rest of the body still is relative to the grab
   * (so a pull from the head or tail starts already stretched).
   */
  lift(grab: Vec, lag: Vec, reach: number) {
    if (this.held) { this.held.pose.remove(); this.held = null }
    const now = performance.now()
    this.tailHeld = false
    this.angryUntil = 0
    this.patLeft = 0
    this.eat = null
    this.endAct()
    this.lastInteract = this.lastWakeAt = now
    this.wakeReq = false
    if (this.purring) { this.purring = false; this.hooks.purr(false) }
    // wake up and sit, paws down, then draw one normal frame and take the snapshot of it
    if (this.state === 'sleep') { this.state = 'awake'; this.hooks.state('awake'); this.kb.setDim(false) }
    this.lieK = 0
    for (const a of ['L', 'R'] as Arm[]) Object.assign(this.paws[a], { x: REST[a].x, y: REST[a].y + 8, vx: 0, vy: 0, press: 0, keyUntil: 0, pressUntil: 0, held: null })
    this.particles.clear()
    this.update(1 / 60, now)
    // surprised face while dangling
    for (const id of ['eyeL', 'eyeR']) { const e = this.$[id]; e.style.display = ''; e.setAttribute('transform', `${(e.getAttribute('transform') ?? '').replace(/scale\([^)]*\)/, '')} scale(1.12)`); this.$[id + 'x'].style.display = 'none' }
    const mouth = this.$.mouth
    mouth.style.display = ''
    mouth.setAttribute('rx', '6'); mouth.setAttribute('ry', '5'); mouth.setAttribute('cy', '140')
    this.$.smile.style.display = 'none'
    const pose = new HeldPose(this.svg, this.$.fx)
    for (const id of HELD_PARTS) this.$[id].style.display = 'none'
    this.$.lieG.style.display = 'none'
    const core = grab.y < 170 && reach >= 170 ? 70 : 10
    this.held = { pose, grab, reach, core, s: newStretch(lag.x, lag.y), down: true, hand: { x: 0, y: 0 }, t: 0 }
    pose.draw(grab, this.held.s, reach, core)
  }

  /** Speed of the hand in drawing units per second, while dragging. */
  setHand(v: Vec) { if (this.held) this.held.hand = v }

  /** Put down: the body wobbles back into shape, then the normal drawing returns. */
  drop() {
    if (!this.held || !this.held.down) return
    this.held.down = false
    this.held.t = 0
    this.held.s.vy += 260 // a little bounce on landing
  }

  private updateHeld(dt: number) {
    const h = this.held!
    h.t += dt
    h.s = stepStretch(h.s, h.down ? hangTarget(h.grab, h.hand) : { x: 0, y: 0 }, dt)
    if (!h.down && (settled(h.s) || h.t > 1.2)) {
      h.pose.remove()
      this.held = null
      for (const id of HELD_PARTS) this.$[id].style.display = ''
      return
    }
    h.pose.draw(h.grab, h.s, h.reach, h.core)
  }

  // ───────────── input events ─────────────

  keyDown(k: KeyInfo, repeat: boolean) {
    const now = performance.now()
    // Privacy Mode: the paws still tap (so you can see the cat is "typing"), but on random keys and
    // without lighting anything, so nothing on screen reveals what is being typed.
    const hide = this.privacy.privacyMode
    const catMode = this.mode === 'cat'
    const id = hide ? DECOYS[(Math.random() * DECOYS.length) | 0] : this.kb.has(k.id) ? k.id : 'g'
    const pos = this.kb.center(id)
    if (catMode) {
      // a "real cat" doesn't type: the keys still light up and clack, but the paws stay put
      if (!hide) this.kb.press(id, now)
      if (!repeat) { const letter = this.privacy.letterFor(k); if (letter) this.particles.keycap(pos.x, KB.top - 6 + (pos.y - KB.top) * 0.25, letter) }
      return
    }
    const side = this.kb.side(id)
    let arm: Arm
    if (hide) arm = Math.random() < 0.5 ? 'L' : 'R'
    else if (side === 'C') { this.spaceArm = this.spaceArm === 'L' ? 'R' : 'L'; arm = this.spaceArm }
    else arm = side
    const p = this.paws[arm]
    // Reaching target sits slightly above the key centre so the paw covers it from the "back".
    p.kx = pos.x; p.ky = pos.y - 5
    p.keyUntil = now + (hide ? 300 : 420)
    p.pressUntil = now + (hide ? 110 : 75)
    p.held = hide ? null : id
    p.press = Math.max(p.press, 0.75)
    if (!hide) this.kb.press(id, now)
    this.lastKeyAt = now
    this.lastKeyPos = pos
    if (!repeat) {
      const letter = this.privacy.letterFor(k)
      if (letter) this.particles.keycap(pos.x, KB.top - 6 + (pos.y - KB.top) * 0.25, letter)
    }
  }

  keyUp(k: KeyInfo) {
    const id = this.kb.has(k.id) ? k.id : 'g'
    this.kb.release(id)
    const now = performance.now()
    for (const a of ['L', 'R'] as Arm[]) {
      const p = this.paws[a]
      if (p.held === id) { p.held = null; p.keyUntil = Math.min(p.keyUntil, now + 140) }
    }
  }

  mouseButton(down: boolean) {
    if (this.mode === 'cat') return
    const now = performance.now()
    this.mouseDown = down
    this.mouseActiveUntil = now + 1400
    if (down) { this.mouseHoldUntil = now + 130; this.clickFlash = 1 }
  }

  wheel(dir: number) {
    if (this.mode === 'cat') return
    this.wheelPhase += dir * 7
    this.scrollT = 0.4
    this.scrollDir = dir
    this.mouseActiveUntil = performance.now() + 1100
  }

  /** Called while the pointer pats the head (pointer down / moving over the head). */
  pat(dirX: number) {
    const now = performance.now()
    this.lastInteract = now
    if (now < this.enoughUntil) return // the cat is pulling away
    if (this.mode === 'cat' && this.moodName === 'annoyed' && this.patTotal > 1.5 && now > this.enoughCool && this.state !== 'sleep') {
      this.enoughUntil = now + 1300
      this.enoughCool = now + 25000
      this.patLeft = 0
      this.patTotal = 0
      this.angryUntil = now + 800
      this.hooks.voice('hiss')
      this.hooks.petReact?.('enough')
      return
    }
    if (this.patLeft <= 0) this.heartAcc = 0.3
    this.patLeft = 0.8
    this.patDir = dirX >= 0 ? 1 : -1
  }

  get patting() { return this.patLeft > 0 }

  /** A real click/tap on the cat. While asleep in cat mode it takes 3 quick clicks to wake it. */
  poke() {
    const now = performance.now()
    this.lastInteract = now
    if (this.mode === 'cat' && this.state === 'sleep') {
      this.wakeClicks = this.wakeClicks.filter((t) => now - t < 1800)
      this.wakeClicks.push(now)
      this.lieJolt = 1
      if (this.wakeClicks.length >= 3) { this.wakeReq = true; this.wakeClicks = [] }
    }
  }

  // ───────────── per-frame update ─────────────

  update(dt: number, now: number) {
    this.t += dt
    const input = this.input
    input.tick(dt, now)
    if (this.held) { this.updateHeld(dt); this.kb.update(now, dt); this.particles.update(dt); return }
    // face chubbiness: a share of the body fat plus the user's own face slider
    this.face = damp(this.face, Math.min(1, this.fatTarget * 0.7 + this.faceFatT), 6, dt)
    const face = this.face

    // ── cursor in viewBox units ──
    const cur = input.hasCursor ? { x: input.cursor.x / this.scale, y: input.cursor.y / this.scale } : null
    const speed = input.speed

    // ── idle / sleep state machine ──
    // monitor mode: global input (keyboard/mouse) keeps the cat awake and wakes it instantly.
    // cat mode: only the cat's own interactions count; once asleep it needs 3 quick clicks to wake.
    const prev = this.state
    let next: CatState
    if (this.mode === 'cat') {
      if (prev === 'sleep') next = this.wakeReq ? 'awake' : 'sleep'
      else {
        // user-configurable: the mouse hasn't moved for X min, or nobody played with the cat for Y min (0 = off)
        const byMouse = this.sleepMouseMs > 0 && now - Math.max(input.lastMoveAt, this.lastWakeAt) > this.sleepMouseMs
        const byPlay = this.sleepPlayMs > 0 && now - this.lastInteract > this.sleepPlayMs
        next = byMouse || byPlay ? 'sleep' : 'awake'
      }
      if (this.wakeReq) { this.wakeReq = false; this.lastInteract = now }
    } else {
      const idle = input.idleMs(now)
      next = idle > 60000 ? 'sleep' : idle > 20000 ? 'zone' : 'awake'
    }
    if (next !== prev) {
      this.state = next
      if (prev === 'sleep') { this.wakeT = 0.3; this.particles.clear(); this.lastWakeAt = now }
      if (next === 'sleep') this.endAct()
      this.kb.setDim(next === 'sleep')
      this.hooks.state(next)
    }
    const asleep = this.state === 'sleep'
    const zone = this.state === 'zone'
    if (this.wakeT > 0) this.wakeT = Math.max(0, this.wakeT - dt)

    // ── blink ──
    if (!asleep) {
      if (this.blinkT < 0 && now >= this.blinkAt) this.blinkT = 0
    }
    let blinkClose = 0
    if (this.blinkT >= 0) {
      this.blinkT += dt
      if (this.blinkT >= 0.12) {
        this.blinkT = -1
        this.blinkAt = now + (zone ? rand(6000, 9000) : rand(3000, 5000)) // zoned-out cats blink slowly
      } else blinkClose = 1 - Math.abs(this.blinkT / 0.06 - 1)
    }

    // ── ear twitch ──
    let twitch = 0
    if (this.earT < 0 && now >= this.earAt && !asleep) { this.earT = 0; this.earSide = Math.random() < 0.5 ? -1 : 1 }
    if (this.earT >= 0) {
      this.earT += dt
      if (this.earT >= 0.3) { this.earT = -1; this.earAt = now + rand(5000, 12000) }
      else twitch = Math.sin((Math.PI * this.earT) / 0.3)
    }

    // ── cat-mode behaviours: swat at the cursor, play with yarn, lick, scratch ──
    const out: ActOut = { paw: {}, closure: 0, roll: 0, faceY: 0, look: null, tongue: false, wide: 0, mouth: 0 }
    this.swatOn = false
    this.stretchAmt = 0
    if (this.mode === 'cat' && !asleep) {
      const near = !!cur && Math.hypot(cur.x - 210, cur.y - 250) < 230
      if (near) this.lastInteract = now // the cursor coming close counts as attention
      this.runCatMode(dt, now, cur, near, out)
    } else if (this.act) this.endAct()
    this.updateProps(dt)
    this.runReactions(dt, now, out, asleep)
    this.$.tongue.style.display = out.tongue ? '' : 'none'
    {
      const mo = this.$.mouth
      const open = clamp(out.mouth, 0, 1)
      mo.style.display = open > 0.04 ? '' : 'none'
      if (open > 0.04) { mo.setAttribute('ry', (1 + 6.5 * open).toFixed(2)); mo.setAttribute('rx', (5.5 + 2.5 * open).toFixed(2)); mo.setAttribute('cy', (137 + 3.2 * open).toFixed(2)) }
    }

    // ── what is it looking at? ──
    const typing = now - this.lastKeyAt < 1100 && !asleep
    const hx = this.headWorld.x, hy = this.headWorld.y
    let tx = hx, ty = hy, haveTarget = false
    if (typing) { tx = this.lastKeyPos.x; ty = this.lastKeyPos.y; haveTarget = true }
    else if (out.look) { tx = out.look.x; ty = out.look.y; haveTarget = true }
    else if (zone) {
      if (now >= this.lookAround.next) {
        this.lookAround = { x: rand(-1, 1), y: rand(-0.6, 0.7), next: now + rand(2200, 4200) }
      }
      tx = hx + this.lookAround.x * 160; ty = hy + this.lookAround.y * 120; haveTarget = true
    } else if (cur && !asleep) { tx = cur.x; ty = cur.y; haveTarget = true }

    let ux = 0, uy = 0, eyeAmt = 0, headAmt = 0
    if (haveTarget) {
      const dx = tx - hx, dy = ty - hy
      const mag = Math.hypot(dx, dy) || 1
      ux = dx / mag; uy = dy / mag
      eyeAmt = typing ? 1 : clamp(mag / 120, 0, 1)
      headAmt = typing ? 0.55 : clamp(mag / 260, 0, 1)
    }
    const nearCursor = !!cur && !asleep && Math.hypot(cur.x - hx, cur.y - hy) < 95
    this.lookX = damp(this.lookX, ux * eyeAmt, 18, dt)
    this.lookY = damp(this.lookY, uy * eyeAmt, 18, dt)

    // ── pat, scroll, wake modifiers ──
    const patting = this.patLeft > 0
    if (patting) { this.patLeft -= dt; this.patTotal += dt; this.patIdle = 0 }
    else { this.patIdle += dt; if (this.patIdle > 2) { this.patTotal = 0; this.meltDone = false } }
    const melting = patting && this.patTotal > 5 && this.moodName !== 'annoyed'
    if (melting && !this.meltDone) { this.meltDone = true; this.hooks.petReact?.('melt') }
    if (this.scrollT > 0) this.scrollT = Math.max(0, this.scrollT - dt)
    const scrollTilt = this.scrollT > 0 ? this.scrollDir * 6 * Math.sin((Math.PI * this.scrollT) / 0.4) : 0
    this.tilt = damp(this.tilt, scrollTilt, 14, dt)
    this.patTilt = damp(this.patTilt, patting ? this.patDir * (melting ? 15 : 9) : 0, 12, dt)

    // purr start/stop
    if (patting && !this.purring && this.purrOn) { this.purring = true; this.hooks.purr(true) }
    if (!patting && this.purring) { this.purring = false; this.hooks.purr(false) }
    if (patting) {
      this.heartAcc += dt
      if (this.heartAcc >= (melting ? 0.22 : 0.38)) {
        this.heartAcc = 0
        const lyg = this.lieK > 0.5
        this.particles.heart((lyg ? LIE_HEAD.x : this.headWorld.x) + rand(-26, 26), (lyg ? LIE_HEAD.y - 62 : this.headWorld.y - 56))
      }
    }

    // ── face / head targets ──
    let faceXt = ux * headAmt * 9
    let faceYt = uy * headAmt * 6 + (typing ? 4 : 0) + out.faceY
    let rollT = ux * headAmt * 5 + this.tilt + this.patTilt + out.roll
    if (zone) { rollT += 6 }
    if (asleep) { faceXt = 0; faceYt = 8; rollT = 9 }
    this.faceX = damp(this.faceX, faceXt, 10, dt)
    this.faceY = damp(this.faceY, faceYt + (patting ? 2 : 0), 10, dt)
    this.roll = damp(this.roll, rollT, 9, dt)

    // ── eyes ──
    const closureT = Math.max(asleep ? 1 : zone ? 0.52 : typing ? 0.2 : 0, out.closure)
    this.baseClosure = damp(this.baseClosure, closureT, asleep || zone ? 3.5 : out.closure > 0 ? 7 : 14, dt)
    const wideT = clamp((speed - 1400) / 2600, 0, 1) * 0.13 + (nearCursor ? 0.07 : 0) + (this.wakeT > 0 ? 0.2 : 0) + out.wide
    this.wide = damp(this.wide, wideT, 16, dt)
    const closure = Math.max(this.baseClosure, blinkClose)
    const showHappy = patting || this.celT > 0
    const showSleepLine = !showHappy && closure > 0.86
    const sy = clamp(1 - closure, 0.04, 1) * (1 + this.wide)
    const sx = 1 + this.wide * 0.55
    const pOff = PUPIL_MAX
    for (const [i, id] of ['eyeL', 'eyeR'].entries()) {
      const ball = this.$[id], lines = this.$[id + 'x']
      ball.style.display = showHappy || showSleepLine ? 'none' : ''
      lines.style.display = showHappy || showSleepLine ? '' : 'none'
      const ex = 210 + (EYE_X[i] - 210) * (1 + 0.16 * face), ey = EYE_Y
      ball.setAttribute('transform', `translate(${ex.toFixed(2)} ${ey.toFixed(2)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)})`)
      lines.setAttribute('transform', `translate(${ex.toFixed(2)} ${ey.toFixed(2)})`)
      ;(lines.querySelector('.happyArc') as SVGElement).style.display = showHappy ? '' : 'none'
      ;(lines.querySelector('.sleepArc') as SVGElement).style.display = showHappy ? 'none' : ''
      const pg = ball.querySelector('.pupilG') as SVGElement
      pg.setAttribute('transform', `translate(${(this.lookX * pOff).toFixed(2)} ${(this.lookY * pOff).toFixed(2)}) scale(${(1 + this.wide * 0.9).toFixed(3)})`)
    }

    // ── ears ──
    const perkT = (nearCursor ? 1 : 0) + (this.wakeT > 0 ? 1 : 0) + (typing ? 0.3 : 0)
    this.perk = damp(this.perk, clamp(perkT, 0, 1) - (asleep ? 0.5 : zone ? 0.25 : 0), 12, dt)
    const earL = -this.perk * 8 + (this.earSide < 0 ? -twitch * 16 : 0) - this.angryK * 22
    const earR = this.perk * 8 + (this.earSide > 0 ? twitch * 16 : 0) + this.angryK * 22
    const earS = 1 + Math.max(0, this.perk) * 0.07 - this.angryK * 0.14
    const fxE = this.faceX * 0.3, fyE = this.faceY * 0.3
    this.$.earLg.setAttribute('transform', `translate(${fxE.toFixed(2)} ${fyE.toFixed(2)}) rotate(${earL.toFixed(2)} 178 86) translate(178 86) scale(1 ${earS.toFixed(3)}) translate(-178 -86)`)
    this.$.earRg.setAttribute('transform', `translate(${fxE.toFixed(2)} ${fyE.toFixed(2)}) rotate(${earR.toFixed(2)} 242 86) translate(242 86) scale(1 ${earS.toFixed(3)}) translate(-242 -86)`)
    this.$.headShape.setAttribute('transform', `translate(${(this.faceX * 0.45).toFixed(2)} ${(this.faceY * 0.45).toFixed(2)}) translate(210 100) scale(${(1 + 0.3 * face).toFixed(3)} ${(1 + 0.14 * face).toFixed(3)}) translate(-210 -100)`)
    this.$.face.setAttribute('transform', `translate(${this.faceX.toFixed(2)} ${this.faceY.toFixed(2)})`)

    // ── chubbiness: smoothly widen body, feet, rest positions ──
    this.fat = damp(this.fat, this.fatTarget, 6, dt)
    const fat = this.fat
    const bw = 1 + 0.6 * fat
    const restOf = (a: Arm) => ({ x: 210 + (REST[a].x - 210) * bw, y: REST[a].y })
    this.$.footL.setAttribute('cx', (210 - 58 * bw).toFixed(1)); this.$.footR.setAttribute('cx', (210 + 58 * bw).toFixed(1))
    for (const id of ['footL', 'footR']) { this.$[id].setAttribute('rx', (18 + 4 * fat).toFixed(1)) }

    this.$.muzzle.setAttribute('rx', (40 * (1 + 0.25 * face)).toFixed(1)); this.$.muzzle.setAttribute('ry', (31 * (1 + 0.1 * face)).toFixed(1))
    this.$.whisk.setAttribute('transform', `translate(210 0) scale(${(1 + 0.3 * face).toFixed(3)} 1) translate(-210 0)`)

    // ── mouse object: pushed around when the real mouse moves ──
    const push = this.followMouse && this.mode === 'monitor' && !asleep
    const mouseMoving = push && input.speed > 35 && now - input.lastMoveAt < 120
    if (mouseMoving) this.mouseActiveUntil = Math.max(this.mouseActiveUntil, now + 1000)
    const vx = push ? input.vel.x : 0
    const vy = push ? input.vel.y : 0
    this.mouseOff.x += clamp(vx, -3200, 3200) * 0.034 * dt
    this.mouseOff.y += clamp(vy, -3200, 3200) * 0.02 * dt
    const decay = Math.exp(-1.6 * dt)
    this.mouseOff.x = clamp(this.mouseOff.x * decay, -26, 26)
    this.mouseOff.y = clamp(this.mouseOff.y * decay, -14, 14)
    this.mouseRot = damp(this.mouseRot, clamp(vx * 0.004, -8, 8), 10, dt)
    const mouseX = MOUSE_HOME.x + this.mouseOff.x
    const mouseY = MOUSE_HOME.y + this.mouseOff.y
    const mouseHeld = this.mouseDown || now < this.mouseHoldUntil
    this.clickFlash = Math.max(0, this.clickFlash - dt * 5)
    this.wheelPhase *= Math.exp(-3 * dt)
    const mouseBusy = now < this.mouseActiveUntil || mouseHeld

    // ── paws (damped springs toward whatever they should be doing) ──
    let reach = 0
    let leanT = 0
    for (const arm of ['L', 'R'] as Arm[]) {
      const p = this.paws[arm]
      const rest = restOf(arm)
      let tgx: number, tgy: number, wantPress: boolean
      const sc = out.paw[arm]
      if (sc) { tgx = sc.x; tgy = sc.y; wantPress = sc.press > 0.5 }
      else if (now < p.keyUntil) { tgx = p.kx; tgy = p.ky; wantPress = !!p.held || now < p.pressUntil }
      else if (arm === 'L' && mouseBusy && !asleep) { tgx = mouseX + 1; tgy = mouseY - 4; wantPress = mouseHeld }
      else {
        const fidget = asleep ? 0 : Math.sin(this.t * 0.9 + (arm === 'L' ? 0 : 2)) * 0.8
        tgx = rest.x; tgy = rest.y + fidget; wantPress = false
      }
      // spring
      const k = 760, c = 2 * Math.sqrt(k) * 0.72
      const steps = dt > 0.02 ? 3 : 1, h = dt / steps
      for (let s = 0; s < steps; s++) {
        p.vx += (k * (tgx - p.x) - c * p.vx) * h; p.x += p.vx * h
        p.vy += (k * (tgy - p.y) - c * p.vy) * h; p.y += p.vy * h
      }
      p.press = damp(p.press, wantPress ? 1 : 0, wantPress ? 38 : 16, dt)
      this.pawScale[arm] = damp(this.pawScale[arm], sc?.scale ?? 1, 12, dt)
      leanT += (p.x - rest.x) * 0.052
      reach = Math.max(reach, Math.hypot(p.x - rest.x, p.y - rest.y) / 150)
    }
    if (patting) leanT *= 0.4

    // ── body: breathing, lean into the reach, stretch ──
    const period = asleep ? 5.4 : zone ? 4.4 : 3.6
    this.breathPhase += (dt * Math.PI * 2) / period
    const breath = Math.sin(this.breathPhase)
    const amp = asleep ? 0.03 : 0.015
    const wakeStretch = this.wakeT > 0 ? 0.06 * Math.sin((Math.PI * this.wakeT) / 0.3) : 0
    this.lean = damp(this.lean, clamp(leanT, -8.5, 8.5) + (asleep ? 2 : 0), 13, dt)
    this.shiftX = this.lean * 0.7
    const sY = 1 + breath * amp + clamp(reach, 0, 1) * 0.035 + wakeStretch + (typing ? 0.008 : 0) + this.stretchAmt + (this.celT > 0 ? 0.03 * Math.sin(this.t * 16) * Math.min(1, this.celT) : 0)

    const rot = (this.lean * Math.PI) / 180
    const cs = Math.cos(rot), sn = Math.sin(rot)
    const bodyXf = (p: { x: number; y: number }) => {
      const x = (p.x - PIVOT.x) * bw, y = (p.y - PIVOT.y) * sY
      return { x: PIVOT.x + this.shiftX + x * cs - y * sn, y: PIVOT.y + x * sn + y * cs }
    }
    this.$.bodyG.setAttribute('transform', `translate(${(PIVOT.x + this.shiftX).toFixed(2)} ${PIVOT.y}) rotate(${this.lean.toFixed(2)}) scale(${bw.toFixed(3)} ${sY.toFixed(4)}) translate(${-PIVOT.x} ${-PIVOT.y})`)

    // head follows the neck
    const neck = bodyXf(NECK)
    const headRot = this.lean * 0.6 + this.roll
    this.$.headG.setAttribute('transform', `translate(${(neck.x - NECK.x).toFixed(2)} ${(neck.y - NECK.y).toFixed(2)}) rotate(${headRot.toFixed(2)} ${NECK.x} ${NECK.y})`)
    {
      const a = (headRot * Math.PI) / 180
      const vx0 = HEAD_C.x - NECK.x, vy0 = HEAD_C.y - NECK.y
      this.headWorld = {
        x: neck.x + vx0 * Math.cos(a) - vy0 * Math.sin(a) + this.faceX,
        y: neck.y + vx0 * Math.sin(a) + vy0 * Math.cos(a) + this.faceY
      }
    }

    // ── limbs ──
    for (const arm of ['L', 'R'] as Arm[]) {
      const p = this.paws[arm]
      const S = bodyXf(SHOULDER[arm])
      const P = { x: p.x, y: p.y + p.press * 6 }
      const dx = P.x - S.x, dy = P.y - S.y
      const len = Math.hypot(dx, dy)
      const bow = Math.min(16, len * 0.1) * (arm === 'L' ? -1 : 1)
      const d = `M${S.x.toFixed(1)} ${S.y.toFixed(1)} Q${((S.x + P.x) / 2 + bow).toFixed(1)} ${((S.y + P.y) / 2).toFixed(1)} ${P.x.toFixed(1)} ${P.y.toFixed(1)}`
      // stretching makes the limb thinner and longer, like in the reference
      const w = 30 + fat * 12 - clamp((len - 130) / 130, 0, 1) * 10
      const arm$ = this.$['arm' + arm], armO = this.$['arm' + arm + 'o']
      arm$.setAttribute('d', d); arm$.setAttribute('stroke-width', w.toFixed(1))
      armO.setAttribute('d', d); armO.setAttribute('stroke-width', (w + 3.4).toFixed(1))
      const paw = this.$['paw' + arm]
      const ps = this.pawScale[arm]
      const psx = (1 + 0.1 * p.press) * ps, psy = (1 - 0.16 * p.press) * ps
      paw.setAttribute('transform', `translate(${P.x.toFixed(1)} ${P.y.toFixed(1)}) scale(${psx.toFixed(3)} ${psy.toFixed(3)})`)
      if (arm === 'R') {
        const hold = !!this.eat && this.eat.t > 0.8 && this.eat.t < 1.9
        this.$.popHold.style.display = hold ? '' : 'none'
        if (hold) this.$.popHold.setAttribute('transform', `translate(${P.x.toFixed(1)} ${(P.y - 2).toFixed(1)})`)
      }
    }
    // the arm gradient is anchored to the un-leaned shoulder; fine for these small leans.

    // ── mouse draw ──
    const squash = mouseHeld ? 0.93 : 1
    this.$.mouseG.setAttribute('transform', `translate(${mouseX.toFixed(1)} ${mouseY.toFixed(1)}) rotate(${this.mouseRot.toFixed(1)}) scale(1 ${squash})`)
    if (this.mTop) this.mTop.style.fill = this.clickFlash > 0.02 ? mixHex(this.svg, this.clickFlash) : ''
    if (this.mouseStyle === 'gaming') this.$.mRgb.setAttribute('stroke', `hsl(${((now * 0.05) % 360).toFixed(0)} 100% 62%)`)
    const ticks = this.$.wheelTicks.children
    for (let i = 0; i < ticks.length; i++) {
      const yy = ((((i * 3 + this.wheelPhase * 1.1) % 12) + 12) % 12) - 1
      ticks[i].setAttribute('y1', yy.toFixed(2)); ticks[i].setAttribute('y2', yy.toFixed(2))
      ;(ticks[i] as SVGElement).style.opacity = yy > -0.2 && yy < 9.2 ? '1' : '0'
    }

    // ── tail ──
    const ang = this.angryK
    const moodWag = this.moodName === 'excited' ? 2.4 : this.moodName === 'playful' ? 1.4 : this.moodName === 'annoyed' ? 3 : this.moodName === 'sleepy' ? 0.3 : 0.5
    const wag = patting || this.celT > 0 ? 5.2 : ang > 0.2 ? 7 : this.swatOn ? 3.2 : asleep ? 0.3 : moodWag
    const wagAmp = patting ? 2.6 : ang > 0.2 ? 3.4 : this.swatOn ? 1.8 : asleep ? 0.45 : 1
    this.tailPhase += dt * Math.PI * 2 * wag
    const a = Math.sin(this.tailPhase) * wagAmp
    const tb = this.shiftX * 0.5 + (bw - 1) * 62
    const tail = `M${(268 + tb).toFixed(1)} 331 C${(304 + tb).toFixed(1)} ${(349 + a * 3).toFixed(1)} ${(342 + a * 5 + tb).toFixed(1)} ${(336 + a * 5).toFixed(1)} ${(349 + a * 7).toFixed(1)} ${(302 + a * 8).toFixed(1)} Q${(352 + a * 8).toFixed(1)} ${(284 + a * 6).toFixed(1)} ${(368 + a * 5).toFixed(1)} ${(283 + a * 4).toFixed(1)}`
    this.$.tail.setAttribute('stroke-width', (20 + fat * 5).toFixed(1)); this.$.tailTip.setAttribute('stroke-width', (20 + fat * 5).toFixed(1)); this.$.tailOut.setAttribute('stroke-width', (23 + fat * 5).toFixed(1))
    this.$.tail.setAttribute('d', tail); this.$.tailTip.setAttribute('d', tail); this.$.tailOut.setAttribute('d', tail); this.$.tailHit.setAttribute('d', tail)

    // ── lying-down pose (sleeping): crossfade from the sitting rig ──
    this.lieK = damp(this.lieK, asleep ? 1 : 0, 5, dt)
    const lk = this.lieK
    for (const id of ['tailG', 'bodyG', 'feet', 'armsG', 'headG']) {
      const e = this.$[id]
      e.style.opacity = (1 - lk).toFixed(3)
      e.style.display = lk > 0.98 ? 'none' : ''
    }
    const lieEl = this.$.lieG
    lieEl.style.display = lk < 0.02 ? 'none' : ''
    if (lk >= 0.02) {
      lieEl.style.opacity = lk.toFixed(3)
      this.lieJolt = Math.max(0, this.lieJolt - dt * 5)
      const br = Math.sin(this.breathPhase)
      lieEl.setAttribute('transform', `translate(0 ${((1 - lk) * -14 - this.lieJolt * 3).toFixed(2)})`)
      this.$.lieBody.setAttribute('transform', `translate(215 354) scale(1 ${(1 + br * 0.03).toFixed(4)}) translate(-215 -354)`)
      this.$.lieHeadIn.setAttribute('transform', `translate(0 ${(-br * 0.9).toFixed(2)}) rotate(${(this.patTilt * 0.5).toFixed(2)} 130 340)`)
      const ta = Math.sin(this.tailPhase * 0.6) * (patting ? 2.4 : 1)
      const lt = `M300 332 C${(346 + ta * 2).toFixed(1)} 346 ${(376 + ta * 3).toFixed(1)} ${(306 + ta * 3).toFixed(1)} ${(352 + ta * 3).toFixed(1)} ${(280 + ta * 2).toFixed(1)}`
      this.$.lieTail.setAttribute('d', lt); this.$.lieTailTip.setAttribute('d', lt); this.$.lieTailO.setAttribute('d', lt)
    }

    // ── sleeping Zzz ──
    if (asleep) {
      this.zAcc += dt
      if (this.zAcc > 1.5) {
        this.zAcc = 0
        const n = Math.floor((this.t / 1.5) % 3)
        this.particles.zzz(LIE_HEAD.x + 26, LIE_HEAD.y - 52, 13 + n * 4)
      }
    } else this.zAcc = 1.2

    this.kb.update(now, dt)
    this.particles.update(dt)
  }

  // ───────────── cat-mode behaviours ─────────────

  private endAct() {
    this.act = null
    this.ball.op = 0
  }

  private startAct() {
    const kinds = (['yarn', 'lick', 'scratch'] as ActKind[]).filter((k) => k !== this.lastActKind)
    const kind = this.hooks.pickAct?.() ?? kinds[(Math.random() * kinds.length) | 0]
    this.lastActKind = kind
    this.act = { kind, t: 0, dur: kind === 'yarn' ? 7.5 : kind === 'lick' ? 3.6 : kind === 'yawn' ? 2.6 : kind === 'stretch' ? 2.6 : kind === 'lookAround' ? 4.2 : 3, arm: Math.random() < 0.5 ? 'L' : 'R', marks: 0 }
    if (kind === 'yarn') {
      const left = Math.random() < 0.5
      this.ball = { x: left ? 32 : 388, y: 414, vx: left ? 200 : -200, vy: 0, op: 0.01, rot: 0, cd: 0.7, cd0: 1 }
    }
  }

  /** "Real cat" mode: swats at the cursor when it comes close, and entertains itself when bored. */
  private runCatMode(dt: number, now: number, cur: { x: number; y: number } | null, near: boolean, out: ActOut) {
    const patting = this.patLeft > 0
    const hw = this.headWorld

    // 1) the cursor comes toward the cat → it plays with it (bursts of ~3.5 s, then a short break)
    if (near && cur && !patting && now >= this.swat.until && now >= this.swat.nextOk && this.input.speed > 150) {
      this.swat.until = now + 3600
      this.swat.nextOk = now + 3600 + rand(2500, 4500)
      if (this.act) this.endAct()
    }
    if (now < this.swat.until && near && cur && !patting) {
      this.swatOn = true
      const arm: Arm = cur.x < 210 ? 'L' : 'R'
      const S = SHOULDER[arm]
      const dx = cur.x - S.x, dy = cur.y - S.y
      const k = Math.min(1, 175 / (Math.hypot(dx, dy) || 1))
      const ph = this.t * 9
      out.paw[arm] = { x: S.x + dx * k + Math.sin(ph) * 9, y: Math.min(392, S.y + dy * k + Math.cos(ph) * 6), press: Math.sin(ph) > 0.6 ? 1 : 0 }
      out.faceY = 4
      out.wide = 0.1
      return
    }

    // 2) bored → pick something to do (yarn ball / licking itself / scratching the screen)
    const bored = now - this.lastInteract
    if (this.act && (bored < 1200 || patting)) this.endAct()
    if (!this.act) {
      if (bored > 15000 * (this.hooks.actDelay?.() ?? 1) && now >= this.nextActAt && !patting && !this.eat && !this.angry && !this.focusing) this.startAct()
      if (!this.act) return
    }
    const a = this.act
    a.t += dt
    const env = clamp(Math.min(a.t / 0.4, (a.dur - a.t) / 0.4), 0, 1)

    if (a.kind === 'lick') {
      const dir = a.arm === 'R' ? 1 : -1
      const w = Math.sin(a.t * 13)
      if (env > 0.05) out.paw[a.arm] = { x: hw.x + dir * 24 + w * 3, y: hw.y + 40 + Math.cos(a.t * 13) * 4, press: 0 }
      out.roll = -dir * 8 * env
      out.faceY = 5 * env
      out.closure = 0.95 * env
      out.tongue = w > 0.15 && env > 0.6
    } else if (a.kind === 'yawn') {
      const k = Math.sin(Math.PI * clamp(a.t / a.dur, 0, 1))
      out.mouth = Math.max(out.mouth, 1.0 * Math.pow(k, 0.7))
      out.closure = Math.max(out.closure, 0.85 * k)
      out.faceY -= 4 * k
      out.roll -= 3 * k
    } else if (a.kind === 'stretch') {
      const k = Math.sin(Math.PI * clamp(a.t / a.dur, 0, 1))
      this.stretchAmt = 0.07 * k
      out.faceY -= 5 * k
      out.closure = Math.max(out.closure, 0.7 * k)
      for (const arm of ['L', 'R'] as Arm[]) out.paw[arm] = { x: restOfArm(arm).x + (arm === 'L' ? -26 : 26) * k, y: 376 + 8 * k, press: 0, scale: 1 + 0.15 * k }
    } else if (a.kind === 'lookAround') {
      out.look = { x: 210 + Math.sin(a.t * 1.7) * 210, y: hw.y + 30 + Math.cos(a.t * 1.1) * 60 }
      out.wide = 0.06
    } else if (a.kind === 'scratch') {
      const L = a.arm === 'L'
      const A = L ? { x: 118, y: 168 } : { x: 302, y: 168 }
      const B = L ? { x: 172, y: 304 } : { x: 248, y: 304 }
      const ph = (a.t - 0.35) / 0.65
      let p = A, press = 0
      if (ph >= 0 && ph < 3) {
        const u = ph - Math.floor(ph)
        const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2
        p = { x: A.x + (B.x - A.x) * e, y: A.y + (B.y - A.y) * e }
        press = u > 0.5 ? 1 : 0
        const idx = Math.floor(ph)
        if (u > 0.8 && a.marks <= idx) { a.marks = idx + 1; this.addMark(A, B) }
      } else if (ph >= 3) p = B
      out.paw[a.arm] = { x: p.x, y: p.y, press, scale: 1.35 }
      out.wide = 0.1 * env
      out.roll = (L ? 4 : -4) * env
    } else {
      const b = this.ball
      b.op = clamp(Math.min(a.t / 0.25, (a.dur - a.t) / 0.7), 0, 1)
      out.look = { x: b.x, y: b.y }
      out.faceY = 3
      const arm: Arm = b.x < 210 ? 'L' : 'R'
      if (Math.abs(b.x - 210) < 150 && a.t < a.dur - 0.7) {
        out.paw[arm] = { x: b.x, y: b.y - 10, press: b.cd > b.cd0 - 0.18 ? 1 : 0 }
        const pw = this.paws[arm]
        if (b.cd <= 0 && Math.hypot(pw.x - b.x, pw.y - (b.y - 10)) < 30) {
          b.vx = (arm === 'L' ? 1 : -1) * rand(110, 230) * (Math.random() < 0.3 ? -1 : 1)
          b.vy = -rand(130, 230)
          b.cd0 = rand(0.55, 1)
          b.cd = b.cd0
        }
      }
    }
    if (a.t >= a.dur) { this.endAct(); this.nextActAt = now + rand(5000, 11000) * (this.hooks.actDelay?.() ?? 1) }
  }

  /** Headphones (music), popcorn (video), tail anger and meow mouth. Fills `out` with extra poses. */
  private runReactions(dt: number, now: number, out: ActOut, asleep: boolean) {
    const hw = this.headWorld
    const patting = this.patLeft > 0

    // ── angry (tail held) ──
    const angryT = !asleep && (this.tailHeld || now < this.angryUntil)
    this.angryK = damp(this.angryK, angryT ? 1 : 0, 10, dt)
    const ak = this.angryK
    this.$.brows.style.display = ak > 0.05 ? '' : 'none'
    this.$.brows.style.opacity = Math.min(1, ak * 1.5).toFixed(2)
    if (ak > 0.05) {
      out.roll += Math.sin(this.t * 34) * 3.2 * ak
      out.faceY += 2 * ak
      out.closure = Math.max(out.closure, 0.3 * ak)
      out.mouth = Math.max(out.mouth, 0.55 * ak * (0.7 + 0.3 * Math.sin(this.t * 22)))
      if (this.tailHeld) { this.angerAcc += dt; if (this.angerAcc > 0.7) { this.angerAcc = 0; this.particles.anger(hw.x + 52, hw.y - 52) } }
    } else this.angerAcc = 0.5

    // ── celebration after a finished focus session ──
    if (this.celT > 0) {
      this.celT = Math.max(0, this.celT - dt)
      out.faceY -= 2
      this.angerAcc = 0.5
      this.noteAcc += dt
      if (this.noteAcc > 0.28) { this.noteAcc = 0; this.particles.heart(hw.x + rand(-40, 40), hw.y - rand(40, 64)) }
    }
    // ── mood tint ──
    if (!asleep && this.moodName === 'sleepy') out.closure = Math.max(out.closure, 0.3)
    // ── mood expressions: smile, wide eyes, curious head tilt, playful tongue ──
    if (!asleep && ak < 0.05) {
      const m = this.moodName
      if (m === 'excited') out.wide = Math.max(out.wide, 0.22)
      if (m === 'curious') out.roll += 3.5 * Math.sin(this.t * 0.7) + 2
      if (m === 'playful' && Math.sin(this.t * 0.37) > 0.97) out.tongue = true
      if (this.patTotal > 5 && patting) out.closure = Math.max(out.closure, 0.5)
    }
    {
      const smileMood = this.moodName === 'happy' || this.moodName === 'excited' || this.moodName === 'playful'
      const showSmile = !asleep && ak < 0.05 && !this.angry && out.mouth < 0.04 && !out.tongue && (smileMood || patting)
      this.$.smile.style.display = showSmile ? '' : 'none'
    }
    if (this.moodName === 'annoyed' && ak < 0.05 && !asleep) { this.$.brows.style.display = ''; this.$.brows.style.opacity = '0.55' }

    // ── meow mouth ──
    if (this.say.dur > 0) {
      this.say.t += dt
      if (this.say.t >= this.say.dur) this.say = { t: 0, dur: 0 }
      else {
        const k = this.say.t / this.say.dur
        const env = Math.pow(Math.sin(Math.PI * k), 0.6)
        out.mouth = Math.max(out.mouth, env * (0.75 + 0.25 * Math.sin(this.say.t * 15)))
        out.faceY -= 3.5 * env
        out.roll -= 2 * env * Math.sin(k * Math.PI * 2)
        out.wide += 0.05 * env
      }
    }

    if (this.focusing && !asleep) out.closure = Math.max(out.closure, 0.18)

    // ── headphones: music is playing ──
    this.phonesK = damp(this.phonesK, this.media === 'music' && !asleep ? 1 : 0, 7, dt)
    const pk = this.phonesK
    const ph = this.$.phonesG
    ph.style.display = pk > 0.02 ? '' : 'none'
    this.$.hatG.style.display = this.hasHat && pk < 0.5 ? '' : 'none' // headphones and a hat do not fit together
    if (pk > 0.02) {
      ph.style.opacity = Math.min(1, pk * 1.4).toFixed(2)
      ph.setAttribute('transform', `translate(0 ${(-26 * (1 - pk)).toFixed(1)})`)
      out.roll += Math.sin(this.t * 4.4) * 2.6 * pk
      out.faceY += Math.sin(this.t * 8.8) * 1.1 * pk
      out.closure = Math.max(out.closure, 0.32 * pk)
      this.noteAcc += dt
      if (this.noteAcc > 1.15 && pk > 0.9) { this.noteAcc = 0; this.particles.note(hw.x + (Math.random() < 0.5 ? -1 : 1) * rand(52, 80), hw.y - rand(8, 40)) }
    } else this.noteAcc = 0.6

    // ── popcorn: a video is playing ──
    const wantPop = this.media === 'video' && !asleep
    this.popK = damp(this.popK, wantPop ? 1 : 0, 6, dt)
    const g = this.$.popG
    g.style.display = this.popK > 0.02 ? '' : 'none'
    if (this.popK > 0.02) {
      g.style.opacity = Math.min(1, this.popK * 1.5).toFixed(2)
      const wob = this.eat && this.eat.t > 0.7 && this.eat.t < 1.0 ? Math.sin(this.t * 40) * 1.2 : 0
      g.setAttribute('transform', `translate(${(BUCKET.x + wob).toFixed(1)} ${(BUCKET.y + 14 + 26 * (1 - this.popK)).toFixed(1)})`)
    }
    const idleOk = this.mode === 'cat'
      ? !this.act && !this.swatOn
      : now - this.lastKeyAt > 1500 && now > this.mouseActiveUntil
    if (this.eat) {
      const e = this.eat
      const typingNow = this.mode === 'monitor' && now - this.lastKeyAt < 250
      if (!wantPop || patting || this.swatOn || this.tailHeld || typingNow) { this.eat = null; this.eatNextAt = now + 2500; return }
      e.t += dt
      const t = e.t
      const M = { x: hw.x + 6, y: hw.y + 40 }
      if (t < 0.7) { out.paw.R = { x: BUCKET.x - 4, y: BUCKET.y - 14, press: 0, scale: 1.1 }; out.look = { x: BUCKET.x, y: BUCKET.y }; out.faceY += 3 }
      else if (t < 0.98) { out.paw.R = { x: BUCKET.x - 4, y: BUCKET.y - 10, press: 1, scale: 1.1 }; out.look = { x: BUCKET.x, y: BUCKET.y }; out.faceY += 3 }
      else if (t < 3.2) {
        out.paw.R = { x: M.x, y: M.y + (t > 1.7 ? Math.sin(t * 14) * 2 : 0), press: 0, scale: 1.05 }
        if (t > 1.5) {
          const chew = Math.abs(Math.sin(t * 13))
          out.mouth = Math.max(out.mouth, 0.2 + 0.5 * chew)
          out.faceY += chew * 1.6
          out.closure = Math.max(out.closure, 0.45)
          out.tongue = out.tongue || (t > 2.6 && Math.sin(t * 6) > 0.7)
          e.crumb += dt
          if (e.crumb > 0.4) { e.crumb = 0; this.particles.crumb(hw.x + rand(-8, 10), hw.y + 44) }
        }
      }
      if (t >= 3.7) { this.eat = null; this.eatNextAt = now + rand(2500, 6500) }
    } else if (wantPop && this.popK > 0.9 && idleOk && now >= this.eatNextAt && !patting && !this.tailHeld && !this.angry) {
      this.eat = { t: 0, crumb: 0 }
    }
  }

  /** Moves the yarn ball and fades out scratch marks. */
  private updateProps(dt: number) {
    const b = this.ball
    const yg = this.$.yarnG
    if (b.op > 0.01) {
      b.cd = Math.max(0, b.cd - dt)
      b.vy += 900 * dt
      b.y += b.vy * dt
      if (b.y > 414) { b.y = 414; b.vy = -b.vy * 0.35; if (Math.abs(b.vy) < 30) b.vy = 0 }
      b.vx += (210 - b.x) * 0.15 * dt // rolls gently back toward the cat
      b.x += b.vx * dt
      b.vx *= Math.exp(-0.6 * dt)
      if (b.x < 26) { b.x = 26; b.vx = Math.abs(b.vx) } else if (b.x > 394) { b.x = 394; b.vx = -Math.abs(b.vx) }
      b.rot += ((b.vx * dt) / 12) * 57.3
      yg.style.display = ''
      yg.style.opacity = b.op.toFixed(2)
      yg.setAttribute('transform', `translate(${b.x.toFixed(1)} ${b.y.toFixed(1)})`)
      this.$.yarnRot.setAttribute('transform', `rotate(${b.rot.toFixed(1)})`)
    } else yg.style.display = 'none'
    for (const m of [...this.marks]) {
      m.age += dt
      if (m.age > 1.6) { m.el.remove(); this.marks.splice(this.marks.indexOf(m), 1) } else m.el.setAttribute('opacity', (1 - m.age / 1.6).toFixed(2))
    }
  }

  /** Three claw lines "scratched into the screen". */
  private addMark(A: { x: number; y: number }, B: { x: number; y: number }) {
    const NS = 'http://www.w3.org/2000/svg'
    const g = document.createElementNS(NS, 'g') as SVGGElement
    const j = rand(-6, 6)
    for (const off of [-10, 0, 10]) {
      for (const [w, col] of [[4.2, 'rgba(0,0,0,.45)'], [2, '#ffffff']] as const) {
        const l = document.createElementNS(NS, 'path')
        l.setAttribute('d', `M${A.x + off + j} ${A.y + 6} L${B.x + off + j} ${B.y - 6}`)
        l.setAttribute('stroke', col); l.setAttribute('stroke-width', String(w)); l.setAttribute('stroke-linecap', 'round'); l.setAttribute('fill', 'none')
        g.appendChild(l)
      }
    }
    this.$.fx.appendChild(g)
    this.marks.push({ el: g, age: 0 })
  }
}

// click flash colour: eye/accent colour on the mouse for a moment
function mixHex(svg: SVGSVGElement, k: number): string {
  const acc = svg.style.getPropertyValue('--eye') || '#c9e834'
  const base = svg.style.getPropertyValue('--mouse') || '#f5f5f3'
  return `color-mix(in srgb, ${acc.trim()} ${(k * 100) | 0}%, ${base.trim()})`
}
