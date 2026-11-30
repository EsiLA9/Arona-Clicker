import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts', 'tools/**/*.test.ts'],
    environment: 'node',
    setupFiles: ['./tests/setup.ts'],
    // Several Runtime and DOM suites each load the full product content.
    minWorkers: 1,
    maxWorkers: 2,
    poolOptions: { forks: { execArgv: ['--expose-gc'] } },
  },
});
