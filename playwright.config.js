import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  fullyParallel: false,
  use: {
    baseURL: "http://127.0.0.1:4173",
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {},
    trace: "retain-on-failure",
  },
  webServer: {
    command: `"${process.execPath}" scripts/serve-e2e.mjs`,
    url: "http://127.0.0.1:4173",
    env: { VITE_API_URL: "http://127.0.0.1:4173" },
    reuseExistingServer: false,
  },
});
