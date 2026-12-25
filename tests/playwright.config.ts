import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  fullyParallel: true,
  workers: 4,
  retries: 0, // a test that only passes sometimes is a bug, so don't hide it
  forbidOnly: !!process.env.CI,
  outputDir: '../reports/artifacts',
  reporter: [
    ['list'],
    ['html', { outputFolder: '../reports/html', open: 'never' }],
    ['junit', { outputFile: '../reports/junit.xml' }],
  ],
  use: { baseURL: process.env.BASE_URL ?? 'http://localhost:3000', trace: 'retain-on-failure' },
  projects: [
    // Looks at the seeded data before other tests change it.
    { name: 'seed', testMatch: 'api/seed.spec.ts' },
    { name: 'api', testMatch: 'api/*.spec.ts', testIgnore: /seed/, dependencies: ['seed'] },
    {
      name: 'ui',
      testMatch: 'ui/*.spec.ts',
      use: { ...devices['Desktop Chrome'], screenshot: 'only-on-failure' },
    },
  ],
});
