import { join } from 'node:path';
import { chromium, expect, test as base, type BrowserContext, type Page } from '@playwright/test';
import { FIXTURE_URL, serveFixture } from './server';

const EXTENSION_PATH = join(import.meta.dirname, '..', '..', '.output', 'chrome-mv3');

interface Fixtures {
  context: BrowserContext;
  page: Page;
  unexpectedRequests: string[];
}

/** Chromium with the built extension loaded, on the fixture page served as claude.ai. */
export const test = base.extend<Fixtures>({
  // eslint-disable-next-line no-empty-pattern
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium', // the new headless mode, which supports extensions
      locale: 'en-US',
      args: [`--disable-extensions-except=${EXTENSION_PATH}`, `--load-extension=${EXTENSION_PATH}`],
    });
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], {
      origin: 'https://claude.ai',
    });
    await use(context);
    await context.close();
  },
  unexpectedRequests: async ({ context }, use) => {
    const { unexpected } = await serveFixture(context);
    await use(unexpected);
  },
  // Depends on `unexpectedRequests` so routes are installed before navigating, and checks
  // after every test that neither the page nor the extension tried to reach the network.
  page: async ({ context, unexpectedRequests }, use) => {
    const page = await context.newPage();
    await page.goto(FIXTURE_URL);
    await use(page);
    expect(unexpectedRequests, 'unexpected network requests').toEqual([]);
  },
});

export { expect } from '@playwright/test';
