// The walk window: runs the little butterfly chase and tells the app when the cat is home again.
import { effectiveOutfit } from '../core/character'
import { newRoam, recall, stepRoam } from '../core/roam'
import { BASE_H, resolveCoat, type RoamInit, type Settings } from '../shared/types'
import { installShim } from './api-shim'
import { SideCat, drawButterfly } from './sidecat'

if (!window.api) installShim()
const api = window.api
const canvas = document.getElementById('c') as HTMLCanvasElement
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
const FLOOR = 358 // where the sitting cat's paws are, so the swap is seamless

async function main() {
  const [settings, init] = await Promise.all([api.getSettings(), api.roamInit() as Promise<RoamInit | null>])
  if (!init) return
  run(settings, init)
}

function run(s: Settings, init: RoamInit) {
  const cat = new SideCat(resolveCoat(s), effectiveOutfit({ hat: s.hat, glasses: s.glasses, neck: s.neck, cloth: s.cloth, accColor: s.accColor }, s.seasonal, new Date()))
  const sim = newRoam(init.home, init.min, init.max)
  api.onRoam((e) => { if (e === 'recall') recall(sim) })
  // the cursor coming right up to the cat makes it head home
  api.onCursor((c) => { if (sim.time > 1 && Math.hypot(c.x / init.scale - sim.x, c.y / init.scale - (FLOOR - 70 - sim.h)) < 90) recall(sim) })

  let last = performance.now()
  let ready = false
  let finished = false
  const frame = (now: number) => {
    const dt = ready ? Math.min(0.05, (now - last) / 1000) : 0
    last = now
    const dpr = window.devicePixelRatio || 1
    const w = Math.round(window.innerWidth * dpr), h = Math.round(window.innerHeight * dpr)
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    stepRoam(sim, dt)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const k = init.scale * dpr
    ctx.setTransform(k, 0, 0, k, 0, h - BASE_H * k)
    cat.draw(ctx, sim, FLOOR, dt)
    if (!sim.bf.gone) drawButterfly(ctx, sim.bf.x, FLOOR - sim.bf.h, sim.bf.flap, sim.bf.vx)
    if (!ready) { ready = true; api.roamReady() } // shown only once there is something to show
    if (sim.phase === 'done') { if (!finished) { finished = true; api.roamDone() } return }
    requestAnimationFrame(frame)
  }
  // a hidden window gets no animation frames, so the first one is drawn directly
  frame(performance.now())
}
void main()
