import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    restoreMocks: true,
    // Generation tests spawn real Git and npm processes.
    testTimeout: 30_000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // The entry point only calls main(); tests run it as a real process.
      exclude: ['src/cli.ts'],
      thresholds: { lines: 80, branches: 80 },
      reporter: ['text-summary', 'html'],
    },
  },
});
