import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      // Coverage is configured once, at the workspace root: in a multi-project
      // run vitest ignores each project's own coverage block, so the migrated
      // Analytics API (server/) has to be named here or it reports nothing.
      include: ['src/**/*.{ts,tsx}', 'server/src/**/*.ts'],
      // main.tsx only mounts React into the DOM, server/src/index.ts is process
      // wiring exercised by running the service, and *.test.* files are the
      // tests themselves - none carries behaviour worth a coverage signal.
      exclude: [
        'src/main.tsx',
        'src/**/*.test.{ts,tsx}',
        'src/test-utils/**',
        'server/src/index.ts',
      ],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80,
      },
    },
  },
});
