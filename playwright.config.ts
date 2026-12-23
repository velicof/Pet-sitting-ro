import { defineConfig, devices } from '@playwright/test';
const port = process.env.E2E_PORT ?? '3000';
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: process.env.E2E_WORKERS ? +process.env.E2E_WORKERS : 2,
  retries: 0,
  reporter: [['list'], ['json', { outputFile: 'test-results/e2e.json' }]],
  globalTeardown: './tests/e2e/curatare.ts',
  use: { baseURL: `http://localhost:${port}`, locale: 'ro-RO', timezoneId: 'Europe/Bucharest', trace: 'off', actionTimeout: 10_000, navigationTimeout: 15_000, screenshot: 'only-on-failure' },
  projects: [
    { name: 'telefon', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } }, grepInvert: /@telefon/ },
    { name: 'webkit', use: { ...devices['iPhone 14'] }, grep: /@webkit/ },
  ],
});
