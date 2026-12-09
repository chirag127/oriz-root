import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'tests/unit/**/*.test.ts'],
    exclude: ['tests/a11y/**', 'node_modules/**', 'dist/**'],
    environment: 'node',
  },
});
