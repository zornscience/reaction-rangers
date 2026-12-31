import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// Most tests start past the two scenes of the first visit. quest.spec.ts and casual.spec.ts also start with nothing.
const met = [{ name: 'reaction-rangers.save.v1', value: JSON.stringify({ scenes: ['opening'], seen: ['atom'] }) }];

const local = '/opt/pw-browsers/chromium'; // a preinstalled browser, where there is one
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  fullyParallel: true,
  workers: 3,
  use: {
    baseURL: 'http://127.0.0.1:4199/zornscience/reaction-rangers/',
    storageState: { cookies: [], origins: ['http://127.0.0.1:4199', 'http://127.0.0.1:4198'].map((origin) => ({ origin, localStorage: met })) },
    launchOptions: existsSync(local) ? { executablePath: local } : {},
  },
  // Served from a nested path on purpose: the build must not depend on the site root.
  webServer: [
    { command: 'node scripts/serve.mjs --dir dist-check --port 4199', url: 'http://127.0.0.1:4199/zornscience/reaction-rangers/', reuseExistingServer: true },
    // The test page, at the path it has on GitHub Pages.
    { command: 'node scripts/serve.mjs --dir dist-testpage --port 4198 --base /reaction-rangers/', url: 'http://127.0.0.1:4198/reaction-rangers/', reuseExistingServer: true },
  ],
});
