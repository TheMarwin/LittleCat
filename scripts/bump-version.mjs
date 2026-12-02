// Runs automatically in `npm run build`: bumps the patch version (1.0.0 -> 1.0.1 -> 1.0.2 ...)
// so every build produces a new, higher version (installer name + "installed version" both change).
import { readFileSync, writeFileSync } from 'node:fs'
const file = new URL('../package.json', import.meta.url)
const pkg = JSON.parse(readFileSync(file, 'utf8'))
const [maj, min, pat] = pkg.version.split('.').map((n) => parseInt(n, 10) || 0)
pkg.version = `${maj}.${min}.${pat + 1}`
writeFileSync(file, JSON.stringify(pkg, null, 2) + '\n')
console.log(`[version] ${maj}.${min}.${pat} -> ${pkg.version}`)
