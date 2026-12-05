// Runs in `npm run build`. The version in package.json is used as-is when it has not been released
// yet (no git tag v<version>), so a version you wrote by hand is respected. If that version is
// already tagged, the patch number is bumped (1.0.2 -> 1.0.3) so every new build is new.
import { readFileSync, writeFileSync } from 'node:fs'
import { tagExists } from './git.mjs'
const file = new URL('../package.json', import.meta.url)
const pkg = JSON.parse(readFileSync(file, 'utf8'))
const [maj, min, pat] = pkg.version.split('.').map((n) => parseInt(n, 10) || 0)
if (!tagExists(`v${pkg.version}`)) {
  console.log(`[version] using ${pkg.version} (not released yet)`)
} else {
  pkg.version = `${maj}.${min}.${pat + 1}`
  writeFileSync(file, JSON.stringify(pkg, null, 2) + '\n')
  console.log(`[version] v${maj}.${min}.${pat} is already released -> ${pkg.version}`)
}
