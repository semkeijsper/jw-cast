import { fileURLToPath } from 'node:url';
import { defineVitestProject } from '@nuxt/test-utils/config';
import { defineConfig } from 'vitest/config';

const alias = { '~': fileURLToPath(new URL('app', import.meta.url)) };

export default defineConfig({
  test: {
    projects: [
      // Plain functions, in Node
      { test: { name: 'unit', include: ['test/unit/**/*.test.ts'], alias } },
      // Components, stores and composables, in the Nuxt app with happy-dom
      await defineVitestProject({
        test: {
          name: 'nuxt',
          include: ['test/nuxt/**/*.test.ts'],
          setupFiles: ['test/setup.ts'],
          // The first test waits until Nuxt is built, which is slow without a cache
          hookTimeout: 60_000,
          testTimeout: 30_000,
        },
      }),
      // The built app in a real browser, with the live API of jw.org
      {
        test: {
          name: 'e2e',
          include: ['test/e2e/**/*.test.ts'],
          alias,
          fileParallelism: false,
          testTimeout: 120_000,
          hookTimeout: 300_000,
        },
      },
    ],
  },
});
