import { defineConfig } from 'vitest/config';

/**
 * Analytics API test project.
 *
 * This service was migrated into the dashboard repo, which is a jsdom/React
 * project — hence a second, node-environment vitest project rooted at server/
 * rather than a merge into the root config. Coverage thresholds are the
 * project-wide global rule (80%) so that a regression in test depth fails the
 * run rather than quietly eroding.
 */
export default defineConfig({
  test: {
    name: 'analytics-api',
    environment: 'node',
    include: ['test/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'json-summary'],
      include: ['src/**/*.ts'],
      // The entrypoint is process wiring (listen, signal handlers); it is
      // exercised by running the service, not by unit tests.
      exclude: ['src/index.ts'],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80,
      },
    },
  },
});
