import { defineConfig } from '@playwright/test';

// Runs against the production build. Uses the installed Chrome, so no browser download is needed.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  fullyParallel: true,
  workers: 2, // each 3D journey renders in software, so more would starve each other
  use: { baseURL: 'http://localhost:4173', channel: 'chrome', viewport: { width: 1440, height: 900 } },
  webServer: { command: 'npm run build && npm run preview -- --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: false, timeout: 120_000, env: { VITE_REVIEWS_REPO: 'owner/reviews' } },
});
