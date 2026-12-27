// Draws only the keyboard and mouse, exactly where the pet window draws them.
import './style.css'
import { BASE_W, resolveCoat, type Settings } from '../shared/types'
import { installShim } from './api-shim'
import { Cat } from './cat'
import { InputTracker } from './input'
import { PrivacyGuard } from './privacy'

if (!window.api) installShim()
const api = window.api
const stage = document.getElementById('stage') as HTMLElement
const still = { onKey: () => {}, onMouse: () => {}, onCursor: () => {} }
const input = new InputTracker(still, { keyDown: () => {}, keyUp: () => {}, mouseButton: () => {}, wheel: () => {} })
const cat = new Cat(stage, input, new PrivacyGuard(), { purr: () => {}, state: () => {}, voice: () => {} })

function apply(s: Settings) {
  cat.setLook(resolveCoat(s), s.kbStyle, s.mouseStyle)
  draw()
}
function draw() {
  cat.setScale(window.innerWidth / BASE_W)
  cat.update(1 / 60, performance.now())
}
window.addEventListener('resize', draw)
api.onSettings(apply)
void api.getSettings().then(apply)
