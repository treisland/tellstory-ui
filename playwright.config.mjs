import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30000,
  use: {
    baseURL: 'http://127.0.0.1:41731',
    trace: 'on-first-retry'
  },
  webServer: {
    command: 'npm start -- -l tcp://127.0.0.1:41731',
    url: 'http://127.0.0.1:41731',
    reuseExistingServer: false,
    timeout: 30000
  }
});
