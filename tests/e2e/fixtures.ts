import { join } from 'node:path';
import {
  chromium,
  expect,
  test as base,
  type BrowserContext,
  type Page,
  type Worker,
} from '@playwright/test';
import { serveFixture } from './server';
import { SITES, siteUrl, type SiteName } from './sites';

const EXTENSION_PATH = join(import.meta.dirname, '..', '..', '.output', 'chrome-mv3');

interface Options {
  /** Which fixture page `page` opens (default: claude.ai). Set with `test.use({ site })`. */
  site: SiteName;
}

interface Fixtures {
  context: BrowserContext;
  page: Page;
  unexpectedRequests: string[];
  /** The background service worker, e.g. to read the toolbar state. */
  background: Worker;
  /** Opens the extension popup in a tab (Playwright cannot click the toolbar button). */
  openPopup: () => Promise<Page>;
}

/** Chromium with the built extension loaded, on a fixture page served as a supported site. */
export const test = base.extend<Fixtures & Options>({
  site: ['claude', { option: true }],
  // eslint-disable-next-line no-empty-pattern
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium', // the new headless mode, which supports extensions
      locale: 'en-US',
      args: [`--disable-extensions-except=${EXTENSION_PATH}`, `--load-extension=${EXTENSION_PATH}`],
    });
    for (const { origin } of Object.values(SITES)) {
      await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    }
    await use(context);
    await context.close();
  },
  unexpectedRequests: async ({ context }, use) => {
    const { unexpected } = await serveFixture(context);
    await use(unexpected);
  },
  // Depends on `unexpectedRequests` so routes are installed before navigating, and checks
  // after every test that neither the page nor the extension tried to reach the network.
  page: async ({ context, unexpectedRequests, site }, use) => {
    const page = await context.newPage();
    await page.goto(siteUrl(site));
    await use(page);
    expect(unexpectedRequests, 'unexpected network requests').toEqual([]);
  },
  background: async ({ context }, use) => {
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    await use(worker);
  },
  openPopup: async ({ context, background }, use) => {
    const extensionId = new URL(background.url()).host;
    await use(async () => {
      const popup = await context.newPage();
      await popup.goto(`chrome-extension://${extensionId}/popup.html`);
      return popup;
    });
  },
});

export { expect } from '@playwright/test';
