import type { Page, Worker } from '@playwright/test';
import type { browser } from 'wxt/browser';
import { expect, test } from './fixtures';

// Synthetic values only (see tests/helpers/synthetic.ts).
const IBAN = 'IT60 X054 2811 1010 0000 0123 456';
const EMAIL = 'mario.rossi@example.com';

const bannerOf = (page: Page) => page.locator('ai-paste-guard-banner').getByRole('status');

async function typePrompt(page: Page, text: string): Promise<void> {
  await page.bringToFront();
  await page.getByTestId('chat-input').click();
  await page.keyboard.type(text);
}

const toolbarTitle = (background: Worker): Promise<string> =>
  background.evaluate(() =>
    (globalThis as unknown as { chrome: typeof browser }).chrome.action.getTitle({}),
  );

// Every test also asserts that no network request was made (see fixtures.ts).
test.describe('popup settings and counters', () => {
  test('a detector switched off in the popup is no longer reported', async ({
    page,
    openPopup,
  }) => {
    const popup = await openPopup();
    const emailSwitch = popup.getByRole('switch', { name: 'Email address' });
    await emailSwitch.click();
    await expect(emailSwitch).not.toBeChecked();

    await typePrompt(page, `mail ${EMAIL}`);
    // Longer than the 300 ms debounce: had the email been detected, the banner would be up.
    await page.waitForTimeout(800);
    await expect(bannerOf(page)).toBeHidden();

    await page.keyboard.type(` and IBAN ${IBAN}`);
    await expect(bannerOf(page)).toContainText('IBAN');
    await expect(bannerOf(page)).not.toContainText('Email address');
  });

  test('pausing hides the warning and greys out the toolbar icon, resuming restores both', async ({
    page,
    openPopup,
    background,
  }) => {
    await expect.poll(() => toolbarTitle(background)).toBe('AI Paste Guard: on');
    await typePrompt(page, `IBAN ${IBAN}`);
    await expect(bannerOf(page)).toBeVisible();

    const popup = await openPopup();
    const power = popup.getByRole('switch', { name: 'Protection' });
    await power.click();
    await expect(popup.getByText('Paused: prompts are not being checked.')).toBeVisible();
    await expect(popup.getByRole('switch', { name: 'IBAN' })).toBeDisabled();
    await expect.poll(() => toolbarTitle(background)).toBe('AI Paste Guard: paused');
    await expect(bannerOf(page)).toBeHidden();
    expect(await page.evaluate(() => CSS.highlights.get('ai-paste-guard')?.size ?? 0)).toBe(0);

    await power.click();
    await expect.poll(() => toolbarTitle(background)).toBe('AI Paste Guard: on');
    await expect(bannerOf(page)).toContainText('IBAN');
  });

  test('verified masks show up in the popup statistics, without any value', async ({
    page,
    openPopup,
  }) => {
    await typePrompt(page, `IBAN ${IBAN}, mail ${EMAIL}`);
    await bannerOf(page).getByRole('button', { name: 'Mask' }).click();
    await expect(bannerOf(page)).toContainText('Masked 2 item(s)');

    const popup = await openPopup();
    const stats = popup.locator('.stats');
    await expect(stats).toContainText('Masking actions1');
    await expect(stats).toContainText('Items masked2');
    await expect(popup.locator('.breakdown')).toContainText('IBAN');
    await expect(popup.locator('body')).not.toContainText('IT60');

    const stored = await popup.evaluate(() =>
      (globalThis as unknown as { chrome: typeof browser }).chrome.storage.local.get(null),
    );
    expect(JSON.stringify(stored)).not.toContain('IT60');
    expect(JSON.stringify(stored)).not.toContain(EMAIL);

    await popup.getByRole('button', { name: 'Reset statistics' }).click();
    await expect(popup.getByText('Nothing masked yet.')).toBeVisible();
  });
});
