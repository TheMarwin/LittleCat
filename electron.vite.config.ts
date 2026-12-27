import { defineConfig } from 'electron-vite'
import { resolve } from 'node:path'

// Main + preload are bundled to CJS (electron-vite default); runtime deps
// (electron-store, uiohook-napi) stay external and are shipped via node_modules.
export default defineConfig({
  main: {
    build: { rollupOptions: { input: { index: resolve(__dirname, 'src/main.ts') } } }
  },
  preload: {
    build: { rollupOptions: { input: { index: resolve(__dirname, 'src/preload.ts') } } }
  },
  renderer: {
    root: resolve(__dirname, 'src/renderer'),
    build: {
      rollupOptions: {
        input: {
          index: resolve(__dirname, 'src/renderer/index.html'),
          settings: resolve(__dirname, 'src/renderer/settings.html'),
          quick: resolve(__dirname, 'src/renderer/quick.html'),
          desk: resolve(__dirname, 'src/renderer/desk.html'),
          roam: resolve(__dirname, 'src/renderer/roam.html')
        }
      }
    }
  }
})
