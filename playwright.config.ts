import { defineConfig } from '@playwright/test';

// End-to-end tests load the production build in Chromium (Playwright cannot load
// extensions in Firefox) and serve a local fixture page in place of claude.ai, so no
// real site is contacted and the shipped manifest needs no test-only host.
export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  timeout: 30_000,
});
