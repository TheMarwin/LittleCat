// Sound engine (Web Audio): synthesised mechanical-keyboard profiles, Mechvibes sound packs, purr.
import type { PetApi } from '../shared/types'

interface Entry { buf: AudioBuffer; s: number; d: number | null }
interface PackKey { buf: AudioBuffer; s: number; d: number }   // seconds
interface Pack { keys: Map<number, PackKey>; fallback: PackKey | null; list: PackKey[] }

export class Sfx {
  private ctx: AudioContext | null = null
  private noise: AudioBuffer | null = null
  private purr: { src: AudioBufferSourceNode; lfo: OscillatorNode; master: GainNode } | null = null
  private lastClick = 0
  private profile = 'cream'
  private pack: Pack | null = null
  private loading = 0
  private voices: Array<{ src: AudioBufferSourceNode; g: GainNode; end: number; code: number }> = []
  private random = true

  private masterG: GainNode | null = null
  private muted = false
  /** Everything audible goes through one master gain, so full-screen apps / lock screen can silence the cat at once. */
  private dest(ctx: AudioContext): AudioNode {
    if (!this.masterG) {
      this.masterG = ctx.createGain()
      this.masterG.gain.value = this.muted ? 0 : 1
      this.masterG.connect(ctx.destination)
    }
    return this.masterG
  }
  setMuted(m: boolean) {
    this.muted = m
    if (this.masterG && this.ctx) this.masterG.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.04)
  }

  private ensure(): AudioContext {
    if (!this.ctx) this.ctx = new AudioContext()
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    return this.ctx
  }

  private noiseBuf(ctx: AudioContext): AudioBuffer {
    if (!this.noise) {
      const len = ctx.sampleRate
      const b = ctx.createBuffer(1, len, ctx.sampleRate)
      const d = b.getChannelData(0)
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
      this.noise = b
    }
    return this.noise
  }

  /** Select a builtin profile ("cream", "blue"...) or an imported pack ("pack:<id>"). */
  setRandom(v: boolean) { this.random = v }

  async setProfile(profile: string, api: PetApi) {
    if (profile === this.profile && (this.pack || !profile.startsWith('pack:'))) return
    this.profile = profile
    this.pack = null
    if (!profile.startsWith('pack:')) return
    const my = ++this.loading
    try {
      const data = await api.getSoundPack(profile.slice(5))
      if (!data || my !== this.loading) return
      const ctx = this.ensure()
      const cfg = data.config as { keys?: Record<string, { f: string; s: number; d: number }>; fallback?: { f: string; s: number; d: number } | null }
      const cache = new Map<string, AudioBuffer | null>()
      const get = async (f: string) => {
        if (!cache.has(f)) {
          const raw = data.files[f]
          cache.set(f, raw ? await ctx.decodeAudioData(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer).catch(() => null) : null)
        }
        return cache.get(f) ?? null
      }
      const mk = async (k: { f: string; s: number; d: number }): Promise<PackKey | null> => {
        const buf = await get(k.f)
        return buf ? { buf, s: k.s / 1000, d: k.d / 1000 } : null
      }
      const pack: Pack = { keys: new Map(), fallback: cfg.fallback ? await mk(cfg.fallback) : null, list: [] }
      for (const [code, k] of Object.entries(cfg.keys ?? {})) {
        const pk = await mk(k)
        if (pk) { pack.keys.set(Number(code), pk); pack.list.push(pk) }
      }
      if (my === this.loading) this.pack = pack
    } catch (e) {
      console.error('[audio] sound pack failed:', (e as Error).message)
    }
  }

  /** Play one key sound. `code` = uiohook key code (used by sound packs). */
  click(volume: number, code = 30) {
    if (volume <= 0.001) return
    const now = performance.now()
    if (now - this.lastClick < 10) return // cap polyphony at insane typing speeds
    this.lastClick = now
    const ctx = this.ensure()
    if (this.profile.startsWith('pack:')) { this.playPack(ctx, volume, code); return }
    const big = code === 57 || code === 28 || code === 14 // space / enter / backspace sound deeper
    const t = ctx.currentTime
    const out = this.dest(ctx)
    switch (this.profile) {
      case 'blue': this.blue(ctx, t, volume, big, out); break
      case 'brown': this.brown(ctx, t, volume, big, out); break
      case 'red': this.red(ctx, t, volume, big, out); break
      case 'typewriter': this.typewriter(ctx, t, volume, big, out); break
      case 'pop': this.pop(ctx, t, volume, big, out); break
      case 'topre': this.topre(ctx, t, volume, big, out); break
      case 'laptop': this.laptop(ctx, t, volume, big, out); break
      case 'buckling': this.buckling(ctx, t, volume, big, out); break
      case 'wood': this.wood(ctx, t, volume, big, out); break
      case 'marble': this.marble(ctx, t, volume, big, out); break
      case 'chip': this.chip(ctx, t, volume, big, out); break
      default: this.cream(ctx, t, volume, big, out)
    }
  }

  /** Longest a single key sound may ring (Mechvibes packs sometimes ship long sprite sheets / tails). */
  private static readonly MAX_SOUND = 1.2
  private static readonly SPECIAL = new Set([57, 28, 14, 15, 42, 54, 58, 1]) // space enter bksp tab shifts caps esc

  /**
   * Play exactly ONE short sound per key press. Never plays a whole file when the pack gave no
   * duration (that is what made one press sound like several): the sound is capped and faded out.
   */
  private playPack(ctx: AudioContext, volume: number, code: number) {
    const p = this.pack
    if (!p || !p.list.length) return
    let k: PackKey | null | undefined
    if (this.random && !Sfx.SPECIAL.has(code)) k = p.list[(Math.random() * p.list.length) | 0]
    if (!k) k = p.keys.get(code) ?? p.fallback ?? p.keys.get(30) ?? p.list[(Math.random() * p.list.length) | 0]
    const room = Math.max(0.02, k.buf.duration - k.s)
    let dur = k.d > 0 ? Math.min(k.d, room) : Math.min(room, k.buf.duration > 2.5 ? 0.35 : Sfx.MAX_SOUND)
    dur = Math.min(dur, Sfx.MAX_SOUND)

    // choke: the same key (and, past 8 voices, the oldest ones) fade out instead of stacking
    const now = ctx.currentTime
    this.voices = this.voices.filter((v) => v.end > now)
    for (const v of this.voices) if (v.code === code) this.fadeOut(v, now)
    while (this.voices.length >= 8) this.fadeOut(this.voices.shift()!, now)

    const src = ctx.createBufferSource()
    const g = ctx.createGain()
    const rel = Math.min(0.05, dur / 3)
    g.gain.setValueAtTime(volume, now)
    g.gain.setValueAtTime(volume, now + dur - rel)
    g.gain.linearRampToValueAtTime(0, now + dur)
    src.buffer = k.buf
    src.connect(g).connect(this.dest(ctx))
    src.start(now, k.s, dur)
    this.voices.push({ src, g, end: now + dur, code })
  }

  private fadeOut(v: { src: AudioBufferSourceNode; g: GainNode; end: number }, now: number) {
    try {
      v.g.gain.cancelScheduledValues(now)
      v.g.gain.setValueAtTime(v.g.gain.value, now)
      v.g.gain.linearRampToValueAtTime(0, now + 0.02)
      v.src.stop(now + 0.03)
    } catch { /* already stopped */ }
    v.end = now
  }

  // ───────── helpers for the synthesised profiles ─────────
  private burst(ctx: AudioContext, t: number, dur: number, type: BiquadFilterType, freq: number, q: number, gain: number, out: AudioNode) {
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuf(ctx)
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq * (0.96 + Math.random() * 0.08); f.Q.value = q
    const g = ctx.createGain()
    g.gain.setValueAtTime(gain, t)
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur)
    src.connect(f).connect(g).connect(out)
    src.start(t, Math.random() * 0.5, dur + 0.02)
  }
  private tone(ctx: AudioContext, t: number, type: OscillatorType, f0: number, f1: number, dur: number, gain: number, out: AudioNode) {
    const o = ctx.createOscillator(); o.type = type
    o.frequency.setValueAtTime(f0, t)
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur)
    const g = ctx.createGain()
    g.gain.setValueAtTime(gain, t)
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur)
    o.connect(g).connect(out)
    o.start(t); o.stop(t + dur + 0.02)
  }

  /** Creamy "thock": deep sine thump + muffled noise. */
  private cream(c: AudioContext, t: number, v: number, big: boolean, o: AudioNode) {
    const k = big ? 0.8 : 1
    this.tone(c, t, 'sine', 150 * k + Math.random() * 14, 58 * k, 0.11, 0.9 * v, o)
    this.burst(c, t, 0.05, 'lowpass', 1100, 0.7, 0.55 * v, o)
    this.burst(c, t + 0.045, 0.035, 'bandpass', 520, 1.2, 0.3 * v, o)
  }
  /** Blue: sharp two-stage click-clack. */
  private blue(c: AudioContext, t: number, v: number, big: boolean, o: AudioNode) {
    this.burst(c, t, 0.012, 'highpass', 3600, 0.9, 0.9 * v, o)
    this.burst(c, t + 0.011, 0.03, 'bandpass', 2600, 2.2, 0.9 * v, o)
    this.tone(c, t + 0.028, 'sine', big ? 140 : 210, 80, 0.05, 0.5 * v, o)
    this.burst(c, t + 0.05, 0.02, 'bandpass', 1900, 1.4, 0.35 * v, o)
  }
  /** Brown: soft tactile bump. */
  private brown(c: AudioContext, t: number, v: number, big: boolean, o: AudioNode) {
    this.burst(c, t, 0.03, 'bandpass', 1500, 1.0, 0.75 * v, o)
    this.tone(c, t, 'sine', big ? 120 : 175, 75, 0.07, 0.7 * v, o)
    this.burst(c, t + 0.035, 0.025, 'lowpass', 900, 0.8, 0.35 * v, o)
  }
  /** Red: linear, smooth, quiet thunk. */
  private red(c: AudioContext, t: number, v: number, big: boolean, o: AudioNode) {
    this.tone(c, t, 'triangle', big ? 130 : 190, 70, 0.07, 0.55 * v, o)
    this.burst(c, t, 0.04, 'bandpass', 1800, 0.9, 0.45 * v, o)
  }
  /** Typewriter: metallic clack with a little ping. */
  private typewriter(c: AudioContext, t: number, v: number, big: boolean, o: AudioNode) {
    this.burst(c, t, 0.015, 'highpass', 2800, 0.8, 1.0 * v, o)
    this.tone(c, t, 'square', 1850 + Math.random() * 120, 1500, 0.04, 0.12 * v, o)
    this.tone(c, t + 0.012, 'sine', big ? 95 : 130, 55, 0.09, 0.8 * v, o)
    this.burst(c, t + 0.02, 0.05, 'bandpass', 3400, 3, 0.22 * v, o)
    if (big) this.tone(c, t + 0.03, 'sine', 2300, 2200, 0.25, 0.08 * v, o) // little "ding"
  }
  /** Pop: bubbly, very satisfying blip. */
  private pop(c: AudioContext, t: number, v: number, big: boolean, o: AudioNode) {
    const f = (big ? 260 : 380) + Math.random() * 60
    this.tone(c, t, 'sine', f, f * 2.3, 0.07, 0.8 * v, o)
    this.burst(c, t, 0.02, 'bandpass', 2200, 2, 0.3 * v, o)
  }


  /** Topre: soft, rounded electro-capacitive thud. */
  private topre(c: AudioContext, t: number, v: number, big: boolean, o: AudioNode) {
    this.tone(c, t, 'sine', big ? 95 : 125 + Math.random() * 10, 48, 0.09, 1.0 * v, o)
    this.burst(c, t, 0.025, 'lowpass', 700, 0.6, 0.5 * v, o)
    this.burst(c, t + 0.05, 0.03, 'lowpass', 420, 0.8, 0.25 * v, o) // bottom-out cushion
  }
  /** Laptop scissor switch: short, dry, high "tik". */
  private laptop(c: AudioContext, t: number, v: number, big: boolean, o: AudioNode) {
    this.burst(c, t, 0.014, 'bandpass', 3200, 1.4, 0.8 * v, o)
    this.tone(c, t, 'triangle', big ? 260 : 340, 180, 0.03, 0.35 * v, o)
    this.burst(c, t + 0.025, 0.02, 'highpass', 2400, 0.7, 0.3 * v, o)
  }
  /** Buckling spring (IBM Model M): heavy click + spring ping + clunk. */
  private buckling(c: AudioContext, t: number, v: number, big: boolean, o: AudioNode) {
    this.burst(c, t, 0.01, 'highpass', 4200, 0.8, 0.9 * v, o)
    this.tone(c, t, 'sine', 2600 + Math.random() * 200, 2300, 0.12, 0.18 * v, o) // spring ping
    this.tone(c, t + 0.004, 'sine', 3400, 3100, 0.09, 0.1 * v, o)
    this.tone(c, t + 0.035, 'sine', big ? 90 : 120, 55, 0.1, 0.9 * v, o)         // bottom-out clunk
    this.burst(c, t + 0.035, 0.04, 'lowpass', 1000, 0.8, 0.5 * v, o)
  }
  /** Wooden tick: hollow wood-block knock. */
  private wood(c: AudioContext, t: number, v: number, big: boolean, o: AudioNode) {
    const f = (big ? 420 : 640) + Math.random() * 60
    this.tone(c, t, 'sine', f, f * 0.82, 0.045, 0.9 * v, o)
    this.tone(c, t, 'sine', f * 2.4, f * 2.1, 0.025, 0.25 * v, o)
    this.burst(c, t, 0.012, 'bandpass', 1800, 1.5, 0.4 * v, o)
  }
  /** Marble / crystal: bright glassy "tink" with a short shimmer. */
  private marble(c: AudioContext, t: number, v: number, big: boolean, o: AudioNode) {
    const f = (big ? 1250 : 1750) + Math.random() * 120
    this.tone(c, t, 'sine', f, f * 0.99, 0.16, 0.5 * v, o)
    this.tone(c, t, 'sine', f * 1.51, f * 1.5, 0.1, 0.25 * v, o)
    this.tone(c, t, 'sine', f * 2.76, f * 2.74, 0.06, 0.12 * v, o)
    this.burst(c, t, 0.008, 'highpass', 4500, 0.7, 0.3 * v, o)
  }
  /** 8-bit blip: retro game square-wave. */
  private chip(c: AudioContext, t: number, v: number, big: boolean, o: AudioNode) {
    const f = (big ? 330 : 520) + Math.floor(Math.random() * 4) * 70
    const g = c.createGain()
    g.gain.value = 0.35
    g.connect(o)
    this.tone(c, t, 'square', f, f, 0.04, 0.5 * v, g)
    this.tone(c, t + 0.04, 'square', f * 1.5, f * 1.5, 0.045, 0.5 * v, g)
  }

  // ───────── purr ─────────
  startPurr(volume: number) {
    const ctx = this.ensure()
    if (this.purr) { this.purr.master.gain.setTargetAtTime(volume * 0.4, ctx.currentTime, 0.08); return }
    const len = ctx.sampleRate * 2
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5 }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 170
    const amp = ctx.createGain(); amp.gain.value = 0.55
    const lfo = ctx.createOscillator(); lfo.frequency.value = 24
    const lg = ctx.createGain(); lg.gain.value = 0.45
    lfo.connect(lg).connect(amp.gain)
    const master = ctx.createGain(); master.gain.value = 0
    master.gain.setTargetAtTime(volume * 0.4, ctx.currentTime, 0.08)
    src.connect(lp).connect(amp).connect(master).connect(this.dest(ctx))
    src.start(); lfo.start()
    this.purr = { src, lfo, master }
  }

  stopPurr() {
    if (!this.purr || !this.ctx) return
    const p = this.purr
    this.purr = null
    p.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08)
    setTimeout(() => { try { p.src.stop(); p.lfo.stop() } catch { /* already stopped */ } }, 450)
  }

  // ───────────── cat voice (all synthesized, or your own imported files) ─────────────

  private customIds: string[] = []
  private customLoad: ((id: string) => Promise<Uint8Array | null>) | null = null
  private customCache = new Map<string, AudioBuffer | null>()
  private growl: { o1: OscillatorNode; o2: OscillatorNode; lfo: OscillatorNode; master: GainNode } | null = null

  setCustomMeows(ids: string[], load: (id: string) => Promise<Uint8Array | null>) {
    this.customIds = ids
    this.customLoad = load
    for (const k of [...this.customCache.keys()]) if (!ids.includes(k)) this.customCache.delete(k)
  }

  /** Voice recipe per style: [duration s, pitch contour Hz at 0 / mid / end, brightness, shake (trill) Hz]. */
  private static readonly MEOWS: Record<string, { d: number; f: [number, number, number]; br: number; tr: number; gain: number }> = {
    classic: { d: 0.8, f: [430, 640, 360], br: 1, tr: 0, gain: 1 },
    kitten: { d: 0.5, f: [760, 1050, 700], br: 1.35, tr: 0, gain: 0.85 },
    deep: { d: 0.95, f: [250, 340, 190], br: 0.75, tr: 0, gain: 1.05 },
    sleepy: { d: 1.1, f: [360, 430, 230], br: 0.7, tr: 0, gain: 0.7 },
    mrrp: { d: 0.32, f: [470, 580, 520], br: 0.95, tr: 26, gain: 0.8 },
    demand: { d: 1.15, f: [470, 800, 520], br: 1.1, tr: 0, gain: 1.1 }
  }

  /** A meow. `style` is a built-in id or "custom". `boost` scales pitch (1 = normal, >1 = shriller). */
  meow(volume: number, style: string, boost = 1): number {
    if (volume <= 0) return 0
    if (style === 'custom' && this.customIds.length) { void this.playCustom(volume); return 0.8 }
    const ctx = this.ensure()
    const m = Sfx.MEOWS[style] ?? Sfx.MEOWS.classic
    const t0 = ctx.currentTime + 0.01
    const d = m.d * (0.92 + Math.random() * 0.16)
    const pv = (0.94 + Math.random() * 0.12) * boost
    const [a, b, c] = m.f.map((x) => x * pv)
    const t1 = t0 + d * 0.38, t2 = t0 + d
    // glottal-ish source: a sawtooth with a little vibrato, pitch rising then falling
    const src = ctx.createOscillator(); src.type = 'sawtooth'
    src.frequency.setValueAtTime(a, t0)
    src.frequency.linearRampToValueAtTime(b, t1)
    src.frequency.exponentialRampToValueAtTime(c, t2)
    const vib = ctx.createOscillator(); vib.frequency.value = 5.5
    const vg = ctx.createGain(); vg.gain.value = a * 0.012
    vib.connect(vg).connect(src.frequency)
    // formant filters: "m - ee - ow" (F2 up to the "ee", then down to the "ow")
    const br = m.br
    const form = (f0: number, f1: number, f2: number, q: number, g: number) => {
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q
      f.frequency.setValueAtTime(f0 * br, t0)
      f.frequency.linearRampToValueAtTime(f1 * br, t1)
      f.frequency.linearRampToValueAtTime(f2 * br, t0 + d * 0.78)
      const gg = ctx.createGain(); gg.gain.value = g
      src.connect(f); f.connect(gg)
      return gg
    }
    const mix = ctx.createGain()
    form(380, 560, 880, 7, 1.0).connect(mix)
    form(1000, 2400, 1250, 9, 0.75).connect(mix)
    form(2600, 3200, 2500, 10, 0.3).connect(mix)
    // breathy noise on top
    const nz = ctx.createBufferSource(); nz.buffer = this.noiseBuf(ctx); nz.loop = true
    const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 2400 * br; nf.Q.value = 0.7
    const ng = ctx.createGain(); ng.gain.value = 0.05
    nz.connect(nf).connect(ng).connect(mix)
    const env = ctx.createGain()
    const peak = Math.min(1, volume) * 0.5 * m.gain
    env.gain.setValueAtTime(0.0001, t0)
    env.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.09, d * 0.15))
    env.gain.setValueAtTime(peak, t0 + d * 0.55)
    env.gain.exponentialRampToValueAtTime(0.0001, t2 + 0.05)
    mix.connect(env)
    if (m.tr) { // the quick "mrrp" flutter
      const tg = ctx.createGain(); tg.gain.value = 0.5
      const tl = ctx.createOscillator(); tl.frequency.value = m.tr
      const tl2 = ctx.createGain(); tl2.gain.value = 0.5
      tl.connect(tl2).connect(tg.gain)
      env.connect(tg).connect(this.dest(ctx))
      tl.start(t0); tl.stop(t2 + 0.1)
    } else env.connect(this.dest(ctx))
    src.start(t0); vib.start(t0); nz.start(t0)
    const end = t2 + 0.12
    src.stop(end); vib.stop(end); nz.stop(end)
    return d
  }

  private async playCustom(volume: number) {
    const id = this.customIds[Math.floor(Math.random() * this.customIds.length)]
    const ctx = this.ensure()
    let buf = this.customCache.get(id)
    if (buf === undefined) {
      const raw = this.customLoad ? await this.customLoad(id) : null
      buf = raw ? await ctx.decodeAudioData(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer).catch(() => null) : null
      this.customCache.set(id, buf)
    }
    if (!buf) { this.meow(volume, 'classic'); return }
    const src = ctx.createBufferSource(); src.buffer = buf
    const g = ctx.createGain(); g.gain.value = Math.min(1, volume)
    src.connect(g).connect(this.dest(ctx))
    src.start()
    src.stop(ctx.currentTime + Math.min(buf.duration, 4))
  }

  /** Angry hiss: a short burst of filtered noise. */
  hiss(volume: number) {
    if (volume <= 0) return
    const ctx = this.ensure()
    const t = ctx.currentTime
    this.burst(ctx, t, 0.55, 'highpass', 3200, 0.7, volume * 0.35, this.dest(ctx))
    this.burst(ctx, t + 0.02, 0.5, 'bandpass', 6500, 1.2, volume * 0.25, this.dest(ctx))
  }

  /** Low angry growl while the tail is held. */
  startGrowl(volume: number) {
    if (volume <= 0) return
    const ctx = this.ensure()
    if (this.growl) return
    const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 85
    const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = 128
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 2
    const am = ctx.createGain(); am.gain.value = 0.6
    const lfo = ctx.createOscillator(); lfo.frequency.value = 27
    const lg = ctx.createGain(); lg.gain.value = 0.4
    lfo.connect(lg).connect(am.gain)
    const master = ctx.createGain(); master.gain.value = 0
    master.gain.setTargetAtTime(volume * 0.22, ctx.currentTime, 0.1)
    o1.connect(lp); o2.connect(lp)
    lp.connect(am).connect(master).connect(this.dest(ctx))
    o1.start(); o2.start(); lfo.start()
    this.growl = { o1, o2, lfo, master }
  }

  stopGrowl() {
    if (!this.growl || !this.ctx) return
    const g = this.growl
    this.growl = null
    g.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08)
    setTimeout(() => { try { g.o1.stop(); g.o2.stop(); g.lfo.stop() } catch { /* already stopped */ } }, 450)
  }

  /** Soft two-note chime for the end of a focus/break phase. */
  chime(volume: number) {
    if (volume <= 0) return
    const ctx = this.ensure()
    const t = ctx.currentTime
    for (const [i, f] of [660, 880].entries()) this.tone(ctx, t + i * 0.16, 'sine', f, f, 0.55, Math.min(1, volume) * 0.22, this.dest(ctx))
  }
}
