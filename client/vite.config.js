import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

const sharedDir = fileURLToPath(new URL('../shared', import.meta.url))

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      // Validation rules and constants shared with the server.
      '@shared': sharedDir,
    },
  },
  server: {
    port: 5173,
    fs: {
      allow: ['.', sharedDir],
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    // A timezone west of UTC, where the old date bugs showed up.
    env: { TZ: 'America/New_York' },
    css: false,
  },
})
