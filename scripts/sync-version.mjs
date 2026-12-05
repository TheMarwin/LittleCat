// Makes package.json (the single source of truth: the app reads it at runtime through
// app.getVersion(), and electron-builder names the installers with it) match a release tag.
// usage: node scripts/sync-version.mjs 1.0.1   (CI runs it from the tag name)
import { readFileSync, writeFileSync } from 'node:fs'
const version = (process.argv[2] || '').replace(/^v/, '')
if (!/^\d+\.\d+\.\d+$/.test(version)) { console.error('invalid version:', version); process.exit(1) }
const file = new URL('../package.json', import.meta.url)
const pkg = JSON.parse(readFileSync(file, 'utf8'))
pkg.version = version
writeFileSync(file, JSON.stringify(pkg, null, 2) + '\n')
console.log(`[version] package.json -> ${version}`)
