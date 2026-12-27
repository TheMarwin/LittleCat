// Side view of the same cat (same coat and accessories) for the walk, plus the butterfly. Canvas 2D.
// Origin = floor under the cat, +x = the way it faces, y grows downward.
import { LEG_PHASE, STRIDE, footAt, knee, type LegName, type RoamState } from '../core/roam'
import type { Coat, Outfit } from '../shared/types'
import { hatSvg } from './accessories'
import { luma, shade } from './colors'

interface Pt { x: number; y: number }
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const damp = (c: number, t: number, rate: number, dt: number) => lerp(c, t, 1 - Math.exp(-rate * dt))

export class SideCat {
  private tail: Array<Pt & { px: number; py: number }> = []
  private pose = { sit: 1, crouch: 0, air: 0, squash: 0, pitch: 0, head: 0, moving: 0 }
  private facing = 1
  private hat: HTMLImageElement | null = null
  private dust: Array<{ x: number; y: number; vx: number; vy: number; age: number }> = []
  private wasAir = false

  constructor(private coat: Coat, private outfit: Outfit) {
    const svg = hatSvg(outfit.hat, outfit.accColor)
    if (svg) {
      this.hat = new Image()
      this.hat.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="130 -4 160 100" width="320" height="200">${svg}</svg>`)
    }
  }

  draw(ctx: CanvasRenderingContext2D, s: RoamState, floor: number, dt: number) {
    const p = this.pose
    const air = s.phase === 'pounce'
    const sit = s.phase === 'rise' ? Math.max(0, 1 - s.t / 0.5) : s.phase === 'settle' ? Math.min(1, s.t / 0.35) : s.phase === 'watch' ? 0.85 : 0
    p.sit = damp(p.sit, sit, 14, dt)
    p.crouch = damp(p.crouch, s.phase === 'crouch' ? 1 : 0, 10, dt)
    p.air = damp(p.air, air ? 1 : 0, 18, dt)
    if (this.wasAir && !air) {
      p.squash = 1
      for (let i = 0; i < 9; i++) this.dust.push({ x: s.x + (i - 4) * 13, y: floor - 3, vx: (i - 4) * 22 + s.face * 30, vy: -12 - (i % 3) * 14, age: 0 })
    }
    this.wasAir = air
    p.squash = Math.max(0, p.squash - dt * 4)
    p.pitch = damp(p.pitch, air ? -Math.atan2(s.vh, Math.abs(s.vx) + 130) * 0.75 : 0, 12, dt)
    p.moving = damp(p.moving, Math.min(1, Math.abs(s.vx) / 50), 10, dt)
    this.facing = damp(this.facing, s.face, 13, dt)
    const flip = Math.sign(this.facing || 1) * Math.max(0.3, Math.abs(this.facing))

    // body frame: hips and shoulders
    const bob = Math.sin((s.dist / STRIDE) * Math.PI * 4) * 2.4 * p.moving
    const breathe = Math.sin(s.time * 3.4) * 1.2
    const wiggle = p.crouch * Math.sin(s.time * 24) * 4 * Math.min(1, s.t * 2)
    const hip: Pt = { x: -40 + 8 * p.sit + wiggle, y: -(68 - 40 * p.sit - 24 * p.crouch - 18 * p.squash) + bob }
    const chest: Pt = { x: 36 - 8 * p.sit, y: -(68 + 14 * p.sit - 34 * p.crouch - 18 * p.squash) - bob * 0.5 + breathe * p.sit }
    if (p.air > 0.01) {
      const mx = (hip.x + chest.x) / 2, my = (hip.y + chest.y) / 2, c = Math.cos(p.pitch * p.air), sn = Math.sin(p.pitch * p.air)
      for (const q of [hip, chest]) { const dx = (q.x - mx) * (1 + 0.14 * p.air), dy = q.y - my; q.x = mx + dx * c - dy * sn; q.y = my + dx * sn + dy * c }
    }

    const dark = luma(this.coat.fur) < 0.5
    const outline = dark ? 'rgba(255,255,255,.22)' : shade(this.coat.fur, -0.5)

    // shadow and dust, in floor coordinates
    ctx.save()
    ctx.fillStyle = 'rgba(0,0,0,.22)'
    const lift = Math.min(1, s.h / 190)
    ctx.beginPath(); ctx.ellipse(s.x, floor, 72 * (1 - lift * 0.45), 8 * (1 - lift * 0.45), 0, 0, Math.PI * 2); ctx.fill()
    for (const d of this.dust) {
      d.age += dt; d.x += d.vx * dt; d.y += d.vy * dt
      ctx.fillStyle = `rgba(215,205,190,${Math.max(0, 0.7 - d.age * 1.6)})`
      ctx.beginPath(); ctx.arc(d.x, d.y, 4 + d.age * 14, 0, Math.PI * 2); ctx.fill()
    }
    this.dust = this.dust.filter((d) => d.age < 0.45)
    ctx.restore()

    ctx.save()
    ctx.translate(s.x, floor - s.h)
    ctx.scale(flip, 1)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    const rump: Pt = { x: hip.x - 26, y: hip.y - 6 }
    this.drawTail(ctx, rump, s, dt, flip)
    this.drawLeg(ctx, 'backFar', hip, chest, s, true)
    this.drawLeg(ctx, 'frontFar', hip, chest, s, true)

    // ── body ──
    const a = Math.atan2(chest.y - hip.y, chest.x - hip.x)
    const nx = -Math.sin(a), ny = Math.cos(a) // "down" side of the spine
    const rh = 33 + 5 * p.sit, rc = 30
    const mid: Pt = { x: (hip.x + chest.x) / 2, y: (hip.y + chest.y) / 2 }
    const body = new Path2D()
    body.moveTo(hip.x - nx * rh, hip.y - ny * rh)
    body.quadraticCurveTo(mid.x - nx * 24, mid.y - ny * 24, chest.x - nx * rc, chest.y - ny * rc)
    body.arc(chest.x, chest.y, rc, a - Math.PI / 2, a + Math.PI / 2)
    body.quadraticCurveTo(mid.x + nx * 34, mid.y + ny * 34, hip.x + nx * rh, hip.y + ny * rh)
    body.arc(hip.x, hip.y, rh, a + Math.PI / 2, a - Math.PI / 2)
    body.closePath()
    ctx.fillStyle = this.coat.fur
    ctx.fill(body)
    ctx.save()
    ctx.clip(body)
    ctx.fillStyle = this.coat.belly
    ctx.beginPath(); ctx.ellipse(chest.x + 12, chest.y + 16, 24, 30, a, 0, Math.PI * 2); ctx.fill()
    if (this.coat.patches) {
      ctx.fillStyle = this.coat.patches[0]; ctx.beginPath(); ctx.ellipse(hip.x - 4, hip.y - 22, 30, 24, 0.3, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = this.coat.patches[1]; ctx.beginPath(); ctx.ellipse(chest.x - 12, chest.y - 24, 26, 20, -0.2, 0, Math.PI * 2); ctx.fill()
    }
    if (this.outfit.cloth !== 'none') {
      ctx.fillStyle = this.outfit.accColor
      ctx.translate(mid.x, mid.y); ctx.rotate(a)
      ctx.fillRect(-12, -60, this.outfit.cloth === 'hoodie' ? 70 : 52, 120)
      if (this.outfit.cloth === 'stripes') { ctx.fillStyle = 'rgba(255,255,255,.7)'; for (const x of [-2, 16, 34]) ctx.fillRect(x, -60, 6, 120) }
    }
    ctx.restore()
    ctx.strokeStyle = outline; ctx.lineWidth = 1.8; ctx.stroke(body)
    // haunch
    ctx.beginPath(); ctx.arc(hip.x + 3, hip.y + 5, 23 + 4 * p.sit, -Math.PI * 0.85, Math.PI * 0.2)
    ctx.strokeStyle = outline; ctx.lineWidth = 1.4; ctx.stroke()

    this.drawLeg(ctx, 'backNear', hip, chest, s, false)
    this.drawLeg(ctx, 'frontNear', hip, chest, s, false)
    this.drawHead(ctx, chest, s, dt, flip, outline)
    ctx.restore()
  }

  private drawLeg(ctx: CanvasRenderingContext2D, name: LegName, hip: Pt, chest: Pt, s: RoamState, far: boolean) {
    const back = name.startsWith('back')
    const p = this.pose
    const root: Pt = back ? { x: hip.x + (far ? 6 : -2), y: hip.y + 8 } : { x: chest.x + (far ? 8 : -1), y: chest.y + 10 }
    const floorY = s.h // the floor, seen from the lifted cat
    const gait = footAt(s.dist, LEG_PHASE[name])
    const stand = (back ? -44 : 40) + (far ? 8 : -2)
    let foot: Pt = { x: stand + gait.dx * p.moving, y: -6 - gait.h * p.moving }
    const sitFoot: Pt = { x: back ? hip.x + 30 + (far ? 6 : 0) : chest.x + 8 + (far ? 9 : -2), y: -6 }
    foot = { x: lerp(foot.x, sitFoot.x, p.sit), y: lerp(foot.y, sitFoot.y, p.sit) }
    if (p.air > 0.01) {
      // front paws reach for the butterfly, back legs trail after the jump
      const rising = Math.max(-1, Math.min(1, s.vh / 380))
      const reach: Pt = back
        ? { x: root.x - 34 - 14 * rising, y: root.y + 44 - 12 * (1 - rising) }
        : { x: root.x + 50, y: root.y + 14 - 34 * Math.max(0, rising) + 24 * Math.max(0, -rising) }
      foot = { x: lerp(foot.x, reach.x, p.air), y: lerp(foot.y, Math.min(reach.y, floorY - 6), p.air) }
    }
    const j = knee(root, foot, back ? 38 : 34, back ? 38 : 34, back ? 1 : 1)
    const col = far ? shade(this.coat.points, luma(this.coat.points) < 0.12 ? 0.07 : -0.16) : this.coat.points
    const upper = far ? shade(this.coat.fur, luma(this.coat.fur) < 0.12 ? 0.07 : -0.16) : this.coat.fur
    const seg = (a: Pt, b: Pt, c: string, w: number) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke() }
    seg(root, j, upper, back ? 21 : 18)
    seg(j, foot, col, 14)
    ctx.fillStyle = col
    ctx.beginPath(); ctx.ellipse(foot.x + 5, foot.y + 1, 11, 7, 0, 0, Math.PI * 2); ctx.fill()
    if (!far && luma(this.coat.points) >= 0.5) { ctx.strokeStyle = shade(this.coat.points, -0.45); ctx.lineWidth = 1.2; ctx.stroke() }
  }

  private drawTail(ctx: CanvasRenderingContext2D, root: Pt, s: RoamState, dt: number, flip: number) {
    const N = 9, SEG = 11.5
    if (!this.tail.length) this.tail = Array.from({ length: N }, (_, i) => ({ x: root.x - i * 4, y: root.y - i * 10, px: root.x - i * 4, py: root.y - i * 10 }))
    const p = this.pose
    this.tail[0].x = root.x; this.tail[0].y = root.y
    const drift = (s.vx * dt) * Math.sign(flip)
    for (let i = 1; i < N; i++) {
      const q = this.tail[i], u = i / (N - 1)
      const vx = (q.x - q.px) * 0.86, vy = (q.y - q.py) * 0.86
      q.px = q.x; q.py = q.y
      // the shape a cat holds its tail in: up and curled when walking, around the paws when sitting, level in a jump
      const sway = Math.sin(s.time * (s.phase === 'crouch' ? 9 : 2.6) - i * 0.6) * (4 + 7 * u)
      const walk: Pt = { x: root.x - 16 - 30 * u + sway, y: root.y - 98 * Math.sin(u * 2.2) }
      const sitT: Pt = { x: root.x - 30 * Math.sin(u * 2.6) + 34 * u * u + sway * 0.4, y: Math.min(s.h - 8, root.y + 40 * u) }
      const flyT: Pt = { x: root.x - 90 * u, y: root.y - 18 * u + sway }
      const tx = lerp(lerp(walk.x, sitT.x, p.sit), flyT.x, p.air), ty = lerp(lerp(walk.y, sitT.y, p.sit), flyT.y, p.air)
      q.x += vx - drift * 0.35 + (tx - q.x) * Math.min(1, dt * 7)
      q.y += vy + (ty - q.y) * Math.min(1, dt * 7)
    }
    for (let k = 0; k < 3; k++) for (let i = 1; i < N; i++) {
      const a = this.tail[i - 1], b = this.tail[i]
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1
      b.x = a.x + ((b.x - a.x) * SEG) / d; b.y = a.y + ((b.y - a.y) * SEG) / d
    }
    const stroke = (from: number, col: string, w: number) => {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath()
      ctx.moveTo(this.tail[from].x, this.tail[from].y)
      for (let i = from + 1; i < N - 1; i++) ctx.quadraticCurveTo(this.tail[i].x, this.tail[i].y, (this.tail[i].x + this.tail[i + 1].x) / 2, (this.tail[i].y + this.tail[i + 1].y) / 2)
      ctx.lineTo(this.tail[N - 1].x, this.tail[N - 1].y)
      ctx.stroke()
    }
    if (luma(this.coat.points) >= 0.5) stroke(0, shade(this.coat.points, -0.45), 17.5)
    stroke(0, this.coat.points, 15)
    stroke(N - 3, this.coat.tailTip, 15)
  }

  private drawHead(ctx: CanvasRenderingContext2D, chest: Pt, s: RoamState, dt: number, flip: number, outline: string) {
    const p = this.pose
    const c: Pt = { x: chest.x + 28 - 6 * p.sit, y: chest.y - 36 + 8 * p.crouch }
    // look at the butterfly
    const bx = (s.bf.x - s.x) * Math.sign(flip), by = -(s.bf.h - s.h)
    const want = s.bf.gone || s.phase === 'return' || s.phase === 'settle' ? 0 : Math.max(-0.5, Math.min(0.3, Math.atan2(by - c.y, Math.max(40, bx - c.x))))
    p.head = damp(p.head, want, 8, dt)
    ctx.save()
    ctx.translate(c.x, c.y)
    ctx.rotate(p.head * 0.75)
    const ear = (x: number, tilt: number, col: string) => {
      ctx.save(); ctx.translate(x, -24); ctx.rotate(tilt)
      ctx.fillStyle = col; ctx.strokeStyle = outline; ctx.lineWidth = 1.6
      ctx.beginPath(); ctx.moveTo(-16, 6); ctx.quadraticCurveTo(-12, -24, -2, -34); ctx.quadraticCurveTo(12, -20, 16, 4); ctx.closePath(); ctx.fill(); ctx.stroke()
      ctx.fillStyle = this.coat.earInner
      ctx.beginPath(); ctx.moveTo(-7, 0); ctx.quadraticCurveTo(-6, -15, -1, -23); ctx.quadraticCurveTo(6, -13, 8, -1); ctx.closePath(); ctx.fill()
      ctx.restore()
    }
    const back = p.crouch * -0.25 - p.air * 0.3
    ear(12, 0.28 + back, shade(this.coat.points, luma(this.coat.points) < 0.12 ? 0.05 : -0.14))
    ctx.fillStyle = this.coat.fur; ctx.strokeStyle = outline; ctx.lineWidth = 1.8
    ctx.beginPath(); ctx.ellipse(0, 0, 40, 35, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    if (this.coat.patches) { ctx.save(); ctx.clip(); ctx.fillStyle = this.coat.patches[0]; ctx.beginPath(); ctx.ellipse(-20, -20, 22, 18, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore() }
    ear(-12, -0.12 + back, this.coat.points)
    ctx.fillStyle = this.coat.points
    ctx.beginPath(); ctx.ellipse(23, 11, 20, 15, -0.15, 0, Math.PI * 2); ctx.fill()
    // eyes: one full, the far one peeking
    const blink = Math.sin(s.time * 1.9) > 0.985 ? 0.12 : 1
    const wide = s.phase === 'crouch' || s.phase === 'pounce' ? 1.14 : 1
    for (const [x, rx] of [[12, 10.5], [33, 5.5]] as const) {
      ctx.fillStyle = this.coat.eye
      ctx.beginPath(); ctx.ellipse(x, -6, rx * wide, 12 * blink * wide, 0, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#0a0a0c'
      ctx.beginPath(); ctx.ellipse(x + rx * 0.22, -6, rx * 0.55 * (wide > 1 ? 1.25 : 1), 7.5 * blink, 0, 0, Math.PI * 2); ctx.fill()
      if (blink === 1) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + rx * 0.4, -10, 2.4, 0, Math.PI * 2); ctx.fill() }
    }
    ctx.fillStyle = this.coat.nose
    ctx.beginPath(); ctx.moveTo(37, 5); ctx.quadraticCurveTo(43, 3, 43, 7); ctx.quadraticCurveTo(41, 11, 38, 10); ctx.closePath(); ctx.fill()
    const ink = luma(this.coat.points) < 0.5 ? 'rgba(235,235,240,.8)' : 'rgba(70,70,80,.75)'
    ctx.strokeStyle = ink; ctx.lineWidth = 1.3
    ctx.beginPath(); ctx.moveTo(38, 12); ctx.quadraticCurveTo(34, 18, 28, 15); ctx.stroke()
    for (const [y, dy] of [[9, -6], [13, 0], [17, 7]] as const) { ctx.beginPath(); ctx.moveTo(30, y); ctx.lineTo(58, y + dy); ctx.stroke() }
    if (this.hat?.complete && this.hat.naturalWidth) ctx.drawImage(this.hat, -50, -35 - 70 * 0.625, 100, 62.5)
    ctx.restore()
    if (this.outfit.neck !== 'none') {
      ctx.strokeStyle = this.outfit.accColor; ctx.lineWidth = this.outfit.neck === 'scarf' ? 13 : 7
      ctx.beginPath(); ctx.moveTo(c.x - 27, c.y + 17); ctx.quadraticCurveTo(c.x - 9, c.y + 39, c.x + 19, c.y + 32); ctx.stroke()
      if (this.outfit.neck === 'collar') { ctx.fillStyle = '#f2c33d'; ctx.beginPath(); ctx.arc(c.x + 8, c.y + 39, 6, 0, Math.PI * 2); ctx.fill() }
    }
  }
}

export function drawButterfly(ctx: CanvasRenderingContext2D, x: number, y: number, flap: number, vx: number) {
  const open = 0.14 + 0.86 * Math.abs(Math.cos(flap))
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(Math.max(-0.45, Math.min(0.45, vx * 0.004)))
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.scale(side * open, 1)
    ctx.fillStyle = '#ffa53d'; ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(1, -2); ctx.bezierCurveTo(6, -24, 30, -22, 25, -6); ctx.bezierCurveTo(22, 2, 10, 1, 1, 1); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#ffc857'
    ctx.beginPath(); ctx.moveTo(1, 2); ctx.bezierCurveTo(20, 1, 22, 20, 10, 18); ctx.bezierCurveTo(4, 16, 2, 9, 1, 3); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#fff6e0'
    for (const [px, py, r] of [[18, -11, 2.6], [12, -15, 1.8], [11, 11, 2]] as const) { ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill() }
    ctx.restore()
  }
  ctx.strokeStyle = '#2b1b12'; ctx.lineCap = 'round'
  ctx.lineWidth = 4.2; ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(0, 10); ctx.stroke()
  ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, -8); ctx.quadraticCurveTo(-3, -16, -8, -18); ctx.moveTo(0, -8); ctx.quadraticCurveTo(3, -16, 8, -18); ctx.stroke()
  ctx.restore()
}
