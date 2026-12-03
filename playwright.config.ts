import { defineConfig } from '@playwright/test';

// End-to-end tests run against a local fixture page with the built extension loaded
// in Chromium (Playwright cannot load extensions in Firefox). Added in Phase 5.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
});
