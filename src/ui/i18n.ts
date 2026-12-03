import { browser } from 'wxt/browser';

type MessageName = Parameters<typeof browser.i18n.getMessage>[0];

/**
 * Localized UI string (public/_locales); falls back to the key so a gap is visible, not blank.
 * Keys are built dynamically (e.g. `detector_${id}`), so the narrowing cast is checked by
 * tests/i18n.test.ts instead of the compiler.
 */
export function t(key: string, substitutions?: string | string[]): string {
  return browser.i18n.getMessage(key as MessageName, substitutions) || key;
}
