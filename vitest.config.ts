import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 180000, // the slowest GitHub machines take about twice as long as the others; whole jobs reach a minute there
  },
});
