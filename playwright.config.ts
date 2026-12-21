import { defineConfig } from '@playwright/test';

const baseURL = 'http://localhost:4210';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: 2,
  timeout: 90_000,
  forbidOnly: !!process.env.CI,
  use: {
    baseURL,
    actionTimeout: 15_000,
    navigationTimeout: 75_000,
    timezoneId: 'Europe/Copenhagen',
    testIdAttribute: 'data-cy',
    viewport: { width: 1440, height: 1000 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node --max-old-space-size=5048 node_modules/@angular/cli/bin/ng serve --configuration ci --port 4210 --watch=false --live-reload=false',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
  },
});
