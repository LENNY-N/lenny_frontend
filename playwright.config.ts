import { defineConfig, devices } from '@playwright/test';

const port = process.env.PLAYWRIGHT_PORT ?? '5173';
const baseURL = `http://localhost:${port}`;
const channel =
  process.env.PLAYWRIGHT_CHANNEL !== undefined
    ? process.env.PLAYWRIGHT_CHANNEL || undefined
    : process.env.CI
      ? undefined
      : 'chrome';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'desktop-web',
      use: { ...devices['Desktop Chrome'], ...(channel ? { channel } : {}), viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'tablet-web',
      use: { ...devices['Desktop Chrome'], ...(channel ? { channel } : {}), viewport: { width: 768, height: 1024 } },
    },
    {
      name: 'mobile-web',
      use: { ...devices['Desktop Chrome'], ...(channel ? { channel } : {}), viewport: { width: 390, height: 844 } },
    },
  ],
  webServer: {
    command: port === '5173' ? 'npm run dev' : `npx vite --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
});
