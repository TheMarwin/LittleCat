import { defineConfig } from 'vite'
import { resolve } from 'node:path'
// Plain browser preview of the renderer (uses DOM events instead of the global hook).
export default defineConfig({ root: resolve(__dirname, 'src/renderer'), server: { port: 5199 } })
