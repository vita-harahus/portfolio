import { defineConfig } from 'vitest/config'

export default defineConfig({
  build: {
    target: 'es2022',
    rolldownOptions: {
      // React Router marks its modules "use client"; that only matters for server components.
      onLog(level, log, handler) {
        if (log.code === 'MODULE_LEVEL_DIRECTIVE') return
        handler(level, log)
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    restoreMocks: true,
  },
})
