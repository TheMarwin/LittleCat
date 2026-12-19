// SVG for the Character Studio accessories. Coordinates are in the cat's viewBox (420 × 440):
// head ellipse centre (210,112), eyes at (172,107) and (248,107), chin ≈ y 164, neck ≈ (210,160).
import type { Cloth, Glasses, Hat, Neck } from '../shared/types'
import { shade } from './colors'

const ink = '#1c1c22'

export function hatSvg(h: Hat, c: string): string {
  const dk = shade(c, -0.3)
  switch (h) {
    case 'party':
      return `<path d="M182 70 L210 6 L238 70 Z" fill="${c}" stroke="${dk}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M193 44 L227 52 M187 58 L233 66" stroke="#fff" stroke-opacity=".75" stroke-width="3" stroke-linecap="round"/>
        <circle cx="210" cy="7" r="6" fill="#fff6d6" stroke="${dk}" stroke-width="1.6"/>`
    case 'beanie':
      return `<path d="M166 74 C164 26 256 26 254 74 Z" fill="${c}" stroke="${dk}" stroke-width="2"/>
        <path d="M184 40 L186 72 M202 34 L203 72 M220 34 L219 72 M238 40 L236 72" stroke="${dk}" stroke-opacity=".45" stroke-width="2"/>
        <rect x="160" y="66" width="100" height="16" rx="8" fill="${shade(c, -0.12)}" stroke="${dk}" stroke-width="2"/>
        <circle cx="210" cy="27" r="10" fill="#fff6d6" stroke="${dk}" stroke-width="1.6"/>`
    case 'crown':
      return `<path d="M174 72 L178 32 L195 52 L210 24 L225 52 L242 32 L246 72 Z" fill="#f2c33d" stroke="#b8861b" stroke-width="2.4" stroke-linejoin="round"/>
        <rect x="174" y="64" width="72" height="9" rx="3" fill="#e0a92a" stroke="#b8861b" stroke-width="1.6"/>
        <circle cx="210" cy="57" r="4.5" fill="#d6405a"/><circle cx="190" cy="60" r="3.2" fill="#4f9be0"/><circle cx="230" cy="60" r="3.2" fill="#4f9be0"/>`
    case 'santa':
      return `<path d="M168 74 C170 30 214 12 254 44 L258 74 Z" fill="#d62f3a" stroke="#98202a" stroke-width="2"/>
        <rect x="162" y="64" width="98" height="17" rx="8.5" fill="#fffdf6" stroke="#d9d5c8" stroke-width="1.6"/>
        <circle cx="256" cy="46" r="9" fill="#fffdf6" stroke="#d9d5c8" stroke-width="1.6"/>`
    case 'bow':
      return `<g transform="translate(168 52) rotate(-14)"><path d="M0 0 L-26 -14 L-26 14 Z M0 0 L26 -14 L26 14 Z" fill="${c}" stroke="${dk}" stroke-width="2" stroke-linejoin="round"/>
        <circle r="6.5" fill="${shade(c, -0.15)}" stroke="${dk}" stroke-width="1.8"/></g>`
    default: return ''
  }
}

export function glassesSvg(g: Glasses): string {
  switch (g) {
    case 'round':
      return `<g fill="rgba(190,225,255,.18)" stroke="${ink}" stroke-width="3.4"><circle cx="172" cy="107" r="26"/><circle cx="248" cy="107" r="26"/></g>
        <path d="M197 104 Q210 96 223 104 M146 102 L136 98 M274 102 L284 98" fill="none" stroke="${ink}" stroke-width="3.4" stroke-linecap="round"/>
        <path d="M156 96 Q162 90 170 90" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2.4" stroke-linecap="round"/>`
    case 'sun':
      return `<rect x="144" y="88" width="56" height="38" rx="13" fill="#101014" fill-opacity=".9" stroke="#000" stroke-width="2.4"/>
        <rect x="220" y="88" width="56" height="38" rx="13" fill="#101014" fill-opacity=".9" stroke="#000" stroke-width="2.4"/>
        <path d="M199 100 Q210 94 221 100 M144 98 L134 94 M276 98 L286 94" fill="none" stroke="#000" stroke-width="3" stroke-linecap="round"/>
        <path d="M152 97 L166 97 M228 97 L242 97" stroke="#fff" stroke-opacity=".45" stroke-width="3" stroke-linecap="round"/>`
    case 'heart': {
      const h = 'M0 14 C-34 -8 -18 -32 0 -16 C18 -32 34 -8 0 14 Z'
      return `<path d="${h}" transform="translate(172 108) scale(.95)" fill="#ff5d7a" fill-opacity=".6" stroke="#b92f4d" stroke-width="3"/>
        <path d="${h}" transform="translate(248 108) scale(.95)" fill="#ff5d7a" fill-opacity=".6" stroke="#b92f4d" stroke-width="3"/>
        <path d="M200 100 Q210 94 220 100" fill="none" stroke="#b92f4d" stroke-width="3" stroke-linecap="round"/>`
    }
    default: return ''
  }
}

export function neckSvg(n: Neck, c: string): string {
  const dk = shade(c, -0.3)
  switch (n) {
    case 'scarf':
      return `<path d="M158 156 Q210 190 262 156 L266 176 Q210 212 154 176 Z" fill="${c}" stroke="${dk}" stroke-width="2"/>
        <path d="M232 188 L256 246 L230 252 L214 198 Z" fill="${shade(c, -0.12)}" stroke="${dk}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M222 214 L240 210 M226 228 L246 224" stroke="#fff" stroke-opacity=".6" stroke-width="3" stroke-linecap="round"/>
        <path d="M176 170 L180 184 M200 178 L202 192 M222 178 L222 192 M244 170 L242 184" stroke="${dk}" stroke-opacity=".4" stroke-width="2.2"/>`
    case 'bowtie':
      return `<path d="M210 176 L176 158 L176 194 Z M210 176 L244 158 L244 194 Z" fill="${c}" stroke="${dk}" stroke-width="2.2" stroke-linejoin="round"/>
        <rect x="203" y="167" width="14" height="18" rx="5" fill="${shade(c, -0.18)}" stroke="${dk}" stroke-width="2"/>`
    case 'collar':
      return `<path d="M160 156 Q210 188 260 156 L260 168 Q210 200 160 168 Z" fill="${c}" stroke="${dk}" stroke-width="2"/>
        <circle cx="210" cy="194" r="8" fill="#f2c33d" stroke="#b8861b" stroke-width="2"/><path d="M204 194 L216 194 M210 197 L210 203" stroke="#b8861b" stroke-width="1.6" stroke-linecap="round"/>`
    default: return ''
  }
}

/** Drawn inside the body group and clipped to the body outline. */
export function clothSvg(k: Cloth, c: string): string {
  const dk = shade(c, -0.3)
  switch (k) {
    case 'tee':
      return `<rect x="130" y="176" width="160" height="180" fill="${c}"/><path d="M176 170 Q210 200 244 170 L250 160 L170 160 Z" fill="${shade(c, -0.22)}"/>
        <path d="M176 170 Q210 200 244 170" fill="none" stroke="${dk}" stroke-width="3"/>`
    case 'stripes': {
      let s = `<rect x="130" y="176" width="160" height="180" fill="${c}"/>`
      for (let y = 196; y < 350; y += 26) s += `<rect x="130" y="${y}" width="160" height="12" fill="#fffdf6" fill-opacity=".9"/>`
      return s + `<path d="M176 170 Q210 200 244 170" fill="none" stroke="${dk}" stroke-width="3"/>`
    }
    case 'hoodie':
      return `<rect x="130" y="176" width="160" height="180" fill="${c}"/>
        <path d="M168 168 Q210 214 252 168 L262 160 L158 160 Z" fill="${shade(c, -0.25)}" stroke="${dk}" stroke-width="2.4"/>
        <path d="M198 196 L196 236 M222 196 L224 236" stroke="#fffdf6" stroke-width="3.4" stroke-linecap="round"/>
        <circle cx="196" cy="239" r="3" fill="#fffdf6"/><circle cx="224" cy="239" r="3" fill="#fffdf6"/>
        <path d="M210 214 L210 356" stroke="${dk}" stroke-opacity=".5" stroke-width="2.2"/>`
    default: return ''
  }
}
