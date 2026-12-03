import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { SITE_NAMES, SITES } from './sites';

// Synthetic values only (see tests/helpers/synthetic.ts for how they are generated).
const IBAN = 'IT60 X054 2811 1010 0000 0123 456';
const EMAIL = 'mario.rossi@example.com';
const PEM_BEGIN = ['-----BEGIN', 'PRIVATE KEY-----'].join(' ');
const PEM_END = ['-----END', 'PRIVATE KEY-----'].join(' ');

const editorOf = (page: Page) => page.getByRole('textbox', { name: 'Prompt' });
const bannerOf = (page: Page) => page.locator('ai-paste-guard-banner').getByRole('status');
const highlights = (page: Page): Promise<number> =>
  page.evaluate(() => CSS.highlights.get('ai-paste-guard')?.size ?? 0);

/** Clicks the fixture's send button and returns what the *editor model* sent. */
async function send(page: Page): Promise<string[]> {
  await page.getByRole('button', { name: 'Send' }).click();
  return page.evaluate(() => (window as unknown as { __sent: string[] }).__sent);
}

// The same scenarios on every supported site, each with its real editor engine.
// Every test also asserts that no network request was made (see fixtures.ts).
for (const site of SITE_NAMES) {
  test.describe(`${site} (${SITES[site].editor})`, () => {
    test.use({ site });

    test('warns, highlights, masks, and the editor sends the masked text', async ({ page }) => {
      await editorOf(page).click();
      await page.keyboard.type(`My IBAN is ${IBAN} and my email ${EMAIL}`);

      const banner = bannerOf(page);
      await expect(banner).toContainText('Sensitive data in your prompt');
      await expect(banner).toContainText('IBAN');
      await expect(banner).toContainText('Email address');
      await expect.poll(() => highlights(page)).toBe(2);

      await banner.getByRole('button', { name: 'Mask' }).click();

      await expect(banner).toContainText('Masked 2 item(s)');
      await expect(editorOf(page)).toHaveText('My IBAN is [IBAN_1] and my email [EMAIL_1]');
      await expect.poll(() => highlights(page)).toBe(0);
      expect(await send(page)).toEqual(['My IBAN is [IBAN_1] and my email [EMAIL_1]']);
    });

    test('masks a multi-line paste, keeping the paragraphs around it', async ({ page }) => {
      await editorOf(page).click();
      const pasted = `Why does this fail?\n${PEM_BEGIN}\nQUJDREVG\n${PEM_END}\nThanks, ${EMAIL}`;
      await page.evaluate((text) => navigator.clipboard.writeText(text), pasted);
      await page.keyboard.press('ControlOrMeta+V');

      const banner = bannerOf(page);
      await expect(banner).toContainText('Private key');
      await banner.getByRole('button', { name: 'Mask' }).click();
      await expect(banner).toContainText('Masked 2 item(s)');

      expect(await send(page)).toEqual([`Why does this fail?\n[PRIVATE_KEY_1]\nThanks, [EMAIL_1]`]);
    });

    test('ignoring hides the warning and leaves the text untouched', async ({ page }) => {
      await editorOf(page).click();
      await page.keyboard.type(`write to ${EMAIL}`);
      const banner = bannerOf(page);
      await banner.getByRole('button', { name: 'Ignore' }).click();
      await expect(page.locator('ai-paste-guard-banner')).toBeHidden();
      await expect(editorOf(page)).toHaveText(`write to ${EMAIL}`);
      expect(await send(page)).toEqual([`write to ${EMAIL}`]);
    });
  });
}
