import { defineConfig } from 'vitest/config'
import { resolve } from 'node:path'

export default defineConfig({
  resolve: {
    alias: {
      '@shared': resolve(__dirname, 'src/shared'),
      '@renderer': resolve(__dirname, 'src/renderer/src'),
      '@': resolve(__dirname, 'src/renderer/src')
    }
  },

  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],

    clearMocks: true,
    restoreMocks: true,
    mockReset: true,

    testTimeout: 10000,

    coverage: {
      provider: 'v8',
      reporter: ['text', 'html']
    }
  }
})