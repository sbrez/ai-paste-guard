import { expect, test } from './fixtures';

// Synthetic values only (see tests/helpers/synthetic.ts for how they are generated).
const IBAN = 'IT60 X054 2811 1010 0000 0123 456';
const EMAIL = 'mario.rossi@example.com';
const PEM_BEGIN = ['-----BEGIN', 'PRIVATE KEY-----'].join(' ');
const PEM_END = ['-----END', 'PRIVATE KEY-----'].join(' ');

// Every test also asserts that no network request was made (see fixtures.ts).
test.describe('masking in a ProseMirror editor served as claude.ai', () => {
  test('warns, highlights, masks, and the editor sends the masked text', async ({ page }) => {
    const editor = page.getByTestId('chat-input');
    await editor.click();
    await page.keyboard.type(`My IBAN is ${IBAN} and my email ${EMAIL}`);

    const banner = page.locator('ai-paste-guard-banner').getByRole('status');
    await expect(banner).toContainText('Sensitive data in your prompt');
    await expect(banner).toContainText('IBAN');
    await expect(banner).toContainText('Email address');
    await expect
      .poll(() => page.evaluate(() => CSS.highlights.get('ai-paste-guard')?.size))
      .toBe(2);

    await banner.getByRole('button', { name: 'Mask' }).click();

    await expect(banner).toContainText('Masked 2 item(s)');
    await expect(editor).toHaveText('My IBAN is [IBAN_1] and my email [EMAIL_1]');
    await expect
      .poll(() => page.evaluate(() => CSS.highlights.get('ai-paste-guard')?.size ?? 0))
      .toBe(0);

    await page.getByRole('button', { name: 'Send' }).click();
    const sent = await page.evaluate(() => (window as unknown as { __sent: string[] }).__sent);
    expect(sent).toEqual(['My IBAN is [IBAN_1] and my email [EMAIL_1]']);
  });

  test('masks a multi-line paste, keeping the paragraphs around it', async ({ page }) => {
    const editor = page.getByTestId('chat-input');
    await editor.click();
    const pasted = `Why does this fail?\n${PEM_BEGIN}\nQUJDREVG\n${PEM_END}\nThanks, ${EMAIL}`;
    await page.evaluate((text) => navigator.clipboard.writeText(text), pasted);
    await page.keyboard.press('ControlOrMeta+V');

    const banner = page.locator('ai-paste-guard-banner').getByRole('status');
    await expect(banner).toContainText('Private key');
    await banner.getByRole('button', { name: 'Mask' }).click();
    await expect(banner).toContainText('Masked 2 item(s)');

    await page.getByRole('button', { name: 'Send' }).click();
    const sent = await page.evaluate(() => (window as unknown as { __sent: string[] }).__sent);
    expect(sent).toEqual([`Why does this fail?\n[PRIVATE_KEY_1]\nThanks, [EMAIL_1]`]);
  });

  test('ignoring hides the warning and leaves the text untouched', async ({ page }) => {
    const editor = page.getByTestId('chat-input');
    await editor.click();
    await page.keyboard.type(`write to ${EMAIL}`);
    const banner = page.locator('ai-paste-guard-banner').getByRole('status');
    await banner.getByRole('button', { name: 'Ignore' }).click();
    await expect(page.locator('ai-paste-guard-banner')).toBeHidden();
    await expect(editor).toHaveText(`write to ${EMAIL}`);
  });
});
