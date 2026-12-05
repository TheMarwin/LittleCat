// Records what changed in CHANGELOG.md for the current package.json version.
// • Writes a section "## [x.y.z]" built from the git commits since the previous v* tag.
// • Bullets you wrote under "## [Unreleased]" are moved into that section.
// • A section you edited by hand (no AUTO marker) is never touched.
// • An AUTO section is regenerated, so re-running the build picks up new commits.
// Runs automatically in `npm run build` / `build:keep`.
import { readFileSync, writeFileSync } from 'node:fs'
import { commitSubjects, previousTag } from './git.mjs'

const pkgVersion = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version
const file = new URL('../CHANGELOG.md', import.meta.url)
const AUTO = '<!-- auto -->'
const text = readFileSync(file, 'utf8')
const lines = text.split('\n')

const headIdx = (v) => lines.findIndex((l) => l.startsWith(`## [${v}]`))
const sectionEnd = (from) => { for (let i = from + 1; i < lines.length; i++) if (lines[i].startsWith('## [')) return i; return lines.length }

const cur = headIdx(pkgVersion)
if (cur !== -1 && !lines[cur + 1]?.includes(AUTO) && !lines.slice(cur, sectionEnd(cur)).includes(AUTO)) {
  console.log(`[changelog] ${pkgVersion} is written by hand, leaving it as is`)
  process.exit(0)
}

// bullets from [Unreleased] are moved into this version
let pending = []
const un = headIdx('Unreleased')
if (un !== -1) {
  const end = sectionEnd(un)
  pending = lines.slice(un + 1, end).filter((l) => /^\s*[-*] /.test(l))
  lines.splice(un, end - un, `## [Unreleased]`, '')
}

const prev = previousTag('HEAD')
const subjects = commitSubjects(prev)
const bullets = [...pending, ...subjects.map((s) => `- ${s}`)]
const date = new Date().toISOString().slice(0, 10)
const section = [
  `## [${pkgVersion}] - ${date}`,
  AUTO,
  '',
  ...(bullets.length ? ['### Changes', ...bullets, ''] : ['_No changes recorded._', '']),
]

// replace an old AUTO section for this version, or insert before the first version section
const old = headIdx(pkgVersion)
if (old !== -1) lines.splice(old, sectionEnd(old) - old, ...section)
else {
  const first = lines.findIndex((l) => l.startsWith('## ['))
  lines.splice(first === -1 ? lines.length : first, 0, ...section)
}
writeFileSync(file, lines.join('\n').replace(/\n{3,}/g, '\n\n'))
console.log(`[changelog] ${pkgVersion}: ${bullets.length} change(s) since ${prev || 'the beginning'}`)
