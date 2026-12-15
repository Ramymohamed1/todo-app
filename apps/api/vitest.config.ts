import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    hookTimeout: 120000,
    testTimeout: 20000,
    // Every suite shares one in-memory MongoDB, so files run one at a time.
    pool: 'forks',
    fileParallelism: false,
    maxWorkers: 1,
  },
});
