// Prints the release description for one version: its CHANGELOG.md section, or, when there is none,
// the commits since the previous tag. Used by the GitHub release workflow.
// usage: node scripts/release-notes.mjs 1.0.2
import { readFileSync } from 'node:fs'
import { commitSubjects, previousTag } from './git.mjs'

const version = (process.argv[2] || '').replace(/^v/, '')
const lines = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8').split('\n')
const start = lines.findIndex((l) => l.startsWith(`## [${version}]`))
let body = ''
if (start !== -1) {
  let end = lines.length
  for (let i = start + 1; i < lines.length; i++) if (lines[i].startsWith('## [')) { end = i; break }
  body = lines.slice(start + 1, end).filter((l) => !l.includes('<!-- auto -->')).join('\n').trim()
}
if (!body) {
  const subjects = commitSubjects(previousTag('HEAD^')) // HEAD is the release tag itself
  body = subjects.length ? subjects.map((s) => `- ${s}`).join('\n') : 'See the commit history for changes in this release.'
}
console.log(body)
