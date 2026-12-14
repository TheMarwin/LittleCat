// Companion engine: mood, energy, personality and weighted behaviour selection (pure logic).
//  • energy and mood change gradually (never random jumps) and never lock the cat out of normal use
//  • personality changes the numbers that drive behaviour, not just the look
//  • selection is a weighted draw with priorities, cooldowns and an anti-repeat rule
import type { EventBus } from './eventBus'
import type { AppEvents, Mood } from './events'
import type { MediaKind } from '../shared/types'

export type Personality = 'lazy' | 'playful' | 'curious' | 'professional' | 'chaotic'
export const PERSONALITIES: Personality[] = ['lazy', 'playful', 'curious', 'professional', 'chaotic']
export type Behavior = 'yarn' | 'lick' | 'scratch' | 'yawn' | 'stretch' | 'lookAround'
export const BEHAVIORS: Behavior[] = ['yarn', 'lick', 'scratch', 'yawn', 'stretch', 'lookAround']

export interface PersonalityParams {
  activity: number      // multiplier for how often it does things on its own (higher = more often)
  energyDrain: number   // energy lost per hour awake
  energyRecover: number // energy regained per hour while idle/sleeping
  cursorInterest: number
  chaos: number         // 0..1 extra randomness in the weights
  voice: number         // multiplier for meow frequency
  weights: Record<Behavior, number>
}

export const PROFILES: Record<Personality, PersonalityParams> = {
  lazy:         { activity: 0.55, energyDrain: 0.14, energyRecover: 0.5, cursorInterest: 0.5, chaos: 0.05, voice: 0.7, weights: { yarn: 0.5, lick: 1.4, scratch: 0.6, yawn: 2.2, stretch: 1.6, lookAround: 0.6 } },
  playful:      { activity: 1.6,  energyDrain: 0.22, energyRecover: 0.35, cursorInterest: 1.5, chaos: 0.15, voice: 1.4, weights: { yarn: 2.4, lick: 0.7, scratch: 1.2, yawn: 0.4, stretch: 0.8, lookAround: 1.0 } },
  curious:      { activity: 1.2,  energyDrain: 0.18, energyRecover: 0.4, cursorInterest: 2.0, chaos: 0.1, voice: 1.0, weights: { yarn: 1.0, lick: 0.6, scratch: 0.8, yawn: 0.5, stretch: 0.7, lookAround: 2.6 } },
  professional: { activity: 0.6,  energyDrain: 0.12, energyRecover: 0.45, cursorInterest: 0.6, chaos: 0.02, voice: 0.4, weights: { yarn: 0.2, lick: 1.0, scratch: 0.3, yawn: 0.8, stretch: 1.4, lookAround: 1.0 } },
  chaotic:      { activity: 1.8,  energyDrain: 0.2, energyRecover: 0.35, cursorInterest: 1.2, chaos: 0.9, voice: 1.6, weights: { yarn: 1.5, lick: 1.0, scratch: 1.5, yawn: 1.0, stretch: 1.0, lookAround: 1.2 } }
}

export interface Context {
  focus: 'none' | 'focus' | 'break'
  media: MediaKind
  userIdleMs: number
  hour: number                // 0..23 local
  sinceInteractionMs: number
  asleep: boolean
}

export interface CompanionState { mood: Mood; energy: number }

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/** How much the time of day pushes behaviours (null = time-based behaviour disabled). */
export function timeOfDay(hour: number): 'morning' | 'afternoon' | 'evening' | 'night' {
  return hour >= 5 && hour < 12 ? 'morning' : hour < 17 && hour >= 12 ? 'afternoon' : hour >= 17 && hour < 22 ? 'evening' : 'night'
}

export class Companion {
  private st: CompanionState = { mood: 'relaxed', energy: 0.8 }
  private pending: { mood: Mood; since: number } | null = null
  private cooldowns = new Map<Behavior, number>()
  private last: Behavior | null = null
  private pokes: number[] = []
  clockMs = 0 // advanced by update(); keeps the engine independent of Date.now

  constructor(private bus: EventBus<AppEvents>, private personality: Personality = 'playful', private timeBased = true) {}

  get state(): CompanionState { return { ...this.st } }
  get profile(): PersonalityParams { return PROFILES[this.personality] }
  setPersonality(p: Personality) { this.personality = p }
  setTimeBased(v: boolean) { this.timeBased = v }

  /** Advance by dtSec seconds. Energy drifts slowly; mood follows it with hysteresis (≥ 20 s in the new state). */
  update(dtSec: number, ctx: Context) {
    this.clockMs += dtSec * 1000
    const pr = this.profile
    const h = dtSec / 3600
    if (ctx.asleep || ctx.userIdleMs > 120000) this.st.energy += pr.energyRecover * h
    else this.st.energy -= pr.energyDrain * h * (ctx.focus === 'focus' ? 0.5 : 1)
    this.st.energy = clamp(this.st.energy, 0.05, 1)
    const target = this.moodTarget(ctx)
    if (target === this.st.mood) { this.pending = null; return }
    if (!this.pending || this.pending.mood !== target) { this.pending = { mood: target, since: this.clockMs }; return }
    if (this.clockMs - this.pending.since >= 20000) {
      const previous = this.st.mood
      this.st.mood = target
      this.pending = null
      this.bus.emit('companion:mood-changed', { mood: target, previous })
    }
  }

  private moodTarget(ctx: Context): Mood {
    if (this.recentPokes() >= 6) return 'annoyed'
    if (ctx.asleep || this.st.energy < 0.22) return 'sleepy'
    if (ctx.focus === 'focus') return 'relaxed'
    if (ctx.media === 'music') return 'excited'
    if (ctx.sinceInteractionMs < 60000) return 'happy'
    if (this.st.energy > 0.7 && this.profile.activity > 1.1) return 'playful'
    if (ctx.userIdleMs < 10000 && this.profile.cursorInterest > 1.4) return 'curious'
    return 'relaxed'
  }

  /** Called on every pet/poke/tail grab. Too many in a minute make the cat a little annoyed (never punishing). */
  interact(kind: 'pet' | 'poke' | 'tail') {
    this.pokes.push(this.clockMs)
    if (kind === 'pet') this.st.energy = clamp(this.st.energy + 0.02, 0.05, 1)
    this.bus.emit('companion:interaction', { kind })
  }
  private recentPokes() { this.pokes = this.pokes.filter((t) => this.clockMs - t < 60000); return this.pokes.length }

  /** Delay multiplier for "how soon does it do something on its own". <1 = sooner. */
  delayScale(ctx: Context): number {
    let k = 1 / this.profile.activity
    k *= 0.6 + 0.9 * (1 - this.st.energy) // tired cats act less often
    if (this.timeBased && timeOfDay(ctx.hour) === 'night') k *= 1.6
    return clamp(k, 0.4, 4)
  }

  /** Weighted choice of the next autonomous activity (null = do nothing now). */
  pick(ctx: Context, rng: () => number = Math.random): Behavior | null {
    if (ctx.asleep) return null
    const pr = this.profile
    const tod = this.timeBased ? timeOfDay(ctx.hour) : null
    const w: Record<Behavior, number> = { ...pr.weights }
    for (const b of BEHAVIORS) {
      if (ctx.focus === 'focus') w[b] *= b === 'yarn' || b === 'scratch' ? 0.08 : 0.35 // work time: keep quiet
      if (ctx.focus === 'break') w[b] *= b === 'stretch' || b === 'yawn' ? 2.5 : 1.2
      if (tod === 'morning') w[b] *= b === 'stretch' || b === 'yawn' ? 2 : 1
      if (tod === 'afternoon') w[b] *= b === 'yarn' || b === 'scratch' ? 1.5 : 1
      if (tod === 'evening') w[b] *= b === 'lick' || b === 'lookAround' ? 1.5 : 0.8
      if (tod === 'night') w[b] *= b === 'yawn' ? 3 : b === 'yarn' || b === 'scratch' ? 0.3 : 1
      if (ctx.media === 'music' && b === 'lookAround') w[b] *= 0.5
      if (this.st.energy < 0.35) w[b] *= b === 'yawn' || b === 'stretch' ? 2.2 : 0.5
      if (this.st.energy > 0.75 && (b === 'yarn' || b === 'scratch')) w[b] *= 1.5
      if (this.st.mood === 'playful' && b === 'yarn') w[b] *= 1.6
      if (this.st.mood === 'annoyed' && b === 'scratch') w[b] *= 2
      if (b === 'lookAround') w[b] *= pr.cursorInterest
      if (this.last === b) w[b] = 0 // anti-repeat: never the same thing twice in a row
      if ((this.cooldowns.get(b) ?? 0) > this.clockMs) w[b] = 0
      w[b] *= 1 + (rng() * 2 - 1) * pr.chaos
      w[b] = Math.max(0, w[b])
    }
    const total = BEHAVIORS.reduce((a, b) => a + w[b], 0)
    if (total <= 0) return null
    let r = rng() * total
    for (const b of BEHAVIORS) { r -= w[b]; if (r <= 0) { this.choose(b); return b } }
    const fallback = BEHAVIORS[BEHAVIORS.length - 1]
    this.choose(fallback)
    return fallback
  }

  private choose(b: Behavior) {
    this.last = b
    this.cooldowns.set(b, this.clockMs + 20000) // the same thing is not repeated within 20 s
    this.bus.emit('companion:behavior-changed', { behavior: b })
  }
}
