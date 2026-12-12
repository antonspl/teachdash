import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  build: {
    // KaTeX fonts are never inlined: the policy has no `font-src data:` (web-client R8).
    // Every other file keeps the default rule (inline under 4096 bytes).
    assetsInlineLimit: (file) =>
      /\.(woff2?|ttf)$/.test(file) ? false : undefined,
  },
  server: {
    port: 5173,
    proxy: {
      '^/api/': 'http://localhost:8080',
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test-setup.ts'],
  },
})
