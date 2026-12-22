import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

const local = '/opt/pw-browsers/chromium'; // a preinstalled browser, where there is one
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  fullyParallel: true,
  workers: 3,
  use: {
    baseURL: 'http://127.0.0.1:4199/zornscience/reaction-rangers/',
    launchOptions: existsSync(local) ? { executablePath: local } : {},
  },
  // Served from a nested path on purpose: the build must not depend on the site root.
  webServer: [
    { command: 'node scripts/serve.mjs --dir dist-check --port 4199', url: 'http://127.0.0.1:4199/zornscience/reaction-rangers/', reuseExistingServer: true },
    // The test page, at the path it has on GitHub Pages.
    { command: 'node scripts/serve.mjs --dir dist-testpage --port 4198 --base /reaction-rangers/', url: 'http://127.0.0.1:4198/reaction-rangers/', reuseExistingServer: true },
  ],
});
