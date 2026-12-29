import { defineConfig, devices } from '@playwright/test';
// Probă pe preview-ul privat: ONLINE_LINK (link de acces Vercel), adresa și cheia publicabilă Supabase, parola din .env.online.
export default defineConfig({
  testDir: 'tests/online',
  timeout: 170_000,
  expect: { timeout: 20_000 },
  workers: 1,
  reporter: [['list']],
  outputDir: 'test-results/online',
  use: {
    baseURL: new URL(process.env.ONLINE_LINK!).origin,
    locale: 'ro-RO',
    timezoneId: 'Europe/Bucharest',
    actionTimeout: 20_000,
    navigationTimeout: 30_000,
    screenshot: 'only-on-failure',
    trace: 'off',
    launchOptions: process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {},
  },
  projects: [
    { name: 'telefon', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    { name: 'safari-360', use: { ...devices['iPhone 13'], viewport: { width: 360, height: 740 } } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
});
